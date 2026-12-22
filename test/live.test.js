// Live-mode tests against a fake Claude API: request shapes, web search, paused turns, heartbeats and errors.
import http from "node:http";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const requests = [];
let script = []; // each entry: {content: [blocks], stop, delay, container} or {status, error}
const fake = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", async () => {
    requests.push(JSON.parse(body));
    const r = script.shift() || { content: [{ type: "text", text: "{}" }] };
    if (r.status) { res.writeHead(r.status, { "Content-Type": "application/json", "x-should-retry": "false" }); return res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: r.error } })); }
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    if (r.delay) await new Promise((ok) => setTimeout(ok, r.delay));
    ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: "m", content: [], stop_reason: null, stop_sequence: null, container: null, usage: { input_tokens: 1, output_tokens: 1 } } });
    r.content.forEach((b, index) => {
      if (b.type === "text") {
        ev("content_block_start", { index, content_block: { type: "text", text: "", citations: null } });
        ev("content_block_delta", { index, delta: { type: "text_delta", text: b.text } });
        for (const citation of b.citations || []) ev("content_block_delta", { index, delta: { type: "citations_delta", citation } });
      } else ev("content_block_start", { index, content_block: b });
      ev("content_block_stop", { index });
    });
    ev("message_delta", { delta: { stop_reason: r.stop || "end_turn", stop_sequence: null, container: r.container || null }, usage: { output_tokens: 5 } });
    ev("message_stop", {});
    res.end();
  });
});
await new Promise((r) => fake.listen(0, "127.0.0.1", r));
Object.assign(process.env, { MAKEITAI_DB: ":memory:", ANTHROPIC_API_KEY: "test-key", ANTHROPIC_BASE_URL: `http://127.0.0.1:${fake.address().port}`, MAKEITAI_HEARTBEAT_MS: "40", NO_PROXY: "127.0.0.1" });
delete process.env.MAKEITAI_DEMO;
const { createApp } = await import("../server/app.js");

let server, base, cookie;
before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
  const res = await fetch(`${base}/api/auth/signup`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "A", email: "live@x.io", password: "password1" }) });
  cookie = res.headers.get("set-cookie").split(";")[0];
});
after(() => { server.close(); fake.close(); });
const post = async (path, body, replies) => {
  script = replies; requests.length = 0;
  const res = await fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify(body) });
  return { status: res.status, text: await res.text() };
};
const text = (t, citations) => ({ type: "text", text: t, citations });

test("design call: high effort, no forbidden parameters", async () => {
  const r = await post("/api/ai/json", { prompt: "design" }, [{ content: [text('{"a":1}')] }]);
  assert.deepEqual(JSON.parse(r.text), { value: { a: 1 } });
  const q = requests[0];
  assert.equal(q.output_config.effort, "high");
  assert.equal(q.stream, true);
  for (const k of ["temperature", "top_p", "tool_choice", "tools", "thinking"]) assert.equal(q[k], undefined, k);
});

test("a JSON slip is repaired cheaply instead of designing again", async () => {
  const bad = `{"items": [${'"some long text here", '.repeat(15)}]}`;
  const r = await post("/api/ai/json", { prompt: "design" }, [{ content: [text(bad)] }, { content: [text('{"items":["ok"]}')] }]);
  assert.deepEqual(JSON.parse(r.text).value, { items: ["ok"] });
  assert.equal(requests[1].output_config.effort, "low");
  assert.ok(requests[1].messages[0].content.includes("some long text here"));
});

test("slow answers send heartbeats, and a late failure is still reported", async () => {
  const ok = await post("/api/ai/json", { prompt: "p" }, [{ delay: 150, content: [text('{"a":1}')] }]);
  assert.match(ok.text, /^ +\{/);
  assert.equal(JSON.parse(ok.text).value.a, 1);
  const late = await post("/api/ai/json", { prompt: "p" }, [{ delay: 150, content: [text("")], stop: "refusal" }]);
  assert.equal(late.status, 200);
  assert.match(JSON.parse(late.text).error, /couldn't help/);
  assert.equal(JSON.parse(late.text).status, 422);
});

test("research: resumes a paused turn unchanged, keeps the container and returns cited sources only", async () => {
  const search = [{ type: "server_tool_use", id: "srvtoolu_1", name: "web_search", input: {} }, { type: "web_search_tool_result", tool_use_id: "srvtoolu_1", content: [{ type: "web_search_result", url: "https://uncited.example", title: "U", encrypted_content: "x", page_age: null }] }];
  const r = await post("/api/ai/research", { prompt: "what works" }, [
    { content: [text("First."), ...search], stop: "pause_turn", container: { id: "cont_1", expires_at: "2030-01-01T00:00:00Z" } },
    { content: [text("Second.", [{ type: "web_search_result_location", url: "https://cited.example/x", title: "C", cited_text: "c", encrypted_index: "i" }])] },
  ]);
  assert.deepEqual(JSON.parse(r.text), { text: "First.\n\nSecond.", sources: [{ url: "https://cited.example/x", title: "C" }] });
  assert.equal(requests.length, 2);
  assert.equal(requests[0].tools[0].name, "web_search");
  assert.equal(requests[1].container, "cont_1");
  assert.deepEqual(requests[1].messages.map((m) => m.role), ["user", "assistant"]);
  assert.equal(requests[1].messages[1].content.length, 3);
});

test("research survives a failed search", async () => {
  const r = await post("/api/ai/research", { prompt: "x" }, [{ content: [{ type: "web_search_tool_result", tool_use_id: "t", content: { type: "web_search_tool_result_error", error_code: "unavailable" } }, text("From knowledge.")] }]);
  assert.deepEqual(JSON.parse(r.text), { text: "From knowledge.", sources: [] });
});

test("coach chat: web search only when asked; sources and errors arrive as events", async () => {
  const messages = [{ role: "user", content: "hi" }];
  const plain = await post("/api/ai/chat", { system: "s", messages }, [{ content: [text("Hello")] }]);
  assert.match(plain.text, /event: delta/);
  assert.match(plain.text, /event: done/);
  assert.equal(requests[0].tools, undefined);
  const web = await post("/api/ai/chat", { system: "s", messages, web: true }, [{ delay: 100, content: [{ type: "server_tool_use", id: "a", name: "web_search", input: {} }, text("Yes", [{ type: "web_search_result_location", url: "https://a.example", title: "A", cited_text: "", encrypted_index: "" }])] }]);
  assert.match(web.text, /: keep-alive/);
  assert.match(web.text, /event: search/);
  assert.match(web.text, /event: sources\ndata: .*a\.example/);
  const code = await post("/api/ai/chat", { system: "s", messages, kind: "code", web: true }, [{ content: [text("cut")], stop: "max_tokens" }]);
  assert.equal(requests[0].tools, undefined, "code never searches");
  assert.match(code.text, /event: error\ndata: .*too long/);
});
