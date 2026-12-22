// UI helpers + the working tools ("modules") a solution is made of.
// Each module is { render(ctx) -> html, bind(root, ctx) }. ctx: { s, m, d, today, save(d), rerender(),
// askCoach(text), onCleanup(fn), state (per-module object that survives re-renders), compact }.

// ---------------- UI helpers ----------------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tile = (s, size = "") => `<span class="tile ${size} tint-${esc(s.color || "blue")}">${icon(s.icon || "sparkles", size === "sm" ? 13 : size === "lg" ? 24 : size === "xl" ? 30 : 18)}</span>`;
const fmtDay = (k, opts = { month: "short", day: "numeric" }) => (k ? parseDay(k).toLocaleDateString(undefined, opts) : "");
const fmtNum = (v) => (typeof v === "number" ? (Number.isInteger(v) ? String(v) : v.toFixed(1)) : String(v ?? ""));
const plural = (n, w) => `${n} ${n === 1 ? w : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`}`;

function timeAgo(iso) {
  if (!iso) return "";
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

/** Small, safe Markdown renderer (input is escaped first). */
function md(src) {
  const blocks = [];
  const text = esc(src).replace(/```(\w*)\n?([\s\S]*?)(```|$)/g, (_, lang, code) => {
    blocks.push(`<pre><code>${code.replace(/\n$/, "")}</code></pre>`);
    return `\u0000${blocks.length - 1}\u0000`;
  });
  const inline = (s) => s
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, "$1<em>$2</em>")
    .replace(/(^|\W)_([^_\n]+)_(?!\w)/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  const lines = text.split("\n");
  let html = "", list = null, para = [];
  const flushPara = () => { if (para.length) { html += `<p>${inline(para.join("<br>"))}</p>`; para = []; } };
  const flushList = () => { if (list) { html += `</${list}>`; list = null; } };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let m;
    if (/^\u0000\d+\u0000$/.test(line.trim())) { flushPara(); flushList(); html += line.trim(); continue; }
    if ((m = line.match(/^(#{1,4})\s+(.*)/))) { flushPara(); flushList(); const n = Math.min(m[1].length + 1, 4); html += `<h${n}>${inline(m[2])}</h${n}>`; continue; }
    if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1] || "")) {
      flushPara(); flushList();
      const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim()));
      html += `<table><thead><tr>${cells(line).map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>`;
      i += 2;
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { html += `<tr>${cells(lines[i]).map((c) => `<td>${c}</td>`).join("")}</tr>`; i++; }
      i--;
      html += "</tbody></table>";
      continue;
    }
    if ((m = line.match(/^\s*[-*•]\s+(.*)/))) { flushPara(); if (list !== "ul") { flushList(); html += "<ul>"; list = "ul"; } html += `<li>${inline(m[1])}</li>`; continue; }
    if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) { flushPara(); if (list !== "ol") { flushList(); html += "<ol>"; list = "ol"; } html += `<li>${inline(m[1])}</li>`; continue; }
    if (/^\s*(---|\*\*\*)\s*$/.test(line)) { flushPara(); flushList(); html += "<hr>"; continue; }
    if (!line.trim()) { flushPara(); flushList(); continue; }
    flushList();
    para.push(line);
  }
  flushPara(); flushList();
  return html.replace(/\u0000(\d+)\u0000/g, (_, n) => blocks[n]);
}

function toast(msg, err = false) {
  const t = document.createElement("div");
  t.className = `toast${err ? " err" : ""}`;
  t.textContent = msg;
  $("#toasts").append(t);
  setTimeout(() => t.remove(), err ? 5000 : 2600);
}

/** Modal dialog. onConfirm(form) may throw to show an error; return false to keep open. */
function modal({ title, body = "", confirm = "Save", danger = false, onConfirm, cancel = "Cancel" }) {
  const bg = document.createElement("div");
  bg.className = "modal-bg";
  bg.innerHTML = `<form class="modal" role="dialog" aria-modal="true"><h2>${esc(title)}</h2><div class="stack">${body}</div><div class="err"></div>
    <div class="actions">${cancel ? `<button type="button" class="btn ghost" data-x>${esc(cancel)}</button>` : ""}<button class="btn ${danger ? "accent" : "primary"}" ${danger ? 'style="background:var(--danger);border-color:var(--danger)"' : ""}>${esc(confirm)}</button></div></form>`;
  const close = () => { bg.remove(); document.removeEventListener("keydown", onKey); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest("[data-x]")) close(); });
  const form = $("form", bg);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("button:not([data-x])", form);
    btn.disabled = true;
    try {
      const r = onConfirm ? await onConfirm(form) : true;
      if (r !== false) close();
    } catch (err) { $(".err", form).textContent = err.message; }
    btn.disabled = false;
  });
  document.body.append(bg);
  setTimeout(() => $("input, textarea, select", form)?.focus(), 30);
  return close;
}
const confirmDialog = (title, body, confirm, onConfirm) => modal({ title, body: `<p class="muted">${esc(body)}</p>`, confirm, danger: true, onConfirm });

/** Line chart for a tracker metric. */
function lineChart(series, { min, max, goal, yesno } = {}) {
  const W = 560, H = 160, L = 34, R = 10, T = 10, B = 22;
  if (!series.length) return `<div class="empty" style="padding:24px">${icon("chart", 28)}<span class="small">No entries yet. Log your first one above.</span></div>`;
  const vals = series.map((p) => p.v);
  let lo = Math.min(...vals, goal ?? Infinity), hi = Math.max(...vals, goal ?? -Infinity);
  if (yesno) { lo = 0; hi = 1; }
  if (min !== undefined && min !== null && lo >= min && (hi - lo) / ((max - min) || 1) > .4) { lo = min; hi = Math.max(hi, max); }
  if (hi === lo) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * .1; lo -= yesno ? 0 : pad; hi += yesno ? 0 : pad;
  const x = (i) => L + (series.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (series.length - 1));
  const y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const pts = series.map((p, i) => [x(i), y(p.v)]);
  const path = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const area = `${path} L${pts[pts.length - 1][0].toFixed(1)} ${H - B} L${pts[0][0].toFixed(1)} ${H - B}Z`;
  const ticks = yesno ? [0, 1] : [lo + pad, (lo + hi) / 2, hi - pad];
  const labelIdx = series.length <= 6 ? series.map((_, i) => i) : [0, Math.floor((series.length - 1) / 2), series.length - 1];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Chart of ${series.length} entries">
    ${ticks.map((t) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${yesno ? (t ? "yes" : "no") : fmtNum(Math.round(t * 10) / 10)}</text>`).join("")}
    ${goal !== null && goal !== undefined && !yesno ? `<line class="goal" x1="${L}" x2="${W - R}" y1="${y(goal)}" y2="${y(goal)}"/><text x="${W - R}" y="${y(goal) - 5}" text-anchor="end">goal ${fmtNum(goal)}</text>` : ""}
    ${series.length > 1 ? `<path class="area" d="${area}"/><path class="line" d="${path}"/>` : ""}
    ${pts.map((p, i) => `<circle class="pt" cx="${p[0]}" cy="${p[1]}" r="${series.length > 30 ? 2 : 3.5}"><title>${fmtDay(series[i].day)}: ${fmtNum(series[i].v)}</title></circle>`).join("")}
    ${labelIdx.map((i) => `<text x="${x(i)}" y="${H - 5}" text-anchor="middle">${fmtDay(series[i].day)}</text>`).join("")}
  </svg>`;
}

let audioCtx = null;
function beep(freq = 880, ms = 160) {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = freq; o.type = "sine";
    g.gain.setValueAtTime(.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(.2, audioCtx.currentTime + .02);
    g.gain.exponentialRampToValueAtTime(.0001, audioCtx.currentTime + ms / 1000);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + ms / 1000 + .05);
  } catch {}
}
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const daysText = (days) => (days.length === 7 ? "Every day" : days.join() === "1,2,3,4,5" ? "Weekdays" : days.join() === "0,6" ? "Weekends" : days.map((d) => DOW[d]).join(", "));
const fmtSecs = (s) => `${Math.floor(s / 60)}:${pad2(s % 60)}`;

// ---------------- Modules ----------------
const Modules = {};

// ----- Daily routine -----
Modules.routine = {
  render({ m, d, today, compact }) {
    const done = new Set(d.routine[m.id]?.[today] || []);
    const idx = Core.routineItemsFor(m, today);
    const doneToday = idx.filter((i) => done.has(i)).length;
    const later = m.config.items.map((it, i) => ({ it, i })).filter(({ i }) => !idx.includes(i));
    const streak = Core.routineStreak(m, d);
    const heat = [...Array(14)].map((_, i) => {
      const k = addDays(today, i - 13), p = Core.routineDayPct(m, d, k);
      return `<i class="${p === null ? "rest" : p >= 1 ? "p3" : p >= .5 ? "p2" : p > 0 ? "p1" : ""}" title="${fmtDay(k)}: ${p === null ? "rest day" : `${Math.round(p * 100)}%`}"></i>`;
    }).join("");
    return `<div class="card">
      <div class="card-head"><h3>${icon("listChecks", 17)} ${esc(m.title)}</h3><span class="badge ${idx.length && doneToday === idx.length ? "ok" : ""}">${idx.length ? `${doneToday}/${idx.length} today` : "Rest day"}</span></div>
      <div>${idx.map((i) => { const it = m.config.items[i]; return `<div class="check ${done.has(i) ? "done" : ""}" role="checkbox" aria-checked="${done.has(i)}" tabindex="0" data-i="${i}">
        <span class="box">${icon("check", 14)}</span><div><div class="lbl">${esc(it.label)}</div>${it.detail && !compact ? `<div class="det">${esc(it.detail)}</div>` : ""}</div>${it.time ? `<span class="time">${esc(it.time)}</span>` : ""}</div>`; }).join("")}
      ${!idx.length ? `<p class="small muted">Nothing scheduled today. Enjoy the rest.</p>` : ""}</div>
      ${later.length && !compact ? `<div class="small muted" style="margin-top:12px">Other days: ${later.map(({ it }) => `${esc(it.label)} (${daysText(it.days)})`).join(" · ")}</div>` : ""}
      ${compact ? "" : `<div class="row spread wrap" style="margin-top:14px"><div class="row small muted">${icon("flame", 15)} ${streak ? `${plural(streak, "day")} streak` : "Complete every item to start a streak"}</div><div class="heat" aria-label="Last 14 days">${heat}</div></div>`}
    </div>`;
  },
  bind(root, { m, d, today, save }) {
    const toggle = (el) => {
      const i = Number(el.dataset.i);
      const list = new Set(((d.routine[m.id] ||= {})[today] ||= []));
      list.has(i) ? list.delete(i) : list.add(i);
      d.routine[m.id][today] = [...list].sort();
      if (Core.routineItemsFor(m, today).every((k) => list.has(k))) toast("Routine complete for today. Nice work!");
      save(d);
    };
    $$(".check", root).forEach((el) => {
      el.onclick = () => toggle(el);
      el.onkeydown = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(el); } };
    });
  },
};

// ----- Tracker -----
function metricInput(mt, i, value) {
  if (mt.type === "scale") return `<div class="scale-pick" data-metric="${i}">${[...Array(10)].map((_, k) => `<button type="button" class="${value === k + 1 ? "on" : ""}" data-v="${k + 1}">${k + 1}</button>`).join("")}</div>`;
  if (mt.type === "yesno") return `<div class="seg" data-metric="${i}"><button type="button" class="${value === 1 ? "on" : ""}" data-v="1">Yes</button><button type="button" class="${value === 0 ? "on" : ""}" data-v="0">No</button></div>`;
  return `<input class="input mono" type="number" step="any" inputmode="decimal" name="m${i}" placeholder="${esc(mt.goal !== null ? `goal ${fmtNum(mt.goal)}` : `${mt.min}–${mt.max}`)}" value="${value ?? ""}">`;
}
Modules.tracker = {
  render({ m, d, today, compact, state }) {
    const c = m.config;
    state.day ||= today;
    const entry = (d.logs[m.id] || []).find((e) => e.day === state.day);
    const form = `<form class="log-form" data-log>
      ${c.metrics.map((mt, i) => `<div class="field"><label>${esc(mt.label)}${mt.unit ? ` <span class="muted">(${esc(mt.unit)})</span>` : ""}</label>${metricInput(mt, i, entry?.values?.[i])}</div>`).join("")}
      ${compact ? "" : `<div class="field"><label>Date</label><input class="input" type="date" name="day" value="${state.day}" max="${today}"></div>`}
      <div><button class="btn primary" style="width:100%">${entry ? "Update" : "Log"} ${state.day === today ? "today" : fmtDay(state.day)}</button></div>
    </form>`;
    if (compact) return `<div class="card"><div class="card-head"><h3>${icon("chart", 17)} ${esc(m.title)}</h3>${entry ? `<span class="badge ok">${icon("check", 12)} Logged</span>` : ""}</div>${form}</div>`;
    const metrics = c.metrics.map((mt, i) => {
      const ser = Core.trackerSeries(m, d, i).slice(-30);
      const last = ser[ser.length - 1], prev = ser[ser.length - 2];
      let delta = "";
      if (last && prev && mt.type !== "yesno") {
        const diff = last.v - prev.v;
        const good = diff === 0 ? "flat" : (diff > 0) === (mt.better === "higher") ? "good" : "bad";
        delta = `<span class="delta ${good}">${diff > 0 ? "+" : ""}${fmtNum(Math.round(diff * 10) / 10)}</span>`;
      }
      const yesRate = mt.type === "yesno" && ser.length ? Math.round((ser.filter((p) => p.v).length / ser.length) * 100) : null;
      return `<div class="metric tint-${esc(m._color)}">
        <div class="top"><span class="small muted">${esc(mt.label)}</span>${delta}</div>
        <div class="val">${last ? (mt.type === "yesno" ? `${yesRate}%<small>yes</small>` : `${fmtNum(last.v)}<small>${esc(mt.unit || (mt.type === "scale" ? "/10" : ""))}</small>`) : "—"}</div>
        ${mt.goal !== null && mt.type !== "yesno" ? `<div class="xs muted">Goal ${fmtNum(mt.goal)} ${esc(mt.unit)} · ${mt.better} is better</div>` : ""}
        ${lineChart(ser, { min: mt.min, max: mt.max, goal: mt.goal, yesno: mt.type === "yesno" })}
      </div>`;
    }).join("");
    const hist = (d.logs[m.id] || []).slice().sort((a, b) => b.day.localeCompare(a.day)).slice(0, 14);
    return `<div class="stack">
      <div class="card"><div class="card-head"><h3>${icon("plus", 17)} Log ${c.frequency === "weekly" ? "this week" : "an entry"}</h3></div>${form}</div>
      <div class="grid2">${metrics}</div>
      ${hist.length ? `<div class="card"><div class="card-head"><h3>History</h3><span class="muted small">${plural((d.logs[m.id] || []).length, "entry")}</span></div><div class="table-wrap"><table class="table">
        <thead><tr><th>Date</th>${c.metrics.map((mt) => `<th>${esc(mt.label)}</th>`).join("")}<th></th></tr></thead>
        <tbody>${hist.map((e) => `<tr><td>${fmtDay(e.day, { weekday: "short", month: "short", day: "numeric" })}</td>${c.metrics.map((mt, i) => `<td>${e.values[i] === undefined || e.values[i] === null ? "–" : mt.type === "yesno" ? (e.values[i] ? "yes" : "no") : fmtNum(e.values[i])}</td>`).join("")}<td style="text-align:right"><button class="btn ghost icon sm" data-del="${e.day}" aria-label="Delete entry">${icon("trash", 15)}</button></td></tr>`).join("")}</tbody>
      </table></div></div>` : ""}
    </div>`;
  },
  bind(root, { m, d, today, save, state, rerender }) {
    const picks = {};
    $$("[data-metric]", root).forEach((g) => {
      const i = Number(g.dataset.metric);
      const on = $(".on", g); if (on) picks[i] = Number(on.dataset.v);
      $$("button", g).forEach((b) => (b.onclick = () => { $$("button", g).forEach((x) => x.classList.remove("on")); b.classList.add("on"); picks[i] = Number(b.dataset.v); }));
    });
    const form = $("[data-log]", root);
    const dayInput = $('[name="day"]', form);
    if (dayInput) dayInput.onchange = () => { if (dayInput.value && dayInput.value <= today) { state.day = dayInput.value; rerender(); } };
    form.onsubmit = (e) => {
      e.preventDefault();
      const values = {};
      m.config.metrics.forEach((mt, i) => {
        if (mt.type === "number") { const v = num($(`[name="m${i}"]`, form).value); if (v !== null) values[i] = v; }
        else if (picks[i] !== undefined) values[i] = picks[i];
      });
      if (!Object.keys(values).length) return toast("Enter at least one value.", true);
      const logs = (d.logs[m.id] ||= []);
      const day = state.day || today;
      const ex = logs.find((x) => x.day === day);
      if (ex) Object.assign(ex.values, values); else logs.push({ day, values });
      if (logs.length > 400) logs.splice(0, logs.length - 400);
      toast("Saved.");
      save(d);
    };
    $$("[data-del]", root).forEach((b) => (b.onclick = () => {
      d.logs[m.id] = (d.logs[m.id] || []).filter((x) => x.day !== b.dataset.del);
      save(d);
    }));
  },
};

// ----- Check-up (scored questionnaire) -----
function bandFor(c, score) { return c.bands.find((b) => score >= b.min && score <= b.max) || (score < c.bands[0].min ? c.bands[0] : c.bands[c.bands.length - 1]); }
Modules.checkup = {
  render({ m, d, today, state }) {
    const c = m.config;
    const hist = d.checkups[m.id] || [];
    if (state.q !== undefined) {
      const q = c.questions[state.q];
      return `<div class="card" style="max-width:640px">
        <div class="row spread small muted" style="margin-bottom:8px"><span>Question ${state.q + 1} of ${c.questions.length}</span><button class="btn ghost sm" data-quit>Cancel</button></div>
        <div class="progress" style="margin-bottom:20px"><i style="width:${(state.q / c.questions.length) * 100}%"></i></div>
        <h2 style="margin-bottom:16px">${esc(q.text)}</h2>
        <div class="quiz-opt">${q.options.map((o, i) => `<button data-opt="${i}">${esc(o.label)}</button>`).join("")}</div>
        ${state.q > 0 ? `<button class="btn ghost sm" style="margin-top:14px" data-back>${icon("arrowLeft", 15)} Back</button>` : ""}
      </div>`;
    }
    const last = hist[hist.length - 1], prev = hist[hist.length - 2];
    const due = !last || daysBetween(last.day, today) >= c.retakeDays;
    const pct = (sc) => Math.round(((sc - c.minScore) / ((c.maxScore - c.minScore) || 1)) * 100);
    return `<div class="stack">
      ${last ? `<div class="card"><div class="row spread wrap" style="align-items:flex-start">
          <div><div class="small muted">Latest result · ${fmtDay(last.day)}</div><div class="row" style="margin-top:8px;align-items:baseline"><span class="score-big">${fmtNum(last.score)}</span><span class="muted mono">/ ${fmtNum(c.maxScore)}</span></div>
          <div class="row" style="margin-top:10px"><span class="badge accent">${esc(last.band)}</span>${prev ? `<span class="small muted">${last.score === prev.score ? "Same as last time" : `${last.score > prev.score ? "Up" : "Down"} ${fmtNum(Math.abs(last.score - prev.score))} from ${fmtDay(prev.day)}`}</span>` : ""}</div></div>
          <button class="btn ${due ? "primary" : ""}" data-start>${icon("refresh", 16)} ${due ? "Retake now" : "Retake"}</button></div>
          ${last.advice ? `<p style="margin-top:14px">${esc(last.advice)}</p>` : ""}
          ${!due ? `<p class="small muted" style="margin-top:10px">Next check-up due ${fmtDay(addDays(last.day, c.retakeDays))}.</p>` : ""}
        </div>` : `<div class="card"><h2>${esc(m.title)}</h2><p class="muted" style="margin:8px 0 16px">${esc(c.intro || "Answer a few quick questions to measure where you are. Retake it to see how things change.")}</p>
          <div class="row"><button class="btn primary" data-start>${icon("play", 16)} Start · ${plural(c.questions.length, "question")}</button></div></div>`}
      ${hist.length > 1 ? `<div class="card"><div class="card-head"><h3>Progress</h3></div>${lineChart(hist.map((h) => ({ day: h.day, v: h.score })), { min: c.minScore, max: c.maxScore })}</div>` : ""}
      ${hist.length ? `<div class="card"><div class="card-head"><h3>History</h3></div><div class="list" style="border:0">${hist.slice().reverse().slice(0, 10).map((h) => `<div class="list-row"><div class="grow"><b class="mono">${fmtNum(h.score)}</b> <span class="muted small">· ${esc(h.band)}</span></div><div class="mini-bar"><i style="width:${pct(h.score)}%"></i></div><span class="small muted" style="width:70px;text-align:right">${fmtDay(h.day)}</span></div>`).join("")}</div></div>` : ""}
    </div>`;
  },
  bind(root, { m, d, today, save, state, rerender }) {
    const c = m.config;
    const start = $("[data-start]", root);
    if (start) start.onclick = () => { state.q = 0; state.answers = []; rerender(); };
    const quit = $("[data-quit]", root);
    if (quit) quit.onclick = () => { delete state.q; rerender(); };
    const back = $("[data-back]", root);
    if (back) back.onclick = () => { state.q--; state.answers.pop(); rerender(); };
    $$("[data-opt]", root).forEach((b) => (b.onclick = () => {
      state.answers.push(Number(b.dataset.opt));
      if (state.q + 1 < c.questions.length) { state.q++; rerender(); return; }
      const score = state.answers.reduce((s, a, i) => s + c.questions[i].options[a].score, 0);
      const band = bandFor(c, score);
      (d.checkups[m.id] ||= []).push({ day: today, at: nowIso(), score, band: band.label, advice: band.advice, answers: state.answers });
      delete state.q;
      save(d);
    }));
  },
};

// ----- Vision test -----
const ACUITY_LINES = [200, 100, 70, 50, 40, 30, 25, 20, 15];
const DIRS = { right: 0, down: 90, left: 180, up: 270 };
const E_SVG = (px, rot) => `<svg class="vt-e" width="${px}" height="${px}" viewBox="0 0 5 5" shape-rendering="crispEdges" style="transform:rotate(${rot}deg)"><path d="M0 0h5v1H1v1h4v1H1v1h4v1H0z" fill="#000"/></svg>`;
const NEAR_SIZES = [24, 18, 14, 12, 10, 8, 6, 5];
const NEAR_TEXT = "The quick brown fox jumps over the lazy dog while the sun sets.";
function acuityNote(denom) {
  if (!denom) return "Couldn't read the largest line";
  if (denom <= 20) return "Normal distance vision";
  if (denom <= 40) return "Mildly reduced";
  if (denom <= 70) return "Moderately reduced";
  return "Significantly reduced";
}
Modules.vision_test = {
  render(ctx) {
    const { d, m, state } = ctx;
    const hist = d.vision[m.id] || [];
    const st = state.step || "home";
    const cal = d.visionCal || 3.78;
    if (st === "home") {
      const last = hist[hist.length - 1], prev = hist[hist.length - 2];
      const eye = (r, p, side) => `<div class="card flat"><div class="small muted">${side} eye</div><div class="v">${r?.snellen || "—"}</div><div class="small">${esc(acuityNote(r?.denom))}${r?.limit ? " (screen limit)" : ""}</div>
        ${p?.denom && r?.denom ? `<div class="xs muted" style="margin-top:4px">${r.denom < p.denom ? "Better than" : r.denom > p.denom ? "Worse than" : "Same as"} last test (${p.snellen})</div>` : ""}</div>`;
      return `<div class="stack">
        <div class="card"><div class="row spread wrap" style="align-items:flex-start">
          <div style="max-width:520px"><h2>${last ? "Your latest eye test" : "Check your eyesight"}</h2><p class="muted" style="margin-top:6px">A screen-based check: visual acuity for each eye (tumbling E chart), an astigmatism dial, an Amsler grid and a near-reading test. About 5 minutes. You'll need a bank card or any ID card to calibrate your screen.</p></div>
          <button class="btn primary lg" data-go="setup">${icon("eye", 18)} ${last ? "Take the test again" : "Start eye test"}</button></div>
          ${last ? `<div class="eye-res" style="margin-top:18px">${eye(last.right, prev?.right, "Right")}${eye(last.left, prev?.left, "Left")}</div>
            <div class="row wrap small" style="margin-top:12px;gap:16px"><span>${icon("info", 14)}</span><span>Astigmatism dial: <b>${esc(last.astig || "–")}</b></span><span>Amsler grid: <b>${esc(last.amsler || "–")}</b></span><span>Near vision: <b>${esc(last.near || "–")}</b></span><span class="muted">${fmtDay(last.day)} · ${last.glasses ? "with glasses" : "without glasses"} · ${last.distance / 100} m</span></div>
            <div class="row wrap" style="margin-top:14px"><button class="btn sm" data-ask>${icon("message", 15)} Discuss results with coach</button></div>` : ""}
        </div>
        ${hist.length ? `<div class="card"><div class="card-head"><h3>History</h3></div><div class="table-wrap"><table class="table"><thead><tr><th>Date</th><th>Right</th><th>Left</th><th>Glasses</th><th>Astig.</th><th>Amsler</th><th>Near</th></tr></thead>
          <tbody>${hist.slice().reverse().map((h) => `<tr><td>${fmtDay(h.day)}</td><td>${h.right?.snellen || "–"}</td><td>${h.left?.snellen || "–"}</td><td>${h.glasses ? "on" : "off"}</td><td>${esc(h.astig || "–")}</td><td>${esc(h.amsler || "–")}</td><td>${esc(h.near || "–")}</td></tr>`).join("")}</tbody></table></div></div>` : ""}
        <p class="xs muted">This is a screening tool, not a diagnosis. Results depend on your screen, lighting and distance. See an optometrist for a full eye exam and prescription, and see one promptly if you notice sudden changes, distortion, flashes or pain.</p>
      </div>`;
    }
    const shell = (title, sub, inner, stepN) => `<div class="card" style="max-width:720px">
      <div class="row spread small muted" style="margin-bottom:8px"><span>Step ${stepN} of 6</span><button class="btn ghost sm" data-go="home">Exit test</button></div>
      <div class="progress" style="margin-bottom:18px"><i style="width:${(stepN / 6) * 100}%"></i></div>
      <h2>${title}</h2>${sub ? `<p class="muted" style="margin:6px 0 16px">${sub}</p>` : ""}${inner}</div>`;
    if (st === "setup") {
      const w = Math.round(85.6 * cal);
      return shell("Set up your screen", "Hold a bank card (or any ID card) against the screen and drag the slider until the box is exactly the card's width.",
        `<div style="overflow:hidden"><div class="vt-card-box" id="vtBox" style="width:${w}px;height:${Math.round(53.98 * cal)}px">Card width</div></div>
        <input type="range" id="vtCal" min="150" max="700" value="${w}" style="width:100%;margin:16px 0 20px">
        <div class="grid2"><div class="field"><label>Glasses or contacts</label><div class="seg" id="vtGlasses"><button class="${state.glasses ? "" : "on"}" data-v="0">Not wearing</button><button class="${state.glasses ? "on" : ""}" data-v="1">Wearing them</button></div></div>
        <div class="field"><label>Distance from screen</label><div class="seg" id="vtDist">${[100, 200, 300].map((x) => `<button class="${(state.distance || 200) === x ? "on" : ""}" data-v="${x}">${x / 100} m</button>`).join("")}</div></div></div>
        <p class="small muted" style="margin-top:12px">Sit or stand at the distance you pick, measured from your eyes to the screen. 2 m is a good choice: use a wireless keyboard's arrow keys, or have someone press the arrow you call out.</p>
        <div class="row" style="margin-top:18px;justify-content:flex-end"><button class="btn primary" data-go="right">Continue ${icon("arrowRight", 16)}</button></div>`, 1);
    }
    if (st === "right" || st === "left") {
      const a = state.acuity;
      const denom = ACUITY_LINES[a.line];
      const dist = (state.distance || 200) * 10;
      const px = Math.round(dist * Math.tan(0.0014544 * (denom / 20)) * cal);
      const other = st === "right" ? "left" : "right";
      return shell(`${st === "right" ? "Right" : "Left"} eye`, `Cover your <b>${other}</b> eye with your palm. Which way are the arms of the E pointing? Guess if you're unsure.`,
        `<div class="vt-stage"><div style="display:grid;place-items:center;gap:16px">${E_SVG(px, a.rot)}<span class="xs muted">Line 20/${denom} · ${a.trial + 1} of 3</span></div></div>
        <div style="margin-top:18px" class="vt-arrows">
          <span></span><button data-dir="up" aria-label="Up">${icon("arrowUp", 22)}</button><span></span>
          <button data-dir="left" aria-label="Left">${icon("arrowLeft", 22)}</button><button data-dir="none" class="xs" aria-label="Can't see">Can't<br>see</button><button data-dir="right" aria-label="Right">${icon("arrowRight", 22)}</button>
          <span></span><button data-dir="down" aria-label="Down"><span style="transform:rotate(180deg)">${icon("arrowUp", 22)}</span></button><span></span>
        </div><p class="xs muted" style="text-align:center;margin-top:10px">Keyboard: arrow keys · Space if you can't see it</p>`, st === "right" ? 2 : 3);
    }
    if (st === "astig") {
      const lines = [...Array(12)].map((_, i) => { const r = (i * 15 * Math.PI) / 180; return `<line x1="${100 - 90 * Math.cos(r)}" y1="${100 - 90 * Math.sin(r)}" x2="${100 + 90 * Math.cos(r)}" y2="${100 + 90 * Math.sin(r)}" stroke="#000" stroke-width="2.2"/>`; }).join("");
      return shell("Astigmatism dial", "With both eyes open (and glasses as before), look at the centre of the dial. Do all the lines look equally dark and sharp?",
        `<div class="vt-stage"><svg width="260" height="260" viewBox="0 0 200 200" style="max-width:100%">${lines}<circle cx="100" cy="100" r="5" fill="#000"/></svg></div>
        <div class="row wrap" style="margin-top:18px;justify-content:center"><button class="btn" data-ans="No difference">All look the same</button><button class="btn" data-ans="Some lines darker">Some lines look darker or sharper</button></div>`, 4);
    }
    if (st === "amsler") {
      const g = [...Array(21)].map((_, i) => `<line x1="${i * 10}" y1="0" x2="${i * 10}" y2="200" stroke="#000" stroke-width=".7"/><line x1="0" y1="${i * 10}" x2="200" y2="${i * 10}" stroke="#000" stroke-width=".7"/>`).join("");
      return shell("Amsler grid", "Cover one eye and stare at the centre dot, then switch eyes. Are any lines wavy, bent, blurry or missing?",
        `<div class="vt-stage"><svg width="260" height="260" viewBox="-2 -2 204 204" style="max-width:100%">${g}<circle cx="100" cy="100" r="3.5" fill="#000"/></svg></div>
        <div class="row wrap" style="margin-top:18px;justify-content:center"><button class="btn" data-ans="Normal">All straight and complete</button><button class="btn" data-ans="Distortion seen">Some lines are wavy or missing</button></div>`, 5);
    }
    if (st === "near") {
      return shell("Near vision", "Hold your device or sit about 40 cm (16 in) away, with reading glasses if you use them. Tap the <b>smallest</b> line you can read comfortably.",
        `<div class="vt-stage" style="place-items:stretch"><div class="vt-near">${NEAR_SIZES.map((n) => `<p data-near="N${n}" style="font-size:${(n * 0.3528 * cal).toFixed(1)}px;line-height:1.3"><span class="xs" style="color:#777;font-family:var(--mono);margin-right:8px">N${n}</span>${NEAR_TEXT}</p>`).join("")}</div></div>
        <div class="row" style="margin-top:14px;justify-content:center"><button class="btn ghost" data-near="Couldn't read N24">I can't read any of them</button></div>`, 6);
    }
    if (st === "result") {
      const r = hist[hist.length - 1];
      const flags = [];
      if (r.amsler === "Distortion seen") flags.push("Distortion on the Amsler grid can be a sign of a retina problem. Book an eye exam soon, and go urgently if it appeared suddenly.");
      if (r.astig === "Some lines darker") flags.push("Uneven lines on the dial suggest possible astigmatism. An optometrist can measure and correct it.");
      if ((r.right?.denom || 999) > 40 || (r.left?.denom || 999) > 40) flags.push(`Your distance vision ${r.glasses ? "with your current glasses " : ""}tested below 20/40 in at least one eye. ${r.glasses ? "Your prescription may need updating." : "That's below the usual driving standard without correction."}`);
      if (r.right?.denom && r.left?.denom && Math.abs(ACUITY_LINES.indexOf(r.right.denom) - ACUITY_LINES.indexOf(r.left.denom)) >= 2) flags.push("Your eyes tested quite differently from each other. Mention this at your next eye exam.");
      return `<div class="card" style="max-width:720px"><div class="row spread"><h2>Your results</h2><span class="badge ok">${icon("check", 12)} Saved</span></div>
        <div class="eye-res" style="margin-top:16px">${["right", "left"].map((k) => `<div class="card flat"><div class="small muted">${k === "right" ? "Right" : "Left"} eye</div><div class="v">${r[k]?.snellen || "—"}</div><div class="small">${esc(acuityNote(r[k]?.denom))}${r[k]?.limit ? ` · this is the smallest size your screen can show at ${r.distance / 100} m` : ""}</div></div>`).join("")}</div>
        <div class="row wrap small" style="margin-top:14px;gap:16px"><span>Astigmatism dial: <b>${esc(r.astig)}</b></span><span>Amsler grid: <b>${esc(r.amsler)}</b></span><span>Near vision: <b>${esc(r.near)}</b></span></div>
        ${flags.length ? `<div class="stack" style="margin-top:16px;gap:8px">${flags.map((f) => `<div class="row small" style="align-items:flex-start;gap:8px;color:var(--warn)">${icon("info", 16)}<span style="color:var(--text)">${esc(f)}</span></div>`).join("")}</div>` : `<p class="small" style="margin-top:14px">No warning signs in this screening. Keep testing every couple of weeks to track changes.</p>`}
        <div class="row wrap" style="margin-top:18px"><button class="btn primary" data-ask>${icon("message", 16)} What do my results mean?</button><button class="btn" data-go="home">Done</button></div>
        <p class="xs muted" style="margin-top:14px">Screening only, not a diagnosis or a prescription.</p></div>`;
    }
    return "";
  },
  bind(root, ctx) {
    const { d, m, state, rerender, save, today, askCoach, onCleanup } = ctx;
    const go = (step) => {
      state.step = step;
      if (step === "setup") { state.result = {}; state.glasses ??= false; state.distance ||= 200; }
      if (step === "right" || step === "left") state.acuity = { line: 0, trial: 0, correct: 0, passed: null, rot: DIRS[Object.keys(DIRS)[Math.floor(Math.random() * 4)]] };
      rerender();
    };
    $$("[data-go]", root).forEach((b) => (b.onclick = () => go(b.dataset.go)));
    const ask = $("[data-ask]", root);
    if (ask) ask.onclick = () => {
      const r = (d.vision[m.id] || []).slice(-1)[0];
      askCoach(`I just did the eye test (${r.glasses ? "with" : "without"} glasses, at ${r.distance / 100} m): right eye ${r.right?.snellen}, left eye ${r.left?.snellen}, astigmatism dial: ${r.astig}, Amsler grid: ${r.amsler}, near vision: ${r.near}. What do these results mean for me, and what should I do next?`);
    };
    if (state.step === "setup") {
      const range = $("#vtCal", root), box = $("#vtBox", root);
      range.oninput = () => { box.style.width = `${range.value}px`; box.style.height = `${Math.round(range.value * 53.98 / 85.6)}px`; };
      range.onchange = () => { d.visionCal = Number(range.value) / 85.6; Core.saveData(ctx.s.id, d); };
      $$("#vtGlasses button", root).forEach((b) => (b.onclick = () => { state.glasses = b.dataset.v === "1"; $$("#vtGlasses button", root).forEach((x) => x.classList.toggle("on", x === b)); }));
      $$("#vtDist button", root).forEach((b) => (b.onclick = () => { state.distance = Number(b.dataset.v); $$("#vtDist button", root).forEach((x) => x.classList.toggle("on", x === b)); }));
    }
    if (state.step === "right" || state.step === "left") {
      const eye = state.step;
      const cal = d.visionCal || 3.78, dist = (state.distance || 200) * 10;
      const pxFor = (i) => dist * Math.tan(0.0014544 * (ACUITY_LINES[i] / 20)) * cal;
      const finish = (limit) => {
        const a = state.acuity;
        const denom = a.passed === null ? null : ACUITY_LINES[a.passed];
        state.result[eye] = { denom, snellen: denom ? `20/${denom}` : "<20/200", decimal: denom ? Math.round((20 / denom) * 100) / 100 : null, limit: !!limit };
        go(eye === "right" ? "left" : "astig");
      };
      const answer = (dir) => {
        const a = state.acuity;
        const rotName = Object.keys(DIRS).find((k) => DIRS[k] === a.rot);
        if (dir === rotName) a.correct++;
        a.trial++;
        const remaining = 3 - a.trial;
        if (a.correct >= 2 || a.correct + remaining < 2) {
          if (a.correct >= 2) {
            a.passed = a.line;
            if (a.line + 1 >= ACUITY_LINES.length) return finish(false);
            if (pxFor(a.line + 1) < 5) return finish(true);
            a.line++;
          } else return finish(false);
          a.trial = 0; a.correct = 0;
        }
        let r; do { r = DIRS[Object.keys(DIRS)[Math.floor(Math.random() * 4)]]; } while (r === a.rot && Math.random() < .7);
        a.rot = r;
        rerender();
      };
      $$("[data-dir]", root).forEach((b) => (b.onclick = () => answer(b.dataset.dir)));
      const onKey = (e) => {
        const k = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", " ": "none" }[e.key];
        if (k) { e.preventDefault(); answer(k); }
      };
      document.addEventListener("keydown", onKey);
      onCleanup(() => document.removeEventListener("keydown", onKey));
    }
    if (state.step === "astig" || state.step === "amsler") {
      $$("[data-ans]", root).forEach((b) => (b.onclick = () => { state.result[state.step] = b.dataset.ans; go(state.step === "astig" ? "amsler" : "near"); }));
    }
    if (state.step === "near") {
      $$("[data-near]", root).forEach((p) => (p.onclick = () => {
        const r = state.result;
        (d.vision[m.id] ||= []).push({ day: today, at: nowIso(), glasses: !!state.glasses, distance: state.distance || 200, right: r.right, left: r.left, astig: r.astig, amsler: r.amsler, near: p.dataset.near });
        state.step = "result";
        save(d);
      }));
    }
  },
};

