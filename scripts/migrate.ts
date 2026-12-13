import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { db } = await import("../lib/server/db");
db();
console.log(
  "SQLite schema v6 ready; existing progress and billing jobs preserved.",
);
