import { expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  signup,
  login,
  logout,
  account,
  requireAccount,
} from "../lib/server/auth";
import { createSession, session, hashToken } from "../lib/server/security";
import { get, run } from "../lib/server/db";
process.env.DATABASE_PATH = ":memory:";
const credentials = () => ({
  name: "New learner",
  email: `learner-${randomUUID()}@example.com`,
  password: "My beginner journey 2026!",
});

it("creates an account, stores only a salted password hash and normalizes email", async () => {
  const input = credentials();
  input.email = input.email.toUpperCase();
  const result = await signup(input);
  expect(result.account.email).toBe(input.email.toLowerCase());
  expect(session(result.token)?.id).toBe(result.user);
  const stored = get<{ salt: string; digest: string }>(
    "SELECT salt,digest FROM accounts WHERE user_id=?",
    result.user,
  )!;
  expect(stored.digest).toHaveLength(128);
  expect(stored.digest).not.toContain(input.password);
  const another = await signup(credentials());
  expect(
    get<{ digest: string }>(
      "SELECT digest FROM accounts WHERE user_id=?",
      another.user,
    )?.digest,
  ).not.toBe(stored.digest);
});
it("links existing guest progress and Stripe identity while rotating the old session", async () => {
  const guest = createSession();
  run(
    "UPDATE users SET customer='cus_preserved',locale='fr-FR' WHERE id=?",
    guest.user,
  );
  const result = await signup(credentials(), guest.token);
  expect(result.user).toBe(guest.user);
  expect(session(guest.token)).toBeUndefined();
  expect(
    get("SELECT customer,locale FROM users WHERE id=?", result.user),
  ).toEqual({ customer: "cus_preserved", locale: "fr-FR" });
});
it("signs back into the same account with a new token and revokes only the signed-out session", async () => {
  const input = credentials(),
    created = await signup(input),
    signedIn = await login({ email: input.email, password: input.password });
  expect(signedIn.user).toBe(created.user);
  expect(signedIn.token).not.toBe(created.token);
  logout(signedIn.token);
  expect(session(signedIn.token)).toBeUndefined();
  expect(session(created.token)?.id).toBe(created.user);
  expect(account(created.user)?.email).toBe(input.email);
});
it("rejects wrong credentials without changing the current account or session", async () => {
  const input = credentials(),
    created = await signup(input);
  await expect(
    login(
      { email: input.email, password: "Wrong long password!" },
      created.token,
    ),
  ).rejects.toThrow("Email or password is incorrect");
  await expect(
    login({
      email: `missing-${randomUUID()}@example.com`,
      password: input.password,
    }),
  ).rejects.toThrow("Email or password is incorrect");
  expect(session(created.token)?.id).toBe(created.user);
});
it("handles simultaneous duplicate signup atomically without duplicate users", async () => {
  const input = credentials();
  const results = await Promise.allSettled([signup(input), signup(input)]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(
    get<{ n: number }>(
      "SELECT count(*) n FROM accounts WHERE email=?",
      input.email,
    )?.n,
  ).toBe(1);
});
it("refuses weak passwords, invalid emails and injected account identifiers", async () => {
  const input = credentials();
  await expect(signup({ ...input, password: "short" })).rejects.toThrow();
  await expect(signup({ ...input, email: "not-an-email" })).rejects.toThrow();
  await expect(signup({ ...input, userId: "someone-else" })).rejects.toThrow();
});
it("requires an account for payment and bounds repeated credential failures", async () => {
  const guest = createSession();
  expect(() => requireAccount(guest.user)).toThrow("Sign in");
  const input = credentials();
  await signup(input);
  for (let i = 0; i < 8; i++)
    await expect(
      login({ email: input.email, password: "Wrong long password!" }),
    ).rejects.toThrow("incorrect");
  await expect(
    login({ email: input.email, password: input.password }),
  ).rejects.toThrow("Too many requests");
});
it("login rotates a previous guest token without merging or exposing another guest's data", async () => {
  const input = credentials(),
    created = await signup(input),
    guest = createSession();
  run("UPDATE users SET name='Separate guest' WHERE id=?", guest.user);
  const result = await login(
    { email: input.email, password: input.password },
    guest.token,
  );
  expect(result.user).toBe(created.user);
  expect(session(guest.token)).toBeUndefined();
  expect(
    get<{ name: string }>("SELECT name FROM users WHERE id=?", guest.user)
      ?.name,
  ).toBe("Separate guest");
  expect(
    get("SELECT 1 FROM sessions WHERE hash=?", hashToken(guest.token)),
  ).toBeUndefined();
});