// ----- Guided sessions -----
Modules.session = {
  render({ m, d, state, today }) {
    const c = m.config;
    const recent = (d.sessions[m.id] || []).filter((x) => daysBetween(x.day, today) < 7);
    if (state.play) {
      const p = state.play, sess = c.sessions[p.si], step = sess.steps[p.step];
      if (p.done) return `<div class="card player"><div class="tile xl tint-green">${icon("check", 30)}</div><h2>Session complete</h2><p class="muted">${esc(sess.name)} · ${fmtSecs(sess.steps.reduce((s, x) => s + x.seconds, 0))} total. Logged for today.</p>
        <div class="row"><button class="btn primary" data-close>Done</button><button class="btn" data-again>${icon("refresh", 16)} Again</button></div></div>`;
      const C = 2 * Math.PI * 92;
      return `<div class="card player tint-${esc(m._color)}">
        <div class="small muted">${esc(sess.name)} · step ${p.step + 1} of ${sess.steps.length}</div>
        <div class="ring"><svg viewBox="0 0 200 200"><circle class="bg" cx="100" cy="100" r="92" fill="none" stroke-width="8"/><circle class="fg" cx="100" cy="100" r="92" fill="none" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p.left / step.seconds)}"/></svg>
          <div class="center"><div class="time" id="sTime">${fmtSecs(p.left)}</div><div class="xs muted">${p.running ? "remaining" : "paused"}</div></div></div>
        <div class="step">${esc(step.label)}</div>${step.instruction ? `<p class="instr">${esc(step.instruction)}</p>` : ""}
        <div class="controls"><button class="btn icon" data-prev aria-label="Previous step">${icon("arrowLeft", 18)}</button>
          <button class="play" data-toggle aria-label="${p.running ? "Pause" : "Play"}">${icon(p.running ? "pause" : "play", 24)}</button>
          <button class="btn icon" data-next aria-label="Next step">${icon("arrowRight", 18)}</button></div>
        <button class="btn ghost sm" data-close>${icon("stop", 14)} End session</button>
        <ol class="step-list">${sess.steps.map((s, i) => `<li class="${i === p.step ? "on" : i < p.step ? "past" : ""}"><span>${i + 1}. ${esc(s.label)}</span><span class="mono">${fmtSecs(s.seconds)}</span></li>`).join("")}</ol>
      </div>`;
    }
    return `<div class="stack">
      <div class="row small muted">${icon("activity", 15)} ${plural(recent.length, "session")} completed in the last 7 days</div>
      <div class="grid2">${c.sessions.map((s, i) => {
        const total = s.steps.reduce((a, x) => a + x.seconds, 0);
        const doneToday = (d.sessions[m.id] || []).some((x) => x.day === today && x.name === s.name);
        return `<div class="card"><div class="card-head"><h3>${esc(s.name)}</h3>${doneToday ? `<span class="badge ok">${icon("check", 12)} Done today</span>` : ""}</div>
          <p class="small muted">${plural(s.steps.length, "step")} · ${fmtSecs(total)} min</p>
          <ol class="step-list" style="margin:12px 0">${s.steps.slice(0, 5).map((st) => `<li><span>${esc(st.label)}</span><span class="mono">${fmtSecs(st.seconds)}</span></li>`).join("")}${s.steps.length > 5 ? `<li><span>+ ${s.steps.length - 5} more</span><span></span></li>` : ""}</ol>
          <button class="btn primary" data-start="${i}">${icon("play", 15)} Start</button></div>`;
      }).join("")}</div></div>`;
  },
  bind(root, { m, d, state, rerender, save, today, onCleanup }) {
    const c = m.config;
    $$("[data-start]", root).forEach((b) => (b.onclick = () => { const si = Number(b.dataset.start); state.play = { si, step: 0, left: c.sessions[si].steps[0].seconds, running: true }; beep(660); rerender(); }));
    const p = state.play;
    if (!p) return;
    const close = $("[data-close]", root);
    if (close) close.onclick = () => { delete state.play; rerender(); };
    const again = $("[data-again]", root);
    if (again) again.onclick = () => { state.play = { si: p.si, step: 0, left: c.sessions[p.si].steps[0].seconds, running: true }; rerender(); };
    if (p.done) return;
    const sess = c.sessions[p.si];
    const goStep = (i) => {
      if (i >= sess.steps.length) {
        p.done = true; p.running = false; beep(1046, 400);
        (d.sessions[m.id] ||= []).push({ day: today, at: nowIso(), name: sess.name });
        if (d.sessions[m.id].length > 300) d.sessions[m.id].splice(0, 50);
        save(d);
        return;
      }
      p.step = Math.max(0, i); p.left = sess.steps[p.step].seconds; beep(880);
      rerender();
    };
    $("[data-toggle]", root).onclick = () => { p.running = !p.running; rerender(); };
    $("[data-prev]", root).onclick = () => goStep(p.step - 1);
    $("[data-next]", root).onclick = () => goStep(p.step + 1);
    if (p.running) {
      const t = setInterval(() => {
        p.left--;
        if (p.left <= 0) { clearInterval(t); goStep(p.step + 1); return; }
        if (p.left <= 3) beep(520, 90);
        const el = $("#sTime", root), fg = $(".fg", root);
        if (el) el.textContent = fmtSecs(p.left);
        if (fg) { const C = 2 * Math.PI * 92; fg.setAttribute("stroke-dashoffset", C * (1 - p.left / sess.steps[p.step].seconds)); }
      }, 1000);
      onCleanup(() => clearInterval(t));
    }
  },
};

