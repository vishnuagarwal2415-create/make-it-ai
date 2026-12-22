# Make It AI

**New: a real build process behind every solution.**
1. **Research**: while you answer the questions, Claude looks up what works on the web. Only general topics are searched, never your personal details. The sources are linked in the solution.
2. **Design**: Claude acts as the right specialist and designs tools around your answers and the research.
3. **Second check**: automatic checks find broken formulas, gaps in scores, impossible goals and invalid tools; a second expert pass fixes them and anything weak or generic.
4. **Code, run, repair**: custom apps are run in a hidden phone-sized sandbox that clicks the buttons and fills the inputs. Errors, empty screens and sideways scrolling go back to Claude to fix (up to three times).

The coach can also **act**: its replies carry buttons that log your numbers, add to a checklist, open a tool, build a new tool or change the plan. Nothing happens until you tap. The globe button makes it search the web for the next answer.

**Also: solutions that use your device, not just chat.**
- **Camera + vision AI**: the `photo_check` tool photographs (or uploads) skin, meals, posture, plants, rooms, receipts or documents (PDFs too); Claude analyses each one, tracks numbers over time and compares with earlier checks.
- **Voice**: the `voice_practice` tool is a spoken role-play (interviews, languages, public speaking, hard conversations). It speaks its lines aloud, listens to your answer and gives scored feedback with better phrases.
- **Coach that sees and hears**: dictation, photo/file/PDF attachments, sharing your location for local advice, read-aloud replies, hands-free **voice mode**, chat export.
- **Mic everywhere**: describe your problem, answer intake questions and fill AI tools by voice.
- **Custom apps get device powers** through the `MIA` bridge: `MIA.camera`, `MIA.ai(prompt, {images})` (vision), `MIA.pickFile`, `MIA.listen`, `MIA.speak`, `MIA.location`, `MIA.download`, `MIA.notify`, `MIA.copy`, `MIA.vibrate`.
- **Live blueprint while building**: each planned tool appears as a card with its purpose and capability badges (Camera, Voice, AI, Code…), and code progress for custom apps. Every solution names the specialist it was designed as.
- Export any solution's data as JSON.

**Earlier:**
- For any problem, the AI writes **custom mini-apps** (sandboxed, with saved data and AI access), alongside ready-made tools: AI generators, calculators, checklists, budgets, counters and templates.
- **Add a tool** in plain words.
- Edit or fix any custom app with AI.

Describe a problem. Make It AI asks what it needs to know (using what it already remembers about you), then builds a **working solution**: a small personal app made of real tools, plus a coach that knows your data.

Example: "I want to get rid of my glasses" gives you
- **Eye test**: screen calibration with a bank card, a tumbling-E acuity test for each eye, an astigmatism dial, an Amsler grid and a near-reading test, with history and comparison.
- **Eye care routine**: a daily checklist with streaks and a 14-day heatmap.
- **Guided eye exercises**: a timed player with countdown, beeps and step instructions.
- **Reminders**: 20-20-20 breaks and exercise times, shown in-app (and as browser notifications on the server version), plus inbox messages.
- **Eye log tracker**: screen time, strain and outdoor time, charted against goals.
- **Options and roadmap**: honest recommendations (optometrist, LASIK/SMILE, ortho-k) and milestones with due dates.
- **Coach**: streaming chat that sees your plan and everything you logged.

## Module types
19 types: `routine`, `tracker`, `checkup` (scored questionnaire), `vision_test`, `session` (guided timer), `reminders`, `milestones`, `recommendations`, `journal`, `guide`, `ai_tool`, `calculator`, `list`, `ledger`, `counter`, `templates`, `app` (custom code), `photo_check` (camera + vision AI), `voice_practice` (speak and listen). Claude picks 5–8 of them and fills them in for each person and problem.

Device features need HTTPS (Render gives you that) or localhost, and the browser asks for permission the first time. Voice input works best in Chrome, Edge and Safari; everything always has a typing or upload fallback.

## Other features
- **Memory**: profile plus facts learned from your answers, reused in every new solution. You can edit or remove them.
- **Inbox**: daily plans, reminders and coach messages from all solutions.
- **Progress insights**: Claude reads your data and reports wins, things to watch and next steps.
- **Refine**: describe what to change and the solution is rebuilt. Data is kept for the tools that stay.
- **Cluster Library**: 19 ready-made AIs in 6 clusters; 7 of them come with working tools.
- Light and dark themes, and a mobile layout.

## Run it
```bash
npm install
ANTHROPIC_API_KEY=sk-... npm start     # http://localhost:3000
```
Without a key the app runs in **sample mode**: everything works, and answers come from built-in samples.

Settings: `PORT`, `MAKEITAI_DB` (SQLite path, default `data/makeitai.db`), `MAKEITAI_MODEL`, `MAKEITAI_DEMO=1`, `MAKEITAI_FALLBACKS=off`, `MAKEITAI_WEB=off` (no web research), `MAKEITAI_AI_PER_HOUR`, `MAKEITAI_HEARTBEAT_MS`.

One build makes about 5 to 10 Claude requests (questions, research, design, review, and code for each custom app plus repairs), and web searches are billed by Anthropic on top of tokens.

## Deploy for customers (free: Render + Neon)
The server version is the one to give customers: anyone can sign up with an email and password, and everything is saved in your database.

1. **Database**: create a free project at neon.tech and copy its connection string (`postgresql://…`).
2. **Code**: push this folder to a GitHub repository.
3. **Website**: on render.com choose **New > Blueprint**, pick the repository, and paste the Neon string as `DATABASE_URL`. `ANTHROPIC_API_KEY` is optional: without it, answers are samples.
4. Render gives you the public link, `https://make-it-ai-xxxx.onrender.com`.

When `DATABASE_URL` is set the app uses Postgres. Otherwise it uses a local SQLite file, which is fine for running it on your own computer. Free Render services sleep after 15 idle minutes, so the first visit after that takes about 30 seconds.

Protection that's built in: each user gets at most 60 AI requests an hour (`MAKEITAI_AI_PER_HOUR`), login and sign-up attempts are rate limited, and cookies are `Secure` in production.

## Architecture
- `public/js/core.js`: the data model, prompts, solution builder, memory, reminders, insights and coach. It runs in the browser on top of a platform adapter.
- `public/js/modules.js`: the tools' UI. `public/js/app.js`: the app shell and screens.
- `public/js/platform-server.js`: talks to the Express server. The server (`server/`) provides accounts (scrypt and cookie sessions), a per-user document store in SQLite (`kv` table), and Claude proxy endpoints (`/api/ai/json`, `/api/ai/research`, `/api/ai/chat` over SSE). Slow answers send keep-alive bytes so proxies don't cut the connection. The API key stays on the server.
- `public/js/platform-hosted.js` plus `npm run build:hosted` produce `hosted/dist/make-it-ai.html`, a single-file version for claude.ai. It uses the viewer's own Claude and private per-user storage.

## Tests
```bash
npm test          # SQLite
npm run test:pg   # the API tests against a throwaway local Postgres
```
Covers the API (auth, document store validation and isolation, account deletion, AI endpoints) and the core logic (solution building in sample and mocked-AI modes, normalization, streaks, trackers, coach chat). `test/live.test.js` runs the server against a fake Claude API: web search, paused turns, heartbeats, JSON repair and errors.
