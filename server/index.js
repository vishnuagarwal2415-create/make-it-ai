import { createApp } from "./app.js";
import { aiMode, MODEL } from "./ai.js";

const PORT = Number(process.env.PORT) || 3000;
createApp().listen(PORT, () => {
  console.log(`Make It AI running at http://localhost:${PORT}`);
  console.log(aiMode() === "live" ? `AI: live (${MODEL})` : "AI: demo mode (set ANTHROPIC_API_KEY for real AI)");
});
