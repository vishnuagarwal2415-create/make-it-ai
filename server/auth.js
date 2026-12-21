// Password hashing (scrypt) and cookie-based sessions.
import crypto from "node:crypto";
import { store, userDto } from "./db.js";

const SESSION_DAYS = 30;
export const COOKIE = "mia_session";

export function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { hash, salt };
}

export function verifyPassword(password, salt, expectedHash) {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  await store.createSession(token, userId, expires);
  return { token, expires };
}

export async function destroySession(token) {
  if (token) await store.deleteSession(token);
}

function readCookie(req, name) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export function setSessionCookie(res, token, expires) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Expires=${new Date(expires).toUTCString()}${secure}`,
  );
}

export function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}

/** Express middleware: attaches req.user (raw row) or responds 401. */
export async function requireAuth(req, res, next) {
  try {
    const token = readCookie(req, COOKIE);
    const row = token ? await store.sessionUser(token, new Date().toISOString()) : null;
    if (row) {
      req.user = { ...row, id: Number(row.id) };
      req.sessionToken = token;
      return next();
    }
    res.status(401).json({ error: "Please sign in." });
  } catch (e) { next(e); }
}

export { readCookie, userDto };
