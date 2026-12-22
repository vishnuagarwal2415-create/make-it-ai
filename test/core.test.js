// Tests for the browser core (public/js) run in a VM with an in-memory platform.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

function loadCore({ ai = null } = {}) {
  const store = new Map();
  const ctx = vm.createContext({ console, structuredClone, setTimeout, clearTimeout, AbortController, Date, Math, JSON });
  const platform = `const Platform = { kind: "test", ai: { available: ${!!ai}, web: ${!!ai?.research}, research: (...a) => globalThis.__ai.research(...a), json: (...a) => globalThis.__ai.json(...a), chat: (...a) => globalThis.__ai.chat(...a) },
    store: { async loadAll() { return Object.fromEntries(globalThis.__store); }, async set(k, v) { globalThis.__store.set(k, structuredClone(v)); }, async del(k) { globalThis.__store.delete(k); } } };`;
  ctx.__store = store;
  ctx.__ai = ai;
  const src = ["icons", "library", "demo"].map((f) => fs.readFileSync(`public/js/${f}.js`, "utf8")).join("\n") + "\n" + platform + "\n" + fs.readFileSync("public/js/core.js", "utf8") + "\nObject.assign(globalThis, { Core, dayKey, addDays, normalizeModule, compileFormula, extractCode, checkCode, auditModules, applyReview, splitActions, MAX_APPS });";
  vm.runInContext(src, ctx);
  return { Core: ctx.Core, store, ctx };
}

test("sample mode: eyes problem builds a full working solution with an eye test", async () => {
  const { Core, store } = loadCore();
  await Core.init({ name: "Ravi" });
  const b = await Core.startBuild("I want to remove my specs, my eyesight is getting worse");
  assert.ok(b.questions.length >= 3);
  const answers = Object.fromEntries(b.questions.map((q) => [q.id, q.options[0] || "not sure"]));
  const s = await Core.generate(b.id, answers);
  const types = s.modules.map((m) => m.type);
  for (const t of ["vision_test", "routine", "reminders", "session", "recommendations", "tracker"]) assert.ok(types.includes(t), `has ${t}`);
  assert.ok(store.has(`s_${s.id}`) && store.has(`d_${s.id}`));
  assert.equal(Core.inbox().length, 1, "welcome message delivered");
  await Core.ensureDaily(s.id);
  await Core.ensureDaily(s.id);
  assert.equal(Core.inbox().filter((m) => m.kind === "daily").length, 1, "one daily plan per day");
  assert.match(Core.summarize(s, Core.data(s.id)), /Eye test: not taken yet/);
});

test("routine streak, tracker series and coach chat", async () => {
  const { Core, ctx } = loadCore();
  await Core.init({ name: "Mia" });
  const b = await Core.startBuild("I can't sleep before 2am and I am tired every day");
  const s = await Core.generate(b.id, {});
  const routine = s.modules.find((m) => m.type === "routine");
  const tracker = s.modules.find((m) => m.type === "tracker");
  const d = Core.data(s.id);
  const today = ctx.dayKey();
  d.routine[routine.id] = { [today]: routine.config.items.map((_, i) => i) };
  d.logs[tracker.id] = [{ day: today, values: { 0: 6.5 } }];
  await Core.saveData(s.id, d);
  assert.equal(Core.routineStreak(routine, Core.data(s.id)), 1);
  assert.deepEqual(Core.trackerSeries(tracker, Core.data(s.id), 0).map((p) => p.v), [6.5]);
  const c = await Core.newConversation(s.id);
  let streamed = "";
  const reply = await Core.sendMessage(c.id, "How am I doing?", (t) => { streamed = t; });
  assert.ok(reply.length > 20);
  assert.equal(streamed.trim(), ctx.splitActions(reply).text);
  assert.equal(ctx.splitActions(reply).actions[0].do, "open");
  assert.equal(Core.conversation(c.id).messages.length, 2);
  assert.equal(Core.conversation(c.id).title, "How am I doing?");
});

