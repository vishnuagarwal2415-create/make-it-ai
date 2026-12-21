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
    if (!res.ok) {
      const e = new Error(data.error || `Request failed (${res.status})`);
      e.status = res.status;
      throw e;
    }
    return data;
  }
  const ai = {
    available: false,
    vision: true,
    async json(prompt, { tier, images } = {}) {
      return (await call("POST", "/api/ai/json", { prompt, tier, ...(images?.length ? { images } : {}) })).value;
    },
    async chat({ system, messages, onText, signal, kind }) {
      const res = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ system, messages, kind }), signal });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "The AI request failed.");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "", text = "";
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
            else if (ev === "error") throw new Error(data.error);
          }
        }
      } catch (e) {
        if (e.name === "AbortError") e.partial = text;
        throw e;
      }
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