// ----- Reminders -----
Modules.reminders = {
  render({ m, d, today }) {
    const now = new Date(), mins = now.getHours() * 60 + now.getMinutes(), dow = now.getDay();
    const st = d.remind[m.id]?.[today] || {};
    const perm = Platform.notificationsSupported ? Notification.permission : "unsupported";
    return `<div class="stack">
      <div class="card"><div class="card-head"><h3>${icon("bell", 17)} ${esc(m.title)}</h3></div>
      <div>${m.config.items.map((it, i) => {
        const [h, mm] = it.time.split(":").map(Number), t = h * 60 + mm;
        const todayOn = it.days.includes(dow);
        const s = st[i];
        const status = !todayOn ? `<span class="badge">Not today</span>` : s === "done" ? `<span class="badge ok">${icon("check", 12)} Done</span>` : s === "dismissed" ? `<span class="badge">Skipped</span>` : mins >= t ? `<span class="badge warn">Due</span>` : `<span class="badge">Upcoming</span>`;
        return `<div class="list-row" style="padding:14px 4px"><div class="mono" style="width:52px;font-weight:600">${esc(it.time)}</div>
          <div class="grow"><div style="font-weight:500">${esc(it.label)}</div><div class="small muted">${esc(it.message)}</div><div class="xs muted" style="margin-top:3px">${daysText(it.days)}</div></div>
          <div class="row">${status}${todayOn && s !== "done" ? `<button class="btn sm" data-done="${i}">${icon("check", 14)} Done</button>` : ""}</div></div>`;
      }).join("")}</div></div>
      <div class="card flat"><div class="row wrap" style="align-items:flex-start">${icon("info", 17)}<div class="grow small">
        ${perm === "granted" ? "Browser notifications are on. You'll get a notification while Make It AI is open in a tab." : perm === "unsupported" ? "Reminders appear at the top of Make It AI and in your Inbox when they're due, while the page is open. Keep it pinned in a tab." : "Reminders appear at the top of Make It AI when they're due. Turn on browser notifications to get them even when the tab is in the background."}
      </div>${perm === "default" ? `<button class="btn sm" data-notif>Turn on notifications</button>` : ""}</div></div>
    </div>`;
  },
  bind(root, { m, s, rerender }) {
    $$("[data-done]", root).forEach((b) => (b.onclick = async () => { await Core.setReminderState(s.id, m.id, Number(b.dataset.done), "done"); rerender(); }));
    const n = $("[data-notif]", root);
    if (n) n.onclick = async () => { const r = await Notification.requestPermission(); toast(r === "granted" ? "Notifications on." : "Notifications were not allowed.", r !== "granted"); rerender(); };
  },
};