test("live mode: AI output is normalized; invalid modules dropped; memory saved; refine keeps module ids", async () => {
  const calls = [];
  const solutionJson = {
    title: "Run a 5K", icon: "dumbbell", color: "green", tagline: "From couch to 5K", category: "Fitness", summary: "A plan.",
    modules: [
      { type: "routine", title: "Daily", config: { items: [{ label: "Walk 10 min", time: "7:30", detail: "Easy pace" }] } },
      { type: "tracker", title: "Runs", config: { metrics: [{ label: "Distance", unit: "km", type: "number", min: 0, max: 10, goal: 5 }] } },
      { type: "bogus", title: "X", config: {} },
      { type: "checkup", title: "Bad", config: { questions: [] } },
    ],
    coach_prompt: "Coach them.", first_message: "Start with a walk.", starters: ["Hi"], memory: ["Has a bad knee"],
  };
  const ai = {
    async json(prompt, { tier }) {
      calls.push(tier);
      if (prompt.includes("intake step")) return { known: ["Has a dog"], questions: [{ question: "How fit are you?", placeholder: "e.g.", options: ["Not at all", "Somewhat"] }] };
      return structuredClone(solutionJson);
    },
  };
  const { Core } = loadCore({ ai });
  await Core.init({ name: "Lee" });
  const b = await Core.startBuild("I want to run a 5K race this summer");
  assert.deepEqual(b.known, ["Has a dog"]);
  const s = await Core.generate(b.id, { q1: "Not at all" });
  assert.deepEqual(calls, ["quick", "default", "medium"], "questions, design, then a review");
  assert.deepEqual(s.modules.map((m) => m.type), ["routine", "tracker"]);
  assert.equal(s.modules[0].config.items[0].time, "07:30");
  assert.deepEqual(Core.facts().map((f) => f.text), ["Has a bad knee"]);
  const ids = s.modules.map((m) => m.id);
  const r = await Core.refine(s.id, "Make it harder");
  assert.deepEqual(r.modules.map((m) => m.id), ids);
});

test("checkup normalization computes score range and default bands", () => {
  const { ctx } = loadCore();
  const m = ctx.normalizeModule({ type: "checkup", title: "Stress", config: { questions: [
    { text: "Q1", options: [{ label: "a", score: 0 }, { label: "b", score: 3 }] },
    { text: "Q2", options: [{ label: "a", score: 1 }, { label: "b", score: 2 }] },
  ] } });
  assert.equal(m.config.minScore, 1);
  assert.equal(m.config.maxScore, 5);
  assert.equal(m.config.bands.length, 3);
});

test("formula engine: precedence, functions, bands of safety", () => {
  const { ctx } = loadCore();
  const f = (src, vars = [], env = {}) => ctx.compileFormula(src, vars)(Object.assign(Object.create(null), env));
  assert.equal(f("2 + 3 * 4"), 14);
  assert.equal(f("(2 + 3) * 4"), 20);
  assert.equal(f("-2 ^ 2"), -4);
  assert.equal(f("2 ^ 3 ^ 2"), 512);
  assert.equal(f("weight / (height / 100) ^ 2", ["weight", "height"], { weight: 72, height: 180 }).toFixed(2), "22.22");
  assert.equal(f("if(male, 5, -161)", ["male"], { male: 0 }), -161);
  assert.equal(f("a > 3 ? 1 : 2", ["a"], { a: 5 }), 1);
  assert.equal(f("round(10 / 3, 2) + max(1, 4, 2) + abs(-1)"), 3.33 + 4 + 1);
  assert.equal(f("pi > 3 && e < 3"), 1);
  for (const bad of ["constructor", "a.b", "alert(1)", "toString()", "1 +", "(1", "__proto__", "x[0]", "1;2"]) {
    assert.throws(() => ctx.compileFormula(bad, ["a"]), undefined, bad);
  }
});

