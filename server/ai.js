// Claude calls for Make It AI. The browser builds the prompts (public/js/core.js); the server holds the
// API key and forwards them. Without credentials the app runs in sample mode (the browser's demo engine).
import Anthropic from "@anthropic-ai/sdk";

export const MODEL = process.env.MAKEITAI_MODEL || "claude-opus-5-5";
const USE_FALLBACKS = (process.env.MAKEITAI_FALLBACKS || "on") !== "off";
const hasCredentials = !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
export const aiMode = () => (hasCredentials && process.env.MAKEITAI_DEMO !== "1" ? "live" : "demo");

let client = null;
const getClient = () => (client ??= new Anthropic());

export class AIError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

/** Opt into server-side refusal fallbacks (beta). Disable with MAKEITAI_FALLBACKS=off. */
const withFallbacks = (params) => (USE_FALLBACKS ? { ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : params);

function translateError(err) {
  if (err instanceof AIError) return err;
  if (err instanceof Anthropic.AuthenticationError) return new AIError("The AI service rejected the API key. Check ANTHROPIC_API_KEY.");
  if (err instanceof Anthropic.RateLimitError) return new AIError("The AI is busy right now. Please try again in a moment.", 429);
  if (err instanceof Anthropic.BadRequestError) return new AIError(`The AI request was invalid: ${err.message}`);
  if (err instanceof Anthropic.APIError) return new AIError(`The AI service returned an error (${err.status ?? "network"}). Please try again.`);
  return new AIError("Something went wrong talking to the AI. Please try again.");
}

/** Pull the first JSON object out of a model reply (tolerates code fences or stray prose). */
export function extractJson(text) {
  const t = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try { return JSON.parse(t); } catch {}
  const start = t.indexOf("{"), end = t.lastIndexOf("}");
  if (start >= 0 && end > start) return JSON.parse(t.slice(start, end + 1));
  throw new SyntaxError("no JSON object");
}

// JSON call tiers: "quick" (intake questions), "medium" (AI requests from custom apps), "default" (designing
// solutions and tools, insights). Opus 5.5 always thinks, so max_tokens covers thinking plus the reply.
const JSON_TIERS = {
  quick: { effort: "low", max_tokens: 8000 },
  medium: { effort: "medium", max_tokens: 16000 },
  default: { effort: "high", max_tokens: 32000 },
};

/** One JSON-producing call. Streamed (large max_tokens needs streaming), returned once complete. */
export async function aiJson(prompt, tier = "default", images = []) {
  if (aiMode() !== "live") throw new AIError("AI is not configured on this server.", 503);
  const { effort, max_tokens } = JSON_TIERS[tier] || JSON_TIERS.default;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await getClient().beta.messages.stream(withFallbacks({
        model: MODEL,
        max_tokens,
        system: "You are part of Make It AI. Reply with exactly one valid JSON object and nothing else: no Markdown fences, no commentary.",
        output_config: { effort },
        messages: [{ role: "user", content: images.length ? [...images, { type: "text", text: prompt }] : prompt }],
      })).finalMessage();
      if (r.stop_reason === "refusal") throw new AIError("The AI couldn't help with that request. Try rephrasing it.", 422);
      if (r.stop_reason === "max_tokens") throw new SyntaxError("cut off");
      return extractJson(r.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
    } catch (err) {
      if (err instanceof SyntaxError) { if (attempt === 0) continue; throw new AIError("The AI returned an unexpected format. Please try again."); }
      throw translateError(err);
    }
  }
}

/** Streamed chat. kind "code" writes custom apps: high effort and room for long programs. Calls onText(delta). Returns {text, replaced, aborted}. */
export async function aiChat({ system, messages, onText, signal, kind = "chat" }) {
  if (aiMode() !== "live") throw new AIError("AI is not configured on this server.", 503);
  const code = kind === "code";
  let stream, text = "";
  try {
    stream = getClient().beta.messages.stream(withFallbacks({
      model: MODEL, max_tokens: code ? 64000 : 16000, system, output_config: { effort: code ? "high" : "medium" }, messages,
    }));
    signal?.addEventListener("abort", () => stream.abort(), { once: true });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") { text += event.delta.text; onText(event.delta.text); }
    }
    const final = await stream.finalMessage();
    // A refusal means any partial text should be discarded and replaced.
    if (final.stop_reason === "refusal") return { text: "_I can't help with that request. Try asking in a different way._", replaced: true };
    return { text, replaced: false };
  } catch (err) {
    if (signal?.aborted) return { text, aborted: true };
    throw translateError(err);
  }
}