// ----- Milestones -----
Modules.milestones = {
  render({ s, m, d, today }) {
    const done = d.milestones[m.id] || {};
    const items = m.config.items;
    const n = items.filter((_, i) => done[i]).length;
    return `<div class="card"><div class="card-head"><h3>${icon("flag", 17)} ${esc(m.title)}</h3><span class="badge ${n === items.length ? "ok" : ""}">${n}/${items.length} reached</span></div>
      <div class="progress" style="margin-bottom:22px"><i style="width:${(n / items.length) * 100}%;background:var(--ok)"></i></div>
      <ol class="timeline">${items.map((it, i) => {
        const due = Core.milestoneDue(s, it), left = daysBetween(today, due);
        return `<li class="${done[i] ? "done" : ""}"><button class="node" data-i="${i}" aria-label="Mark ${esc(it.title)} ${done[i] ? "not done" : "done"}">${icon("check", 13)}</button>
          <div class="row wrap spread"><b class="t">${esc(it.title)}</b>${done[i] ? `<span class="xs muted">Reached ${fmtDay(done[i])}</span>` : `<span class="badge ${left < 0 ? "danger" : left <= 7 ? "warn" : ""}">${left < 0 ? `${-left}d overdue` : left === 0 ? "Due today" : `Week ${it.week} · ${fmtDay(due)}`}</span>`}</div>
          ${it.detail ? `<p class="small muted" style="margin-top:3px">${esc(it.detail)}</p>` : ""}</li>`;
      }).join("")}</ol></div>`;
  },
  bind(root, { m, d, today, save }) {
    $$("[data-i]", root).forEach((b) => (b.onclick = () => {
      const done = (d.milestones[m.id] ||= {});
      const i = b.dataset.i;
      if (done[i]) delete done[i]; else { done[i] = today; toast("Milestone reached!"); }
      save(d);
    }));
  },
};

// ----- Recommendations -----
const REC_STATES = [["", "To do"], ["trying", "Trying"], ["done", "Done"], ["skip", "Not for me"]];
const REC_ICONS = { habit: "refresh", product: "clipboard", food: "utensils", activity: "activity", professional: "user", learning: "book" };
Modules.recommendations = {
  render({ m, d, state }) {
    const st = d.recs[m.id] || {};
    const filter = state.filter || "all";
    const items = m.config.items.map((x, i) => ({ ...x, i, status: st[i] || "" })).filter((x) => filter === "all" || (filter === "open" ? !x.status || x.status === "trying" : x.status === filter));
    return `<div class="stack"><div class="seg" style="align-self:flex-start">${[["all", "All"], ["open", "Open"], ["done", "Done"]].map(([k, l]) => `<button class="${filter === k ? "on" : ""}" data-f="${k}">${l}</button>`).join("")}</div>
      <div class="grid2">${items.map((x) => `<div class="card rec" ${x.status === "skip" ? 'style="opacity:.6"' : ""}>
        <div class="row" style="align-items:flex-start"><span class="tile sm tint-${esc(m._color)}" style="width:30px;height:30px;border-radius:8px">${icon(REC_ICONS[x.type], 16)}</span><div class="grow"><h3>${esc(x.title)}</h3><p class="small muted" style="margin-top:4px">${esc(x.why)}</p></div></div>
        <div class="meta"><span class="badge">${esc(x.type)}</span><span class="badge">${esc(x.effort)} effort</span></div>
        <div class="seg">${REC_STATES.map(([k, l]) => `<button class="${x.status === k ? "on" : ""}" data-i="${x.i}" data-s="${k}">${l}</button>`).join("")}</div>
      </div>`).join("") || `<div class="empty">Nothing here.</div>`}</div></div>`;
  },
  bind(root, { m, d, save, state, rerender }) {
    $$("[data-f]", root).forEach((b) => (b.onclick = () => { state.filter = b.dataset.f; rerender(); }));
    $$("[data-s]", root).forEach((b) => (b.onclick = () => {
      const st = (d.recs[m.id] ||= {});
      if (b.dataset.s) st[b.dataset.i] = b.dataset.s; else delete st[b.dataset.i];
      save(d);
    }));
  },
};

// ----- Journal -----
Modules.journal = {
  render({ m, d, today }) {
    const entries = (d.journal[m.id] || []).slice().reverse();
    const todays = entries.find((e) => e.day === today);
    return `<div class="stack">
      <div class="card"><div class="card-head"><h3>${icon("pen", 17)} ${esc(m.config.prompt)}</h3><span class="muted small">${fmtDay(today, { weekday: "long", month: "short", day: "numeric" })}</span></div>
        <textarea class="textarea" id="jText" rows="5" placeholder="Write freely. Only you and your coach can see this.">${esc(todays?.text || "")}</textarea>
        <div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn" data-reflect>${icon("message", 15)} Reflect with coach</button><button class="btn primary" data-save>${todays ? "Update" : "Save"} entry</button></div></div>
      ${entries.length ? `<div class="list">${entries.slice(0, 30).map((e) => `<div class="list-row"><div class="grow"><div class="small muted" style="margin-bottom:4px">${fmtDay(e.day, { weekday: "short", month: "short", day: "numeric" })}</div><div style="white-space:pre-wrap">${esc(e.text)}</div></div><button class="btn ghost icon sm" data-del="${e.day}" aria-label="Delete entry">${icon("trash", 15)}</button></div>`).join("")}</div>` : ""}
    </div>`;
  },
  bind(root, { s, m, d, today, save, askCoach }) {
    const ta = $("#jText", root);
    const store = () => {
      const text = clip(ta.value, 5000);
      if (!text) return false;
      const list = (d.journal[m.id] ||= []);
      const ex = list.find((e) => e.day === today);
      if (ex) ex.text = text; else list.push({ day: today, text });
      if (list.length > 365) list.splice(0, list.length - 365);
      return true;
    };
    $("[data-save]", root).onclick = () => { if (!store()) return toast("Write something first.", true); toast("Entry saved."); save(d); };
    $("[data-reflect]", root).onclick = async () => {
      if (!store()) return toast("Write something first.", true);
      await Core.saveData(s.id, d);
      askCoach(`Here's my journal entry for today:\n\n${ta.value.trim()}\n\nHelp me reflect on it. What patterns do you notice, and what should I focus on tomorrow?`);
    };
    $$("[data-del]", root).forEach((b) => (b.onclick = () => { d.journal[m.id] = (d.journal[m.id] || []).filter((e) => e.day !== b.dataset.del); save(d); }));
  },
};

// ----- Guide -----
Modules.guide = {
  render({ m }) {
    return `<div class="grid2">${m.config.cards.map((c, i) => `<div class="card guide-card"><div class="xs muted mono" style="margin-bottom:6px">${pad2(i + 1)}</div><h3>${esc(c.title)}</h3><div class="prose small" style="color:var(--text-2)">${md(c.body)}</div></div>`).join("")}</div>`;
  },
  bind() {},
};