test("new module types normalize safely", () => {
  const { ctx } = loadCore();
  const calc = ctx.normalizeModule({ type: "calculator", title: "Loan", config: {
    inputs: [{ key: "Amount", label: "Amount", default: 1000 }, { key: "rate", label: "Rate", default: 5 }, { key: "max", label: "Bad key" }],
    outputs: [{ key: "interest", label: "Interest", formula: "amount * rate / 100" }, { label: "Total", formula: "amount + interest" }, { label: "Broken", formula: "amount + nope" }, { label: "Evil", formula: "constructor.constructor('x')()" }],
  } });
  assert.deepEqual(Array.from(calc.config.inputs, (x) => x.key), ["amount", "rate"]);
  assert.deepEqual(Array.from(calc.config.outputs, (x) => x.label), ["Interest", "Total"]);
  assert.equal(ctx.normalizeModule({ type: "ai_tool", config: { inputs: [] } }), null, "ai_tool needs instructions");
  const tool = ctx.normalizeModule({ type: "ai_tool", title: "Writer", config: { instructions: "Write it", inputs: [{ label: "Tone", type: "select", options: ["One"] }] } });
  assert.equal(tool.config.inputs[0].type, "text", "a select with one option becomes text");
  const list = ctx.normalizeModule({ type: "list", config: { items: ["Passport", { label: "Charger", group: "Tech" }], resets: "weekly" } });
  assert.equal(list.config.items.length, 2);
  assert.equal(list.config.resets, "weekly");
  const routine = ctx.normalizeModule({ type: "routine", config: { items: [{ label: "Legs", days: [1, 4, 9] }, { label: "Walk", days: [0, 1, 2, 3, 4, 5, 6] }] } });
  assert.deepEqual(Array.from(routine.config.items[0].days), [1, 4]);
  assert.equal(routine.config.items[1].days, undefined, "every day needs no days field");
  const app = ctx.normalizeModule({ type: "app", title: "Planner", config: { spec: "A planner" } });
  assert.equal(app.config.code, "");
  assert.equal(app.config.version, 0);
});

test("code helpers: extract code from replies and catch syntax errors", () => {
  const { ctx } = loadCore();
  assert.equal(ctx.extractCode("```html\n<div>hi</div>\n```"), "<div>hi</div>");
  assert.equal(ctx.extractCode("Here you go:\n```html\n<p>x</p>\n```\nEnjoy"), "<p>x</p>");
  const full = ctx.extractCode("<!doctype html><html><head><style>p{}</style></head><body><p>a</p><script>1</script></body></html>");
  assert.match(full, /<style>p\{\}<\/style>/);
  assert.match(full, /<p>a<\/p><script>1<\/script>/);
  const ok = `<div id="a"></div><script>document.getElementById("a").textContent = "ok";</script>`;
  assert.equal(ctx.checkCode(ok), null);
  assert.match(ctx.checkCode(`<div id="app"></div><script>const total = ;</script>`), /syntax error/i);
  assert.match(ctx.checkCode(`<div id="app"></div><script src="https://x.test/a.js"></script>`), /external/);
});

