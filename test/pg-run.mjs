// Runs the API tests against a throwaway local Postgres (npm run test:pg).
import EmbeddedPostgres from "embedded-postgres";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = path.join(os.tmpdir(), `mia-pg-${process.pid}-${Date.now()}`); // created by initdb
const pg = new EmbeddedPostgres({ databaseDir: dir, user: "mia", password: "mia", port: 54329, persistent: false });
await pg.initialise();
await pg.start();
await pg.createDatabase("mia");
const r = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", "--test", "test/api.test.js"], {
  stdio: "inherit", env: { ...process.env, DATABASE_URL: "postgres://mia:mia@localhost:54329/mia" },
});
await pg.stop();
process.exit(r.status ?? 1);
