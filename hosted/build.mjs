// Builds the single-file claude.ai-hosted version of Make It AI: hosted/dist/make-it-ai.html
// Same frontend as the server version (public/), with platform-hosted.js in place of the server adapter.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const files = ["icons", "library", "demo", "device", "platform-hosted", "core", "modules", "app"].map((f) => `public/js/${f}.js`);
const code = `(() => {\n${files.map((f) => `// ---- ${f} ----\n${read(f)}`).join("\n\n")}\n})();`;
if (/<\/script/i.test(code)) throw new Error("</script in inline code");
const logo = read("public/index.html").match(/<svg class="logo-svg"[\s\S]*?<\/svg>/)[0];

const html = `<title>Make It AI</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Describe your problem. Get a complete, personalized solution you can use every day.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&display=swap">
<style>
${read("public/styles.css")}
</style>
<div id="app"><div class="boot">${logo}</div></div>
<div id="toasts" aria-live="polite"></div>
<script>
${code}
</script>
`;
fs.mkdirSync(path.join(root, "hosted/dist"), { recursive: true });
fs.writeFileSync(path.join(root, "hosted/dist/make-it-ai.html"), html);
console.log(`built hosted/dist/make-it-ai.html (${(html.length / 1024).toFixed(0)} KB)`);

// Public preview: same app, saved in the browser, with sample AI answers (shareable with anyone).
const note = `"Claude isn't available in this view, so answers are samples. Open this page on claude.ai while signed in to use real AI."`;
if (!html.includes(note)) throw new Error("demo note not found");
const pub = html.replace(note, `"Preview version: everything works and is saved in this browser, but AI answers are samples."`);
fs.writeFileSync(path.join(root, "hosted/dist/make-it-ai-public.html"), pub);
console.log(`built hosted/dist/make-it-ai-public.html (${(pub.length / 1024).toFixed(0)} KB)`);
