// API tests (sample mode, in-memory database).
process.env.MAKEITAI_DB = ":memory:";
process.env.MAKEITAI_DEMO = "1";

import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const { createApp } = await import("../server/app.js");
const { extractJson } = await import("../server/ai.js");
let server, base;

before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

function client() {
  let cookie = "";
  return async (method, path, body) => {
    const res = await fetch(base + path, { method, headers: { "Content-Type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const type = res.headers.get("content-type") || "";
    return { status: res.status, data: type.includes("json") ? await res.json() : await res.text() };
  };
}

test("status reports sample mode", async () => {
  const r = await client()("GET", "/api/status");
  assert.equal(r.status, 200);
  assert.equal(r.data.aiMode, "demo");
});

test("signup, login, me, logout", async () => {
  const c = client();
  assert.equal((await c("GET", "/api/auth/me")).status, 401);
  assert.equal((await c("POST", "/api/auth/signup", { name: "A", email: "bad", password: "12345678" })).status, 400);
  assert.equal((await c("POST", "/api/auth/signup", { name: "A", email: "a@x.io", password: "short" })).status, 400);
  const s = await c("POST", "/api/auth/signup", { name: "Asha", email: "asha@x.io", password: "password1" });
  assert.equal(s.status, 201);
  assert.equal(s.data.user.name, "Asha");
  assert.equal((await c("POST", "/api/auth/signup", { name: "B", email: "ASHA@x.io", password: "password1" })).status, 409);
  assert.equal((await c("GET", "/api/auth/me")).data.user.email, "asha@x.io");
  await c("POST", "/api/auth/logout");
  assert.equal((await c("GET", "/api/auth/me")).status, 401);
  assert.equal((await c("POST", "/api/auth/login", { email: "asha@x.io", password: "nope" })).status, 401);
  assert.equal((await c("POST", "/api/auth/login", { email: "asha@x.io", password: "password1" })).status, 200);
});

test("document store: put, get, delete, validation, isolation", async () => {
  const a = client(), b = client();
  await a("POST", "/api/auth/signup", { name: "A", email: "kv-a@x.io", password: "password1" });
  await b("POST", "/api/auth/signup", { name: "B", email: "kv-b@x.io", password: "password1" });
  assert.equal((await a("GET", "/api/kv")).status, 200);
  assert.equal((await a("PUT", "/api/kv/s_123", { value: { title: "Clear Sight" } })).status, 200);
  assert.equal((await a("PUT", "/api/kv/profile", { value: { name: "A" } })).status, 200);
  assert.equal((await a("PUT", "/api/kv/s_123", { value: { title: "Clear Sight 2" } })).status, 200);
  assert.equal((await a("PUT", "/api/kv/../etc", { value: {} })).status, 404);
  assert.equal((await a("PUT", "/api/kv/evil", { value: {} })).status, 400);
  assert.equal((await a("PUT", "/api/kv/s_1", { value: "str" })).status, 400);
  assert.equal((await a("PUT", "/api/kv/d_1", { value: { big: "x".repeat(610 * 1024) } })).status, 413);
  const docs = (await a("GET", "/api/kv")).data.docs;
  assert.deepEqual(docs.s_123, { title: "Clear Sight 2" });
  assert.deepEqual(Object.keys(docs).sort(), ["profile", "s_123"]);
  assert.deepEqual((await b("GET", "/api/kv")).data.docs, {}, "users can't see each other's data");
  await a("DELETE", "/api/kv/s_123");
  assert.deepEqual(Object.keys((await a("GET", "/api/kv")).data.docs), ["profile"]);
  assert.equal((await client()("GET", "/api/kv")).status, 401);
});

test("AI endpoints need auth and report sample mode", async () => {
  assert.equal((await client()("POST", "/api/ai/json", { prompt: "x" })).status, 401);
  const c = client();
  await c("POST", "/api/auth/signup", { name: "C", email: "ai@x.io", password: "password1" });
  assert.equal((await c("POST", "/api/ai/json", { prompt: "hello" })).status, 503);
  assert.equal((await c("POST", "/api/ai/chat", { system: "s", messages: [{ role: "user", content: "hi" }] })).status, 503);
  assert.equal((await c("POST", "/api/ai/chat", { system: "s", messages: [] })).status, 400);
});

test("deleting the account removes all its data", async () => {
  const c = client();
  await c("POST", "/api/auth/signup", { name: "D", email: "del@x.io", password: "password1" });
  await c("PUT", "/api/kv/memory", { value: { facts: [] } });
  assert.equal((await c("DELETE", "/api/auth/account")).status, 200);
  assert.equal((await c("GET", "/api/auth/me")).status, 401);
  const again = client();
  assert.equal((await again("POST", "/api/auth/signup", { name: "D", email: "del@x.io", password: "password1" })).status, 201);
  assert.deepEqual((await again("GET", "/api/kv")).data.docs, {});
});

test("extractJson tolerates fences and prose", () => {
  assert.deepEqual(extractJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('Here you go: {"a":{"b":2}} done'), { a: { b: 2 } });
  assert.throws(() => extractJson("nope"));
});