test("live mode: custom app is coded, checked and repaired; refine keeps the code", async () => {
  const chats = [];
  const goodCode = `<div id="out"></div><script>(() => { const st = MIA.state || { n: 0 }; document.getElementById("out").textContent = st.n; })();</script>`;
  const ai = {
    async json(prompt) {
      if (prompt.includes("intake step")) return { known: [], questions: [{ question: "How much debt?", placeholder: "", options: [] }] };
      return { title: "Debt Free", icon: "wallet", color: "green", tagline: "Pay it off", category: "Money", summary: "s",
        modules: [{ type: "app", title: "Payoff planner", config: { spec: "Compare snowball and avalanche payoff for the user's debts." } },
          { type: "ledger", title: "Spending", config: { currency: "₹", categories: [{ name: "Food", budget: 5000 }] } },
          { type: "app", title: "Two" , config: { spec: "x" } }, { type: "app", title: "Three", config: { spec: "y" } }, { type: "app", title: "Four", config: { spec: "z" } }],
        coach_prompt: "c", first_message: "f", starters: [], memory: [] };
    },
    async chat({ system, messages, kind, onText }) {
      chats.push({ kind, user: messages[0].content, system });
      const reply = messages[0].content.includes("has a problem") ? goodCode : messages[0].content.includes("Payoff planner") ? "```html\n<div></div><script>const broken = ;</script>\n```" : goodCode;
      onText(reply);
      return reply;
    },
  };
  const { Core } = loadCore({ ai });
  await Core.init({ name: "Asha" });
  const b = await Core.startBuild("I have 3 credit cards and a car loan and want to be debt free");
  const events = [];
  const s = await Core.generate(b.id, { q1: "about 4 lakh" }, (p) => events.push(p.phase));
  const apps = s.modules.filter((m) => m.type === "app");
  assert.equal(apps.length, 3, "at most 3 apps are kept");
  const planner = apps.find((m) => m.title === "Payoff planner");
  assert.equal(planner.config.code, goodCode, "syntax error was repaired");
  assert.equal(planner.config.version, 1);
  assert.ok(chats.every((c) => c.kind === "code"));
  assert.ok(chats[0].system.includes("MIA.save") && chats[0].user.includes("snowball"), "code prompt has the runtime docs and the spec");
  for (const ph of ["plan", "planned", "code-start", "fix", "code-done"]) assert.ok(events.includes(ph), `progress: ${ph}`);
  // app state flows into the coach's data summary
  await Core.saveAppState(s.id, planner.id, { debts: 3 }, "Avalanche saves ₹18,000");
  assert.match(Core.summarize(Core.solution(s.id), Core.data(s.id)), /Avalanche saves/);
  // edit keeps an undo copy
  await Core.editApp(s.id, planner.id, "Add a chart", () => {});
  let m = Core.solution(s.id).modules.find((x) => x.id === planner.id);
  assert.equal(m.config.version, 2);
  assert.equal(m.config.prevCode, goodCode);
  await Core.undoApp(s.id, planner.id);
  // refine with an unchanged spec keeps the code without re-coding it
  const before = chats.length;
  ai.json = async () => ({ ...(await (async () => ({ title: "Debt Free", modules: [{ type: "app", title: "Payoff planner", config: { spec: planner.config.spec } }, { type: "ledger", title: "Spending", config: { currency: "₹", categories: [{ name: "Food", budget: 4000 }] } }], coach_prompt: "c", first_message: "Updated", starters: [], memory: [] }))()) });
  const r = await Core.refine(s.id, "Lower my food budget");
  m = r.modules.find((x) => x.title === "Payoff planner");
  assert.equal(m.id, planner.id);
  assert.ok(m.config.code.length > 20, "code kept");
  assert.equal(chats.length, before, "no new code generation needed");
});

test("add, run and remove tools; ledger totals; weekly routine", async () => {
  const { Core, ctx } = loadCore();
  await Core.init({ name: "Lee" });
  const b = await Core.startBuild("I want to save money and stop overspending");
  const s = await Core.generate(b.id, {});
  const types = s.modules.map((m) => m.type);
  assert.ok(types.includes("ledger") && types.includes("calculator"), "money sample uses a ledger and a calculator");
  const res = await Core.addTool(s.id, "Add a packing list for my trip", () => {});
  assert.equal(res.module.type, "list");
  assert.ok(Core.solution(s.id).modules.some((m) => m.id === res.module.id));
  const tool = await Core.addTool(s.id, "Make me a negotiation script writer");
  assert.equal(tool.module.type, "ai_tool");
  let streamed = "";
  const out = await Core.runTool(s.id, tool.module.id, ["Ask for a raise"], (t) => { streamed = t; });
  assert.ok(out.length > 50 && streamed === out);
  assert.equal(Core.data(s.id).tools[tool.module.id].length, 1);
  await Core.removeModule(s.id, tool.module.id);
  assert.ok(!Core.solution(s.id).modules.some((m) => m.id === tool.module.id));
  assert.equal(Core.data(s.id).tools[tool.module.id], undefined, "its data is removed");
  // ledger
  const ledger = Core.solution(s.id).modules.find((m) => m.type === "ledger");
  const d = Core.data(s.id);
  const today = ctx.dayKey();
  d.ledger[ledger.id] = [{ id: 1, day: today, amount: 40, category: "Groceries", kind: "out" }, { id: 2, day: today, amount: 25.5, category: "Eating out", kind: "out" }, { id: 3, day: today, amount: 3000, category: "Income", kind: "in" }];
  await Core.saveData(s.id, d);
  const t = Core.ledgerTotals(ledger, Core.data(s.id), today);
  assert.equal(t.spent, 65.5);
  assert.equal(t.income, 3000);
  assert.equal(t.byCat.find((x) => x.name === "Groceries").spent, 40);
  assert.ok(t.budget > 0);
  assert.match(Core.summarize(Core.solution(s.id), Core.data(s.id)), /Ledger "Spending"/);
  // weekly routine: a rest day doesn't break the streak
  const routine = { id: "r", type: "routine", config: { items: [{ label: "Gym", days: [new Date().getDay()] }] } };
  const rd = { routine: { r: { [today]: [0] } } };
  assert.equal(Core.routineDayPct(routine, rd, today), 1);
  assert.equal(Core.routineDayPct(routine, rd, ctx.addDays(today, -1)), null, "rest day");
  rd.routine.r[ctx.addDays(today, -7)] = [0];
  assert.equal(Core.routineStreak(routine, rd), 2, "streak spans rest days");
});

