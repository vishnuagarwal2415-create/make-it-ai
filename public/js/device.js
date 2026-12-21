// Device powers for solutions: camera, voice input (dictation), read-aloud, location, files, downloads and
// notifications. Works in a normal browser (Web APIs) and on claude.ai (dictation / tts / downloads
// capabilities when the page is granted them), with a typed or upload fallback whenever a sensor is missing.
const Device = (() => {
  const caps = { dictation: null, tts: null, downloads: null };
  // claude.ai capabilities resolve asynchronously; dictation.start() must run straight from a click, so resolve early.
  if (window.claude?.use) for (const k of Object.keys(caps)) window.claude.use(k).then((v) => { caps[k] = v; }).catch(() => {});

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const supports = {
    get camera() { return !!navigator.mediaDevices?.getUserMedia; },
    get speechIn() { return !!(caps.dictation || SR); },
    get speechOut() { return !!(caps.tts || window.speechSynthesis); },
    get location() { return !!navigator.geolocation; },
  };
  const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ic = (n, z = 18) => (typeof icon === "function" ? icon(n, z) : "");

  function sheet(html, cls = "") {
    const bg = document.createElement("div");
    bg.className = "modal-bg dev-bg";
    bg.innerHTML = `<div class="modal dev-modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(bg);
    return bg;
  }

  // ---------- images ----------
  function loadImage(src) {
    return new Promise((ok, no) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => no(new Error("That image couldn't be read.")); img.src = src; });
  }
  /** Downscale any image source to a JPEG data URL (longest side ≤ max). */
  async function downscale(src, max = 1280, quality = 0.82) {
    const img = typeof src === "string" ? await loadImage(src) : src;
    const w = img.videoWidth || img.naturalWidth || img.width, hh = img.videoHeight || img.naturalHeight || img.height;
    const k = Math.min(1, max / Math.max(w, hh));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", quality);
  }
  function dataUrlToBlob(u) {
    const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(u);
    if (!m) return null;
    const raw = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Blob([bytes], { type: m[1] || "application/octet-stream" });
  }
  const thumb = (dataUrl, max = 220) => downscale(dataUrl, max, 0.7);
  function readFile(file, as = "dataURL") {
    return new Promise((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(r.result); r.onerror = () => no(new Error("That file couldn't be read."));
      as === "text" ? r.readAsText(file) : r.readAsDataURL(file);
    });
  }
  function chooseFile(accept, capture) {
    return new Promise((ok) => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = accept || "";
      if (capture) inp.setAttribute("capture", capture);
      inp.style.display = "none";
      document.body.appendChild(inp);
      inp.onchange = () => { ok(inp.files?.[0] || null); inp.remove(); };
      window.addEventListener("focus", () => setTimeout(() => { if (!inp.files?.length) { ok(null); inp.remove(); } }, 800), { once: true });
      inp.click();
    });
  }
  /** Let the user pick a file. Images come back downscaled; text files also come back as text. */
  async function pickFile({ accept = "", maxBytes = 15e6 } = {}) {
    const f = await chooseFile(accept);
    if (!f) return null;
    if (f.size > maxBytes) throw new Error(`That file is too large (max ${Math.round(maxBytes / 1e6)} MB).`);
    const out = { name: f.name, type: f.type, size: f.size };
    if (f.type.startsWith("image/")) out.dataUrl = await downscale(await readFile(f));
    else if (/^text\/|json|csv|xml|markdown/.test(f.type) || /\.(txt|md|csv|json|tsv|log)$/i.test(f.name)) out.text = (await readFile(f, "text")).slice(0, 200000);
    else out.dataUrl = await readFile(f);
    return out;
  }

  /** Open the camera (with switch + upload fallback). Resolves a JPEG data URL, or null if cancelled. */
  function capturePhoto({ facing = "environment", title = "Take a photo", hint = "" } = {}) {
    return new Promise((resolve) => {
      let stream = null, mode = facing, done = false;
      const bg = sheet(`<div class="row spread wrap"><h3>${h(title)}</h3><button class="btn ghost icon sm" data-x aria-label="Close">${ic("x")}</button></div>
        ${hint ? `<p class="muted small">${h(hint)}</p>` : ""}
        <div class="cam-view"><video playsinline muted autoplay></video><div class="cam-msg muted">Starting camera…</div></div>
        <div class="cam-actions"><button class="btn" data-up>${ic("image", 16)} Upload</button>
          <button class="cam-shutter" data-snap aria-label="Take photo" disabled></button>
          <button class="btn" data-flip ${navigator.mediaDevices ? "" : "disabled"}>${ic("switchCam", 16)} Flip</button></div>`, "cam-modal");
      const video = bg.querySelector("video"), msg = bg.querySelector(".cam-msg"), snap = bg.querySelector("[data-snap]");
      const stop = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; };
      const finish = (v) => { if (done) return; done = true; stop(); bg.remove(); document.removeEventListener("keydown", esc); resolve(v); };
      const esc = (e) => { if (e.key === "Escape") finish(null); };
      document.addEventListener("keydown", esc);
      async function start() {
        stop(); snap.disabled = true; msg.hidden = false; msg.textContent = "Starting camera…";
        if (!navigator.mediaDevices?.getUserMedia) { msg.textContent = "Camera isn't available here. Upload a photo instead."; return; }
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: mode, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
          if (done) return stop();
          video.srcObject = stream; await video.play().catch(() => {});
          video.classList.toggle("mirror", mode === "user");
          msg.hidden = true; snap.disabled = false;
        } catch (e) {
          msg.textContent = e?.name === "NotAllowedError" ? "Camera permission was blocked. Allow it in your browser, or upload a photo." : "Couldn't open the camera. Upload a photo instead.";
        }
      }
      bg.querySelector("[data-x]").onclick = () => finish(null);
      bg.onclick = (e) => { if (e.target === bg) finish(null); };
      bg.querySelector("[data-flip]").onclick = () => { mode = mode === "user" ? "environment" : "user"; start(); };
      snap.onclick = async () => { if (video.videoWidth) finish(await downscale(video)); };
      bg.querySelector("[data-up]").onclick = async () => {
        const f = await chooseFile("image/*", mode);
        if (f) { try { finish(await downscale(await readFile(f))); } catch (e) { msg.hidden = false; msg.textContent = e.message; } }
      };
      start();
    });
  }

  // ---------- voice input ----------
  /** Start speech recognition. Returns a controller {stop(), engine} or null. Call straight from a click. */
  function recognize({ lang, onPartial = () => {}, onFinal = () => {}, onEnd = () => {} } = {}) {
    if (caps.dictation) {
      const d = caps.dictation, offs = [];
      let ended = false;
      const end = (reason) => { if (ended) return; ended = true; offs.forEach((f) => { try { f(); } catch {} }); onEnd(reason); };
      offs.push(d.onPartial(({ text }) => onPartial(text)), d.onFinal(({ text }) => onFinal(text)), d.onState(({ state, reason }) => { if (state === "idle") end(reason); }));
      d.start(lang ? { language: lang } : undefined).catch((e) => end(e?.code || "error"));
      return { engine: "claude", stop: () => d.stop().catch(() => {}) };
    }
    if (!SR) return null;
    const r = new SR();
    r.lang = lang || navigator.language || "en-US"; r.interimResults = true; r.continuous = true;
    let err = "";
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) onFinal(t.trim()); else interim += t;
      }
      onPartial(interim.trim());
    };
    r.onerror = (e) => { err = e.error; };
    r.onend = () => onEnd(err === "not-allowed" ? "not_granted" : err || "stopped");
    try { r.start(); } catch { return null; }
    return { engine: "web", stop: () => { try { r.stop(); } catch {} } };
  }

  /** Listen with an overlay showing live words; resolves the text (typed fallback inside), or null. */
  function listen({ lang, title = "Listening…", initial = "" } = {}) {
    return new Promise((resolve) => {
      let finalText = initial, partial = "", rec = null, done = false;
      const bg = sheet(`<div class="listen"><div class="pulse">${ic("mic", 28)}</div><h3 data-t>${h(title)}</h3>
        <textarea class="input" rows="3" placeholder="Speak, or type here"></textarea>
        <div class="row" style="justify-content:center"><button class="btn" data-c>Cancel</button><button class="btn primary" data-d>Done</button></div></div>`, "listen-modal");
      const ta = bg.querySelector("textarea"), pulse = bg.querySelector(".pulse"), t = bg.querySelector("[data-t]");
      const show = () => { ta.value = [finalText, partial].filter(Boolean).join(" "); };
      const finish = (v) => { if (done) return; done = true; rec?.stop(); bg.remove(); resolve(v); };
      ta.oninput = () => { finalText = ta.value; partial = ""; };
      bg.querySelector("[data-c]").onclick = () => finish(null);
      bg.querySelector("[data-d]").onclick = () => finish((partial ? `${finalText} ${partial}` : finalText).trim() || null);
      rec = recognize({ lang, onPartial: (p) => { partial = p; show(); }, onFinal: (f) => { finalText = `${finalText} ${f}`.trim(); partial = ""; show(); },
        onEnd: (reason) => { pulse.classList.add("off"); if (reason === "not_granted") t.textContent = "Microphone blocked: type instead"; else if (!done) t.textContent = "Stopped listening: tap Done"; } });
      if (!rec) { pulse.classList.add("off"); t.textContent = "Voice input isn't available here: type instead"; ta.focus(); }
      show();
    });
  }

  /** Toggle dictation into a textarea from a mic button. */
  function dictateInto(ta, btn, { lang } = {}) {
    let rec = null, base = "";
    const set = (on) => { btn.classList.toggle("rec", on); btn.setAttribute("aria-label", on ? "Stop dictation" : "Dictate"); btn.title = on ? "Stop dictation" : "Dictate"; };
    btn.onclick = () => {
      if (rec) { rec.stop(); return; }
      base = ta.value ? `${ta.value.replace(/\s+$/, "")} ` : "";
      rec = recognize({
        lang,
        onPartial: (p) => { ta.value = base + p; ta.dispatchEvent(new Event("input")); },
        onFinal: (f) => { base = `${base}${f} `; ta.value = base; ta.dispatchEvent(new Event("input")); },
        onEnd: (reason) => { rec = null; set(false); ta.value = base.trimEnd(); ta.dispatchEvent(new Event("input")); if (reason === "not_granted") window.toast?.("Microphone permission was blocked.", true); },
      });
      if (!rec) { window.toast?.("Voice input isn't supported in this browser. Try Chrome or Edge.", true); return; }
      set(true);
    };
    return { stop: () => rec?.stop(), get active() { return !!rec; } };
  }

  // ---------- speech out ----------
  const plain = (md) => String(md || "").replace(/```[\s\S]*?```/g, " ").replace(/`([^`]*)`/g, "$1").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#+\s*/gm, "").replace(/[*_~>|]+/g, "").replace(/^\s*[-•]\s+/gm, "").replace(/\n{2,}/g, "\n").trim();
  let speakingToken = 0;
  /** Speak text aloud (Markdown stripped). Resolves when finished or stopped. */
  async function speak(text, { lang, rate = 1 } = {}) {
    const t = plain(text).slice(0, 4000);
    if (!t) return;
    stopSpeaking();
    const my = ++speakingToken;
    if (caps.tts) {
      try { await caps.tts.speak(t.slice(0, 2000), { rate: Math.min(1.5, Math.max(0.7, rate)), ...(lang ? { language: lang } : {}) }); return; }
      catch (e) { if (e?.code !== "not_granted" && e?.code !== "unavailable") return; }
    }
    if (!window.speechSynthesis || my !== speakingToken) return;
    const parts = t.match(/[^.!?\n]+[.!?]*\s*/g) || [t];
    for (const p of parts) {
      if (my !== speakingToken) return;
      await new Promise((ok) => {
        const u = new SpeechSynthesisUtterance(p);
        if (lang) u.lang = lang;
        u.rate = rate; u.onend = ok; u.onerror = ok;
        // Some browsers never fire onend (no voices installed): don't hang the caller.
        setTimeout(ok, 4000 + p.length * 110);
        speechSynthesis.speak(u);
      });
    }
  }
  function stopSpeaking() {
    speakingToken++;
    try { caps.tts?.stop(); } catch {}
    try { window.speechSynthesis?.cancel(); } catch {}
  }

  // ---------- other sensors & outputs ----------
  function location() {
    return new Promise((ok, no) => {
      if (!navigator.geolocation) return no(new Error("Location isn't available on this device."));
      navigator.geolocation.getCurrentPosition((p) => ok({ lat: +p.coords.latitude.toFixed(5), lon: +p.coords.longitude.toFixed(5), accuracy: Math.round(p.coords.accuracy) }),
        (e) => no(new Error(e.code === 1 ? "Location permission was blocked." : "Couldn't get your location.")), { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
    });
  }
  async function notify(title, body) {
    if (!("Notification" in window)) return false;
    if (Notification.permission === "default") await Notification.requestPermission().catch(() => {});
    if (Notification.permission !== "granted") return false;
    try { new Notification(String(title).slice(0, 80), { body: String(body || "").slice(0, 240) }); return true; } catch { return false; }
  }
  async function download(name, content, mime = "text/plain") {
    name = String(name || "download.txt").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 80);
    let blob = content instanceof Blob ? content : null;
    if (!blob && typeof content === "string" && content.startsWith("data:")) blob = dataUrlToBlob(content);
    if (!blob) blob = new Blob([typeof content === "string" ? content : JSON.stringify(content, null, 2)], { type: mime });
    if (caps.downloads) { try { await caps.downloads.save({ filename: name, data: blob }); return true; } catch (e) { if (e?.code === "declined") return false; } }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return true;
  }

  return { supports, capturePhoto, pickFile, downscale, thumb, dataUrlToBlob, recognize, listen, dictateInto, speak, stopSpeaking, plain, location, notify, download };
})();