// ---------------- shared helpers for the newer tools ----------------
function copyText(text) {
  const fallback = () => {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.append(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    ta.remove();
    toast(ok ? "Copied." : "Couldn't copy. Select the text and copy it manually.", !ok);
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => toast("Copied."), fallback);
  else fallback();
}
const fmtMoney = (v, cur = "") => {
  const n = (Math.round(v * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 });
  return /^[A-Za-z]{2,}$/.test(cur) ? `${n} ${cur}` : `${cur}${n}`;
};
const fmtFixed = (v, decimals = 2) => v.toLocaleString(undefined, { maximumFractionDigits: decimals });

// ----- AI tool: an on-demand generator -----
Modules.ai_tool = {
  render({ m, d, state }) {
    const c = m.config, runs = (d.tools[m.id] || []).slice().reverse(), vals = state.values || [];
    return `<div class="stack">
      <div class="card">
        ${c.description ? `<p class="muted" style="margin-bottom:14px">${esc(c.description)}</p>` : ""}
        <form class="stack" data-form style="gap:12px">
          ${c.inputs.map((inp, i) => `<div class="field"><div class="row spread wrap"><label for="ti-${m.id}-${i}">${esc(inp.label)}</label>${inp.type === "text" || inp.type === "long" ? `<button type="button" class="cbtn sm" data-dict="${i}" aria-label="Dictate" title="Dictate">${icon("mic", 14)}</button>` : ""}</div>${
            inp.type === "long" ? `<textarea class="textarea" id="ti-${m.id}-${i}" data-i="${i}" rows="4" placeholder="${esc(inp.placeholder)}">${esc(vals[i] || "")}</textarea>`
            : inp.type === "select" ? `<select class="select" id="ti-${m.id}-${i}" data-i="${i}">${inp.options.map((o) => `<option${vals[i] === o ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`
            : `<input class="input" id="ti-${m.id}-${i}" data-i="${i}" ${inp.type === "number" ? 'type="number" step="any"' : 'type="text"'} placeholder="${esc(inp.placeholder)}" value="${esc(vals[i] || "")}">`}</div>`).join("")}
          <div class="row" style="justify-content:flex-end"><button class="btn primary" data-run>${state.running ? `${icon("stop", 15)} Stop` : `${icon("wand", 15)} ${esc(c.button)}`}</button></div>
        </form>
      </div>
      <div class="card" data-outcard ${state.output || state.running ? "" : "hidden"}>
        <div class="card-head"><h3>${icon("sparkles", 17)} Result</h3><div class="row"><button class="btn sm" data-say ${state.output ? "" : "disabled"} title="Read aloud" aria-label="Read aloud">${icon("speaker", 14)}</button><button class="btn sm" data-dl ${state.output ? "" : "disabled"} title="Download" aria-label="Download">${icon("download", 14)}</button><button class="btn sm" data-copy ${state.output ? "" : "disabled"}>${icon("copy", 14)} Copy</button><button class="btn sm" data-coach ${state.output ? "" : "disabled"}>${icon("message", 14)} Discuss</button></div></div>
        <div class="prose" data-out>${state.output ? md(state.output) : `<p class="muted"><span class="spinner"></span> Working…</p>`}</div>
      </div>
      ${runs.length ? `<details class="card"><summary style="cursor:pointer;font-weight:600">History (${runs.length})</summary><div class="list" style="margin-top:12px">${runs.map((r, i) => `<div class="list-row"><div class="grow" style="min-width:0"><div class="small">${esc(r.inputs.filter(Boolean).join(" · ").slice(0, 140) || "Run")}</div><div class="xs muted">${fmtDay(r.day)}</div></div><button class="btn sm" data-show="${i}">Show</button></div>`).join("")}</div></details>` : ""}
    </div>`;
  },
  bind(root, { s, m, d, state, askCoach, onCleanup, rerender }) {
    const read = () => m.config.inputs.map((_, i) => $(`[data-i="${i}"]`, root)?.value.trim() || "");
    const dicts = $$("[data-dict]", root).map((b) => Device.dictateInto($(`[data-i="${b.dataset.dict}"]`, root), b));
    onCleanup(() => dicts.forEach((x) => x.stop()));
    onCleanup(() => { state.values = read(); });
    $("[data-form]", root).onsubmit = async (e) => {
      e.preventDefault();
      if (state.running) { state.ctrl?.abort(); return; }
      state.values = read();
      state.output = "";
      state.running = true;
      state.ctrl = new AbortController();
      rerender();
      try {
        const text = await Core.runTool(s.id, m.id, state.values, (t) => {
          state.output = t;
          const out = state.root?.isConnected && $("[data-out]", state.root);
          if (out) out.innerHTML = md(t);
        }, state.ctrl.signal);
        state.output = text ?? state.output;
      } catch (err) { toast(err.message, true); }
      state.running = false;
      state.ctrl = null;
      state.refresh?.();
    };
    state.root = root;
    state.refresh = rerender;
    $("[data-copy]", root).onclick = () => copyText(state.output);
    $("[data-say]", root).onclick = () => Device.speak(state.output);
    $("[data-dl]", root).onclick = () => Device.download(`${m.title}.md`, state.output, "text/markdown");
    $("[data-coach]", root).onclick = () => askCoach(`I used my "${m.title}" tool and got this:\n\n${state.output.slice(0, 4000)}\n\nHelp me improve it or put it to use.`);
    const runs = (d.tools[m.id] || []).slice().reverse();
    $$("[data-show]", root).forEach((b) => (b.onclick = () => { const r = runs[b.dataset.show]; state.output = r.output; state.values = r.inputs; rerender(); }));
  },
};

// ----- Calculator -----
Modules.calculator = {
  render({ m, d }) {
    const c = m.config, saved = d.calc[m.id]?.values || {};
    return `<div class="card"><div class="calc">
      <div class="stack" style="gap:12px">${c.inputs.map((x) => `<div class="field"><label for="cv-${m.id}-${x.key}">${esc(x.label)}${x.unit ? ` <span class="muted">(${esc(x.unit)})</span>` : ""}</label>
        <input class="input mono" type="number" step="${x.step ?? "any"}" ${x.min !== null ? `min="${x.min}"` : ""} ${x.max !== null ? `max="${x.max}"` : ""} id="cv-${m.id}-${x.key}" data-k="${x.key}" value="${esc(saved[x.key] ?? x.value)}"></div>`).join("")}</div>
      <div class="stack" data-out style="gap:10px"></div>
    </div>${c.note ? `<p class="small muted" style="margin-top:16px">${esc(c.note)}</p>` : ""}</div>`;
  },
  bind(root, { s, m, d, onCleanup }) {
    const c = m.config, known = c.inputs.map((x) => x.key);
    const fns = c.outputs.map((o) => {
      let f;
      try { f = compileFormula(o.formula, known); } catch { f = () => NaN; }
      if (o.key) known.push(o.key);
      return f;
    });
    let rows = [];
    const calc = () => {
      const env = Object.create(null);
      for (const x of c.inputs) env[x.key] = num($(`[data-k="${x.key}"]`, root).value, 0);
      rows = c.outputs.map((o, i) => { let v; try { v = fns[i](env); } catch { v = NaN; } if (o.key) env[o.key] = v; return { o, v }; });
      $("[data-out]", root).innerHTML = rows.map(({ o, v }) => {
        const ok = Number.isFinite(v), band = ok ? o.bands.find((b) => b.max === null || v <= b.max) : null;
        return `<div class="metric"><div class="top"><span class="small muted">${esc(o.label)}</span>${band ? `<span class="badge accent">${esc(band.label)}</span>` : ""}</div><div class="val">${ok ? fmtFixed(v, o.decimals) : "–"}${o.unit && ok ? `<small>${esc(o.unit)}</small>` : ""}</div></div>`;
      }).join("");
    };
    let timer = null;
    const persist = () => {
      clearTimeout(timer); timer = null;
      const values = {};
      for (const x of c.inputs) values[x.key] = num($(`[data-k="${x.key}"]`, root)?.value, x.value);
      const nd = Core.data(s.id);
      nd.calc[m.id] = { values, at: nowIso(), results: rows.filter((r) => Number.isFinite(r.v)).map(({ o, v }) => [o.label, `${fmtFixed(v, o.decimals)}${o.unit ? ` ${o.unit}` : ""}`]) };
      Core.saveData(s.id, nd).catch((e) => toast(e.message, true));
    };
    $$("[data-k]", root).forEach((inp) => (inp.oninput = () => { calc(); clearTimeout(timer); timer = setTimeout(persist, 700); }));
    onCleanup(() => { if (timer) persist(); });
    calc();
  },
};

// ----- Checklist -----
function listState(m, d, today) {
  const c = m.config;
  const period = c.resets === "daily" ? today : c.resets === "weekly" ? weekStart(today) : "all";
  const st = structuredClone(d.lists[m.id] || { items: c.items.map((x, i) => ({ id: i + 1, label: x.label, note: x.note, group: x.group, done: false })), next: c.items.length + 1, period });
  if (st.period !== period) { st.items.forEach((x) => (x.done = false)); st.period = period; }
  return st;
}
Modules.list = {
  render({ m, d, today }) {
    const st = listState(m, d, today), done = st.items.filter((x) => x.done).length, total = st.items.length;
    const groups = [...new Set(st.items.map((x) => x.group || ""))];
    return `<div class="card">
      <div class="card-head"><h3>${icon("list", 17)} ${esc(m.title)}</h3><span class="badge ${total && done === total ? "ok" : ""}">${done}/${total}${m.config.resets !== "never" ? ` · resets ${m.config.resets}` : ""}</span></div>
      <div class="progress" style="margin-bottom:8px"><i style="width:${total ? (done / total) * 100 : 0}%;background:var(--ok)"></i></div>
      ${groups.map((g) => `${g ? `<div class="label" style="margin:16px 0 2px">${esc(g)}</div>` : ""}${st.items.filter((x) => (x.group || "") === g).map((x) => `<div class="check ${x.done ? "done" : ""}" role="checkbox" aria-checked="${x.done}" tabindex="0" data-id="${x.id}"><span class="box">${icon("check", 14)}</span><div class="grow"><div class="lbl">${esc(x.label)}</div>${x.note ? `<div class="det">${esc(x.note)}</div>` : ""}</div><button class="btn ghost icon sm" data-rm="${x.id}" aria-label="Remove ${esc(x.label)}">${icon("x", 14)}</button></div>`).join("")}`).join("")}
      ${total ? "" : `<p class="small muted">The list is empty. Add your first item below.</p>`}
      <form class="row" data-add style="margin-top:14px"><input class="input" name="label" placeholder="Add an item" maxlength="120" autocomplete="off"><button class="btn">${icon("plus", 15)} Add</button></form>
      ${done ? `<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn ghost sm" data-clear>Uncheck all</button></div>` : ""}
    </div>`;
  },
  bind(root, { m, d, today, save }) {
    const st = listState(m, d, today);
    const commit = () => { d.lists[m.id] = st; save(d); };
    $$(".check", root).forEach((el) => {
      const toggle = () => { const it = st.items.find((x) => x.id === Number(el.dataset.id)); if (it) { it.done = !it.done; commit(); } };
      el.onclick = (e) => { if (!e.target.closest("[data-rm]")) toggle(); };
      el.onkeydown = (e) => { if (e.target === el && (e.key === " " || e.key === "Enter")) { e.preventDefault(); toggle(); } };
    });
    $$("[data-rm]", root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); st.items = st.items.filter((x) => x.id !== Number(b.dataset.rm)); commit(); }));
    $("[data-add]", root).onsubmit = (e) => {
      e.preventDefault();
      const label = clip(e.target.label.value, 120);
      if (!label) return;
      if (st.items.length >= 200) return toast("This list is full.", true);
      st.items.push({ id: st.next++, label, note: "", group: "", done: false });
      commit();
      setTimeout(() => $("[data-add] input", root)?.focus(), 0);
    };
    $("[data-clear]", root)?.addEventListener("click", () => { st.items.forEach((x) => (x.done = false)); commit(); });
  },
};

// ----- Ledger (money with categories and budgets) -----
Modules.ledger = {
  render({ m, d, today, state, compact }) {
    const c = m.config, t = Core.ledgerTotals(m, d, today), cur = c.currency, kind = c.income && state.kind === "in" ? "in" : "out";
    const over = t.budget !== null && t.spent > t.budget;
    const head = `<div class="card-head"><h3>${icon("wallet", 17)} ${esc(m.title)}</h3><span class="small muted">${esc(t.label)}</span></div>
      <div class="ledger-sum">
        <div><div class="small muted">Spent</div><div class="big mono">${fmtMoney(t.spent, cur)}</div></div>
        ${t.budget !== null ? `<div><div class="small muted">Budget</div><div class="big mono">${fmtMoney(t.budget, cur)}</div></div><div><div class="small muted">${over ? "Over by" : "Left"}</div><div class="big mono" style="color:var(${over ? "--danger" : "--ok"})">${fmtMoney(Math.abs(t.budget - t.spent), cur)}</div></div>` : ""}
        ${c.income ? `<div><div class="small muted">Income</div><div class="big mono">${fmtMoney(t.income, cur)}</div></div>` : ""}
      </div>
      ${t.budget ? `<div class="progress" style="margin:14px 0 2px;height:6px"><i style="width:${Math.min(100, (t.spent / t.budget) * 100)}%;background:var(${over ? "--danger" : t.spent > t.budget * 0.85 ? "--warn" : "--ok"})"></i></div>` : ""}`;
    const form = `<form class="ledger-form" data-add>
        ${c.income ? `<div class="seg" role="group" aria-label="Entry type"><button type="button" class="${kind === "out" ? "on" : ""}" data-kind="out">Expense</button><button type="button" class="${kind === "in" ? "on" : ""}" data-kind="in">Income</button></div>` : ""}
        <input class="input mono" name="amount" type="number" step="any" min="0" placeholder="Amount${cur ? ` (${esc(cur)})` : ""}" aria-label="Amount" required>
        <select class="select" name="category" aria-label="Category">${(kind === "in" ? ["Income"] : c.categories.map((x) => x.name)).map((n) => `<option>${esc(n)}</option>`).join("")}</select>
        <input class="input" name="note" placeholder="Note (optional)" maxlength="80" aria-label="Note">
        ${compact ? "" : `<input class="input" name="day" type="date" value="${today}" max="${today}" aria-label="Date">`}
        <button class="btn primary">${icon("plus", 15)} Add</button>
      </form>`;
    if (compact) return `<div class="card">${head}${form}</div>`;
    const recent = (d.ledger[m.id] || []).slice().sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id).slice(0, 50);
    return `<div class="stack"><div class="card">${head}${form}</div>
      <div class="card"><div class="card-head"><h3>${icon("chart", 17)} By category</h3></div><div class="stack" style="gap:14px">${t.byCat.map((x) => {
        const o = x.budget !== null && x.spent > x.budget;
        const w = x.budget ? Math.min(100, (x.spent / x.budget) * 100) : t.spent ? (x.spent / t.spent) * 100 : 0;
        return `<div><div class="row spread small"><span>${esc(x.name)}</span><span class="mono" style="color:var(${o ? "--danger" : "--muted"})">${fmtMoney(x.spent, cur)}${x.budget !== null ? ` / ${fmtMoney(x.budget, cur)}` : ""}</span></div><div class="progress" style="margin-top:6px"><i style="width:${w}%;background:var(${o ? "--danger" : "--text"})"></i></div></div>`;
      }).join("")}</div></div>
      ${recent.length ? `<div class="card" style="padding:0"><div class="list">${recent.map((e) => `<div class="list-row"><div class="grow" style="min-width:0"><div>${esc(e.note || e.category)}</div><div class="xs muted">${fmtDay(e.day)} · ${esc(e.category)}</div></div><span class="mono" style="${e.kind === "in" ? "color:var(--ok)" : ""}">${e.kind === "in" ? "+" : "−"}${fmtMoney(e.amount, cur)}</span><button class="btn ghost icon sm" data-del="${e.id}" aria-label="Delete entry">${icon("trash", 14)}</button></div>`).join("")}</div></div>` : `<div class="empty"><p class="small muted">No entries yet. Add your first one above.</p></div>`}
    </div>`;
  },
  bind(root, { m, d, today, state, save, rerender }) {
    $$("[data-kind]", root).forEach((b) => (b.onclick = () => { state.kind = b.dataset.kind; rerender(); }));
    $("[data-add]", root).onsubmit = (e) => {
      e.preventDefault();
      const f = e.target, amount = num(f.amount.value);
      if (amount === null || amount <= 0) return toast("Enter an amount above zero.", true);
      const day = f.day?.value && /^\d{4}-\d{2}-\d{2}$/.test(f.day.value) && f.day.value <= today ? f.day.value : today;
      const list = (d.ledger[m.id] ||= []);
      list.push({ id: newId(), day, amount: Math.round(amount * 100) / 100, category: f.category.value, note: clip(f.note.value, 80), kind: m.config.income && state.kind === "in" ? "in" : "out" });
      if (list.length > 1500) list.splice(0, list.length - 1500);
      toast("Added.");
      save(d);
    };
    $$("[data-del]", root).forEach((b) => (b.onclick = () => { d.ledger[m.id] = (d.ledger[m.id] || []).filter((x) => x.id !== Number(b.dataset.del)); save(d); }));
  },
};

// ----- Counter (one-tap daily tallies) -----
Modules.counter = {
  render({ m, d, today, compact }) {
    const days = d.counters[m.id] || {}, vals = days[today] || [];
    const met = (it, v) => it.goal !== null && (it.better === "lower" ? v <= it.goal : v >= it.goal);
    return `<div class="card"><div class="card-head"><h3>${icon("hash", 17)} ${esc(m.title)}</h3><span class="small muted">Today</span></div>
      <div class="counter-grid">${m.config.items.map((it, i) => {
        const v = vals[i] || 0;
        const week = [...Array(7)].map((_, k) => { const day = addDays(today, k - 6); return { day, v: days[day]?.[i] || 0 }; });
        const top = Math.max(it.goal || 0, ...week.map((x) => x.v), 1);
        return `<div class="counter">
          <div class="small muted">${esc(it.label)}</div>
          <div class="row" style="gap:10px;margin:8px 0 6px"><button class="btn icon" data-dec="${i}" aria-label="Decrease ${esc(it.label)}">−</button><div class="counter-v mono">${fmtNum(v)}${it.unit ? `<small>${esc(it.unit)}</small>` : ""}</div><button class="btn icon primary" data-inc="${i}" aria-label="Increase ${esc(it.label)}">${icon("plus", 16)}</button></div>
          ${it.goal !== null ? `<div class="small" style="color:var(${met(it, v) ? "--ok" : "--muted"})">${it.better === "lower" ? "Limit" : "Goal"} ${fmtNum(it.goal)}${met(it, v) ? " · on track" : ""}</div>` : ""}
          ${compact ? "" : `<div class="bars" aria-label="Last 7 days">${week.map((x) => `<i title="${fmtDay(x.day)}: ${fmtNum(x.v)}" style="height:${Math.max(4, (x.v / top) * 100)}%;${x.v && met(it, x.v) ? "background:var(--ok)" : ""}"></i>`).join("")}</div>`}
        </div>`;
      }).join("")}</div></div>`;
  },
  bind(root, { m, d, today, save }) {
    const bump = (i, dir) => {
      const all = (d.counters[m.id] ||= {});
      const vals = (all[today] ||= []);
      const it = m.config.items[i];
      vals[i] = Math.max(0, Math.round(((vals[i] || 0) + dir * it.step) * 100) / 100);
      for (let k = 0; k < m.config.items.length; k++) vals[k] ??= 0;
      for (const day of Object.keys(all)) if (daysBetween(day, today) > 180) delete all[day];
      if (dir > 0 && it.goal !== null && it.better === "higher" && vals[i] === it.goal) toast(`${it.label}: goal reached!`);
      if (dir > 0 && it.goal !== null && it.better === "lower" && vals[i] > it.goal) toast(`${it.label}: over today's limit.`, true);
      save(d);
    };
    $$("[data-inc]", root).forEach((b) => (b.onclick = () => bump(Number(b.dataset.inc), 1)));
    $$("[data-dec]", root).forEach((b) => (b.onclick = () => bump(Number(b.dataset.dec), -1)));
  },
};

