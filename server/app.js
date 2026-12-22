// Express app: accounts, the per-user document store, the Claude proxy and the static frontend.
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { store, userDto } from "./db.js";
import { aiMode, aiJson, aiChat, aiResearch, webAvailable, AIError, MODEL } from "./ai.js";
import { hashPassword, verifyPassword, createSession, destroySession, setSessionCookie, clearSessionCookie, requireAuth } from "./auth.js";

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const bad = (res, error, status = 400) => res.status(status).json({ error });
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const KEY_RE = /^(profile|memory|[sdcb]_\d{1,20})$/;
const MAX_DOC = 600 * 1024;
const MAX_DOCS = 2000;

/** Fixed-window in-memory rate limiter: limit(key) returns true when the call is allowed. */
function rateLimiter(max, windowMs) {
  const hits = new Map();
  return (key) => {
    const now = Date.now();
    const h = hits.get(key);
    if (!h || now - h.start > windowMs) { hits.set(key, { start: now, n: 1 }); if (hits.size > 50000) hits.clear(); return true; }
    return ++h.n <= max;
  };
}
const AI_PER_HOUR = Number(process.env.MAKEITAI_AI_PER_HOUR) || 60;
const HEARTBEAT_MS = Number(process.env.MAKEITAI_HEARTBEAT_MS) || 15000;
const MAX_PROMPT = 200000;

/**
 * Answer with JSON from a slow AI call. The AI can think for minutes without sending anything, and proxies drop
 * silent connections, so whitespace (ignored by JSON.parse) goes out every few seconds until the answer is ready.
 * Once that has started the status is already 200, so a late failure is reported as {error} in the body.
 * run(signal) is aborted when the browser goes away.
 */
async function slowJson(res, run) {
  const abort = new AbortController();
  res.on("close", () => { if (!res.writableFinished) abort.abort(); });
  const timer = setInterval(() => {
    if (!res.headersSent) res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" });
    res.write(" ");
  }, HEARTBEAT_MS);
  try {
    const out = await run(abort.signal);
    clearInterval(timer);
    if (abort.signal.aborted) return;
    if (res.headersSent) res.end(JSON.stringify(out)); else res.json(out);
  } catch (err) {
    clearInterval(timer);
    if (abort.signal.aborted) return;
    if (!res.headersSent) throw err;
    if (!(err instanceof AIError)) console.error(err);
    res.end(JSON.stringify({ error: err instanceof AIError ? err.message : "Something went wrong.", status: err.status || 500 }));
  }
}

