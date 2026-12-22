// Platform adapter for the Node/Express server: accounts, per-user SQLite storage, Claude via the server.
const Platform = (() => {
  const queues = new Map();
  const enqueue = (key, fn) => {
    const next = (queues.get(key) || Promise.resolve()).then(fn, fn);
    queues.set(key, next.catch(() => {}));
    return next;
  };
  async function call(method, url, body) {
    const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    // Slow AI calls start answering before they finish, so a late failure arrives as {error} with status 200.
    if (!res.ok || typeof data.error === "string") {
      const e = new Error(data.error || `Request failed (${res.status})`);
      e.status = data.status || res.status;
      throw e;
    }
    return data;
  }
  const ai = {
    available: false,
    vision: true,
    web: false,
    async json(prompt, { tier, images } = {}) {
      const { value } = await call("POST", "/api/ai/json", { prompt, tier, ...(images?.length ? { images } : {}) });
      if (value === undefined) throw new Error("The connection to the AI was interrupted. Please try again.");
      return value;
    },
    /** Web research: {text, sources: [{url, title}]}. */
    async research(prompt) {
      const { text, sources } = await call("POST", "/api/ai/research", { prompt });
      return { text: text || "", sources: sources || [] };
    },
    /** web: true lets Claude search the web; onSearch() fires when it does and onSources(list) gives the pages it used. */
    async chat({ system, messages, onText, onSearch, onSources, web, signal, kind }) {
      const res = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ system, messages, kind, ...(web ? { web: true } : {}) }), signal });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "The AI request failed.");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "", text = "", finished = false;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf("\n\n")) >= 0) {
            const chunk = buf.slice(0, i);
            buf = buf.slice(i + 2);
            const ev = chunk.match(/^event: (.*)$/m)?.[1];
            const data = JSON.parse(chunk.match(/^data: (.*)$/m)?.[1] || "{}");
            if (ev === "delta") { text += data.text; onText(text); }
            else if (ev === "replace") { text = data.text; onText(text); }
            else if (ev === "search") onSearch?.();
            else if (ev === "sources") onSources?.(data.sources || []);
            else if (ev === "done") finished = true;
            else if (ev === "error") throw new Error(data.error);
          }
        }
      } catch (e) {
        if (e.name === "AbortError") e.partial = text;
        throw e;
      }
      if (!finished && (kind === "code" || !text)) throw new Error("The connection to the AI was interrupted. Please try again.");
      return text;
    },
  };
  return {
    kind: "server",
    ai,
    canLogout: true,
    notificationsSupported: "Notification" in window,
    store: {
      async loadAll() { return (await call("GET", "/api/kv")).docs; },
      set(key, value) { return enqueue(key, () => call("PUT", `/api/kv/${encodeURIComponent(key)}`, { value })); },
      del(key) { return enqueue(key, () => call("DELETE", `/api/kv/${encodeURIComponent(key)}`)); },
    },
    /** Returns {user} when signed in, or null when the sign-in screen is needed. */
    async init() {
      const status = await call("GET", "/api/status").catch(() => ({}));
      ai.available = status.aiMode === "live";
      ai.web = !!status.web;
      try {
        const { user } = await call("GET", "/api/auth/me");
        return { user };
      } catch (e) {
        if (e.status === 401) return null;
        throw e;
      }
    },
    async auth(mode, form) { return (await call("POST", `/api/auth/${mode}`, form)).user; },
    async logout() { await call("POST", "/api/auth/logout").catch(() => {}); },
    async deleteAccount() { await call("DELETE", "/api/auth/account"); },
    demoNote: "AI isn't configured on this server, so answers are samples. Set ANTHROPIC_API_KEY and restart to use Claude.",
  };
})();
