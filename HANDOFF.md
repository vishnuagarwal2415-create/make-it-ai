# Make It AI: project handoff

## What it is
An app where a user describes a problem. It asks follow-up questions, using what it already remembers about them, and then builds a **working personal solution** made of tools plus an AI coach. It also has a **Cluster Library** of ready-made AIs for daily tasks.

Example: "remove my specs" builds a "Clear Sight Plan" with these tools:
- An eye test: card calibration, a tumbling-E chart for each eye, an astigmatism dial, an Amsler grid and a near-vision test.
- An eye-care routine with streaks.
- A guided eye-exercise timer.
- 20-20-20 reminders.
- An eye-strain tracker with charts.
- Honest options: optometrist, LASIK, ortho-k.
- A roadmap with milestones.
- A coach chat that sees the user's data.

## Features
- Email and password accounts.
- Every solution has a **Today** dashboard, plus an **Inbox** for daily plans and reminders.
- **Memory**: a profile plus learned facts.
- **Progress insights** and **Refine** (rebuild a solution from feedback).
- Light and dark themes, and a mobile layout.
- 19 tool types: routine (with weekly schedules), tracker, checkup, vision_test, session, reminders, milestones, recommendations, journal, guide, plus:
  - `ai_tool`: an on-demand AI generator with custom inputs (emails, plans, scripts, feedback). Runs are saved in History.
  - `calculator`: live formulas, using a safe parser (no eval).
  - `list`: an editable checklist that can reset daily or weekly.
  - `ledger`: money tracking with category budgets.
  - `counter`: one-tap daily tallies.
  - `templates`: copyable scripts.
  - `app`: a **custom mini-app the AI codes for the user**.
  - `photo_check`: camera or upload (photos, PDFs, text files) analysed by vision AI, with history, metric charts and comparison with earlier checks.
  - `voice_practice`: spoken role-play scenarios; text-to-speech partner, speech recognition, typed fallback, scored feedback.
- **Device layer** (`public/js/device.js`): camera sheet with flip and upload fallback, dictation (Web Speech or claude.ai dictation), read-aloud (speechSynthesis or claude.ai tts), location, file picking with image downscaling, downloads, notifications.
  - Coach: mic, voice mode, photo/PDF/file attachments (only the newest turn sends full images; history keeps thumbnails), location sharing, read aloud, export.
  - Server: `/api/ai/chat` and `/api/ai/json` accept `images` (JPEG/PNG/WebP/GIF and PDF data URLs, max 4).
  - Custom apps: `MIA.camera`, `MIA.ai(..., {images})`, `MIA.pickFile`, `MIA.listen`, `MIA.speak`, `MIA.location`, `MIA.download`, `MIA.notify`, `MIA.copy`, `MIA.vibrate`.
- Build screen shows a live blueprint of tool cards with purpose and capability badges; solutions record the `expert` role they were designed as.
- **Generation pipeline** (`core.js`): `startBuild` (questions + general research topics) → `researchFor` (web search in the background, cached on the build) → design call → `auditModules` + `reviewDesign`/`applyReview` (a fix never replaces a working tool with a broken one) → `normalizeSolution` → `buildMissingApps`. Research and review are optional: if they fail, the build goes on. The solution keeps `research` and `sources`.
- **App test run** (`testApp` in `modules.js`, registered with `Core.setAppTester`): runs new code in a hidden 360px sandbox with AI and device calls stubbed; problems go back to the AI, up to three repairs.
- **Coach actions**: replies may end with fenced `action` blocks; `splitActions` hides them, `resolveAction` checks them against the solution, and they run only when tapped.
- **Code builder** (the `app` type):
  - It runs in a sandboxed iframe with no network access, and its data is saved through the `MIA.save` / `MIA.ai` bridge.
  - The AI's code gets a syntax check and a real test run, and the AI repairs any errors found.
  - Users can choose Edit with AI, Fix with AI, Undo, Rebuild or View code.
- **Add a tool**: describe any tool and the AI designs and builds it. Tools can also be renamed or removed.

## Code map
- `public/js/core.js`: data model, prompts, solution builder, memory, reminders, insights and coach. It runs in the browser.
- `public/js/modules.js`: the UI for each tool. `public/js/app.js`: the app shell and all screens. `public/styles.css`: the design.
- `public/js/device.js`: camera, voice, speech, location, files, downloads.
- `public/js/platform-server.js`: browser adapter for the Node server. `platform-hosted.js`: adapter for the claude.ai artifact.
- `server/`: Express.
  - `db.js` uses Postgres when `DATABASE_URL` is set, otherwise SQLite.
  - `auth.js` handles scrypt passwords and cookie sessions.
  - `ai.js` makes the Claude calls (claude-opus-5-5) and needs `ANTHROPIC_API_KEY`. Without the key the app runs in sample mode.
  - `app.js` has the auth, per-user document store (`/api/kv`) and AI proxy routes, plus rate limits.
- `hosted/build.mjs` builds `hosted/dist/make-it-ai.html`, the single-file claude.ai version, and `make-it-ai-public.html`, the public preview.
- Tests:
  - `npm test` runs 26 tests on SQLite (6 of them against a fake Claude API).
  - `npm run test:pg` runs the API tests on a temporary Postgres.

## Links already made (claude.ai artifacts, private to the owner)
- Full version with Claude AI and storage: https://claude.ai/artifact/Nouce4fkK5aJXHHxaWWzHo
  - It can't be shared publicly, because it uses claude.ai's built-in storage and AI.
- Public-shareable preview (sample answers, saved in the browser): https://claude.ai/artifact/7Uizdny4tTeREBzYafnQfE
  - It is shared as "anyone with the link".

## Next step: public website (free: Render + Neon)
1. Create a GitHub repository and push this folder to it.
2. At neon.tech, create a free Postgres database and copy its `postgresql://` connection string.
3. On render.com, choose New → Blueprint and pick the repository. `render.yaml` is already set up.
   - Paste the connection string as `DATABASE_URL`.
   - `ANTHROPIC_API_KEY` is optional; without it, answers are samples.
4. Render then gives the public link, `https://make-it-ai-xxxx.onrender.com`.

Free Render sleeps after 15 idle minutes, so the first load after that takes about 30 seconds.

## Run locally
```bash
npm install
npm start            # http://localhost:3000
```
