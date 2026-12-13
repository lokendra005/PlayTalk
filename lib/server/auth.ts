import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { get, run, tx, now } from "./db";
import { createSession, hashToken, session, rate } from "./security";
import { fail } from "./game";

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(12, "Use at least 12 characters.").max(128);
const loginSchema = z.object({ email, password }).strict();
const signupSchema = loginSchema.extend({
  name: z.string().trim().min(1).max(40),
});
export type Account = { id: string; name: string; email: string };
export function account(user: string) {
  return get<Account>(
    "SELECT users.id,users.name,accounts.email FROM accounts JOIN users ON users.id=accounts.user_id WHERE users.id=?",
    user,
  );
}
export function requireAccount(user: string) {
  return (
    account(user) ||
    fail("SIGN_IN_REQUIRED", "Sign in to continue to payment.", 401)
  );
}
async function digest(value: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      value,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, result) => (error ? reject(error) : resolve(result)),
    ),
  );
}
export async function signup(input: unknown, previousToken?: string) {
  const data = signupSchema.parse(input);
  rate("auth", "signup", 60);
  rate(hashToken(data.email), "signup", 8);
  const salt = randomBytes(16).toString("hex"),
    hash = (await digest(data.password, salt)).toString("hex");
  return tx(() => {
    if (get("SELECT 1 FROM accounts WHERE email=?", data.email))
      fail(
        "ACCOUNT_EXISTS",
        "That email already has an account. Sign in instead.",
        409,
      );
    const previous = session(previousToken);
    if (previous && account(previous.id))
      fail(
        "ALREADY_SIGNED_IN",
        "Sign out before creating another account.",
        409,
      );
    const created = createSession(previous?.id);
    run(
      "INSERT INTO accounts VALUES(?,?,?,?,?)",
      created.user,
      data.email,
      salt,
      hash,
      now(),
    );
    run("UPDATE users SET name=? WHERE id=?", data.name, created.user);
    if (previousToken)
      run("DELETE FROM sessions WHERE hash=?", hashToken(previousToken));
    return { ...created, account: account(created.user)! };
  });
}
export async function login(input: unknown, previousToken?: string) {
  const data = loginSchema.parse(input);
  rate("auth", "login", 60);
  rate(hashToken(data.email), "login", 8);
  const found = get<{ user_id: string; salt: string; digest: string }>(
    "SELECT user_id,salt,digest FROM accounts WHERE email=?",
    data.email,
  );
  const computed = await digest(
    data.password,
    found?.salt || "00000000000000000000000000000000",
  );
  const expected = Buffer.from(found?.digest || "00".repeat(64), "hex");
  if (
    !found ||
    expected.length !== computed.length ||
    !timingSafeEqual(expected, computed)
  )
    fail("CREDENTIALS", "Email or password is incorrect.", 401);
  return tx(() => {
    const created = createSession(found.user_id);
    if (previousToken)
      run("DELETE FROM sessions WHERE hash=?", hashToken(previousToken));
    return { ...created, account: account(found.user_id)! };
  });
}
export function logout(token?: string) {
  if (token) run("DELETE FROM sessions WHERE hash=?", hashToken(token));
}