// ----- Templates (copyable scripts and messages) -----
Modules.templates = {
  render({ m }) {
    return `<div class="stack">${m.config.items.map((t, i) => `<div class="card">
      <div class="card-head" style="align-items:flex-start"><div><h3>${esc(t.title)}</h3>${t.when ? `<p class="small muted" style="margin-top:2px">${esc(t.when)}</p>` : ""}</div>
        <div class="row" style="flex:none"><button class="btn sm" data-copy="${i}">${icon("copy", 14)} Copy</button><button class="btn sm" data-adapt="${i}">${icon("wand", 14)} Adapt</button></div></div>
      <div class="tpl-body">${esc(t.body).replace(/\[([^\]\n]{1,60})\]/g, "<mark>[$1]</mark>")}</div></div>`).join("")}</div>`;
  },
  bind(root, { m, askCoach }) {
    $$("[data-copy]", root).forEach((b) => (b.onclick = () => copyText(m.config.items[b.dataset.copy].body)));
    $$("[data-adapt]", root).forEach((b) => (b.onclick = () => {
      const t = m.config.items[b.dataset.adapt];
      askCoach(`Adapt this template to my situation and fill in the blanks. Ask me for anything you need first.\n\n**${t.title}**\n\n${t.body}`);
    }));
  },
};

