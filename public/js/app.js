// Make It AI app shell: routing, sidebar, home, intake, solution workspace, coach, library, inbox, memory, account.

let cleanups = [];
const moduleState = new Map();
let pendingCoach = null;
const view = () => $("#view");
const go = (h) => { if (location.hash.slice(1) === h) route(); else location.hash = h; };
const runCleanups = () => { cleanups.forEach((f) => { try { f(); } catch {} }); cleanups = []; };

function applyTheme(t) {
  if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}
const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
const firstName = () => { const n = Core.profile().name; return n === "there" ? "" : n.split(" ")[0]; };
const unreadCount = () => Core.inbox().filter((m) => !m.read).length;

function autoGrow(ta) { const f = () => { ta.style.height = "auto"; ta.style.height = `${Math.min(ta.scrollHeight, 240)}px`; }; ta.addEventListener("input", f); f(); }
function bindComposer(root, onSend) {
  const ta = $("textarea", root), btn = $(".send", root);
  autoGrow(ta);
  const upd = () => { btn.disabled = !ta.value.trim(); };
  ta.addEventListener("input", upd); upd();
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (ta.value.trim()) onSend(ta.value.trim(), ta); } });
  btn.onclick = () => { if (ta.value.trim()) onSend(ta.value.trim(), ta); };
  return ta;
}

// ---------------- Boot & auth ----------------
async function boot() {
  applyTheme("system");
  let r;
  try { r = await Platform.init(); }
  catch (e) { $("#app").innerHTML = `<div class="boot"><div class="empty">${LOGO}<p>Couldn't load Make It AI: ${esc(e.message)}</p><button class="btn" onclick="location.reload()">Try again</button></div></div>`; return; }
  if (!r) return renderAuth();
  await Core.init(r.user);
  applyTheme(Core.profile().theme);
  renderShell();
  window.addEventListener("hashchange", route);
  route();
  reminderLoop();
  const t = setInterval(reminderLoop, 30000);
  window.addEventListener("beforeunload", () => clearInterval(t));
}

function renderAuth(mode = "login") {
  $("#app").innerHTML = `<div class="auth">
    <div class="auth-side"><div><div class="brand">${LOGO} Make It AI</div>
      <h1>Describe a problem. Get a working solution built just for you.</h1>
      <div class="feat">
        <div>${icon("wand", 18)}<span>It asks what it needs to know, then builds your own personal app: trackers, tests, reminders, guided sessions and a plan.</span></div>
        <div>${icon("brain", 18)}<span>It remembers you, so every new solution starts from what it already knows.</span></div>
        <div>${icon("grid", 18)}<span>Plus the Cluster Library: ready-made AIs for everyday tasks.</span></div>
      </div></div><p class="xs muted">Your data is stored in your private account.</p></div>
    <div class="auth-main"><div class="auth-box">
      <h2 style="margin-bottom:6px">${mode === "login" ? "Welcome back" : "Create your account"}</h2>
      <p class="muted small" style="margin-bottom:22px">${mode === "login" ? "Sign in to your solutions." : "It takes 20 seconds."}</p>
      <form class="form" id="authForm">
        ${mode === "signup" ? `<div class="field"><label for="aName">Name</label><input class="input" id="aName" name="name" autocomplete="name" required></div>` : ""}
        <div class="field"><label for="aEmail">Email</label><input class="input" id="aEmail" name="email" type="email" autocomplete="email" required></div>
        <div class="field"><label for="aPw">Password</label><input class="input" id="aPw" name="password" type="password" autocomplete="${mode === "login" ? "current-password" : "new-password"}" minlength="8" required></div>
        <div class="err"></div>
        <button class="btn primary lg">${mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <p class="small muted" style="margin-top:18px;text-align:center">${mode === "login" ? "New here?" : "Have an account?"} <a href="#" id="authSwitch">${mode === "login" ? "Create an account" : "Sign in"}</a></p>
    </div></div></div>`;
  $("#authSwitch").onclick = (e) => { e.preventDefault(); renderAuth(mode === "login" ? "signup" : "login"); };
  $("#authForm").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, btn = $("button", f);
    btn.disabled = true;
    try {
      const user = await Platform.auth(mode, Object.fromEntries(new FormData(f)));
      await Core.init(user);
      if (mode === "signup") await Core.saveProfile({ name: user.name });
      applyTheme(Core.profile().theme);
      renderShell();
      window.addEventListener("hashchange", route);
      location.hash = "home";
      route();
      reminderLoop();
      setInterval(reminderLoop, 30000);
    } catch (err) { $(".err", f).textContent = err.message; btn.disabled = false; }
  };
}

// ---------------- Shell ----------------
function renderShell() {
  $("#app").innerHTML = `<div class="app">
    <aside class="sb" id="sb"></aside>
    <main class="main">
      <div class="topbar"><button class="btn ghost icon" id="menuBtn" aria-label="Menu">${icon("menu", 20)}</button><div class="title" id="topTitle">Make It AI</div><a class="btn ghost icon" href="#home" aria-label="New solution">${icon("plus", 20)}</a></div>
      <div id="banners"></div>
      <div id="view" style="flex:1;min-height:0;display:flex;flex-direction:column"></div>
    </main></div>`;
  $("#menuBtn").onclick = () => openSidebar(true);
  renderSidebar();
  renderBanners();
}
function openSidebar(open) {
  $("#sb").classList.toggle("open", open);
  $(".scrim")?.remove();
  if (open) { const s = document.createElement("div"); s.className = "scrim"; s.onclick = () => openSidebar(false); document.body.append(s); }
}

function renderSidebar() {
  const sb = $("#sb");
  if (!sb) return;
  const h = location.hash.slice(1) || "home";
  const q = (sb.dataset.q || "").toLowerCase();
  const sols = Core.solutions().filter((s) => !q || s.title.toLowerCase().includes(q) || (s.tagline || "").toLowerCase().includes(q));
  const p = Core.profile(), unread = unreadCount();
  const link = (hash, ic, label, extra = "") => `<a class="sb-link ${h === hash ? "on" : ""}" href="#${hash}">${icon(ic, 18)}<span>${label}</span>${extra}</a>`;
  sb.innerHTML = `<div class="sb-top"><a class="brand" href="#home">${LOGO}<span>Make It AI</span></a></div>
    <div class="sb-body">
      <a class="sb-link new" href="#home" id="sbNew">${icon("plus", 18)}<span>New solution</span></a>
      ${link("inbox", "inbox", "Inbox", unread ? `<span class="count">${unread}</span>` : "")}
      ${link("library", "grid", "Cluster Library")}
      ${link("memory", "brain", "Memory")}
      <div class="sb-label">Your solutions</div>
      ${Core.solutions().length > 5 ? `<div class="sb-search">${icon("search", 15)}<input class="input" id="sbSearch" placeholder="Search" value="${esc(sb.dataset.q || "")}"></div>` : ""}
      ${sols.map((s) => `<a class="sb-sol ${h.startsWith(`s-${s.id}`) ? "on" : ""}" href="#s-${s.id}">${tile(s, "sm")}<span class="t">${esc(s.title)}</span>${s.pinned ? `<span class="pin">${icon("pin", 13)}</span>` : ""}</a>`).join("") || `<div class="sb-empty">${q ? "No matches." : "Describe a problem to build your first one."}</div>`}
    </div>
    <div class="sb-foot"><a class="me" href="#account"><span class="avatar">${esc((p.name[0] || "?").toUpperCase())}</span><span class="who"><div style="font-weight:500">${esc(p.name)}</div><div class="xs muted">${Platform.ai.available ? "Claude connected" : "Sample mode"}</div></span>${icon("sliders", 16)}</a></div>`;
  $$("a", sb).forEach((a) => a.addEventListener("click", () => openSidebar(false)));
  const search = $("#sbSearch", sb);
  if (search) search.oninput = () => { sb.dataset.q = search.value; const pos = search.selectionStart; renderSidebar(); const n = $("#sbSearch"); n.focus(); n.setSelectionRange(pos, pos); };
}

// ---------------- Reminders: banner + notifications + inbox messages ----------------
const notified = new Set();
function reminderLoop() {
  const due = Core.dueReminders();
  const today = dayKey();
  for (const r of due) {
    const ref = `${r.module.id}:${r.index}`;
    const d = Core.data(r.solution.id);
    if (!d.inbox.some((x) => x.kind === "reminder" && x.day === today && x.ref === ref)) {
      d.inbox.push({ id: newId(), day: today, at: nowIso(), kind: "reminder", ref, title: r.item.label, body: r.item.message || r.item.label, read: false });
      Core.saveData(r.solution.id, d);
    }
    const key = `${today}:${r.solution.id}:${ref}`;
    if (!notified.has(key)) {
      notified.add(key);
      if (Platform.notificationsSupported && Notification.permission === "granted" && document.hidden) {
        try { new Notification(`${r.solution.title}: ${r.item.label}`, { body: r.item.message || "" }); } catch {}
      }
    }
  }
  renderBanners();
  renderSidebar();
}
function renderBanners() {
  const el = $("#banners");
  if (!el) return;
  const due = Core.dueReminders();
  let html = "";
  if (!Platform.ai.available) html += `<div class="notice">${icon("info", 15)}<span>${esc(Platform.demoNote)}</span></div>`;
  if (due.length) {
    const r = due[0];
    html += `<div class="due-bar" role="status">${icon("bell", 18)}<div class="txt"><b>${esc(r.item.label)}</b> <span class="muted">· ${esc(r.solution.title)} · ${esc(r.item.time)}</span><div class="small">${esc(r.item.message)}</div></div>
      <div class="row"><button class="btn sm primary" data-r="done">${icon("check", 14)} Done</button><button class="btn sm" data-r="snooze">Snooze 15m</button><button class="btn sm ghost" data-r="dismissed">Skip</button>${due.length > 1 ? `<span class="xs muted">+${due.length - 1} more</span>` : ""}</div></div>`;
  }
  el.innerHTML = html;
  $$("[data-r]", el).forEach((b) => (b.onclick = async () => {
    const r = due[0];
    const now = new Date();
    const state = b.dataset.r === "snooze" ? `snooze:${now.getHours() * 60 + now.getMinutes() + 15}` : b.dataset.r;
    await Core.setReminderState(r.solution.id, r.module.id, r.index, state);
    if (b.dataset.r === "done") toast("Nice. Marked as done.");
    renderBanners();
    if (location.hash.startsWith(`#s-${r.solution.id}`)) route();
  }));
}

