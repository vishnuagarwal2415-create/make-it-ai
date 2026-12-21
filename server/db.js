// Storage: accounts, sessions and each user's documents.
// Uses Postgres when DATABASE_URL is set (production, e.g. Neon), otherwise SQLite via node:sqlite (local).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function userDto(row) {
  return row ? { id: Number(row.id), email: row.email, name: row.name, createdAt: row.created_at } : null;
}

async function sqliteStore() {
  const { DatabaseSync } = await import("node:sqlite");
  const file = process.env.MAKEITAI_DB || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "makeitai.db");
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL,
      password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')), expires_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS kv (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, key));`);
  const q = (sql) => db.prepare(sql);
  return {
    kind: "sqlite",
    async userByEmail(email) { return q("SELECT * FROM users WHERE email = ?").get(email) || null; },
    async userById(id) { return q("SELECT * FROM users WHERE id = ?").get(id) || null; },
    async createUser(name, email, hash, salt) { return Number(q("INSERT INTO users (name, email, password_hash, salt) VALUES (?, ?, ?, ?)").run(name, email, hash, salt).lastInsertRowid); },
    async deleteUser(id) { q("DELETE FROM users WHERE id = ?").run(id); },
    async createSession(token, userId, expires) { q("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(token, userId, expires); },
    async deleteSession(token) { q("DELETE FROM sessions WHERE token = ?").run(token); },
    async sessionUser(token, now) { return q("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?").get(token, now) || null; },
    async kvAll(userId) { return q("SELECT key, value FROM kv WHERE user_id = ?").all(userId); },
    async kvExists(userId, key) { return !!q("SELECT 1 FROM kv WHERE user_id = ? AND key = ?").get(userId, key); },
    async kvCount(userId) { return q("SELECT COUNT(*) n FROM kv WHERE user_id = ?").get(userId).n; },
    async kvPut(userId, key, value) {
      q(`INSERT INTO kv (user_id, key, value, updated_at) VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`).run(userId, key, value);
    },
    async kvDel(userId, key) { q("DELETE FROM kv WHERE user_id = ? AND key = ?").run(userId, key); },
  };
}

async function pgStore(url) {
  const { default: pg } = await import("pg");
  const local = /localhost|127\.0\.0\.1/.test(url);
  const pool = new pg.Pool({ connectionString: url, max: 5, ssl: local || /sslmode=disable/.test(url) ? false : { rejectUnauthorized: false } });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (id BIGSERIAL PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL,
      password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower ON users (lower(email));
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(), expires_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS kv (user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (user_id, key));`);
  const one = async (sql, args) => (await pool.query(sql, args)).rows[0] || null;
  return {
    kind: "postgres",
    pool,
    userByEmail: (email) => one("SELECT * FROM users WHERE lower(email) = lower($1)", [email]),
    userById: (id) => one("SELECT * FROM users WHERE id = $1", [id]),
    async createUser(name, email, hash, salt) { return Number((await one("INSERT INTO users (name, email, password_hash, salt) VALUES ($1, $2, $3, $4) RETURNING id", [name, email, hash, salt])).id); },
    async deleteUser(id) { await pool.query("DELETE FROM users WHERE id = $1", [id]); },
    async createSession(token, userId, expires) { await pool.query("INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)", [token, userId, expires]); },
    async deleteSession(token) { await pool.query("DELETE FROM sessions WHERE token = $1", [token]); },
    sessionUser: (token, now) => one("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = $1 AND s.expires_at > $2", [token, now]),
    async kvAll(userId) { return (await pool.query("SELECT key, value FROM kv WHERE user_id = $1", [userId])).rows; },
    async kvExists(userId, key) { return !!(await one("SELECT 1 FROM kv WHERE user_id = $1 AND key = $2", [userId, key])); },
    async kvCount(userId) { return Number((await one("SELECT COUNT(*) n FROM kv WHERE user_id = $1", [userId])).n); },
    async kvPut(userId, key, value) {
      await pool.query(`INSERT INTO kv (user_id, key, value, updated_at) VALUES ($1, $2, $3, now())
        ON CONFLICT (user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`, [userId, key, value]);
    },
    async kvDel(userId, key) { await pool.query("DELETE FROM kv WHERE user_id = $1 AND key = $2", [userId, key]); },
  };
}

export const store = process.env.DATABASE_URL ? await pgStore(process.env.DATABASE_URL) : await sqliteStore();
