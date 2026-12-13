import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { tx, run, now } = await import("../lib/server/db");
tx(() => {
  run("DELETE FROM sessions WHERE expires<=?", now());
  run("DELETE FROM requests WHERE created<?", now() - 7 * 86400);
  run(
    "UPDATE reservations SET status='expired' WHERE status='reserved' AND expires<=?",
    now(),
  );
});
console.log(
  "Expired sessions/request snapshots pruned; learning and billing records preserved.",
);
