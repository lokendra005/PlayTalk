import { missionCatalog } from "../lib/server/missions";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import {
  startConversation,
  readConversation,
  sendTurn,
} from "../lib/server/conversations";
import { wallet } from "../lib/server/credits";
import { createSession } from "../lib/server/security";
import { all, run, now } from "../lib/server/db";
process.env.DATABASE_PATH = ":memory:";
let user: string;
let conversationId: string;
const response = () =>
  new Response(
    JSON.stringify({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              reply: "Bonjour ! Tu veux un café ?",
              english: "Hello! Would you like a coffee?",
              hint: "Un café, s’il vous plaît. · A coffee, please.",
            }),
          },
        },
      ],
    }),
  );
const input = (text = "Bonjour", requestId = randomUUID()) => ({
  requestId,
  conversationId,
  text,
  modality: "text" as const,
});
beforeEach(() => {
  user = createSession().user;
  run(
    "INSERT INTO accounts VALUES(?,?,?,?,?)",
    user,
    `${user}@example.com`,
    "salt",
    "digest",
    now(),
  );
  conversationId = startConversation(user, {
    requestId: randomUUID(),
    locale: "fr-FR",
    topic: "cafe",
  }).id;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url.endsWith("/health") ? new Response("{}") : response(),
    ),
  );
});
afterEach(() => vi.unstubAllGlobals());
it("free introductions and hints do not spend credits", () => {
  expect(readConversation(user, conversationId).turns).toHaveLength(0);
  expect(wallet(user).available).toBe(3);
});
it("a successful saved AI reply spends exactly one, even when retried", async () => {
  const b = input();
  const first = await sendTurn(user, b);
  expect(first.wallet.available).toBe(2);
  const next = await sendTurn(user, b);
  expect(next.turns).toHaveLength(1);
  expect(next.wallet.available).toBe(2);
  expect(
    all(
      "SELECT * FROM credit_entries WHERE user_id=? AND kind='conversation'",
      user,
    ),
  ).toHaveLength(1);
});
it("reusing an ID with changed text or another owner is rejected", async () => {
  const b = input();
  await sendTurn(user, b);
  await expect(sendTurn(user, { ...b, text: "other" })).rejects.toThrow(
    /new request/,
  );
  const other = createSession().user;
  run(
    "INSERT INTO accounts VALUES(?,?,?,?,?)",
    other,
    `${other}@example.com`,
    "s",
    "d",
    now(),
  );
  await expect(sendTurn(other, b)).rejects.toThrow(/not found/);
});
it("three starter replies exhaust credits and the fourth cannot call the model", async () => {
  for (let n = 0; n < 3; n++) await sendTurn(user, input());
  const before = vi
    .mocked(fetch)
    .mock.calls.filter(([u]) => String(u).endsWith("completions")).length;
  await expect(sendTurn(user, input())).rejects.toThrow(
    /out of conversation credits/,
  );
  expect(
    vi
      .mocked(fetch)
      .mock.calls.filter(([u]) => String(u).endsWith("completions")),
  ).toHaveLength(before);
});
it("an offline model consumes nothing", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("offline");
    }),
  );
  await expect(sendTurn(user, input())).rejects.toThrow(/no credit/);
  expect(wallet(user).available).toBe(3);
});
it.each(["network", "malformed", "truncated"])(
  "%s generation consumes nothing, and same-request retry succeeds",
  async (mode) => {
    const b = input();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("health")) return new Response("{}");
        if (mode === "network") throw new Error("network");
        return new Response(
          JSON.stringify({
            choices: [
              {
                finish_reason: mode === "truncated" ? "length" : "stop",
                message: { content: "{}" },
              },
            ],
          }),
        );
      }),
    );
    await expect(sendTurn(user, b)).rejects.toThrow(/no credit/);
    expect(wallet(user).available).toBe(3);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("health") ? new Response("{}") : response(),
      ),
    );
    expect((await sendTurn(user, b)).wallet.available).toBe(2);
  },
);
it("holds one credit during generation and prevents concurrent sends", async () => {
  let resolve!: (r: Response) => void;
  let started!: () => void;
  const barrier = new Promise<void>((r) => (started = r));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("health")) return new Response("{}");
      started();
      return new Promise<Response>((r) => (resolve = r));
    }),
  );
  const first = sendTurn(user, input());
  await barrier;
  expect(wallet(user).available).toBe(2);
  expect(wallet(user).held).toBe(1);
  await expect(sendTurn(user, input("Merci"))).rejects.toThrow(
    /already on its way/,
  );
  resolve(response());
  await first;
  expect(wallet(user).available).toBe(2);
  expect(wallet(user).held).toBe(0);
});
it("expired generation cannot spend a replacement reservation", async () => {
  let resolve!: (r: Response) => void;
  let started!: () => void;
  const barrier = new Promise<void>((r) => (started = r));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("health")) return new Response("{}");
      started();
      return new Promise<Response>((r) => (resolve = r));
    }),
  );
  const first = sendTurn(user, input());
  await barrier;
  run("UPDATE conversation_turns SET lease_until=0 WHERE user_id=?", user);
  expect(wallet(user).available).toBe(3);
  resolve(response());
  await expect(first).rejects.toThrow(/no credit/);
  expect(wallet(user).available).toBe(3);
});
it("a refund during generation prevents the late reply from spending invalid credits", async () => {
  let resolve!: (r: Response) => void;
  let started!: () => void;
  const barrier = new Promise<void>((r) => (started = r));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("health")) return new Response("{}");
      started();
      return new Promise<Response>((r) => (resolve = r));
    }),
  );
  const first = sendTurn(user, input());
  await barrier;
  run(
    "INSERT INTO credit_entries VALUES(?,?,-3,'payment_reversal',?,?)",
    randomUUID(),
    user,
    randomUUID(),
    now(),
  );
  resolve(response());
  await expect(first).rejects.toThrow(/balance changed/);
  expect(readConversation(user, conversationId).turns).toHaveLength(0);
  expect(wallet(user).available).toBe(0);
});
it("speech submits directly and does not return an editable transcript", async () => {
  const out = await sendTurn(user, { ...input(), modality: "speech" });
  expect(out.turns[0].text).toBeNull();
  expect(out.turns[0].modality).toBe("speech");
  expect(out.wallet.available).toBe(2);
});
it("conversation history stays owned and is supplied as bounded model context", async () => {
  await sendTurn(user, input());
  await sendTurn(user, input("Merci"));
  const calls = vi
    .mocked(fetch)
    .mock.calls.filter(([u]) => String(u).endsWith("completions"));
  const options = calls.at(-1)![1] as RequestInit;
  const body = JSON.parse(options.body as string);
  expect(body.messages.map((m: { role: string }) => m.role)).toEqual([
    "system",
    "user",
    "assistant",
    "user",
  ]);
  expect(body.messages.at(-1).content).toBe("Merci");
  expect(() => readConversation("different", conversationId)).toThrow(
    /not found/,
  );
});