// ----- Custom app: AI-written code running in a sandboxed frame -----
// The frame has an opaque origin (no allow-same-origin), a CSP with no network access, and talks to the app
// only through postMessage: MIA.save / MIA.ai / MIA.toast / MIA.askCoach, height and error reports.
const APP_TOKENS = ["--bg", "--surface", "--surface-2", "--hover", "--border", "--border-strong", "--text", "--text-2", "--muted", "--ok", "--ok-weak", "--warn", "--warn-weak", "--danger", "--danger-weak"];
const APP_CSS = `*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;padding:2px;background:transparent;color:var(--text);font:14.5px/1.55 var(--font);overflow-wrap:anywhere}
h1,h2,h3{margin:0 0 .5em;line-height:1.25;font-weight:600;letter-spacing:-.01em}h1{font-size:22px}h2{font-size:18px}h3{font-size:15.5px}p{margin:0 0 .75em}a{color:var(--accent)}
button,input,select,textarea{font:inherit;color:inherit}
input,select,textarea{width:100%;min-width:0;padding:9px 12px;border:1px solid var(--border-strong);border-radius:10px;background:var(--surface);outline:none}
input:focus,select:focus,textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
input[type=checkbox],input[type=radio]{width:auto;accent-color:var(--accent)}input[type=range]{padding:0;border:0;box-shadow:none;accent-color:var(--accent)}input[type=color]{padding:2px;height:36px}
label{font-size:13px;font-weight:500;color:var(--text-2)}
button,.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 14px;border-radius:10px;border:1px solid var(--border-strong);background:var(--surface);cursor:pointer;font-weight:500;white-space:nowrap;transition:background .15s}
button:hover,.btn:hover{background:var(--surface-2)}button:disabled{opacity:.5;cursor:not-allowed}
.primary{background:var(--text);color:var(--bg);border-color:var(--text)}.primary:hover{background:var(--text);opacity:.88}
.accent{background:var(--accent);color:#fff;border-color:var(--accent)}.accent:hover{background:var(--accent);opacity:.9}
.ghost{background:transparent;border-color:transparent}.ghost:hover{background:var(--hover)}
button.sm,.btn.sm{min-height:30px;padding:0 10px;font-size:13px;border-radius:8px}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--border)}th{font-weight:500;color:var(--muted);font-size:12.5px}
hr{border:0;border-top:1px solid var(--border);margin:16px 0}code,.mono{font-family:var(--mono)}code{font-size:.92em;background:var(--surface-2);padding:1px 5px;border-radius:5px}
.card{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:16px}
.row{display:flex;align-items:center;gap:10px}.spread{justify-content:space-between}.wrap{flex-wrap:wrap}.stack{display:flex;flex-direction:column;gap:12px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}
.muted{color:var(--muted)}.small{font-size:13px}.big{font-size:28px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.badge{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:6px;font-size:12px;font-weight:500;background:var(--surface-2);color:var(--text-2)}
.badge.ok{background:var(--ok-weak);color:var(--ok)}.badge.warn{background:var(--warn-weak);color:var(--warn)}.badge.danger{background:var(--danger-weak);color:var(--danger)}
.chip{display:inline-flex;align-items:center;min-height:30px;padding:0 12px;border-radius:999px;border:1px solid var(--border);background:var(--surface);font-size:13px;cursor:pointer}.chip.on{background:var(--text);color:var(--bg);border-color:var(--text)}
.progress{height:6px;border-radius:3px;background:var(--surface-2);overflow:hidden}.progress>i{display:block;height:100%;background:var(--accent);transition:width .25s}
.pill-tabs{display:inline-flex;gap:2px;padding:3px;border-radius:10px;background:var(--surface-2)}.pill-tabs>button{min-height:30px;border:0;background:transparent;border-radius:8px;font-size:13px}.pill-tabs>button.on{background:var(--surface);box-shadow:0 1px 2px rgba(0,0,0,.1)}
.empty{padding:28px 16px;text-align:center;color:var(--muted);border:1px dashed var(--border-strong);border-radius:14px}`;
const APP_BRIDGE = `(() => {
  "use strict";
  const boot = __BOOT__;
  let seq = 0, lastErr = 0;
  const waits = new Map();
  const call = (name, args) => { const n = ++seq; return new Promise((resolve, reject) => { waits.set(n, { resolve, reject }); post({ type: "call", seq: n, name, args }); }); };
  const post = (msg) => parent.postMessage(Object.assign({ __mia: boot.id }, msg), "*");
  addEventListener("message", (e) => {
    const m = e.data;
    if (e.source !== parent || !m || m.__mia !== boot.id || m.type !== "ai:done" || !waits.has(m.seq)) return;
    const w = waits.get(m.seq); waits.delete(m.seq);
    m.ok ? w.resolve(m.value) : w.reject(new Error(m.error || "The request failed."));
  });
  const api = {
    state: boot.state, user: boot.user, today: boot.today, solution: boot.solution,
    save(state, summary) {
      let json;
      try { json = JSON.stringify(state === undefined ? null : state); } catch (err) { throw new Error("MIA.save: the state must be plain JSON data."); }
      api.state = state;
      post({ type: "save", json, summary: summary == null ? null : String(summary).slice(0, 400) });
    },
    ai(prompt, opts) {
      const n = ++seq;
      const images = opts && Array.isArray(opts.images) ? opts.images.filter((u) => typeof u === "string").slice(0, 4) : [];
      return new Promise((resolve, reject) => { waits.set(n, { resolve, reject }); post({ type: "ai", seq: n, prompt: String(prompt == null ? "" : prompt), json: !!(opts && opts.json), images }); });
    },
    camera(opts) { return call("camera", [opts || {}]); },
    pickFile(opts) { return call("pickFile", [opts || {}]); },
    listen(opts) { return call("listen", [opts || {}]); },
    speak(text, opts) { return call("speak", [String(text == null ? "" : text), opts || {}]); },
    stopSpeaking() { return call("stopSpeaking", []); },
    location() { return call("location", []); },
    download(name, content, mime) { return call("download", [String(name || "download.txt"), typeof content === "string" ? content : JSON.stringify(content, null, 2), mime || "text/plain"]); },
    notify(title, body) { return call("notify", [String(title || ""), String(body || "")]); },
    copy(text) { return call("copy", [String(text == null ? "" : text)]); },
    vibrate(p) { return call("vibrate", [p]); },
    toast(text) { post({ type: "toast", text: String(text == null ? "" : text).slice(0, 200) }); },
    askCoach(text) { post({ type: "coach", text: String(text == null ? "" : text).slice(0, 4000) }); },
  };
  window.MIA = api;
  const report = (msg) => { const now = Date.now(); if (now - lastErr < 400) return; lastErr = now; post({ type: "error", message: String(msg).slice(0, 800) }); };
  addEventListener("error", (e) => report((e.message || "Script error") + (e.lineno > __OFFSET__ ? " (line " + (e.lineno - __OFFSET__) + " of the code)" : "")));
  addEventListener("unhandledrejection", (e) => { const r = e.reason; report("Unhandled error: " + (r && r.message ? r.message : r)); });
  addEventListener("submit", (e) => e.preventDefault(), true);
  addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("a[href]"); if (a && !a.getAttribute("href").startsWith("#")) e.preventDefault(); }, true);
  const size = () => post({ type: "height", h: Math.ceil(Math.max(document.body.scrollHeight, document.body.offsetHeight)) });
  addEventListener("DOMContentLoaded", () => { new ResizeObserver(size).observe(document.body); size(); post({ type: "ready" }); });
  addEventListener("load", size);
  if (boot.test) addEventListener("load", async () => {
    // Test run: look at the first screen, then use the tool like an impatient person would.
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const shown = (el) => el.getClientRects().length > 0;
    await wait(350);
    post({ type: "probe", text: document.body.innerText.trim().length, visual: [...document.body.querySelectorAll("canvas,svg,input,button,img")].filter(shown).length, width: document.documentElement.scrollWidth, room: innerWidth });
    const clicked = new WeakSet();
    for (let i = 0; i < 25; i++) {
      for (const el of document.querySelectorAll("input,textarea,select")) {
        if (el.dataset.miaTested || el.disabled || !shown(el) || /^(checkbox|radio|file|hidden|button|submit|color|range)$/.test(el.type)) continue;
        el.dataset.miaTested = "1";
        if (el.tagName !== "SELECT" && !el.value) el.value = el.type === "number" ? "5" : el.type === "date" ? boot.today : el.type === "time" ? "09:00" : /^(text|search|textarea)$/.test(el.type) ? "Test" : "";
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
      const next = [...document.querySelectorAll("button,[role=button],input[type=checkbox],.chip")].find((b) => !b.disabled && !clicked.has(b) && shown(b));
      if (!next) break;
      clicked.add(next);
      next.click();
      await wait(45);
    }
    await wait(450);
    post({ type: "tested" });
  });
})();`;
function appDocument(code, boot, color) {
  const cs = getComputedStyle(document.documentElement);
  const v = (k) => cs.getPropertyValue(k).trim().replace(/[<>;{}]/g, "");
  const dark = cs.colorScheme === "dark" || document.documentElement.dataset.theme === "dark";
  const theme = `:root{${APP_TOKENS.map((k) => `${k}:${v(k)}`).join(";")};--accent:${v(`--t-${color}`) || v("--accent")};--accent-soft:${v(`--t-${color}-w`) || v("--accent-weak")};--font:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace;color-scheme:${dark ? "dark" : "light"}}`;
  const json = JSON.stringify(boot).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  const page = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; form-action 'none'; base-uri 'none'">
<style>${theme}\n${APP_CSS}</style>
<script>${APP_BRIDGE.replace("__BOOT__", () => json)}<\/script>
</head><body>`;
  // Errors are reported with line numbers of the app's own code, so the AI can find them.
  return `${page.replaceAll("__OFFSET__", String(page.split("\n").length - 1))}${code}</body></html>`;
}
/**
 * Really run an AI-written app in an invisible phone-sized sandbox with every device and AI call stubbed.
 * Resolves a description of what went wrong, or null when it works (or the test couldn't finish).
 */
function testApp(code, { s, state }) {
  return new Promise((resolve) => {
    const token = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts allow-forms");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    // Kept on screen (browsers pause frames that are off screen), but invisible and untouchable.
    frame.style.cssText = "position:fixed;left:0;top:0;width:360px;height:640px;border:0;opacity:0;pointer-events:none;z-index:-1";
    const errors = [];
    const finish = () => {
      clearTimeout(timer);
      window.removeEventListener("message", onMsg);
      frame.remove();
      resolve(errors.length ? [...new Set(errors)].slice(0, 4).join(" ") : null);
    };
    const timer = setTimeout(finish, 12000);
    const reply = (seq, ok, value) => frame.contentWindow?.postMessage({ __mia: token, type: "ai:done", seq, ok, ...(ok ? { value } : { error: value }) }, "*");
    const onMsg = (e) => {
      if (e.source !== frame.contentWindow || e.data?.__mia !== token) return;
      const msg = e.data;
      if (msg.type === "error") errors.push(`Uncaught error: ${String(msg.message).slice(0, 400)}.`);
      else if (msg.type === "probe") {
        if (!msg.text && !msg.visual) errors.push("The first screen is empty: nothing is shown.");
        if (msg.width > msg.room + 6) errors.push(`On a ${msg.room}px-wide phone the content is ${msg.width}px wide, so it scrolls sideways.`);
      } else if (msg.type === "save" && String(msg.json).length > 100_000) errors.push("It saves more than 100 KB of data.");
      else if (msg.type === "ai") reply(msg.seq, false, "The AI is busy. Try again.");
      else if (msg.type === "call") {
        if (msg.name === "location") reply(msg.seq, false, "Location isn't available.");
        else reply(msg.seq, true, ["speak", "stopSpeaking", "download", "copy", "notify", "vibrate"].includes(msg.name) ? true : null);
      } else if (msg.type === "tested") finish();
    };
    window.addEventListener("message", onMsg);
    frame.srcdoc = appDocument(code, {
      id: token, test: true, state: state ?? null, today: dayKey(), user: { name: Core.profile().name },
      solution: { title: s.title, problem: String(s.problem || s.tagline || "").slice(0, 600) },
    }, s.color);
    document.body.append(frame);
  });
}
Core.setAppTester(testApp);

/** Run a long AI job for an app module, showing progress in whichever copy of the module is on screen. */
function runAppJob(ctx, label, job) {
  const { state } = ctx;
  if (state.busy) return;
  state.busy = { label, detail: "" };
  state.refresh?.();
  const progress = (p) => {
    if (!state.busy) return;
    state.busy.detail = p.phase === "fix" ? "Found a problem in the code. Fixing it…" : p.phase === "test" ? "Running it to check that everything works…" : p.bytes ? `Writing code · ${(p.bytes / 1024).toFixed(1)} KB` : p.phase === "plan" ? "Designing the tool…" : state.busy.detail;
    const el = state.root?.isConnected && $("[data-busy-detail]", state.root);
    if (el) el.textContent = state.busy.detail;
  };
  return job(progress)
    .then(() => { state.lastError = null; toast(`${label.replace(/…$/, "")}: done.`); })
    .catch((e) => toast(e.message, true))
    .finally(() => { state.busy = null; state.refresh?.(); });
}
Modules.app = {
  render({ m, state }) {
    const c = m.config;
    if (state.busy) {
      return `<div class="card app-busy"><div class="row"><span class="spinner"></span><b>${esc(state.busy.label)}</b></div>
        <p class="small muted" data-busy-detail style="margin-top:8px">${esc(state.busy.detail || "This usually takes about a minute.")}</p>
        <p class="xs muted" style="margin-top:12px">You can leave this page. The work continues and is saved when it's done.</p></div>`;
    }
    const bar = `<div class="app-bar"><span class="small muted row" style="gap:6px">${icon("code", 14)} Custom app${c.version ? ` · v${c.version}` : ""}</span>
      <div class="row" style="gap:6px">${c.code ? `<button class="btn sm" data-edit>${icon("wand", 14)} Edit with AI</button>` : ""}<button class="btn ghost icon sm" data-more aria-label="App options">${icon("more", 16)}</button></div></div>`;
    if (!c.code) {
      return `${bar}<div class="card empty-app"><h3>${esc(m.title)}</h3><p class="muted" style="margin:8px 0 14px">${esc(c.spec.slice(0, 300))}${c.spec.length > 300 ? "…" : ""}</p>
        <p class="small muted" style="margin-bottom:14px">This tool hasn't been coded yet.</p><button class="btn primary" data-build>${icon("wand", 15)} Build it now</button></div>`;
    }
    return `${bar}<div class="app-err" data-err ${state.lastError ? "" : "hidden"}><div class="grow" style="min-width:0"><b>This tool hit an error.</b> <span class="small" data-errmsg>${esc(state.lastError || "")}</span></div><button class="btn sm" data-fix>${icon("wand", 14)} Fix with AI</button></div>
      <iframe class="app-frame" data-frame title="${esc(m.title)}" sandbox="allow-scripts allow-forms allow-modals" referrerpolicy="no-referrer"></iframe>`;
  },
  bind(root, ctx) {
    const { s, m, d, state, askCoach, onCleanup } = ctx;
    state.root = root;
    state.refresh = ctx.rerender;
    if (state.busy) return;
    const c = m.config;
    $("[data-build]", root)?.addEventListener("click", () => runAppJob(ctx, "Coding this tool…", (p) => Core.buildApp(s.id, m.id, p)));
    $("[data-edit]", root)?.addEventListener("click", () => modal({
      title: `Edit ${m.title}`,
      body: `<p class="small muted">Describe what to change or add. The AI rewrites the code and keeps your saved data.</p>
        <textarea class="textarea" name="req" rows="4" maxlength="3000" placeholder="e.g. Add a weekly chart of my progress. Let me export my entries. Make the buttons bigger."></textarea>`,
      confirm: "Apply change",
      onConfirm: (form) => {
        const req = form.req.value.trim();
        if (req.length < 3) throw new Error("Describe the change you want.");
        runAppJob(ctx, "Applying your change…", (p) => Core.editApp(s.id, m.id, req, p));
      },
    }));
    $("[data-more]", root).onclick = (e) => openMenu(e.currentTarget, [
      ...(c.code ? [["code", "View code", () => modal({ title: `${m.title} · code`, body: `<pre class="code-view">${esc(c.code)}</pre>`, confirm: "Copy code", onConfirm: () => copyText(c.code) })]] : []),
      ...(c.prevCode ? [["refresh", "Undo last change", () => Core.undoApp(s.id, m.id).then(() => { toast("Restored the previous version."); state.refresh?.(); }, (err) => toast(err.message, true))]] : []),
      ["wand", c.code ? "Rebuild from scratch" : "Build it now", () => runAppJob(ctx, "Coding this tool…", (p) => Core.buildApp(s.id, m.id, p))],
      ["trash", "Reset saved data", () => confirmDialog("Reset this tool's data?", "Everything this tool saved will be cleared. Its code stays.", "Reset", async () => { await Core.saveAppState(s.id, m.id, null, ""); state.refresh?.(); }), true],
    ]);
    const frame = $("[data-frame]", root);
    if (!frame) return;
    const errBox = $("[data-err]", root);
    const showErr = (message) => { state.lastError = message; errBox.hidden = false; $("[data-errmsg]", errBox).textContent = message; };
    $("[data-fix]", root).onclick = () => runAppJob(ctx, "Fixing the bug…", (p) => Core.fixApp(s.id, m.id, state.lastError, p));
    const token = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
    const saved = d.apps[m.id];
    frame.srcdoc = appDocument(c.code, {
      id: token, state: saved?.state ?? null, today: ctx.today,
      user: { name: Core.profile().name },
      solution: { title: s.title, problem: String(s.problem || s.tagline || "").slice(0, 600) },
    }, s.color);
    let pending = null, timer = null, aiCalls = 0, heights = [];
    const flush = () => {
      clearTimeout(timer); timer = null;
      if (!pending) return;
      const p = pending; pending = null;
      Core.saveAppState(s.id, m.id, p.state, p.summary).catch((e) => toast(e.message, true));
    };
    const reply = (msg) => frame.contentWindow?.postMessage({ __mia: token, ...msg }, "*");
    const onMsg = async (e) => {
      if (e.source !== frame.contentWindow) return;
      const msg = e.data;
      if (!msg || msg.__mia !== token || typeof msg.type !== "string") return;
      if (msg.type === "height") {
        const h = clamp(Math.round(num(msg.h, 0)), 160, 20000), now = Date.now();
        heights = heights.filter((t) => now - t < 2000);
        if (Math.abs(h - frame.offsetHeight) > 2 && heights.length < 40) { heights.push(now); frame.style.height = `${h}px`; }
      } else if (msg.type === "save") {
        if (typeof msg.json !== "string") return;
        if (msg.json.length > 100_000) return showErr("The tool tried to save more than 100 KB of data, so it wasn't saved. Use Edit with AI to make it store less.");
        let st;
        try { st = JSON.parse(msg.json); } catch { return; }
        pending = { state: st, summary: typeof msg.summary === "string" ? msg.summary : pending?.summary ?? null };
        clearTimeout(timer);
        timer = setTimeout(flush, 500);
      } else if (msg.type === "ai") {
        if (++aiCalls > 60) return reply({ type: "ai:done", seq: msg.seq, ok: false, error: "This tool has made too many AI requests. Reload it to continue." });
        try { reply({ type: "ai:done", seq: msg.seq, ok: true, value: await Core.appAi(s.id, m.id, String(msg.prompt || ""), !!msg.json, msg.images) }); }
        catch (err) { reply({ type: "ai:done", seq: msg.seq, ok: false, error: err.message || "The AI request failed." }); }
      } else if (msg.type === "call") {
        const a = Array.isArray(msg.args) ? msg.args : [], o = a[0] && typeof a[0] === "object" ? a[0] : {};
        const str = (v, n) => String(v ?? "").slice(0, n);
        const run = {
          camera: () => Device.capturePhoto({ facing: o.facing === "user" ? "user" : "environment", title: str(o.title || "Take a photo", 60), hint: str(o.hint, 200) }),
          pickFile: () => Device.pickFile({ accept: str(o.accept, 200) }),
          listen: () => Device.listen({ lang: str(o.lang, 20) || undefined, title: str(o.title || "Listening…", 60) }),
          speak: () => Device.speak(str(a[0], 4000), { lang: str(a[1]?.lang, 20) || undefined, rate: clamp(num(a[1]?.rate, 1), 0.5, 2) }),
          stopSpeaking: () => Device.stopSpeaking(),
          location: () => Device.location(),
          download: () => Device.download(str(a[0], 80), str(a[1], 5_000_000), str(a[2], 60)),
          notify: async () => { const ok = await Device.notify(str(a[0], 80), str(a[1], 240)); if (!ok) toast(`${str(a[0], 80)}${a[1] ? `: ${str(a[1], 160)}` : ""}`); return ok; },
          copy: async () => { copyText(str(a[0], 100000)); return true; },
          vibrate: () => { try { return !!navigator.vibrate?.(Array.isArray(a[0]) ? a[0].slice(0, 20).map((x) => clamp(num(x, 0), 0, 5000)) : clamp(num(a[0], 200), 0, 5000)); } catch { return false; } },
        }[msg.name];
        if (!run) return reply({ type: "ai:done", seq: msg.seq, ok: false, error: `Unknown device feature: ${str(msg.name, 40)}` });
        try { reply({ type: "ai:done", seq: msg.seq, ok: true, value: (await run()) ?? null }); }
        catch (err) { reply({ type: "ai:done", seq: msg.seq, ok: false, error: err?.message || "That feature isn't available." }); }
      } else if (msg.type === "toast") toast(String(msg.text || "").slice(0, 200));
      else if (msg.type === "coach") { flush(); askCoach(String(msg.text || "").slice(0, 4000)); }
      else if (msg.type === "error") showErr(String(msg.message || "Unknown error").slice(0, 800));
    };
    window.addEventListener("message", onMsg);
    onCleanup(() => { window.removeEventListener("message", onMsg); flush(); });
  },
};

