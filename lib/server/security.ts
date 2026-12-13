import { createHash, randomBytes, randomUUID } from "node:crypto";
import { get, run, now } from "./db";
import { fail } from "./game";
export const hashToken = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function session(token: string | undefined) {
  if (!token) return undefined;
  return get<{
    id: string;
    name: string | null;
    locale: string;
    prefs: string;
    deletion_requested: number | null;
  }>(
    "SELECT users.* FROM users JOIN sessions ON sessions.user_id=users.id WHERE sessions.hash=? AND sessions.expires>?",
    hashToken(token),
    now(),
  );
}
export function createSession(existingUser?: string) {
  const user = existingUser || randomUUID(),
    token = randomBytes(32).toString("hex");
  if (!existingUser) run("INSERT INTO users(id) VALUES(?)", user);
  run(
    "INSERT INTO sessions VALUES(?,?,?)",
    hashToken(token),
    user,
    now() + 30 * 86400,
  );
  return { user, token };
}
const rates = new Map<string, { start: number; count: number }>();
export function rate(user: string, path: string, limit = 120) {
  const key = `${user}:${path}`;
  const old = rates.get(key);
  if (!old || old.start < now() - 60) {
    if (rates.size > 10000) rates.clear();
    rates.set(key, { start: now(), count: 1 });
  } else if (++old.count > limit)
    fail("RATE_LIMIT", "Too many requests. Try again in a minute.", 429);
}
export function origin(req: Request, audio = false) {
  const expected = new URL(process.env.APP_URL || "http://127.0.0.1:3000")
    .origin;
  if (req.headers.get("origin") !== expected)
    fail("ORIGIN", "This request must come from the PlayTalk app.", 403);
  if (
    !audio &&
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    fail("CONTENT_TYPE", "JSON required.", 400);
}