const MEDIA_RE = /^data:(image\/(?:jpeg|png|webp|gif)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/;
/** Validate data-URL photos and PDFs from the browser into Claude image/document blocks (max 4, ~9 MB each). */
function cleanImages(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(-4).map((u) => (typeof u === "string" && u.length < 12_000_000 ? MEDIA_RE.exec(u) : null)).filter(Boolean)
    .map(([, media_type, data]) => (media_type === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type, data } }
      : { type: "image", source: { type: "base64", media_type, data } }));
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "40mb" }));
  if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY) || 1);
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "DENY");
    next();
  });
  const authLimit = rateLimiter(20, 15 * 60 * 1000);
  const aiLimit = rateLimiter(AI_PER_HOUR, 60 * 60 * 1000);
  app.use("/api/auth/login", (req, res, next) => (authLimit(`l:${req.ip}`) ? next() : bad(res, "Too many attempts. Try again in a few minutes.", 429)));
  app.use("/api/auth/signup", (req, res, next) => (authLimit(`s:${req.ip}`) ? next() : bad(res, "Too many attempts. Try again in a few minutes.", 429)));
  const aiGate = (req, res, next) => (aiLimit(req.user.id) ? next() : bad(res, `You've reached the limit of ${AI_PER_HOUR} AI requests per hour. Please try again later.`, 429));

  app.get("/api/status", (req, res) => res.json({ ok: true, aiMode: aiMode(), model: aiMode() === "live" ? MODEL : null, web: webAvailable() }));

  // ---------------- Auth ----------------
  app.post("/api/auth/signup", h(async (req, res) => {
    const name = str(req.body?.name, 80);
    const email = str(req.body?.email, 200).toLowerCase();
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!name) return bad(res, "Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(res, "Please enter a valid email.");
    if (password.length < 8) return bad(res, "Password must be at least 8 characters.");
    if (await store.userByEmail(email)) return bad(res, "An account with this email already exists.", 409);
    const { hash, salt } = hashPassword(password);
    let id;
    try { id = await store.createUser(name, email, hash, salt); }
    catch { return bad(res, "An account with this email already exists.", 409); }
    const s = await createSession(id);
    setSessionCookie(res, s.token, s.expires);
    res.status(201).json({ user: userDto(await store.userById(id)) });
  }));

  app.post("/api/auth/login", h(async (req, res) => {
    const email = str(req.body?.email, 200).toLowerCase();
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const user = await store.userByEmail(email);
    if (!user || !verifyPassword(password, user.salt, user.password_hash)) return bad(res, "Incorrect email or password.", 401);
    const s = await createSession(Number(user.id));
    setSessionCookie(res, s.token, s.expires);
    res.json({ user: userDto(user) });
  }));

  app.post("/api/auth/logout", requireAuth, h(async (req, res) => {
    await destroySession(req.sessionToken);
    clearSessionCookie(res);
    res.json({ ok: true });
  }));

  app.get("/api/auth/me", requireAuth, (req, res) => res.json({ user: userDto(req.user) }));

  app.delete("/api/auth/account", requireAuth, h(async (req, res) => {
    await store.deleteUser(req.user.id); // sessions + kv cascade
    clearSessionCookie(res);
    res.json({ ok: true });
  }));

  // ---------------- Document store ----------------
  app.get("/api/kv", requireAuth, h(async (req, res) => {
    const docs = {};
    for (const r of await store.kvAll(req.user.id)) {
      try { docs[r.key] = JSON.parse(r.value); } catch {}
    }
    res.json({ docs });
  }));

  app.put("/api/kv/:key", requireAuth, h(async (req, res) => {
    const key = req.params.key;
    if (!KEY_RE.test(key)) return bad(res, "Invalid key.");
    if (!req.body || !("value" in req.body) || typeof req.body.value !== "object" || req.body.value === null) return bad(res, "Body must be {value: object}.");
    const value = JSON.stringify(req.body.value);
    if (value.length > MAX_DOC) return bad(res, "Document too large.", 413);
    if (!(await store.kvExists(req.user.id, key)) && (await store.kvCount(req.user.id)) >= MAX_DOCS) return bad(res, "Storage limit reached.", 413);
    await store.kvPut(req.user.id, key, value);
    res.json({ ok: true });
  }));

  app.delete("/api/kv/:key", requireAuth, h(async (req, res) => {
    if (!KEY_RE.test(req.params.key)) return bad(res, "Invalid key.");
    await store.kvDel(req.user.id, req.params.key);
    res.json({ ok: true });
  }));

  // ---------------- AI proxy ----------------
  app.post("/api/ai/json", requireAuth, aiGate, h(async (req, res) => {
    const prompt = str(req.body?.prompt, MAX_PROMPT + 1);
    if (!prompt) return bad(res, "Prompt is empty.");
    if (prompt.length > MAX_PROMPT) return bad(res, "That's too much text for one request. Try something shorter.", 413);
    const tier = ["quick", "medium"].includes(req.body?.tier) ? req.body.tier : "default";
    const images = cleanImages(req.body?.images);
    await slowJson(res, async (signal) => ({ value: await aiJson(prompt, tier, images, signal) }));
  }));

  app.post("/api/ai/research", requireAuth, aiGate, h(async (req, res) => {
    const prompt = str(req.body?.prompt, 6000);
    if (!prompt) return bad(res, "Prompt is empty.");
    await slowJson(res, (signal) => aiResearch(prompt, signal));
  }));

  app.post("/api/ai/chat", requireAuth, aiGate, h(async (req, res) => {
    const system = str(req.body?.system, 60000);
    const kind = req.body?.kind === "code" ? "code" : "chat";
    const messages = (Array.isArray(req.body?.messages) ? req.body.messages : [])
      .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-40)
      .map((m, i, list) => {
        const text = m.content.slice(0, kind === "code" ? 200000 : 20000);
        // Photos are sent only with the latest user turn (older turns keep their text).
        const imgs = i === list.length - 1 && m.role === "user" ? cleanImages(m.images) : [];
        return { role: m.role, content: imgs.length ? [...imgs, { type: "text", text }] : text };
      });
    while (messages.length && messages[0].role !== "user") messages.shift();
    if (!messages.length || messages[messages.length - 1].role !== "user") return bad(res, "The conversation must end with a user message.");
    if (aiMode() !== "live") return bad(res, "AI is not configured on this server.", 503);

    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    const beat = setInterval(() => res.write(": keep-alive\n\n"), HEARTBEAT_MS);
    const abort = new AbortController();
    res.on("close", () => { if (!res.writableFinished) abort.abort(); });
    try {
      const r = await aiChat({ system, messages, kind, web: !!req.body?.web, signal: abort.signal, onText: (t) => send("delta", { text: t }), onSearch: () => send("search", {}) });
      if (r.replaced) send("replace", { text: r.text });
      if (r.sources?.length) send("sources", { sources: r.sources });
      if (!r.aborted) send("done", {});
    } catch (err) {
      send("error", { error: err instanceof AIError ? err.message : "Something went wrong." });
    } finally { clearInterval(beat); }
    res.end();
  }));

  // ---------------- Errors & static ----------------
  app.use("/api", (req, res) => bad(res, "Not found.", 404));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof AIError) return bad(res, err.message, err.status);
    if (err?.type === "entity.parse.failed") return bad(res, "Invalid JSON body.");
    if (err?.type === "entity.too.large") return bad(res, "Request too large.", 413);
    console.error(err);
    bad(res, "Internal server error.", 500);
  });

  const pub = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
  app.use(express.static(pub));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(pub, "index.html")));
  return app;
}