test("photo check and voice practice: normalize, sample mode, live vision and chat images", async () => {
  const { Core, ctx } = loadCore();
  const pc = ctx.normalizeModule({ type: "photo_check", title: "Skin check", purpose: "Track your skin", config: { what_to_photograph: "your cheeks", instructions: "Rate redness", metrics: [{ label: "Redness", unit: "/10", better: "lower" }, { nolabel: 1 }], camera: "front", input: "weird" } });
  assert.equal(pc.purpose, "Track your skin");
  assert.equal(pc.config.facing, "user");
  assert.equal(pc.config.input, "photo");
  assert.equal(pc.config.metrics.length, 1);
  assert.equal(ctx.normalizeModule({ type: "voice_practice", title: "x", config: { scenarios: [{ name: "no role" }] } }), null);

  await Core.init({ name: "Ana" });
  const b = await Core.startBuild("I have a job interview and I freeze when I speak");
  const s = await Core.generate(b.id, {});
  assert.ok(s.expert);
  const vp = s.modules.find((m) => m.type === "voice_practice");
  assert.ok(vp, "speaking problems get voice practice");
  const line = await Core.voiceTurn(s.id, vp.id, 0, [{ role: "assistant", content: vp.config.scenarios[0].opening }, { role: "user", content: "I am a designer with five years of experience" }]);
  assert.ok(line.length > 5);
  const fb = await Core.voiceFeedback(s.id, vp.id, 0, [{ role: "user", content: "um I like design um" }]);
  assert.ok(fb.score >= 1 && fb.score <= 10);
  assert.equal(Core.data(s.id).voice[vp.id].length, 1);
  assert.match(Core.summarize(Core.solution(s.id), Core.data(s.id)), /Voice practice "Practice": .*score/);

  // live: vision JSON gets the image; chat sends the image only on the latest turn and stores only thumbnails
  const seen = [];
  const ai = {
    async json(prompt, opts) { seen.push({ kind: "json", opts }); return { analysis: "Mild redness on the left cheek.", values: { Redness: "4" }, verdict: "Improving", tip: "Keep the routine." }; },
    async chat({ messages }) { seen.push({ kind: "chat", messages }); return "Looks better than last week."; },
  };
  const live = loadCore({ ai });
  await live.Core.init({ name: "Ana" });
  const sol = await live.Core.addFromLibrary(vm.runInContext("[...LIBRARY_INDEX.keys()][0]", live.ctx));
  sol.modules.push({ ...pc, id: "photo-skin" });
  await live.Core.saveSolution(sol);
  const img = "data:image/jpeg;base64,AAAA";
  const e = await live.Core.analyzePhoto(sol.id, "photo-skin", { dataUrl: img, thumb: "data:image/jpeg;base64,BB" }, "after 1 week");
  assert.deepEqual(Array.from(seen[0].opts.images), [img]);
  assert.equal(e.values.Redness, 4);
  assert.equal(live.Core.data(sol.id).photos["photo-skin"].length, 1);
  await assert.rejects(live.Core.analyzePhoto(sol.id, "photo-skin", {}, ""), /photo or a file/);
  const c = await live.Core.newConversation(sol.id);
  await live.Core.sendMessage(c.id, "", () => {}, undefined, [{ full: img, thumb: "data:image/jpeg;base64,T" }]);
  await live.Core.sendMessage(c.id, "and now?", () => {});
  const first = seen.find((x) => x.kind === "chat").messages.at(-1);
  assert.deepEqual(Array.from(first.images), [img]);
  const second = seen.filter((x) => x.kind === "chat")[1].messages;
  assert.ok(second.every((m) => !m.images), "older photos are not re-sent");
  assert.match(second[0].content, /attached 1 photo/);
  const stored = live.Core.conversation(c.id).messages[0];
  assert.deepEqual(Array.from(stored.thumbs), ["data:image/jpeg;base64,T"]);
  assert.ok(!JSON.stringify(stored).includes("AAAA"), "full image not stored");
});