// ----- Photo / document check (camera + vision AI) -----
Modules.photo_check = {
  render({ m, d, state, compact }) {
    const c = m.config, list = (d.photos[m.id] || []).slice().reverse();
    const docs = c.input !== "photo";
    const last = list[0];
    if (compact) return `<div class="card"><div class="card-head"><h3>${icon("camera", 17)} ${esc(m.title)}</h3></div><div class="row" style="gap:12px">${last?.thumb ? `<img class="ph-thumb" src="${esc(last.thumb)}" alt="">` : `<span class="ph-thumb empty-ph">${icon("camera", 20)}</span>`}
      <div class="grow" style="min-width:0"><div class="small" style="font-weight:600">${last ? esc(last.verdict || "Last check") : "No checks yet"}</div><div class="xs muted">${last ? fmtDay(last.day) : esc(c.subject)}</div></div>
      ${c.input === "document" ? `<button class="btn sm primary" data-up>${icon("paperclip", 14)} Check</button>` : `<button class="btn sm primary" data-cam>${icon("camera", 14)} Check</button>`}</div></div>`;
    const p = state.pending;
    return `<div class="stack">
      <div class="card ph-hero">
        <div class="row" style="gap:14px;align-items:flex-start">
          <span class="ph-ico">${icon(docs && c.input === "document" ? "clipboard" : "camera", 22)}</span>
          <div class="grow"><h3 style="margin:0 0 4px">${esc(c.description || `Check ${c.subject} with AI`)}</h3><p class="small muted" style="margin:0">${docs && c.input === "document" ? "Upload" : "Photograph"}: ${esc(c.subject)}</p></div>
        </div>
        ${p ? `<div class="ph-pending">${p.thumb ? `<img src="${esc(p.thumb)}" alt="Your photo">` : `<div class="ph-file">${icon("clipboard", 22)}<span>${esc(p.name || "File")}</span></div>`}
          <div class="stack grow" style="gap:8px"><textarea class="textarea" rows="2" data-note placeholder="Add a note (optional): what changed, how it feels…">${esc(state.note || "")}</textarea>
          <div class="row" style="justify-content:flex-end"><button class="btn" data-discard ${state.busy ? "disabled" : ""}>Discard</button><button class="btn primary" data-analyze ${state.busy ? "disabled" : ""}>${state.busy ? `<span class="spinner"></span> Analysing…` : `${icon("sparkles", 15)} Analyse`}</button></div></div></div>`
        : `<div class="row wrap" style="gap:8px">${c.input !== "document" ? `<button class="btn primary" data-cam>${icon("camera", 16)} Take photo</button>` : ""}
            <button class="btn${c.input === "document" ? " primary" : ""}" data-up>${icon(docs ? "paperclip" : "image", 16)} ${docs ? "Upload file or photo" : "Upload photo"}</button></div>`}
      </div>
      ${state.result ? Modules.photo_check.entry(state.result, true) : ""}
      ${c.metrics.length && list.length > 1 ? `<div class="card"><div class="card-head"><h3>${icon("chart", 17)} Progress</h3></div>${c.metrics.map((mt) => {
        const ser = list.slice().reverse().filter((x) => typeof x.values?.[mt.label] === "number").map((x) => ({ day: x.day, v: x.values[mt.label] }));
        return ser.length ? `<div class="small" style="font-weight:600;margin:8px 0 4px">${esc(mt.label)}${mt.unit ? ` <span class="muted">(${esc(mt.unit)})</span>` : ""}</div>${lineChart(ser, {})}` : "";
      }).join("")}</div>` : ""}
      ${list.length ? `<div class="card"><div class="card-head"><h3>${icon("clock", 17)} History (${list.length})</h3></div><div class="ph-grid">${list.map((x) => `<button class="ph-cell" data-open="${x.id}">${x.thumb ? `<img src="${esc(x.thumb)}" alt="">` : `<span class="ph-file">${icon("clipboard", 18)}</span>`}<span class="xs">${fmtDay(x.day)}</span>${x.verdict ? `<span class="xs muted ell">${esc(x.verdict)}</span>` : ""}</button>`).join("")}</div></div>`
        : `<div class="empty">${icon(docs ? "clipboard" : "camera", 26)}<div class="small">Your checks will appear here so you can see change over time.</div></div>`}
    </div>`;
  },
  entry(x, fresh) {
    return `<div class="card ph-result${fresh ? " fresh" : ""}"><div class="card-head"><h3>${icon("sparkles", 17)} ${esc(x.verdict || "Result")}</h3><span class="xs muted">${fmtDay(x.day)}</span></div>
      <div class="ph-res">${x.thumb ? `<img src="${esc(x.thumb)}" alt="">` : ""}<div class="grow" style="min-width:0">
      ${Object.keys(x.values || {}).length ? `<div class="row wrap" style="gap:6px;margin-bottom:10px">${Object.entries(x.values).map(([k, v]) => `<span class="badge">${esc(k)}: <b>${esc(fmtNum(v))}</b></span>`).join("")}</div>` : ""}
      <div class="prose">${md(x.analysis)}</div>
      ${x.tip ? `<div class="ph-tip">${icon("bulb", 15)} ${esc(x.tip)}</div>` : ""}
      ${x.note ? `<p class="xs muted">Your note: ${esc(x.note)}</p>` : ""}
      <div class="row" style="gap:6px;margin-top:10px"><button class="btn sm" data-say="${x.id}">${icon("speaker", 14)} Read aloud</button><button class="btn sm" data-ask="${x.id}">${icon("message", 14)} Ask coach</button>${fresh ? "" : `<button class="btn sm ghost" data-del="${x.id}">${icon("trash", 14)} Delete</button>`}</div></div></div></div>`;
  },
  bind(root, { s, m, d, state, rerender, askCoach, compact }) {
    const c = m.config;
    const take = async (file) => {
      try {
        let input;
        if (file) {
          const f = await Device.pickFile({ accept: c.input === "photo" ? "image/*" : "image/*,.pdf,.txt,.md,.csv,.json" });
          if (!f) return;
          input = { name: f.name, dataUrl: f.dataUrl && (f.type.startsWith("image/") || f.type === "application/pdf") ? f.dataUrl : "", text: f.text || "" };
          if (input.dataUrl && f.type.startsWith("image/")) input.thumb = await Device.thumb(input.dataUrl);
          if (!input.dataUrl && !input.text) throw new Error("That file type can't be read. Use a photo, PDF or text file.");
        } else {
          const shot = await Device.capturePhoto({ facing: c.facing, title: m.title, hint: `Photograph: ${c.subject}` });
          if (!shot) return;
          input = { dataUrl: shot, thumb: await Device.thumb(shot), name: "Photo" };
        }
        state.pending = input; state.result = null; state.note = "";
        if (compact) location.hash = `#s-${s.id}-${m.id}`;
        rerender();
      } catch (e) { toast(e.message, true); }
    };
    $$("[data-cam]", root).forEach((b) => (b.onclick = () => take(false)));
    const up = $("[data-up]", root); if (up) up.onclick = () => take(true);
    const note = $("[data-note]", root); if (note) note.oninput = () => { state.note = note.value; };
    const dis = $("[data-discard]", root); if (dis) dis.onclick = () => { state.pending = null; rerender(); };
    const an = $("[data-analyze]", root);
    if (an) an.onclick = async () => {
      state.busy = true; rerender();
      try { state.result = await Core.analyzePhoto(s.id, m.id, state.pending, state.note || ""); state.pending = null; state.note = ""; }
      catch (e) { toast(e.message, true); }
      state.busy = false; rerender();
    };
    const all = d.photos[m.id] || [];
    const byId = (id) => (state.result?.id === id ? state.result : all.find((x) => x.id === id));
    $$("[data-open]", root).forEach((b) => (b.onclick = () => { state.result = byId(b.dataset.open); rerender(); root.scrollIntoView?.({ block: "start", behavior: "smooth" }); }));
    $$("[data-say]", root).forEach((b) => (b.onclick = () => { const x = byId(b.dataset.say); if (x) Device.speak(`${x.verdict || ""}. ${x.analysis} ${x.tip || ""}`); }));
    $$("[data-ask]", root).forEach((b) => (b.onclick = () => { const x = byId(b.dataset.ask); if (x) askCoach(`My "${m.title}" check on ${x.day} said:\n\n${x.analysis}\n\nTip: ${x.tip}\n\nWhat should I do next?`); }));
    $$("[data-del]", root).forEach((b) => (b.onclick = async () => { await Core.deletePhoto(s.id, m.id, b.dataset.del); if (state.result?.id === b.dataset.del) state.result = null; rerender(); }));
  },
};

// ----- Voice practice (speak + listen role-play with scored feedback) -----
Modules.voice_practice = {
  render({ m, d, state, compact }) {
    const c = m.config, hist = (d.voice[m.id] || []).slice().reverse();
    if (compact) return `<div class="card"><div class="card-head"><h3>${icon("mic", 17)} ${esc(m.title)}</h3></div><div class="row" style="gap:12px"><span class="ph-thumb empty-ph">${icon("mic", 20)}</span><div class="grow"><div class="small" style="font-weight:600">${hist[0] ? `Last score ${hist[0].score}/10` : "Not practised yet"}</div><div class="xs muted">${esc(c.scenarios[0].name)}</div></div><a class="btn sm primary" href="#" data-go>${icon("mic", 14)} Practise</a></div></div>`;
    const run = state.run;
    if (!run) {
      return `<div class="stack">
        <div class="vp-scenarios">${c.scenarios.map((sc, i) => `<div class="card vp-sc"><div class="row" style="gap:10px"><span class="ph-ico">${icon("headphones", 20)}</span><h3 style="margin:0">${esc(sc.name)}</h3></div>
          ${sc.goal ? `<p class="small" style="margin:10px 0 4px"><b>Your goal:</b> ${esc(sc.goal)}</p>` : ""}<p class="xs muted" style="margin:0 0 12px">${esc(sc.role)}</p>
          <button class="btn primary" data-start="${i}">${icon("play", 15)} Start speaking</button></div>`).join("")}</div>
        ${state.feedback ? Modules.voice_practice.fb(state.feedback) : ""}
        ${hist.length ? `<div class="card"><div class="card-head"><h3>${icon("chart", 17)} Your scores</h3></div>${lineChart(hist.slice().reverse().map((x) => ({ day: x.day, v: x.score })), { min: 0, max: 10 })}
          <div class="list" style="margin-top:10px">${hist.slice(0, 8).map((x, i) => `<div class="list-row"><div class="grow"><div class="small">${esc(x.scenario)} · <b>${x.score}/10</b></div><div class="xs muted">${fmtDay(x.day)} · ${esc(x.summary || "")}</div></div><button class="btn sm" data-fb="${i}">View</button></div>`).join("")}</div></div>` : ""}
        <p class="xs muted">Works best in Chrome, Edge or Safari with a microphone. You can always type your answers instead.</p>
      </div>`;
    }
    const sc = c.scenarios[run.sc];
    return `<div class="card vp-live">
      <div class="row spread wrap"><div><div class="xs muted">Practising</div><h3 style="margin:0">${esc(sc.name)}</h3></div>
        <div class="row" style="gap:6px"><button class="btn sm ${run.autoSpeak ? "on" : ""}" data-auto title="Read the partner's lines aloud">${icon("speaker", 14)} ${run.autoSpeak ? "Voice on" : "Voice off"}</button><button class="btn sm" data-end ${run.busy ? "disabled" : ""}>End & get feedback</button></div></div>
      <div class="vp-thread" data-thread>${run.turns.map((t) => `<div class="vp-msg ${t.role}"><span class="xs muted">${t.role === "user" ? "You" : "Partner"}</span><div>${esc(t.content)}</div></div>`).join("")}
        ${run.busy ? `<div class="vp-msg assistant"><span class="xs muted">Partner</span><div class="typing"><i></i><i></i><i></i></div></div>` : ""}
        ${run.partial ? `<div class="vp-msg user live"><span class="xs muted">You (listening…)</span><div>${esc(run.partial)}</div></div>` : ""}</div>
      <div class="vp-controls">
        <button class="vp-mic ${run.listening ? "rec" : ""}" data-mic ${run.busy ? "disabled" : ""} aria-label="${run.listening ? "Stop and send" : "Speak"}">${icon(run.listening ? "stop" : "mic", 28)}</button>
        <div class="xs muted" style="text-align:center">${run.listening ? "Listening… tap to send" : run.busy ? "Partner is thinking…" : "Tap the mic and answer out loud"}</div>
        <form class="row" data-type style="gap:6px;width:100%"><input class="input" placeholder="…or type your answer" ${run.busy ? "disabled" : ""}><button class="btn" ${run.busy ? "disabled" : ""}>Send</button></form>
      </div>
    </div>`;
  },
  fb(f) {
    return `<div class="card vp-fb"><div class="card-head"><h3>${icon("target", 17)} Feedback: ${esc(f.scenario)}</h3><span class="vp-score">${f.score}<small>/10</small></span></div>
      ${f.summary ? `<p>${esc(f.summary)}</p>` : ""}
      <div class="grid2">${f.strengths?.length ? `<div><div class="small" style="font-weight:600;color:var(--ok)">What went well</div><ul class="small">${f.strengths.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
      ${f.improve?.length ? `<div><div class="small" style="font-weight:600;color:var(--warn)">Work on</div><ul class="small">${f.improve.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}</div>
      ${f.phrases?.length ? `<div class="small" style="font-weight:600;margin-top:8px">Say it better</div><div class="stack" style="gap:6px;margin-top:6px">${f.phrases.map((p) => `<div class="vp-phrase">${p.said ? `<s class="muted">${esc(p.said)}</s>` : ""}<div>${esc(p.better)}</div></div>`).join("")}</div>` : ""}
    </div>`;
  },
  bind(root, { s, m, d, state, rerender, onCleanup }) {
    const c = m.config;
    const live = $("[data-go]", root); if (live) live.href = `#s-${s.id}-${m.id}`;
    const hist = (d.voice[m.id] || []).slice().reverse();
    $$("[data-fb]", root).forEach((b) => (b.onclick = () => { state.feedback = hist[b.dataset.fb]; rerender(); }));
    const scrollDown = () => { const t = $("[data-thread]", root); if (t) t.scrollTop = t.scrollHeight; };
    const lang = c.language || undefined;
    const partnerSays = async () => {
      const run = state.run;
      run.busy = true; rerender();
      try {
        const line = await Core.voiceTurn(s.id, m.id, run.sc, run.turns);
        if (state.run !== run) return;
        run.turns.push({ role: "assistant", content: line });
        run.busy = false; rerender();
        if (run.autoSpeak) await Device.speak(line, { lang });
      } catch (e) { run.busy = false; toast(e.message, true); rerender(); }
    };
    const userSays = (text) => {
      text = String(text || "").trim();
      if (!text || !state.run) return;
      state.run.turns.push({ role: "user", content: text });
      partnerSays();
    };
    $$("[data-start]", root).forEach((b) => (b.onclick = async () => {
      const sc = c.scenarios[+b.dataset.start];
      state.feedback = null;
      state.run = { sc: +b.dataset.start, turns: sc.opening ? [{ role: "assistant", content: sc.opening }] : [], autoSpeak: Device.supports.speechOut, busy: false };
      rerender();
      if (sc.opening && state.run.autoSpeak) Device.speak(sc.opening, { lang });
      else if (!sc.opening) partnerSays();
    }));
    const run = state.run;
    if (!run) return;
    scrollDown();
    // Re-renders also run cleanups; only stop the mic and voice when the tool has really left the screen.
    onCleanup(() => setTimeout(() => { if (!root.isConnected || !$(".vp-live", root)) { state.rec?.stop(); if (!root.isConnected) Device.stopSpeaking(); } }, 0));
    $("[data-auto]", root).onclick = () => { run.autoSpeak = !run.autoSpeak; if (!run.autoSpeak) Device.stopSpeaking(); rerender(); };
    $("[data-type]", root).onsubmit = (e) => { e.preventDefault(); const inp = $("input", e.target); const v = inp.value; inp.value = ""; userSays(v); };
    $("[data-mic]", root).onclick = () => {
      if (run.listening) { state.rec?.stop(); return; }
      Device.stopSpeaking();
      let said = "";
      run.partial = "";
      state.rec = Device.recognize({
        lang,
        onPartial: (p) => { run.partial = `${said} ${p}`.trim(); const t = $("[data-thread] .live div", root); if (t) t.textContent = run.partial; else rerender(); scrollDown(); },
        onFinal: (f) => { said = `${said} ${f}`.trim(); run.partial = said; rerender(); scrollDown(); },
        onEnd: (reason) => {
          run.listening = false; state.rec = null;
          const text = (said || run.partial || "").trim();
          run.partial = "";
          if (reason === "not_granted") toast("Microphone permission was blocked. Type your answer instead.", true);
          if (state.run === run) { if (text) userSays(text); else rerender(); }
        },
      });
      if (!state.rec) { toast("Voice input isn't supported in this browser. Type your answer instead.", true); return; }
      run.listening = true; rerender();
    };
    $("[data-end]", root).onclick = async () => {
      state.rec?.stop(); Device.stopSpeaking();
      run.busy = true; rerender();
      try { state.feedback = await Core.voiceFeedback(s.id, m.id, run.sc, run.turns); state.run = null; }
      catch (e) { toast(e.message, true); run.busy = false; }
      rerender();
      if (state.feedback && run.autoSpeak) Device.speak(`You scored ${state.feedback.score} out of 10. ${state.feedback.summary || ""}`, { lang });
    };
  },
};