it("long saved messages cannot overflow the local model context window", async () => {
  wallet(user);
  run(
    "INSERT INTO credit_entries VALUES(?,?,10,'topup',?,?)",
    randomUUID(),
    user,
    randomUUID(),
    now(),
  );
  for (let n = 0; n < 7; n++) await sendTurn(user, input("a".repeat(500)));
  const calls = vi
    .mocked(fetch)
    .mock.calls.filter(([u]) => String(u).endsWith("completions"));
  const body = JSON.parse((calls.at(-1)![1] as RequestInit).body as string);
  const context = body.messages
    .slice(1, -1)
    .reduce((n: number, m: { content: string }) => n + m.content.length, 0);
  expect(context).toBeLessThanOrEqual(2200);
  expect(body.messages.at(-1).content).toHaveLength(500);
  expect(readConversation(user, conversationId).turns).toHaveLength(7);
});

it("active Mission includes AI practice even with no saved replies", async () => {
  missionCatalog();
  const order = randomUUID();
  run(
    "INSERT INTO mission_orders(id,user_id,slug,amount,currency,expires,status,created) VALUES(?,?,'france-arrival-sprint',1900,'eur',?,'paid',?)",
    order,
    user,
    now() + 1000,
    now(),
  );
  run(
    "INSERT INTO enrollments(id,user_id,slug,order_id,starts,deadline) VALUES(?,?,'france-arrival-sprint',?,?,?)",
    randomUUID(),
    user,
    order,
    now() - 1,
    now() + 1000,
  );
  wallet(user);
  run(
    "INSERT INTO credit_entries VALUES(?,?,-3,'test',?,?)",
    randomUUID(),
    user,
    randomUUID(),
    now(),
  );
  const result = await sendTurn(user, input());
  expect(result.wallet.missionIncluded).toBe(true);
  expect(result.wallet.available).toBe(0);
  expect(result.turns).toHaveLength(1);
  expect(
    all(
      "SELECT * FROM credit_entries WHERE user_id=? AND kind='conversation'",
      user,
    ),
  ).toHaveLength(0);
});