const PLAN = { title: "Sleep Reset", expert: "Sleep specialist", icon: "moon", color: "purple", tagline: "t", category: "Mind & Sleep", summary: "s",
  modules: [
    { type: "routine", title: "Evening", config: { items: [{ label: "Dim lights", time: "21:00" }] } },
    { type: "tracker", title: "Sleep", config: { metrics: [{ label: "Hours", unit: "h", type: "number", min: 0, max: 12, goal: 8 }] } },
    { type: "calculator", title: "Bedtime", config: { inputs: [{ key: "wake", label: "Wake", default: 7 }], outputs: [{ label: "Bed", formula: "wakes - 8" }] } },
    { type: "counter", title: "Coffee", config: { items: [{ label: "Cups", goal: 2, better: "lower", step: 1 }] } },
    { type: "list", title: "Bedroom", config: { items: ["Blackout curtains"] } },
  ], coach_prompt: "c", first_message: "f", starters: [], memory: [] };

test("deep build: web research feeds the design, the review repairs a broken tool, sources are kept", async () => {
  const prompts = [];
  const ai = {
    async research(p) { prompts.push(["research", p]); return { text: "- CBT-I works best", sources: [{ url: "https://example.org/a", title: "A" }, { url: "javascript:alert(1)", title: "bad" }] }; },
    async json(p, { tier }) {
      prompts.push([tier, p]);
      if (p.includes("intake step")) return { known: [], questions: [{ question: "When do you wake?", options: [] }], research: ["What works for insomnia in adults?"] };
      if (p.includes("demanding reviewer")) return { fixes: [
        { action: "replace", title: "Bedtime", module: { type: "calculator", title: "Bedtime", config: { inputs: [{ key: "wake", label: "Wake", default: 7 }], outputs: [{ label: "Bed", formula: "wake + 24 - 8" }] } } },
        { action: "replace", title: "Evening", module: { type: "routine", title: "Evening", config: { items: [] } } },
      ], notes: ["Fixed the bedtime maths"] };
      return structuredClone(PLAN);
    },
  };
  const { Core } = loadCore({ ai });
  await Core.init({ name: "Priya Example" });
  const b = await Core.startBuild("I can't sleep, my name is Priya Example and I live in Pune");
  const events = [];
  const s = await Core.generate(b.id, { q1: "7am" }, (p) => events.push(p));
  assert.ok(!prompts.find(([k]) => k === "research")[1].includes("Priya"), "research prompt holds no personal details");
  assert.equal(prompts.filter(([k]) => k === "research").length, 1, "research runs once");
  assert.ok(prompts.find(([k]) => k === "default")[1].includes("CBT-I works best"), "design sees the research");
  assert.match(prompts.at(-1)[1], /"Bedtime" \(calculator\): its config is missing/, "review is told about the defect");
  assert.deepEqual([...s.modules.map((m) => m.title)], ["Evening", "Sleep", "Bedtime", "Coffee", "Bedroom"], "nothing was lost, and a broken fix never replaced a working tool");
  assert.equal(s.modules[0].config.items.length, 1);
  assert.deepEqual(s.sources.map((x) => x.url), ["https://example.org/a"]);
  assert.deepEqual([...events.filter((e) => e.phase === "stage" && e.state !== "on").map((e) => `${e.id}:${e.state}`)], ["research:done", "design:done", "review:done"]);
  assert.ok(events.find((e) => e.id === "review" && e.notes)?.notes.includes("Fixed the bedtime maths"));
  // coach actions
  const log = { do: "log", tool: "sleep", values: { hours: 7.5, nonsense: 3 } };
  assert.equal(await Core.runAction(s.id, log), "Logged in Sleep.");
  await Core.runAction(s.id, { do: "log", tool: "Coffee", values: { Cups: 1 } });
  await Core.runAction(s.id, { do: "log", tool: "Coffee", values: { Cups: 1 } });
  await Core.runAction(s.id, { do: "add_item", tool: "Bedroom", items: ["Ear plugs", "Blackout curtains"] });
  const d = Core.data(s.id), id = (t) => s.modules.find((m) => m.title === t).id;
  assert.equal(d.logs[id("Sleep")][0].values[0], 7.5);
  assert.equal(Object.values(d.counters[id("Coffee")])[0][0], 2);
  assert.deepEqual(d.lists[id("Bedroom")].items.map((x) => x.label), ["Blackout curtains", "Ear plugs"]);
  assert.equal(Core.resolveAction(s, { do: "open", tool: "Gone" }), null);
  await assert.rejects(Core.runAction(s.id, { do: "log", tool: "Sleep", values: { nope: 1 } }));
});