// ---------------- Router ----------------
function route() {
  runCleanups();
  const h = location.hash.slice(1) || "home";
  renderSidebar();
  renderBanners();
  const v = view();
  v.scrollTop = 0;
  let m;
  if (h === "home") return viewHome();
  if ((m = h.match(/^new-(\d+)$/))) return viewIntake(Number(m[1]));
  if ((m = h.match(/^s-(\d+)(?:-(.+))?$/))) return viewSolution(Number(m[1]), m[2] || "today");
  if (h === "library") return viewLibrary();
  if (h === "inbox") return viewInbox();
  if (h === "memory") return viewMemory();
  if (h === "account") return viewAccount();
  go("home");
}
const setTop = (t) => { const el = $("#topTitle"); if (el) el.textContent = t; };

// ---------------- Home ----------------
const SUGGESTIONS = [
  ["eye", "Get rid of my glasses", "I want to stop wearing glasses. My eyesight keeps getting worse and I spend 10 hours a day on screens."],
  ["moon", "Fix my sleep", "I can't fall asleep before 2am and I'm exhausted all day at work."],
  ["dumbbell", "Lose weight for good", "I want to lose 8 kg and build a workout habit I can actually stick to."],
  ["brain", "Stop procrastinating", "I procrastinate on my thesis every day and I'm falling behind."],
  ["wallet", "Save money monthly", "I never have money left at the end of the month and want to save for a trip."],
  ["globe", "Learn a language", "I want to hold a basic conversation in Spanish within 3 months."],
  ["briefcase", "Ace my job interview", "I have a job interview in 2 weeks and I freeze when I have to talk about myself."],
  ["leaf", "Clear my skin", "I've had acne on my cheeks for a year and nothing I try seems to work."],
];
/** Capability badges for a tool type (camera, voice, AI…). */
const powerBadges = (type) => (MODULE_POWERS[type] || []).map((p) => `<span class="pw pw-${p.toLowerCase().replace(/[^a-z]/g, "")}">${esc(p)}</span>`).join("");
function viewHome() {
  setTop("Make It AI");
  const sols = Core.solutions();
  const p = Core.profile();
  const today = dayKey();
  const due = Core.dueReminders();
  const rowMeta = (s) => {
    const d = Core.data(s.id);
    const r = s.modules.find((x) => x.type === "routine");
    const unread = d.inbox.filter((x) => !x.read).length;
    return `${unread ? `<span class="badge accent">${unread} new</span>` : ""}${r ? `<span class="mini-bar" title="Routine today"><i style="width:${Math.round((Core.routineDayPct(r, d, today) ?? 1) * 100)}%"></i></span>` : ""}<span>${timeAgo(s.lastOpenedAt || s.createdAt)}</span>`;
  };
  view().innerHTML = `<div class="scroll"><div class="home">
    <h1>${greeting()}${firstName() ? `, ${esc(firstName())}` : ""}</h1>
    <p class="lead">What problem should we solve? Describe it in your own words, or say it out loud. I'll ask what I need to know, then build you a working solution: camera checks, voice practice, AI tools, custom-coded apps, trackers, reminders and a coach.</p>
    <div class="composer" id="homeComposer"><textarea rows="2" placeholder="e.g. I want to get rid of my glasses…" aria-label="Describe your problem"></textarea>
      <div class="bar"><span class="hint">${Core.facts().length ? `${icon("brain", 13, 'style="display:inline;vertical-align:-2px"')} I'll use ${plural(Core.facts().length, "thing")} I remember about you` : "Enter to send · Shift+Enter for a new line"}</span><div class="row" style="gap:6px"><button class="cbtn" id="homeMic" aria-label="Dictate" title="Speak your problem">${icon("mic", 18)}</button><button class="send" aria-label="Build">${icon("arrowUp", 18)}</button></div></div></div>
    <div class="suggest">${SUGGESTIONS.map(([ic, t, full], i) => `<button data-sg="${i}">${icon(ic, 18)}<span>${esc(t)}</span></button>`).join("")}</div>
    ${!p.onboarded && !p.about ? `<div class="card flat row wrap" style="margin-top:28px">${icon("user", 20)}<div class="grow" style="min-width:200px"><b>Tell Make It AI about yourself</b><div class="small muted">Your routine, work and goals. Every solution starts from this, so you answer fewer questions.</div></div><a class="btn sm" href="#memory">Add details</a><button class="btn ghost sm" id="skipOnb">Not now</button></div>` : ""}
    ${due.length ? `<div class="home-section"><h2>Due now</h2><div class="list">${due.slice(0, 4).map((r) => `<a class="list-row click" href="#s-${r.solution.id}">${tile(r.solution, "sm")}<div class="grow"><b>${esc(r.item.label)}</b> <span class="small muted">· ${esc(r.item.time)} · ${esc(r.solution.title)}</span></div>${icon("chevronRight", 16)}</a>`).join("")}</div></div>` : ""}
    ${sols.length ? `<div class="home-section"><h2>Your solutions <span class="small muted" style="font-weight:400">${sols.length}</span></h2><div class="sol-list">${sols.slice(0, 8).map((s) => `<a class="sol-row" href="#s-${s.id}">${tile(s)}<div style="min-width:0"><div class="t">${esc(s.title)}</div><div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.tagline)}</div></div><div class="meta">${rowMeta(s)}</div></a>`).join("")}</div></div>` : ""}
  </div></div>`;
  const ta = bindComposer($("#homeComposer"), (text) => startFromHome(text));
  const hd = Device.dictateInto(ta, $("#homeMic"));
  cleanups.push(() => hd.stop());
  $$("[data-sg]").forEach((b) => (b.onclick = () => { ta.value = SUGGESTIONS[b.dataset.sg][2]; ta.dispatchEvent(new Event("input")); ta.focus(); }));
  const skip = $("#skipOnb");
  if (skip) skip.onclick = async () => { await Core.saveProfile({ onboarded: true }); viewHome(); };
  if (matchMedia("(min-width: 821px)").matches) ta.focus();
}

async function startFromHome(text) {
  const startHash = location.hash;
  view().innerHTML = `<div class="scroll"><div class="thread"><div class="m-user">${esc(text)}</div>
    <div class="m-ai">${LOGO}<div class="body"><div class="small muted">Looking at what I know about you…</div><div class="typing"><i></i><i></i><i></i></div></div></div></div></div>`;
  try {
    const b = await Core.startBuild(text);
    if (location.hash === startHash) go(`new-${b.id}`);
  } catch (e) {
    $(".m-ai .body").innerHTML = `<p style="color:var(--danger)">${esc(e.message)}</p><div><button class="btn sm" id="retry">${icon("refresh", 14)} Try again</button></div>`;
    $("#retry").onclick = () => startFromHome(text);
  }
}

// ---------------- Intake: questions → build ----------------
function viewIntake(bid) {
  const b = Core.build(bid);
  if (!b) { toast("That build has expired. Start again.", true); return go("home"); }
  if (b.solutionId && Core.solution(b.solutionId)) return go(`s-${b.solutionId}`);
  setTop("New solution");
  view().innerHTML = `<div class="scroll" id="intakeScroll"><div class="thread">
    <div class="m-user">${esc(b.problem)}</div>
    <div class="m-ai">${LOGO}<div class="body">
      ${b.known.length ? `<div><p>Here's what I already know that matters for this:</p><div class="known" style="margin-top:10px">${b.known.map((k) => `<div>${esc(k)}</div>`).join("")}</div></div>` : ""}
      <p>${b.known.length ? "A few more questions so I can build this around you:" : "Before I build it, a few quick questions so it really fits you:"}</p>
      <form class="q-card" id="qForm">
        ${b.questions.map((q, i) => `<div class="q-item"><div class="q"><span class="n">${i + 1}</span><span>${esc(q.question)}</span></div>
          ${q.options.length ? `<div class="chips" data-q="${q.id}">${q.options.map((o) => `<button type="button" class="chip" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>` : ""}
          <div class="q-in"><input class="input" name="${q.id}" placeholder="${esc(q.placeholder || "Your answer")}" value="${esc(b.answers?.[q.id] || "")}" autocomplete="off"><button type="button" class="cbtn" data-mic="${q.id}" aria-label="Answer by voice" title="Answer by voice">${icon("mic", 16)}</button></div></div>`).join("")}
        <div class="q-foot"><span class="small muted">Answer what you can. Skip anything you're not sure about.</span><button class="btn primary">${icon("wand", 16)} Build my solution</button></div>
      </form>
    </div></div>
    <div id="buildOut" class="stack" style="gap:26px"></div>
  </div></div>`;
  const form = $("#qForm");
  $$("[data-q]", form).forEach((g) => {
    const input = $(`[name="${g.dataset.q}"]`, form);
    const sync = () => { const cur = input.value.split(",").map((x) => x.trim()).filter(Boolean); $$(".chip", g).forEach((c) => c.classList.toggle("on", cur.includes(c.dataset.o))); };
    $$(".chip", g).forEach((c) => (c.onclick = () => {
      let cur = input.value.split(",").map((x) => x.trim()).filter(Boolean);
      cur = cur.includes(c.dataset.o) ? cur.filter((x) => x !== c.dataset.o) : [...cur, c.dataset.o];
      input.value = cur.join(", ");
      sync();
    }));
    input.addEventListener("input", sync);
    sync();
  });
  const dicts = $$("[data-mic]", form).map((btn) => Device.dictateInto($(`[name="${btn.dataset.mic}"]`, form), btn));
  cleanups.push(() => dicts.forEach((d) => d.stop()));
  form.onsubmit = (e) => {
    e.preventDefault();
    dicts.forEach((d) => d.stop());
    const answers = {};
    b.questions.forEach((q) => { answers[q.id] = $(`[name="${q.id}"]`, form).value.trim(); });
    showBuild(startBuildRun(bid, answers));
  };
  function showBuild(run) {
    $$("input, button", form).forEach((x) => (x.disabled = true));
    const answered = b.questions.filter((q) => run.answers[q.id]);
    const out = $("#buildOut");
    out.innerHTML = `<div class="m-user">${answered.length ? answered.map((q) => esc(run.answers[q.id])).join("\n") : "Skip the questions, just build it."}</div>
      <div class="m-ai">${LOGO}<div class="body"><p class="row spread"><span>Building your solution…</span><span class="small muted mono" id="buildTime"></span></p><ul class="steps-live"></ul>
        <p class="xs muted" id="buildHint">${Platform.ai.available ? "A thorough build takes a few minutes. You can use the rest of the app meanwhile, just keep this tab open." : ""}</p></div></div>`;
    const sc = $("#intakeScroll"), list = $(".steps-live", out), clock = $("#buildTime");
    const down = () => sc.scrollTo({ top: sc.scrollHeight, behavior: "smooth" });
    const tick = () => { const t = Math.floor((Date.now() - run.startedAt) / 1000); clock.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
    tick();
    const timer = setInterval(tick, 1000);
    const steps = new Map();
    const step = (id, text, cls) => {
      let li = steps.get(id);
      if (!li) { li = document.createElement("li"); li.innerHTML = `<span class="dot">${icon("check", 11)}</span><div class="grow" style="min-width:0"><div data-t></div></div>`; list.append(li); steps.set(id, li); }
      li.className = cls;
      $("[data-t]", li).textContent = text;
      return li;
    };
    const card = (id) => $(`[data-bp="${CSS.escape(id)}"]`, out);
    const onEvent = (p) => {
      if (p.phase === "stage") {
        const li = step(p.id, p.text, p.state === "on" ? "on" : p.state === "skip" ? "skip" : "done");
        if (p.sources?.length) $(".grow", li).insertAdjacentHTML("beforeend", sourceChips(p.sources));
        if (p.notes?.length) $(".grow", li).insertAdjacentHTML("beforeend", `<ul class="step-notes">${p.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`);
      } else if (p.phase === "planned") {
        list.insertAdjacentHTML("afterend", `<div class="blueprint">${p.modules.map((x, i) => `<div class="bp-card" style="animation-delay:${i * 70}ms" data-bp="${esc(x.id || "")}">
          <div class="row" style="gap:10px"><span class="bp-ico">${icon(MODULE_META[x.type]?.icon || "sparkles", 17)}</span><div class="grow" style="min-width:0"><div class="bp-t">${esc(x.title)}</div><div class="xs muted">${esc(MODULE_META[x.type]?.name || "")}</div></div><span class="bp-st">${icon("check", 12)}</span></div>
          ${x.purpose ? `<div class="xs bp-p">${esc(x.purpose)}</div>` : ""}<div class="pws">${powerBadges(x.type)}</div>
          ${x.type === "app" ? `<div class="bp-code"><i></i></div>` : ""}</div>`).join("")}</div>`);
      } else if (p.phase === "code-start") {
        step(`code-${p.id}`, `Writing the code for ${p.title}`, "on");
        card(p.id)?.classList.add("coding");
      } else if (p.phase === "code" || p.phase === "fix" || p.phase === "test") {
        step(`code-${p.id}`, p.phase === "fix" ? `Tested ${p.title}: fixing a problem it found` : p.phase === "test" ? `Running ${p.title} and clicking every button` : `Writing the code for ${p.title} · ${(p.bytes / 1024).toFixed(1)} KB`, "on");
        const bar = card(p.id) && $(".bp-code i", card(p.id));
        if (bar && p.bytes) bar.style.width = `${Math.min(95, 8 + p.bytes / 400)}%`;
      } else if (p.phase === "code-done") {
        step(`code-${p.id}`, p.ok ? `Built and tested ${p.title}` : `${p.title} couldn't be built yet (you can retry inside the tool)`, p.ok ? "done" : "fail");
        const c = card(p.id);
        if (c) { c.classList.remove("coding"); c.classList.add(p.ok ? "built" : "failed"); }
      } else return;
      if (p.phase !== "code") down();
    };
    // Replay what already happened (when coming back to a running build), then follow along.
    const latest = new Map();
    run.events.forEach((p, i) => { if (p.phase === "code") latest.set(p.id, i); });
    run.events.forEach((p, i) => { if (p.phase !== "code" || latest.get(p.id) === i) onEvent(p); });
    run.listeners.add(onEvent);
    cleanups.push(() => { clearInterval(timer); run.listeners.delete(onEvent); });
    down();
    run.promise.then((s) => {
      if (!out.isConnected) return;
      clearInterval(timer);
      step("ready", "Your coach and first message are ready", "done");
      down();
      setTimeout(() => { if (location.hash === `#new-${bid}`) go(`s-${s.id}`); }, 700);
    }, (err) => {
      if (!out.isConnected) return;
      clearInterval(timer);
      $(".body", out.lastElementChild).innerHTML = `<p style="color:var(--danger)">${esc(err.message)}</p><div><button class="btn sm" id="retry">${icon("refresh", 14)} Try again</button></div>`;
      $("#retry").onclick = () => { out.innerHTML = ""; $$("input, button", form).forEach((x) => (x.disabled = false)); form.requestSubmit(); };
    });
  }
  if (activeBuilds.has(bid)) showBuild(activeBuilds.get(bid));
}

/** Builds keep running while the user looks around; this holds their progress so the build page can pick it up again. */
const activeBuilds = new Map();
function startBuildRun(bid, answers) {
  if (activeBuilds.has(bid)) return activeBuilds.get(bid);
  const run = { answers, events: [], listeners: new Set(), startedAt: Date.now() };
  activeBuilds.set(bid, run);
  run.promise = Core.generate(bid, answers, (p) => { run.events.push(p); run.listeners.forEach((f) => f(p)); }).finally(() => activeBuilds.delete(bid));
  run.promise.then((s) => {
    renderSidebar();
    if (location.hash !== `#new-${bid}`) toast(`${s.title} is ready. Find it in your solutions.`);
  }, (e) => { if (location.hash !== `#new-${bid}`) toast(e.message, true); });
  return run;
}
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
const sourceChips = (list) => `<div class="srcs">${list.map((x) => `<a class="src" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" title="${esc(x.title || x.url)}">${icon("globe", 12)}<span>${esc(hostOf(x.url))}</span></a>`).join("")}</div>`;

// ---------------- Solution workspace ----------------
function askCoachFor(sid) {
  return async (text) => {
    const c = await Core.newConversation(sid);
    pendingCoach = { convId: c.id, text };
    go(`s-${sid}-coach-${c.id}`);
  };
}

function mountModule(container, s, m, opts = {}) {
  const key = `${s.id}:${m.id}`;
  if (!moduleState.has(key)) moduleState.set(key, {});
  const state = moduleState.get(key);
  let local = [];
  const clean = () => { local.forEach((f) => { try { f(); } catch {} }); local = []; };
  const render = () => {
    clean();
    if (!container.isConnected) return;
    const fs = Core.solution(s.id) || s, fm = fs.modules.find((x) => x.id === m.id);
    if (!fm) { container.innerHTML = `<div class="empty"><p class="muted">This tool was removed.</p></div>`; return; }
    const ctx = {
      s: fs, m: { ...fm, _color: fs.color }, d: Core.data(s.id), today: dayKey(), state, compact: !!opts.compact,
      save: (nd) => { Core.saveData(s.id, nd).catch((e) => toast(e.message, true)); opts.onSave ? opts.onSave() : render(); },
      rerender: render, askCoach: askCoachFor(s.id), onCleanup: (f) => local.push(f),
    };
    container.innerHTML = Modules[fm.type].render(ctx);
    Modules[fm.type].bind(container, ctx);
  };
  cleanups.push(clean);
  render();
}

function viewSolution(id, tab) {
  const s = Core.solution(id);
  if (!s) { toast("That solution no longer exists.", true); return go("home"); }
  setTop(s.title);
  Core.ensureDaily(id).then(() => { renderSidebar(); });
  if (!sessionStorageGet(`touched:${id}`)) { Core.touch(id); sessionStorageSet(`touched:${id}`); }
  const tabs = [["today", "home", "Today"], ...s.modules.map((m) => [m.id, MODULE_META[m.type].icon, m.title]), ["coach", "message", "Coach"], ["about", "info", "About"]];
  const tabKey = tab.startsWith("coach") ? "coach" : tab;
  if (!tabs.some((t) => t[0] === tabKey)) return go(`s-${id}`);
  view().innerHTML = `<div class="sol-head">
      <div class="sol-title">${tile(s, "lg")}<div class="info"><h1>${esc(s.title)}</h1><p class="muted small" style="margin-top:2px">${esc(s.tagline)}</p></div>
        <button class="btn ghost icon" id="pinBtn" aria-label="${s.pinned ? "Unpin" : "Pin"}" title="${s.pinned ? "Unpin" : "Pin to top"}" style="${s.pinned ? "color:var(--text)" : ""}">${icon("pin", 18)}</button>
        <button class="btn ghost icon" id="moreBtn" aria-label="More">${icon("more", 18)}</button></div>
      <nav class="tabs" role="tablist">${tabs.map(([k, ic, label]) => `<button role="tab" aria-selected="${k === tabKey}" class="${k === tabKey ? "on" : ""}" data-tab="${k}">${icon(ic, 15)}${esc(label)}</button>`).join("")}<button class="add-tab" id="addToolTab" title="Add a tool">${icon("plus", 15)}<span>Add tool</span></button></nav>
    </div><div id="tabBody" style="flex:1;min-height:0;display:flex;flex-direction:column"></div>`;
  $$("[data-tab]").forEach((b) => (b.onclick = () => go(b.dataset.tab === "today" ? `s-${id}` : `s-${id}-${b.dataset.tab}`)));
  $(".tabs .on")?.scrollIntoView({ inline: "nearest", block: "nearest" });
  $("#pinBtn").onclick = async () => { s.pinned = !s.pinned; await Core.saveSolution(s); route(); };
  $("#addToolTab").onclick = () => addToolDialog(s);
  $("#moreBtn").onclick = (e) => openMenu(e.currentTarget, [
    ["plus", "Add a tool", () => addToolDialog(s)],
    ["wand", "Refine solution", () => go(`s-${id}-about`)],
    ["download", "Export my data", () => Device.download(`${s.title} - data.json`, JSON.stringify({ solution: { title: s.title, summary: s.summary, tools: s.modules.map((m) => ({ title: m.title, type: m.type })) }, data: Core.data(id), exported: new Date().toISOString() }, null, 2), "application/json")],
    ["pen", "Rename", () => renameSolution(s)],
    ["message", "New coach chat", async () => { const c = await Core.newConversation(id); go(`s-${id}-coach-${c.id}`); }],
    ["trash", "Delete", () => deleteSolution(s), true],
  ]);
  const body = $("#tabBody");
  if (tabKey === "today") return tabToday(s, body);
  if (tabKey === "coach") return tabCoach(s, body, tab.slice(6) ? Number(tab.slice(6)) : null);
  if (tabKey === "about") return tabAbout(s, body);
  const m = s.modules.find((x) => x.id === tabKey);
  body.innerHTML = `<div class="scroll"><div class="panel"><div class="panel-head"><div><h2>${esc(m.title)}</h2><p class="small muted">${m.purpose ? esc(m.purpose) : m.title !== MODULE_META[m.type].name ? esc(MODULE_META[m.type].name) : ""}</p>${MODULE_POWERS[m.type] ? `<div class="pws" style="margin-top:6px">${powerBadges(m.type)}</div>` : ""}</div>
    <button class="btn ghost icon sm" id="modMenu" aria-label="Tool options">${icon("more", 16)}</button></div><div id="modBody"></div></div></div>`;
  $("#modMenu").onclick = (e) => openMenu(e.currentTarget, [
    ["pen", "Rename tool", () => modal({ title: "Rename tool", body: `<input class="input" name="t" value="${esc(m.title)}" maxlength="32">`, confirm: "Rename", onConfirm: async (f) => {
      const t = clip(f.t.value, 32); if (!t) throw new Error("Enter a name.");
      const fs = Core.solution(id); fs.modules.find((x) => x.id === m.id).title = t; await Core.saveSolution(fs); route();
    } })],
    ["trash", "Remove tool", () => confirmDialog(`Remove ${m.title}?`, "The tool and everything it saved will be deleted from this solution.", "Remove", async () => { await Core.removeModule(id, m.id); go(`s-${id}`); }), true],
  ]);
  mountModule($("#modBody"), s, m);
}
function sessionStorageGet(k) { try { return sessionStorage.getItem(`mia:${k}`); } catch { return null; } }
function sessionStorageSet(k) { try { sessionStorage.setItem(`mia:${k}`, "1"); } catch {} }

function openMenu(anchor, items) {
  document.querySelector(".menu")?.remove();
  const menu = document.createElement("div");
  menu.className = "menu";
  menu.innerHTML = items.map(([ic, label, , danger], i) => `<button data-i="${i}" class="${danger ? "danger" : ""}">${icon(ic, 16)}${esc(label)}</button>`).join("");
  document.body.append(menu);
  const r = anchor.getBoundingClientRect();
  menu.style.top = `${r.bottom + 6 + menu.offsetHeight > innerHeight - 8 ? Math.max(8, r.top - menu.offsetHeight - 6) : r.bottom + 6}px`;
  menu.style.left = `${Math.max(8, Math.min(r.left + menu.offsetWidth < innerWidth - 8 && r.left < innerWidth / 2 ? r.left : r.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 8))}px`;
  const close = () => { menu.remove(); document.removeEventListener("click", outside, true); };
  const outside = (e) => { if (!menu.contains(e.target)) close(); };
  setTimeout(() => document.addEventListener("click", outside, true));
  $$("button", menu).forEach((b) => (b.onclick = () => { close(); items[b.dataset.i][2](); }));
}
const TOOL_IDEAS = ["A calculator for my monthly budget", "A checklist of documents I need", "An AI that writes my replies", "A game to practice this every day", "A counter for glasses of water"];
function addToolDialog(s, prefill = "") {
  if (s.modules.length >= MAX_MODULES) return toast(`A solution can have up to ${MAX_MODULES} tools. Remove one first.`, true);
  modal({
    title: "Add a tool",
    body: `<p class="small muted">Describe any tool you want in <b>${esc(s.title)}</b>. I'll design it and build it, including custom code when it needs to be interactive.</p>
      <textarea class="textarea" name="req" rows="3" maxlength="2000" placeholder="e.g. A planner that turns my weekly meals into a shopping list"></textarea>
      <div class="chips">${TOOL_IDEAS.map((t) => `<button type="button" class="chip" data-idea>${esc(t)}</button>`).join("")}</div>
      <div class="small muted" data-prog></div>`,
    confirm: "Build tool",
    onConfirm: async (form) => {
      const req = form.req.value.trim();
      if (req.length < 4) throw new Error("Describe the tool you want.");
      const prog = $("[data-prog]", form);
      const show = (t) => { prog.innerHTML = `<span class="spinner"></span> ${esc(t)}`; };
      show("Designing the tool…");
      const res = await Core.addTool(s.id, req, (p) => {
        if (p.phase === "code-start") show(`Writing the code for ${p.title}…`);
        else if (p.phase === "code") show(`Writing the code for ${p.title} · ${(p.bytes / 1024).toFixed(1)} KB`);
        else if (p.phase === "test") show("Running it to check that everything works…");
        else if (p.phase === "fix") show("Found a problem. Fixing the code…");
      });
      if (res.error) toast(`${res.module.title} was added, but its code couldn't be written yet: ${res.error}`, true);
      else toast(res.message);
      renderSidebar();
      if (location.hash.startsWith(`#s-${s.id}`)) go(`s-${s.id}-${res.module.id}`);
    },
  });
  const form = $(".modal-bg:last-child form");
  if (prefill) form.req.value = prefill;
  $$("[data-idea]", form).forEach((b) => (b.onclick = () => { form.req.value = b.textContent; form.req.focus(); }));
}
/** Redesign the solution from a request (used by the coach's "change" button). */
function changeDialog(s, prefill = "") {
  modal({
    title: "Change this solution",
    body: `<p class="small muted">I'll redesign <b>${esc(s.title)}</b> with this change and keep your data for the tools that stay.</p>
      <textarea class="textarea" name="req" rows="4" maxlength="2000">${esc(prefill)}</textarea><div class="small muted" data-prog></div>`,
    confirm: "Apply change",
    onConfirm: async (form) => {
      const prog = $("[data-prog]", form);
      const show = (t) => { prog.innerHTML = `<span class="spinner"></span> ${esc(t)}`; };
      show("Redesigning…");
      await Core.refine(s.id, form.req.value.trim(), (p) => {
        if (p.phase === "code-start") show(`Writing the code for ${p.title}…`);
        else if (p.phase === "test") show(`Testing ${p.title}…`);
        else if (p.phase === "stage" && p.state === "on") show(`${p.text}…`);
      });
      toast("Solution updated.");
      renderSidebar();
      if (location.hash.startsWith(`#s-${s.id}`)) go(`s-${s.id}`);
    },
  });
}
function renameSolution(s) {
  modal({ title: "Rename solution", body: `<input class="input" name="t" value="${esc(s.title)}" maxlength="60">`, confirm: "Rename",
    onConfirm: async (f) => { const t = clip($("[name=t]", f).value, 60); if (!t) throw new Error("Enter a name."); s.title = t; await Core.saveSolution(s); route(); } });
}
function deleteSolution(s) {
  confirmDialog(`Delete "${s.title}"?`, "This deletes the solution with all its logs, test results and coach chats. This can't be undone.", "Delete", async () => {
    await Core.deleteSolution(s.id); toast("Solution deleted."); go("home");
  });
}

// ----- Today -----
function tabToday(s, body) {
  const d = Core.data(s.id);
  const today = dayKey(), dow = new Date().getDay();
  const routines = s.modules.filter((m) => m.type === "routine");
  const trackers = s.modules.filter((m) => m.type === "tracker");
  const quick = s.modules.filter((m) => ["counter", "ledger", "photo_check", "voice_practice"].includes(m.type));
  const unread = d.inbox.filter((x) => !x.read).slice().reverse();
  const recentMsgs = unread.length ? unread.slice(0, 3) : d.inbox.slice(-1);
  const routineDone = routines.reduce((a, m) => a + (d.routine[m.id]?.[today] || []).length, 0);
  const routineTotal = routines.reduce((a, m) => a + Core.routineItemsFor(m, today).length, 0);
  const streak = routines.length ? Math.max(...routines.map((m) => Core.routineStreak(m, d))) : 0;
  const logsCount = Object.values(d.logs).reduce((a, l) => a + l.length, 0) + Object.values(d.checkups).reduce((a, l) => a + l.length, 0) + Object.values(d.vision).reduce((a, l) => a + l.length, 0) + Object.values(d.sessions).reduce((a, l) => a + l.length, 0)
    + Object.values(d.ledger).reduce((a, l) => a + l.length, 0) + Object.values(d.tools).reduce((a, l) => a + l.length, 0) + Object.values(d.counters).reduce((a, x) => a + Object.keys(x).length, 0);
  const dayN = daysBetween(s.startDay || today, today) + 1;

  // "Up next" items
  const todo = [];
  for (const m of s.modules) {
    const c = m.config;
    if (m.type === "reminders") c.items.forEach((it, i) => { if (it.days.includes(dow)) { const st = d.remind[m.id]?.[today]?.[i]; todo.push({ ic: "bell", t: it.label, sub: it.time, done: st === "done", tab: m.id, sort: it.time }); } });
    if (m.type === "checkup") { const last = (d.checkups[m.id] || []).slice(-1)[0]; if (!last || daysBetween(last.day, today) >= c.retakeDays) todo.push({ ic: "clipboard", t: `Take ${m.title}`, sub: last ? "Due again" : "Get your baseline", tab: m.id, sort: "00" }); }
    if (m.type === "vision_test") { const last = (d.vision[m.id] || []).slice(-1)[0]; if (!last || daysBetween(last.day, today) >= 14) todo.push({ ic: "eye", t: last ? "Retake your eye test" : "Take your first eye test", sub: last ? `Last: ${fmtDay(last.day)}` : "5 minutes · baseline", tab: m.id, sort: "00" }); }
    if (m.type === "session") { const doneToday = (d.sessions[m.id] || []).some((x) => x.day === today); todo.push({ ic: "timer", t: c.sessions[0].name, sub: `${fmtSecs(c.sessions[0].steps.reduce((a, x) => a + x.seconds, 0))} guided`, done: doneToday, tab: m.id, sort: "01" }); }
    if (m.type === "milestones") { const done = d.milestones[m.id] || {}; const i = c.items.findIndex((_, k) => !done[k]); if (i >= 0) { const left = daysBetween(today, Core.milestoneDue(s, c.items[i])); todo.push({ ic: "flag", t: c.items[i].title, sub: left < 0 ? `${-left} days overdue` : `Next milestone · ${left} days left`, tab: m.id, sort: "99" }); } }
    if (m.type === "journal") { const done = (d.journal[m.id] || []).some((e) => e.day === today); todo.push({ ic: "pen", t: "Write today's journal", sub: c.prompt, done, tab: m.id, sort: "98" }); }
    if (m.type === "list") { const items = d.lists[m.id]?.items || c.items; const open = items.filter((x) => !x.done).length; if (open) todo.push({ ic: "list", t: m.title, sub: `${plural(open, "item")} left`, tab: m.id, sort: "97" }); }
    if (m.type === "app" && !d.apps[m.id]) todo.push({ ic: "code", t: `Open ${m.title}`, sub: "Your custom tool", tab: m.id, sort: "02" });
  }
  todo.sort((a, b) => (a.done - b.done) || a.sort.localeCompare(b.sort));
  const ins = d.insights[d.insights.length - 1];

  body.innerHTML = `<div class="scroll"><div class="panel">
    <div class="stats">
      <div class="stat"><div class="l">${icon("clock", 13)} Day</div><div class="v">${dayN}</div></div>
      <div class="stat"><div class="l">${icon("listChecks", 13)} Today</div><div class="v">${routineTotal ? `${routineDone}/${routineTotal}` : "–"}</div></div>
      <div class="stat"><div class="l">${icon("flame", 13)} Streak</div><div class="v">${streak}<span class="small muted" style="font-family:var(--font);font-weight:400"> days</span></div></div>
      <div class="stat"><div class="l">${icon("activity", 13)} Entries</div><div class="v">${logsCount}</div></div>
    </div>
    <div class="today-grid">
      <div class="stack">
        ${recentMsgs.map((msg) => `<div class="msg-card ${msg.read ? "" : "unread"}"><div class="from">${LOGO.replace('class="logo-svg"', 'class="logo-svg" style="width:18px;height:18px"')}<b>${esc(msg.title)}</b>${msg.read ? "" : '<span class="dot-new"></span>'}<span style="margin-left:auto">${timeAgo(msg.at)}</span></div><div class="prose small">${md(msg.body)}</div></div>`).join("")}
        ${routines.map((m) => `<div data-mod="${m.id}"></div>`).join("")}
        ${trackers.map((m) => `<div data-mod="${m.id}"></div>`).join("")}
        ${quick.map((m) => `<div data-mod="${m.id}"></div>`).join("")}
        <div class="card"><div class="card-head"><h3>${icon("message", 17)} Ask your coach</h3></div>
          <div class="composer compact" id="quickAsk"><textarea rows="1" placeholder="How am I doing? What should I change?"></textarea><button class="send" aria-label="Send">${icon("arrowUp", 16)}</button></div>
          ${s.starters?.length ? `<div class="chips" style="margin-top:10px">${s.starters.slice(0, 3).map((x, i) => `<button class="chip" data-st="${i}">${esc(x)}</button>`).join("")}</div>` : ""}</div>
      </div>
      <div class="stack">
        ${todo.length ? `<div class="card"><div class="card-head"><h3>${icon("target", 17)} Up next</h3></div><div>${todo.map((t) => `<button class="check ${t.done ? "done" : ""}" style="width:100%;background:none;border-left:0;border-right:0;border-top:0;text-align:left" data-go="${t.tab}"><span class="tile sm tint-${esc(s.color)}" style="width:26px;height:26px">${icon(t.done ? "check" : t.ic, 14)}</span><div style="min-width:0"><div class="lbl">${esc(t.t)}</div><div class="det">${esc(t.sub)}</div></div><span class="time">${icon("chevronRight", 15)}</span></button>`).join("")}</div></div>` : ""}
        <div class="card"><div class="card-head"><h3>${icon("grid", 17)} Your tools</h3><button class="btn sm" data-addtool>${icon("plus", 14)} Add</button></div>
          <div class="tool-grid">${s.modules.map((m) => `<button class="tool-tile" data-go="${m.id}"><span class="tile sm tint-${esc(s.color)}">${icon(MODULE_META[m.type].icon, 14)}</span><span>${esc(m.title)}</span>${["photo_check", "voice_practice", "app"].includes(m.type) ? `<span class="tt-pw">${icon(m.type === "photo_check" ? "camera" : m.type === "voice_practice" ? "mic" : "code", 12)}</span>` : ""}</button>`).join("")}</div></div>
        <div class="card"><div class="card-head"><h3>${icon("sparkles", 17)} Progress insights</h3><button class="btn sm" id="insBtn">${icon("refresh", 14)} ${ins ? "Update" : "Analyze"}</button></div>
          <div id="insBody">${ins ? renderInsight(ins) : `<p class="small muted">Get a short report on how you're doing, based on everything you've logged.</p>`}</div></div>
      </div>
    </div></div></div>`;
  for (const m of [...routines, ...trackers, ...quick]) mountModule($(`[data-mod="${m.id}"]`, body), s, m, { compact: true, onSave: () => setTimeout(() => route(), 0) });
  $("[data-addtool]", body).onclick = () => addToolDialog(s);
  $$("[data-go]", body).forEach((b) => (b.onclick = () => go(`s-${s.id}-${b.dataset.go}`)));
  const ask = askCoachFor(s.id);
  bindComposer($("#quickAsk"), (text) => ask(text));
  $$("[data-st]", body).forEach((b) => (b.onclick = () => ask(s.starters[b.dataset.st])));
  $("#insBtn").onclick = async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> Analyzing`;
    try { const r = await Core.insights(s.id); if ($("#insBody")) $("#insBody").innerHTML = renderInsight(r); }
    catch (err) { toast(err.message, true); }
    if (btn.isConnected) { btn.disabled = false; btn.innerHTML = `${icon("refresh", 14)} Update`; }
  };
  if (unread.length) setTimeout(() => { Core.markRead(s.id).then(renderSidebar); }, 1500);
}
function renderInsight(r) {
  const sec = (t, list, cls) => (list?.length ? `<div style="margin-top:12px"><div class="xs muted" style="font-weight:500;margin-bottom:4px;${cls}">${t}</div><ul style="margin:0;padding-left:18px" class="small">${list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "");
  return `<p style="font-weight:500">${esc(r.headline)}</p>${sec("WINS", r.wins, "color:var(--ok)")}${sec("WATCH", r.watch, "color:var(--warn)")}${sec("NEXT", r.next, "")}<p class="xs muted" style="margin-top:12px">${fmtDay(r.day)}</p>`;
}

// ----- Coach -----
/** A user's chat text with shared location and attached files shown as chips. */
function userText(t) {
  const chips = [];
  t = String(t || "").replace(/\s*\(My current location:[^)]*\)/g, () => { chips.push(`${icon("mapPin", 13)} Location shared`); return ""; })
    .replace(/\s*Attached file "([^"]*)":\n```[\s\S]*?(```|$)/g, (_, n) => { chips.push(`${icon("paperclip", 13)} ${esc(n)}`); return ""; });
  return `${esc(t.trim())}${chips.length ? `<div class="m-chips">${chips.map((c) => `<span class="badge">${c}</span>`).join("")}</div>` : ""}`;
}
function tabCoach(s, body, convId) {
  const convs = Core.conversations(s.id);
  let c = convId ? Core.conversation(convId) : convs[0] || null;
  if (convId && !c) return go(`s-${s.id}-coach`);
  body.innerHTML = `<div class="chat-wrap">
    <div class="chat-top"><button class="btn sm" id="newChat">${icon("plus", 15)} New chat</button>
      ${convs.length ? `<select class="select" id="convSel" style="width:auto;max-width:260px;height:30px;padding:0 8px;font-size:13px">${convs.map((x) => `<option value="${x.id}" ${c && x.id === c.id ? "selected" : ""}>${esc(x.title)}</option>`).join("")}</select>` : ""}
      ${c && c.messages.length ? `<button class="btn ghost icon sm" id="delChat" aria-label="Delete chat" title="Delete chat">${icon("trash", 15)}</button>` : ""}</div>
    <div class="chat-scroll" id="chatScroll"><div class="thread" id="thread"></div></div>
    <div class="chat-foot"><div class="att-row" id="attRow" hidden></div><div class="composer compact" id="chatComposer">
      <div class="comp-tools"><button class="cbtn" id="attBtn" aria-label="Add photo, file or location" title="Add photo, file or location">${icon("plus", 18)}</button>${Platform.ai.available && Platform.ai.web ? `<button class="cbtn" id="webBtn" aria-pressed="false" aria-label="Search the web for the next answer" title="Search the web for the next answer">${icon("globe", 17)}</button>` : ""}</div>
      <textarea rows="1" placeholder="Message your coach"></textarea>
      <button class="cbtn" id="micBtn" aria-label="Dictate" title="Dictate">${icon("mic", 17)}</button>
      <button class="cbtn" id="voiceBtn" aria-label="Voice mode" title="Voice mode: talk hands-free">${icon("headphones", 17)}</button>
      <button class="send" aria-label="Send">${icon("arrowUp", 16)}</button></div>
      <div class="fine">Your coach sees your plan and logged data. It can make mistakes, so check important health or money advice with a professional.</div></div>
  </div>`;
  const thread = $("#thread"), scroller = $("#chatScroll");
  const drawEmpty = () => {
    thread.innerHTML = `<div class="chat-empty">${tile(s, "xl")}<h2>${esc(s.title)} coach</h2><p class="muted" style="max-width:460px">I know your plan, your goal and everything you log here. Ask me anything about it.</p>
      ${s.starters?.length ? `<div class="chips">${s.starters.map((x, i) => `<button class="chip" data-st="${i}">${esc(x)}</button>`).join("")}</div>` : ""}</div>`;
    $$("[data-st]", thread).forEach((b) => (b.onclick = () => send(s.starters[b.dataset.st])));
  };
  const ACTION_ICONS = { open: "arrowRight", log: "check", add_item: "plus", add_tool: "wand", change: "wand" };
  const actionButtons = (m) => {
    const list = splitActions(m.content).actions.map((a, i) => [Core.resolveAction(s, a), i]).filter(([r]) => r);
    return list.length ? `<div class="acts">${list.map(([r, i]) => { const done = m.done?.includes(i); return `<button class="btn sm act" data-act="${m.id}:${i}" ${done ? "disabled" : ""}>${icon(done ? "check" : ACTION_ICONS[r.action], 14)} ${esc(r.label)}</button>`; }).join("")}</div>` : "";
  };
  async function runActionButton(btn) {
    const [id, i] = btn.dataset.act.split(":").map(Number);
    const msg = Core.conversation(c.id)?.messages.find((x) => x.id === id);
    const cur = Core.solution(s.id), a = msg && splitActions(msg.content).actions[i], r = a && Core.resolveAction(cur, a);
    if (!r) return toast("That tool has changed, so this can't be done any more.", true);
    if (r.action === "open") return go(`s-${s.id}-${r.module.id}`);
    if (r.action === "add_tool") return addToolDialog(cur, r.request);
    if (r.action === "change") return changeDialog(cur, r.request);
    btn.disabled = true;
    try {
      toast(await Core.runAction(s.id, a));
      await Core.markActionDone(c.id, id, i);
      c = Core.conversation(c.id);
      $("svg", btn).outerHTML = icon("check", 14);
    } catch (e) { btn.disabled = false; toast(e.message, true); }
  }
  const msgHtml = (m) => (m.role === "user"
    ? `<div class="m-user">${m.thumbs?.length ? `<div class="m-imgs">${m.thumbs.map((t) => `<img src="${esc(t)}" alt="Attached photo">`).join("")}</div>` : ""}${userText(m.content)}</div>`
    : `<div class="m-ai">${LOGO}<div class="grow" style="min-width:0"><div class="body prose">${md(splitActions(m.content).text)}</div>${m.sources?.length ? sourceChips(m.sources) : ""}${actionButtons(m)}<div class="m-acts"><button class="mini" data-say aria-label="Read aloud" title="Read aloud">${icon("speaker", 14)}</button><button class="mini" data-cp aria-label="Copy" title="Copy">${icon("copy", 14)}</button></div></div></div>`);
  const draw = () => { if (!c || !c.messages.length) return drawEmpty(); thread.innerHTML = c.messages.map(msgHtml).join(""); scroller.scrollTop = scroller.scrollHeight; };
  thread.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]");
    if (act) return runActionButton(act);
    const b = e.target.closest("[data-say],[data-cp]");
    if (!b) return;
    const text = b.closest(".m-ai")?.querySelector(".body")?.innerText || "";
    if (b.matches("[data-cp]")) return copyText(text);
    if (b.classList.contains("on")) { Device.stopSpeaking(); b.classList.remove("on"); return; }
    $$(".mini.on", thread).forEach((x) => x.classList.remove("on"));
    b.classList.add("on");
    Device.speak(text).finally(() => b.classList.remove("on"));
  });
  draw();
  let ctrl = null;
  const composer = $("#chatComposer"), sendBtn = $(".send", composer);
  const setBusy = (busy) => {
    sendBtn.innerHTML = busy ? icon("stop", 14) : icon("arrowUp", 16);
    sendBtn.setAttribute("aria-label", busy ? "Stop" : "Send");
    sendBtn.disabled = false;
  };
  let web = false;
  const webBtn = $("#webBtn");
  const setWeb = (on) => { web = on; if (webBtn) { webBtn.classList.toggle("on", on); webBtn.setAttribute("aria-pressed", String(on)); } };
  if (webBtn) webBtn.onclick = () => { setWeb(!web); $("textarea", composer).focus(); };
  let attach = [];
  const attRow = $("#attRow");
  const drawAtt = () => {
    attRow.hidden = !attach.length;
    attRow.innerHTML = attach.map((a, i) => `<span class="att">${a.thumb ? `<img src="${esc(a.thumb)}" alt="">` : icon(a.kind === "loc" ? "mapPin" : "paperclip", 16)}<span class="xs ell">${esc(a.label)}</span><button class="mini" data-rm="${i}" aria-label="Remove">${icon("x", 12)}</button></span>`).join("");
    $$("[data-rm]", attRow).forEach((b) => (b.onclick = () => { attach.splice(+b.dataset.rm, 1); drawAtt(); upd(); }));
  };
  async function send(text, opts = {}) {
    if (ctrl) return;
    const atts = attach; attach = []; drawAtt();
    const extra = atts.filter((a) => a.text).map((a) => a.text).join("\n\n");
    if (extra) text = `${text || ""}\n\n${extra}`.trim();
    const images = atts.filter((a) => a.full).map((a) => ({ full: a.full, thumb: a.thumb || "" }));
    if (!text && !images.length) return;
    if (!c) { c = await Core.newConversation(s.id); history.replaceState(null, "", `#s-${s.id}-coach-${c.id}`); }
    if (!c.messages.length) thread.innerHTML = "";
    thread.insertAdjacentHTML("beforeend", msgHtml({ role: "user", content: text || "(sent a photo)", thumbs: images.map((x) => x.thumb).filter(Boolean) }));
    thread.insertAdjacentHTML("beforeend", `<div class="m-ai">${LOGO}<div class="body prose" id="live"><div class="typing"><i></i><i></i><i></i></div></div></div>`);
    const live = $("#live"); live.removeAttribute("id");
    scroller.scrollTop = scroller.scrollHeight;
    ctrl = new AbortController();
    setBusy(true);
    let raf = 0, latest = "";
    const useWeb = web;
    if (useWeb) setWeb(false);
    try {
      const reply = await Core.sendMessage(c.id, text, (t) => {
        latest = t;
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; const stick = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80; live.innerHTML = md(splitActions(latest).text); if (stick) scroller.scrollTop = scroller.scrollHeight; });
      }, ctrl.signal, images, { web: useWeb, onSearch: () => { if (!latest) live.innerHTML = `<p class="muted row" style="gap:8px"><span class="spinner"></span> Searching the web…</p>`; } });
      cancelAnimationFrame(raf);
      if (reply === null) { live.closest(".m-ai").remove(); thread.lastElementChild?.remove(); }
      else {
        live.closest(".m-ai").outerHTML = msgHtml(Core.conversation(c.id).messages.at(-1));
        if (opts.voice) await speakThen(splitActions(reply).text);
      }
      c = Core.conversation(c.id);
    } catch (e) {
      live.innerHTML = `<p style="color:var(--danger)">${esc(e.message)}</p>`;
      c = Core.conversation(c.id);
    }
    ctrl = null;
    if (sendBtn.isConnected) { setBusy(false); sendBtn.disabled = !$("textarea", composer).value.trim() && !attach.length; }
    scroller.scrollTop = scroller.scrollHeight;
    const sel = $("#convSel");
    const opt = sel && [...sel.options].find((o) => Number(o.value) === c.id);
    if (opt) opt.textContent = c.title; else renderCoachTopOnly();
  }
  function renderCoachTopOnly() { if (location.hash.includes("-coach")) { const st = scroller.scrollTop; tabCoach(s, body, c.id); $("#chatScroll").scrollTop = st + 1e6; } }
  const ta = bindComposer(composer, (text, el) => { el.value = ""; el.dispatchEvent(new Event("input")); send(text); });
  const upd = () => { if (!ctrl) sendBtn.disabled = !ta.value.trim() && !attach.length; };
  ta.addEventListener("input", upd);
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !ta.value.trim() && attach.length) { e.preventDefault(); send(""); } });
  sendBtn.onclick = () => { if (ctrl) { ctrl.abort(); return; } const v = ta.value.trim(); if (v || attach.length) { ta.value = ""; ta.dispatchEvent(new Event("input")); send(v); } };
  // ---- device powers: dictation, attachments, voice mode ----
  const dict = Device.dictateInto(ta, $("#micBtn"));
  const addImage = async (full, label) => { attach.push({ full, thumb: await Device.thumb(full, 160), label }); drawAtt(); upd(); };
  $("#attBtn").onclick = (e) => {
    e.stopPropagation();
    openMenu(e.currentTarget, [
      ["camera", "Take a photo", async () => { const p = await Device.capturePhoto({ title: "Photo for your coach" }); if (p) addImage(p, "Photo"); }],
      ["image", "Upload photo or file", async () => {
        try {
          const f = await Device.pickFile({ accept: "image/*,.pdf,.txt,.md,.csv,.json" });
          if (!f) return;
          if (f.type.startsWith("image/")) return addImage(f.dataUrl, f.name);
          if (f.type === "application/pdf") { attach.push({ full: f.dataUrl, label: f.name }); drawAtt(); upd(); return; }
          if (f.text) { attach.push({ text: `Attached file "${f.name}":\n\`\`\`\n${f.text.slice(0, 40000)}\n\`\`\``, label: f.name }); drawAtt(); upd(); return; }
          toast("That file type can't be read. Use a photo, PDF or text file.", true);
        } catch (err) { toast(err.message, true); }
      }],
      ["mapPin", "Share my location", async () => {
        try { const p = await Device.location(); attach.push({ kind: "loc", text: `(My current location: latitude ${p.lat}, longitude ${p.lon}, ±${p.accuracy} m. Use it for local advice: climate, time zone, local services and customs.)`, label: "Location" }); drawAtt(); upd(); }
        catch (err) { toast(err.message, true); }
      }],
      ["download", "Export this chat", () => { if (!c?.messages.length) return toast("Nothing to export yet."); Device.download(`${s.title} - ${c.title}.md`, c.messages.map((x) => `**${x.role === "user" ? "You" : "Coach"}:** ${x.role === "user" ? x.content : splitActions(x.content).text}`).join("\n\n"), "text/markdown"); }],
    ]);
  };
  // Voice mode: listen -> send -> read the reply aloud -> listen again, until stopped.
  let voiceOn = false, vrec = null;
  const voiceBtn = $("#voiceBtn");
  const setVoice = (on) => { voiceOn = on; voiceBtn.classList.toggle("rec", on); composer.classList.toggle("voice", on); ta.placeholder = on ? "Voice mode: speak now…" : `Message your ${s.title} coach`; if (!on) { vrec?.stop(); vrec = null; Device.stopSpeaking(); } };
  async function speakThen(reply) { if (!voiceOn) return; await Device.speak(reply); if (voiceOn && voiceBtn.isConnected) voiceListen(); }
  function voiceListen() {
    if (!voiceOn || ctrl) return;
    let said = "";
    vrec = Device.recognize({
      onPartial: (p) => { ta.value = `${said} ${p}`.trim(); ta.dispatchEvent(new Event("input")); },
      onFinal: (f) => { said = `${said} ${f}`.trim(); ta.value = said; ta.dispatchEvent(new Event("input")); clearTimeout(vrec?._t); if (vrec) vrec._t = setTimeout(() => vrec?.stop(), 1400); },
      onEnd: (reason) => {
        vrec = null;
        const text = ta.value.trim();
        if (reason === "not_granted") { toast("Microphone permission was blocked.", true); return setVoice(false); }
        if (!voiceOn) return;
        if (text) { ta.value = ""; ta.dispatchEvent(new Event("input")); send(text, { voice: true }); }
        else setTimeout(() => voiceOn && voiceBtn.isConnected && voiceListen(), 300);
      },
    });
    if (!vrec) { toast("Voice mode needs speech recognition (Chrome, Edge or Safari).", true); setVoice(false); }
  }
  voiceBtn.onclick = () => { if (voiceOn) return setVoice(false); dict.stop(); setVoice(true); toast("Voice mode on: speak, pause, and your coach answers out loud."); voiceListen(); };
  cleanups.push(() => { if (voiceOn) setVoice(false); dict.stop(); Device.stopSpeaking(); });
  cleanups.push(() => { /* let an in-flight reply finish and save in the background */ });
  $("#newChat").onclick = async () => { const n = await Core.newConversation(s.id); go(`s-${s.id}-coach-${n.id}`); };
  const sel = $("#convSel");
  if (sel) sel.onchange = () => go(`s-${s.id}-coach-${sel.value}`);
  const del = $("#delChat");
  if (del) del.onclick = () => confirmDialog("Delete this chat?", "The messages in this chat will be deleted.", "Delete", async () => { await Core.deleteConversation(c.id); go(`s-${s.id}-coach`); });
  if (pendingCoach && c && pendingCoach.convId === c.id) { const t = pendingCoach.text; pendingCoach = null; send(t); }
  else if (matchMedia("(min-width: 821px)").matches) ta.focus();
}

