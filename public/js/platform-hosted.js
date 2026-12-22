// Platform adapter for the claude.ai-hosted page: the artifact's private per-user database,
// the viewer's Claude identity, and Claude through the `sample` capability.
const Platform = (() => {
  const use = (name) => (window.claude?.use ? window.claude.use(name).catch(() => null) : Promise.resolve(null));
  let col = null, sample = null, mode = "memory";
  const queues = new Map();
  const enqueue = (key, fn) => {
    const next = (queues.get(key) || Promise.resolve()).then(fn, fn);
    queues.set(key, next.catch(() => {}));
    return next;
  };
  const lsKey = (k) => `mia2:${k}`;
  const AI_ERRORS = {
    not_granted: "Make It AI needs permission to use Claude. Allow it from this page's Permissions menu, then try again.",
    rate_limited: "Claude is busy right now. Wait a moment and try again.",
    refused: "Claude couldn't help with that request. Try rephrasing it.",
    invalid_json: "Claude returned an unexpected format. Please try again.",
    session_expired: "Your claude.ai session expired. Reload the page and sign in again.",
    sampling_disabled: "AI is turned off for this page by your organization.",
    prompt_too_large: "That's too much text for one request. Try something shorter.",
  };
  const aiError = (e) => new Error(AI_ERRORS[e?.code] || "Something went wrong talking to Claude. Please try again.");

  let imageLimits; // undefined: not checked yet; null: this view can't send images
  async function imageBlobs(images) {
    images = (images || []).filter((u) => /^data:image\//.test(u));
    if (!images.length || !sample) return null;
    if (imageLimits === undefined) imageLimits = (await sample.limits?.().catch(() => null))?.images || null;
    if (!imageLimits) return null;
    const max = imageLimits.maxCount || imageLimits.count || 4;
    return images.slice(-max).map((u) => Device.dataUrlToBlob(u)).filter(Boolean);
  }
  const noImages = (text, images) => (images?.some((u) => !/^data:image\//.test(u)) ? `${text}\n\n(The user attached a PDF, but files can't be read in this view. Ask them to paste the text or attach a photo of the page.)` : images?.length ? `${text}\n\n(The user attached ${images.length > 1 ? `${images.length} photos` : "a photo"}, but photos can't be sent to the AI in this view. Say so briefly and help from their description.)` : text);
  const ai = {
    available: false,
    vision: true,
    web: false,
    /** Web research: {text, sources: [{url, title}]}. */
    async research(prompt) {
      try { const r = await sample(prompt, { webSearch: true }); return { text: r.text, sources: r.sources || [] }; }
      catch (e) { throw aiError(e); }
    },
    async json(prompt, { tier, images } = {}) {
      const blobs = await imageBlobs(images);
      try { return await sample.json(blobs ? prompt : noImages(prompt, images), { modelTier: tier === "quick" ? "quick" : "default", ...(blobs ? { images: blobs } : {}) }); }
      catch (e) { throw aiError(e); }
    },
    /** With web: true only publicSystem and the latest question are sent: search terms can reach outside providers. */
    async chat({ system, publicSystem, messages, onText, onSearch, onSources, web, signal }) {
      let last = "";
      if (web && ai.web) {
        try {
          onSearch?.();
          const r = await sample(`${publicSystem || ""}\n\n${messages[messages.length - 1].content}`, { cache: false, webSearch: true, signal, onText: ({ text }) => { last = text; onText(text); } });
          onSources?.(r.sources || []);
          return r.text;
        } catch (e) {
          if (e?.code === "cancelled") { const err = new Error("aborted"); err.name = "AbortError"; err.partial = e.text || last; throw err; }
          throw aiError(e);
        }
      }
      try {
        // Images travel with the call (from the latest user turn); older turns keep only their text.
        const lastImgs = messages[messages.length - 1]?.images;
        const blobs = await imageBlobs(lastImgs);
        // The first user turn carries the instructions, so turns keep alternating user/assistant.
        const turns = messages.map((m, i) => {
          let content = i === messages.length - 1 && !blobs ? noImages(m.content, lastImgs) : m.content;
          if (i === 0) content = `${system}\n\n---\n\n${content}`;
          return { role: m.role, content };
        });
        const { text } = await sample(turns, {
          cache: false, signal, onText: ({ text }) => { last = text; onText(text); }, ...(blobs ? { images: blobs } : {}),
        });
        return text;
      } catch (e) {
        if (e?.code === "cancelled") { const err = new Error("aborted"); err.name = "AbortError"; err.partial = e.text || last; throw err; }
        throw aiError(e);
      }
    },
  };

  return {
    kind: "hosted",
    ai,
    canLogout: false,
    notificationsSupported: false,
    get storageMode() { return mode; },
    store: {
      async loadAll() {
        const out = {};
        if (col) {
          const snap = await col.get();
          for (const d of snap.docs) if (d.id !== "_probe") out[d.id] = d.data();
          return out;
        }
        try {
          for (const k of Object.keys(localStorage)) if (k.startsWith(lsKey(""))) out[k.slice(lsKey("").length)] = JSON.parse(localStorage.getItem(k));
        } catch {}
        return out;
      },
      set(key, value) {
        if (col) return enqueue(key, () => col.doc(key).set(JSON.parse(JSON.stringify(value))));
        try { localStorage.setItem(lsKey(key), JSON.stringify(value)); } catch {}
        return Promise.resolve();
      },
      del(key) {
        if (col) return enqueue(key, () => col.doc(key).delete());
        try { localStorage.removeItem(lsKey(key)); } catch {}
        return Promise.resolve();
      },
    },
    async init() {
      const [db, user, s] = await Promise.all([use("db"), use("user"), use("sample")]);
      const me = user ? await user.me().catch(() => null) : null;
      if (db && me?.id) {
        // Shared-link visitors may be allowed to read but not write; probe a write before trusting the db.
        try { col = db.collection(`data/users/${me.id}`); await col.doc("_probe").set({ at: Date.now() }); mode = "db"; }
        catch { col = null; mode = "local"; }
      } else mode = "local";
      sample = s;
      ai.available = !!s;
      if (s) ai.web = !!(await Promise.race([s.limits?.().catch(() => null), new Promise((r) => setTimeout(r, 3000))]))?.webSearch;
      return { user: { name: me?.name || "", email: "" } };
    },
    async logout() {},
    async deleteAccount() {},
    demoNote: "Claude isn't available in this view, so answers are samples. Open this page on claude.ai while signed in to use real AI.",
  };
})();