test("a failed research or review never stops a build", async () => {
  const ai = {
    async research() { throw new Error("search is off"); },
    async json(p) {
      if (p.includes("intake step")) return { questions: [{ question: "Q?" }], research: ["topic"] };
      if (p.includes("demanding reviewer")) throw new Error("busy");
      return structuredClone(PLAN);
    },
  };
  const { Core } = loadCore({ ai });
  await Core.init({ name: "A" });
  const b = await Core.startBuild("I can't sleep at night at all");
  const events = [];
  const s = await Core.generate(b.id, {}, (p) => p.phase === "stage" && p.state === "skip" && events.push(p.id));
  assert.equal(s.modules.length, 4);
  assert.deepEqual([...events], ["research", "review"]);
});

test("apps are really run: a runtime failure is sent back for repair until the test passes", async () => {
  const asked = [], tested = [];
  const code = (n) => `<div id="v">${n}</div><script>document.getElementById("v").title = "version ${n}";</script>`;
  const ai = {
    async json(p) {
      if (p.includes("intake step")) return { questions: [{ question: "Q?" }] };
      return { ...structuredClone(PLAN), modules: [...structuredClone(PLAN.modules), { type: "app", title: "Planner", config: { spec: "x".repeat(220) } }] };
    },
    async chat({ messages, onText }) { asked.push(messages[0].content); onText("x"); return code(asked.length); },
  };
  const { Core } = loadCore({ ai });
  Core.setAppTester(async (c) => { tested.push(c); return tested.length < 3 ? "Uncaught error: foo is not defined." : null; });
  await Core.init({ name: "A" });
  const b = await Core.startBuild("I can't sleep at night at all");
  const s = await Core.generate(b.id, {});
  assert.equal(s.modules.find((m) => m.type === "app").config.code, code(3));
  assert.match(asked[1], /run in a test browser and failed. Uncaught error: foo is not defined/);
  // never passes: the last version that loads is kept
  Core.setAppTester(async () => "Uncaught error: still broken.");
  asked.length = 0;
  const app = s.modules.find((m) => m.type === "app");
  await Core.editApp(s.id, app.id, "Add a chart please");
  assert.equal(asked.length, 4);
  assert.ok(Core.solution(s.id).modules.find((m) => m.type === "app").config.code.length > 40);
});

test("splitActions hides action blocks, even half-streamed ones", () => {
  const { ctx } = loadCore();
  const r = ctx.splitActions('Nice.\n\n```action\n{"do":"open","tool":"Sleep"}\n```\n```action\n{bad}\n```');
  assert.equal(r.text, "Nice.");
  assert.equal(r.actions.length, 1);
  assert.equal(ctx.splitActions('Nice.\n```action\n{"do":"op').text, "Nice.");
});