// ----- About / refine -----
function tabAbout(s, body) {
  body.innerHTML = `<div class="scroll"><div class="panel" style="max-width:820px">
    <div class="stack">
      <div class="card"><div class="row" style="align-items:flex-start">${tile(s, "lg")}<div class="grow"><h2>${esc(s.title)}</h2><div class="row wrap" style="margin-top:6px"><span class="badge">${esc(s.category)}</span><span class="badge">${s.source === "library" ? "From the Cluster Library" : "Built for you"}</span>${s.expert ? `<span class="badge accent">${icon("graduation", 12)} Designed as your ${esc(s.expert)}</span>` : ""}<span class="small muted">Since ${fmtDay(s.startDay || s.createdAt.slice(0, 10), { month: "short", day: "numeric", year: "numeric" })}</span></div></div></div>
        <p style="margin-top:14px">${esc(s.summary)}</p>
        ${s.modules.length ? `<div class="small muted" style="margin-top:16px;margin-bottom:8px">Tools in this solution</div><div class="chips">${s.modules.map((m) => `<a class="chip" href="#s-${s.id}-${m.id}">${icon(MODULE_META[m.type].icon, 14)} ${esc(m.title)}</a>`).join("")}<a class="chip" href="#s-${s.id}-coach">${icon("message", 14)} Coach</a></div>` : ""}
      </div>
      <div class="card"><div class="card-head"><h3>${icon("wand", 17)} Refine this solution</h3></div>
        <p class="small muted" style="margin-bottom:10px">Tell me what isn't working or what to add. I'll rebuild it and keep your data for the tools that stay.</p>
        <textarea class="textarea" id="refineText" rows="3" placeholder="e.g. My mornings are too busy, move the routine to evenings. Add a water tracker."></textarea>
        <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn primary" id="refineBtn">${icon("wand", 15)} Rebuild</button></div></div>
      ${s.problem ? `<div class="card"><div class="card-head"><h3>${icon("clipboard", 17)} What you told me</h3></div><p style="white-space:pre-wrap">${esc(s.problem)}</p>
        ${(s.intake || []).length ? `<div class="list" style="margin-top:12px">${s.intake.map((x) => `<div class="list-row"><div class="grow"><div class="small muted">${esc(x.question)}</div><div>${esc(x.answer || "Skipped")}</div></div></div>`).join("")}</div>` : ""}</div>` : ""}
      ${s.research ? `<details class="card"><summary style="cursor:pointer;font-weight:600">Research behind this solution</summary><div class="prose" style="margin-top:12px">${md(s.research)}</div>${s.sources?.length ? `<div class="small muted" style="margin-top:12px">Sources</div>${sourceChips(s.sources)}` : ""}</details>` : ""}
      <details class="card"><summary style="cursor:pointer;font-weight:600">Coach instructions</summary><p class="small muted" style="white-space:pre-wrap;margin-top:12px">${esc(s.coachPrompt)}</p></details>
      <div class="card" style="border-color:color-mix(in srgb, var(--danger) 30%, var(--border))"><div class="row spread wrap"><div><h3>Delete solution</h3><p class="small muted">Removes it with all its data and chats.</p></div><button class="btn danger" id="delSol">${icon("trash", 15)} Delete</button></div></div>
    </div></div></div>`;
  $("#delSol").onclick = () => deleteSolution(s);
  $("#refineBtn").onclick = async (e) => {
    const btn = e.currentTarget, text = $("#refineText").value.trim();
    if (text.length < 3) return toast("Tell me what you'd like to change.", true);
    btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> Rebuilding…`;
    const onProgress = (p) => { if (!btn.isConnected) return; btn.innerHTML = `<span class="spinner"></span> ${p.phase === "code-start" || p.phase === "code" ? `Coding ${esc(p.title)}…` : p.phase === "fix" ? "Fixing a problem…" : p.phase === "test" ? `Testing ${esc(p.title)}…` : p.phase === "stage" ? "Checking the design…" : "Rebuilding…"}`; };
    try { await Core.refine(s.id, text, onProgress); toast("Solution updated."); go(`s-${s.id}`); }
    catch (err) { toast(err.message, true); if (btn.isConnected) { btn.disabled = false; btn.innerHTML = `${icon("wand", 15)} Rebuild`; } }
  };
}

// ---------------- Library ----------------
function viewLibrary() {
  setTop("Cluster Library");
  const q = (sessionStorageGet("libq") || "");
  view().innerHTML = `<div class="scroll"><div class="page wide">
    <div class="page-head"><div><h1>Cluster Library</h1><p class="muted">Ready-made AIs for everyday tasks. Add one and it becomes yours: it knows your profile and keeps your history.</p></div>
      <div class="sb-search" style="width:260px;margin:0">${icon("search", 15)}<input class="input" id="libSearch" placeholder="Search the library"></div></div>
    <div id="libBody"></div></div></div>`;
  const draw = (q) => {
    q = q.toLowerCase();
    const mine = new Set(Core.solutions().map((s) => s.libraryId).filter(Boolean));
    $("#libBody").innerHTML = CLUSTERS.map((cl) => {
      const ais = cl.ais.filter((a) => !q || `${a.name} ${a.tagline} ${cl.name}`.toLowerCase().includes(q));
      if (!ais.length) return "";
      return `<section style="margin-bottom:32px"><div class="row" style="margin-bottom:12px">${tile(cl, "")}<div><h2 style="font-size:16px">${esc(cl.name)}</h2><p class="small muted">${esc(cl.description)}</p></div></div>
        <div class="lib-grid">${ais.map((a) => {
          const full = LIBRARY_INDEX.get(a.id);
          return `<button class="lib-card" data-lib="${a.id}"><div class="row">${tile(a, "")}<div class="name">${esc(a.name)}</div></div><p class="small muted">${esc(a.tagline)}</p>
          <div class="foot">${mine.has(a.id) ? `<span class="badge ok">${icon("check", 12)} Added</span>` : ""}${full.modules.length ? `<span class="badge">${plural(full.modules.length, "tool")}</span>` : `<span class="badge">Chat</span>`}</div></button>`;
        }).join("")}</div></section>`;
    }).join("") || `<div class="empty">${icon("search", 28)}<span>No AIs match "${esc(q)}".</span></div>`;
    $$("[data-lib]").forEach((b) => (b.onclick = () => openLibraryItem(b.dataset.lib)));
  };
  const inp = $("#libSearch");
  inp.value = q;
  inp.oninput = () => { try { sessionStorage.setItem("mia:libq", inp.value); } catch {} draw(inp.value); };
  draw(q);
}
function openLibraryItem(id) {
  const a = LIBRARY_INDEX.get(id);
  const existing = Core.solutions().find((s) => s.libraryId === id);
  const mods = a.modules.map(normalizeModule).filter(Boolean);
  modal({
    title: a.name,
    body: `<div class="row">${tile(a, "lg")}<div><div class="small muted">${esc(a.category)}</div><div>${esc(a.tagline)}</div></div></div>
      ${mods.length ? `<div><div class="label" style="margin-bottom:8px">Includes</div><div class="chips">${mods.map((m) => `<span class="chip" style="cursor:default">${icon(MODULE_META[m.type].icon, 14)} ${esc(m.title)}</span>`).join("")}<span class="chip" style="cursor:default">${icon("message", 14)} Chat</span></div></div>` : ""}
      <div><div class="label" style="margin-bottom:8px">Try asking</div><ul class="small" style="margin:0;padding-left:18px;color:var(--text-2)">${a.starters.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`,
    confirm: existing ? "Open" : "Add to my solutions",
    onConfirm: async () => { const s = existing || (await Core.addFromLibrary(id)); if (!existing) toast(`${a.name} added.`); go(`s-${s.id}`); },
  });
}

// ---------------- Inbox ----------------
function viewInbox() {
  setTop("Inbox");
  const items = Core.inbox();
  const KIND = { coach: ["message", "Coach"], daily: ["clock", "Daily plan"], reminder: ["bell", "Reminder"] };
  view().innerHTML = `<div class="scroll"><div class="page">
    <div class="page-head"><div><h1>Inbox</h1><p class="muted">Messages from your solutions: daily plans, reminders and notes from your coaches.</p></div>${items.some((x) => !x.read) ? `<button class="btn sm" id="readAll">${icon("check", 14)} Mark all read</button>` : ""}</div>
    ${items.length ? `<div class="stack" style="gap:10px">${items.slice(0, 80).map((m) => `<div class="msg-card ${m.read ? "" : "unread"}">
      <div class="from">${tile(m.solution, "sm")}<b>${esc(m.solution.title)}</b><span>· ${KIND[m.kind]?.[1] || "Message"}</span>${m.read ? "" : '<span class="dot-new"></span>'}<span style="margin-left:auto">${timeAgo(m.at)}</span></div>
      <div style="font-weight:600;margin-bottom:4px">${esc(m.title)}</div><div class="prose small">${md(m.body)}</div>
      <div class="row" style="margin-top:10px"><a class="btn sm" href="#s-${m.solution.id}" data-open="${m.solution.id}:${m.id}">Open ${esc(m.solution.title)}</a></div></div>`).join("")}</div>`
      : `<div class="empty">${icon("inbox", 34)}<b style="color:var(--text)">No messages yet</b><span class="small">When you build a solution, its daily plans and reminders arrive here.</span></div>`}
  </div></div>`;
  const ra = $("#readAll");
  if (ra) ra.onclick = async () => { for (const s of Core.solutions()) await Core.markRead(s.id); route(); };
  $$("[data-open]").forEach((a) => a.addEventListener("click", () => { const [sid, mid] = a.dataset.open.split(":").map(Number); Core.markRead(sid, mid); }));
}

// ---------------- Memory (profile + remembered facts) ----------------
function viewMemory() {
  setTop("Memory");
  const p = Core.profile(), facts = Core.facts();
  view().innerHTML = `<div class="scroll"><div class="page">
    <div class="page-head"><div><h1>Memory</h1><p class="muted">What Make It AI knows about you. It uses this to skip questions and personalize every solution and coach.</p></div></div>
    <div class="stack">
      <form class="card form" id="profForm"><div class="card-head" style="margin:0"><h3>${icon("user", 17)} About you</h3></div>
        <div class="field"><label>Name</label><input class="input" name="name" value="${esc(p.name === "there" ? "" : p.name)}" maxlength="80"></div>
        <div class="field"><label>About you</label><textarea class="textarea" name="about" rows="3" placeholder="Age, work, daily schedule, health notes, where you live…">${esc(p.about)}</textarea></div>
        <div class="field"><label>Goals</label><textarea class="textarea" name="goals" rows="2" placeholder="What you want to improve this year">${esc(p.goals)}</textarea></div>
        <div class="field"><label>Preferences and constraints</label><textarea class="textarea" name="preferences" rows="2" placeholder="Vegetarian, bad knee, only 20 minutes a day, budget…">${esc(p.preferences)}</textarea></div>
        <div class="field"><label>Coach tone</label><div class="chips" id="tone">${["friendly", "professional", "motivating", "concise", "playful"].map((t) => `<button type="button" class="chip ${p.tone === t ? "on" : ""}" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join("")}</div></div>
        <div class="row" style="justify-content:flex-end"><button class="btn primary">Save</button></div></form>
      <div class="card"><div class="card-head"><h3>${icon("brain", 17)} Things I remember <span class="muted small" style="font-weight:400">${facts.length}</span></h3></div>
        <p class="small muted" style="margin-bottom:12px">Learned from your answers when building solutions. Remove anything that's wrong or private.</p>
        <form class="row" id="factForm" style="margin-bottom:12px"><input class="input" name="f" placeholder="Add something, e.g. Works night shifts" maxlength="160"><button class="btn">Add</button></form>
        ${facts.length ? `<div class="list">${facts.slice().reverse().map((f) => `<div class="list-row"><div class="grow"><div>${esc(f.text)}</div><div class="xs muted">${f.source ? `From ${esc(f.source)} · ` : ""}${timeAgo(f.createdAt)}</div></div><button class="btn ghost icon sm" data-del="${f.id}" aria-label="Forget">${icon("x", 15)}</button></div>`).join("")}</div>` : `<p class="small muted">Nothing yet.</p>`}
      </div>
    </div></div></div>`;
  let tone = p.tone;
  $$("#tone .chip").forEach((b) => (b.onclick = () => { tone = b.dataset.t; $$("#tone .chip").forEach((x) => x.classList.toggle("on", x === b)); }));
  $("#profForm").onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    await Core.saveProfile({ ...f, tone, onboarded: true });
    toast("Saved. New solutions will use this.");
    renderSidebar();
  };
  $("#factForm").onsubmit = async (e) => { e.preventDefault(); const v = e.target.f.value.trim(); if (!v) return; await Core.addFacts([v], "You"); viewMemory(); };
  $$("[data-del]").forEach((b) => (b.onclick = async () => { await Core.removeFact(Number(b.dataset.del)); viewMemory(); }));
}

// ---------------- Account ----------------
function viewAccount() {
  setTop("Account");
  const p = Core.profile();
  view().innerHTML = `<div class="scroll"><div class="page" style="max-width:720px">
    <div class="page-head"><div><h1>Account</h1></div></div>
    <div class="stack">
      <div class="card"><div class="row"><span class="avatar" style="width:44px;height:44px;font-size:17px">${esc((p.name[0] || "?").toUpperCase())}</span><div class="grow"><div style="font-weight:600">${esc(p.name)}</div>${p.email ? `<div class="small muted">${esc(p.email)}</div>` : ""}</div><a class="btn sm" href="#memory">Edit profile</a></div></div>
      <div class="card"><div class="row spread wrap"><div><h3>Appearance</h3><p class="small muted">Light, dark or match your device.</p></div>
        <div class="seg" id="theme">${[["system", "System"], ["light", "Light"], ["dark", "Dark"]].map(([k, l]) => `<button class="${p.theme === k ? "on" : ""}" data-t="${k}">${l}</button>`).join("")}</div></div></div>
      <div class="card"><div class="row" style="align-items:flex-start">${icon(Platform.ai.available ? "sparkles" : "info", 18)}<div class="grow"><h3>AI</h3><p class="small muted" style="margin-top:4px">${Platform.ai.available ? "Connected to Claude. Questions, solutions, insights and coach replies are generated live." : esc(Platform.demoNote)}</p></div><span class="badge ${Platform.ai.available ? "ok" : "warn"}">${Platform.ai.available ? "Live" : "Sample mode"}</span></div></div>
      <div class="card"><div class="row" style="align-items:flex-start">${icon("layers", 18)}<div class="grow"><h3>Your data</h3><p class="small muted" style="margin-top:4px">${Platform.kind === "server" ? "Stored in your account in this server's database." : Platform.storageMode === "db" ? "Stored privately for your claude.ai account. Other viewers of this page can't see it." : "Stored in this browser only."} ${Core.solutions().length} solutions, ${Core.facts().length} memories.</p></div></div></div>
      <div class="card"><div class="row spread wrap"><div><h3>Erase everything</h3><p class="small muted">Delete all solutions, logs, chats and memory${Platform.kind === "server" ? " and your account" : ""}.</p></div><button class="btn danger" id="wipe">${Platform.kind === "server" ? "Delete account" : "Erase all data"}</button></div></div>
      ${Platform.canLogout ? `<button class="btn" id="logout" style="align-self:flex-start">${icon("logout", 16)} Sign out</button>` : ""}
    </div></div></div>`;
  $$("#theme button").forEach((b) => (b.onclick = async () => { await Core.saveProfile({ theme: b.dataset.t }); applyTheme(b.dataset.t); viewAccount(); }));
  $("#wipe").onclick = () => confirmDialog(Platform.kind === "server" ? "Delete your account?" : "Erase all data?", "Everything in Make It AI will be permanently deleted.", "Delete everything", async () => {
    if (Platform.kind === "server") { await Platform.deleteAccount(); location.hash = ""; location.reload(); return; }
    await Core.wipe(); moduleState.clear(); toast("All data erased."); go("home");
  });
  const lo = $("#logout");
  if (lo) lo.onclick = async () => { await Platform.logout(); location.hash = ""; location.reload(); };
}

boot();
