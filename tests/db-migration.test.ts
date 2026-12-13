import { expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

it("adds recoverable webhook jobs to a v1 database without changing existing records", () => {
  const directory = mkdtempSync(join(tmpdir(), "playtalk-migration-"));
  const path = join(directory, "legacy.sqlite");
  try {
    const legacy = new DatabaseSync(path);
    legacy.exec(
      "CREATE TABLE inbox(id TEXT PRIMARY KEY,status TEXT NOT NULL,received INTEGER NOT NULL); INSERT INTO inbox VALUES('evt_old','pending',123),('evt_done','processed',124); PRAGMA user_version=1;",
    );
    legacy.close();
    const result = spawnSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "--input-type=module",
        "-e",
        "const {db}=await import('./lib/server/db.ts');db().close();",
      ],
      { env: { ...process.env, DATABASE_PATH: path }, encoding: "utf8" },
    );
    expect(result.status, result.stderr).toBe(0);
    const migrated = new DatabaseSync(path);
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(migrated.prepare("PRAGMA user_version").get()?.user_version).toBe(9);
    expect(
      migrated
        .prepare("PRAGMA table_info(outbox)")
        .all()
        .some((column) => column.name === "lease_token"),
    ).toBe(true);
    expect(
      migrated.prepare("SELECT * FROM inbox ORDER BY received").all(),
    ).toEqual([
      { id: "evt_old", status: "pending", received: 123 },
      { id: "evt_done", status: "processed", received: 124 },
    ]);
    expect(migrated.prepare("SELECT id FROM inbox_jobs").all()).toEqual([
      { id: "evt_old" },
    ]);
    migrated.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
