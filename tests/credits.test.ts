import { beforeEach, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  list: vi.fn(),
  retrieve: vi.fn(),
  items: vi.fn(),
  customer: vi.fn(),
  update: vi.fn(),
  refunds: vi.fn(),
  disputes: vi.fn(),
}));
vi.mock("stripe", () => ({
  default: class {
    customers = { create: mocks.customer, update: mocks.update };
    checkout = {
      sessions: {
        create: mocks.create,
        list: mocks.list,
        retrieve: mocks.retrieve,
        listLineItems: mocks.items,
      },
    };
    refunds = { list: mocks.refunds };
    disputes = { list: mocks.disputes };
  },
}));
import { wallet, topup, reconcileCredits } from "../lib/server/credits";
import { createSession } from "../lib/server/security";
import { all, get, run, now } from "../lib/server/db";
process.env.DATABASE_PATH = ":memory:";
const legacyBalance = (id: string) =>
  Math.max(
    0,
    get<{ n: number }>(
      "SELECT COALESCE(SUM(delta),0) n FROM credit_entries WHERE user_id=?",
      id,
    )!.n,
  );
let user: string;
let purchase: string;
function paid(overrides: object = {}) {
  return {
    id: "cs_paid",
    livemode: false,
    mode: "payment",
    customer: `cus_${user}`,
    client_reference_id: user,
    metadata: { userId: user, purchaseId: purchase, pack: "conversation-50" },
    status: "complete",
    payment_status: "paid",
    amount_total: 299,
    currency: "usd",
    total_details: { amount_discount: 0, amount_tax: 0 },
    payment_intent: {
      id: "pi_paid",
      livemode: false,
      status: "succeeded",
      amount_received: 299,
      currency: "usd",
      customer: `cus_${user}`,
      latest_charge: {
        id: "ch_paid",
        livemode: false,
        paid: true,
        captured: true,
        status: "succeeded",
        amount: 299,
        currency: "usd",
        customer: `cus_${user}`,
        payment_intent: "pi_paid",
        disputed: false,
      },
    },
    ...overrides,
  };
}
function purchased() {
  run(
    "INSERT INTO credit_purchases(id,user_id,session_id,expires,created) VALUES(?,?,?, ?,?)",
    purchase,
    user,
    "cs_paid",
    now() + 3600,
    now(),
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  run("DELETE FROM credit_purchases");
  process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
  process.env.APP_URL = "http://127.0.0.1:3000";
  user = createSession().user;
  purchase = randomUUID();
  run(
    "INSERT INTO accounts VALUES(?,?,?,?,?)",
    user,
    `${user}@example.com`,
    "salt",
    "digest",
    now(),
  );
  run("UPDATE users SET customer=? WHERE id=?", `cus_${user}`, user);
  mocks.list.mockResolvedValue({ data: [], has_more: false });
  mocks.update.mockResolvedValue({});
  mocks.create.mockImplementation(async (body) => ({
    id: "cs_new",
    url: "https://checkout.stripe.com/test",
    expires_at: body.expires_at,
  }));
  mocks.retrieve.mockImplementation(async () => paid());
  mocks.items.mockResolvedValue({
    has_more: false,
    data: [{ quantity: 1, amount_total: 299, price: { unit_amount: 299 } }],
  });
  mocks.refunds.mockResolvedValue({ data: [], has_more: false });
  mocks.disputes.mockResolvedValue({ data: [], has_more: false });
});
it("daily allowance reads do not create starter credit entries", () => {
  expect(wallet(user).remaining).toBe(10);
  expect(wallet(user).remaining).toBe(10);
  expect(
    all("SELECT * FROM credit_entries WHERE user_id=?", user),
  ).toHaveLength(0);
});
it("allows guest starter wallets but rejects retired guest top-ups", async () => {
  const g = createSession().user;
  expect(legacyBalance(g)).toBe(0);
  await expect(topup(g, randomUUID())).rejects.toThrow(/Sign in/);
  expect(mocks.create).not.toHaveBeenCalled();
});
it("creates a one-time fixed-price pack with stable retry identity and no subscription", async () => {
  await topup(user, purchase);
  const [body, key] = mocks.create.mock.calls[0];
  expect(body.mode).toBe("payment");
  expect(body.payment_method_types).toBeUndefined();
  expect(body.allowed_payment_method_types).toBeUndefined();
  expect(body.adaptive_pricing).toBeUndefined();
  expect(body.billing_address_collection).toBe("auto");
  expect(body.line_items[0].price_data.unit_amount).toBe(299);
  expect(body.metadata.pack).toBe("conversation-50");
  expect(key.idempotencyKey).toBe(`credits-${purchase}`);
  expect(body.success_url).toContain("/conversations?payment=pending");
  expect(legacyBalance(user)).toBe(0);
});
it("reuses the same owned open Checkout on another click", async () => {
  await topup(user, purchase);
  mocks.list.mockResolvedValue({
    has_more: false,
    data: [
      {
        id: "cs_new",
        url: "https://checkout.stripe.com/test",
        mode: "payment",
        status: "open",
        livemode: false,
        client_reference_id: user,
        metadata: {
          userId: user,
          purchaseId: purchase,
          pack: "conversation-50",
        },
        expires_at: now() + 3000,
      },
    ],
  });
  await topup(user, randomUUID());
  expect(mocks.create).toHaveBeenCalledTimes(1);
});
it("recovers a lost local receipt for a completed payment", async () => {
  run(
    "INSERT INTO credit_purchases(id,user_id,expires,created) VALUES(?,?,?,?)",
    purchase,
    user,
    now() + 3600,
    now(),
  );
  mocks.list.mockResolvedValue({ has_more: false, data: [paid()] });
  await topup(user, purchase);
  expect(legacyBalance(user)).toBe(50);
  expect(mocks.create).not.toHaveBeenCalled();
});
it("grants 50 only after verified paid payment; duplicate reconciliation grants once", async () => {
  purchased();
  await reconcileCredits(user);
  await reconcileCredits(user);
  expect(legacyBalance(user)).toBe(50);
  expect(
    all("SELECT * FROM credit_entries WHERE user_id=? AND kind='topup'", user),
  ).toHaveLength(1);
});
it.each(["open", "expired"])(
  "%s checkout never grants credits",
  async (status) => {
    purchased();
    mocks.retrieve.mockResolvedValue(
      paid({ status, payment_status: "unpaid" }),
    );
    await reconcileCredits(user);
    expect(legacyBalance(user)).toBe(0);
  },
);
it.each([
  { livemode: true },
  { customer: "cus_other" },
  { client_reference_id: "other" },
  { amount_total: 1 },
  { currency: "eur" },
  { mode: "subscription" },
  { metadata: { pack: "other" } },
  { total_details: { amount_discount: 1 } },
  { payment_intent: { status: "succeeded" } },
])("fails closed on mismatched payment proof %j", async (overrides) => {
  purchased();
  mocks.retrieve.mockResolvedValue(paid(overrides));
  await expect(reconcileCredits(user)).rejects.toThrow(/review/i);
  expect(legacyBalance(user)).toBe(0);
  expect(
    get<{ status: string }>(
      "SELECT status FROM credit_purchases WHERE id=?",
      purchase,
    )?.status,
  ).toBe("review");
});
it("rejects unbounded line item or refund histories", async () => {
  purchased();
  mocks.items.mockResolvedValue({ has_more: true, data: [] });
  await expect(reconcileCredits(user)).rejects.toThrow(/review/);
  expect(legacyBalance(user)).toBe(0);
});
it("partial and full refunds remove credits proportionally and only once", async () => {
  purchased();
  await reconcileCredits(user);
  mocks.refunds.mockResolvedValue({
    has_more: false,
    data: [{ amount: 100, status: "succeeded" }],
  });
  await reconcileCredits(user);
  expect(legacyBalance(user)).toBe(33);
  await reconcileCredits(user);
  expect(legacyBalance(user)).toBe(33);
  mocks.refunds.mockResolvedValue({
    has_more: false,
    data: [{ amount: 299, status: "succeeded" }],
  });
  await reconcileCredits(user);
  expect(legacyBalance(user)).toBe(0);
});
it("holds pending refunds and restores a failed refund without duplicate grants", async () => {
  purchased();
  await reconcileCredits(user);
  mocks.refunds.mockResolvedValue({
    has_more: false,
    data: [{ amount: 299, status: "pending" }],
  });
  await reconcileCredits(user);
  expect(legacyBalance(user)).toBe(0);
  mocks.refunds.mockResolvedValue({
    has_more: false,
    data: [{ amount: 299, status: "failed" }],
  });
  await reconcileCredits(user);
  expect(legacyBalance(user)).toBe(50);
  await reconcileCredits(user);
  expect(legacyBalance(user)).toBe(50);
});
it("blocks disputed credits then restores them on a verified win", async () => {
  purchased();
  await reconcileCredits(user);
  const p = paid();
  p.payment_intent.latest_charge.disputed = true;
  mocks.retrieve.mockResolvedValue(p);
  mocks.disputes.mockResolvedValue({
    has_more: false,
    data: [{ status: "needs_response" }],
  });
  await reconcileCredits(user);
  expect(legacyBalance(user)).toBe(0);
  mocks.disputes.mockResolvedValue({
    has_more: false,
    data: [{ status: "won" }],
  });
  await reconcileCredits(user);
  expect(legacyBalance(user)).toBe(50);
});
it("refund after spent credits cannot reset the learner to a free positive balance", async () => {
  wallet(user);
  purchased();
  await reconcileCredits(user);
  run(
    "INSERT INTO credit_entries VALUES(?,?,-51,'conversation',?,?)",
    randomUUID(),
    user,
    randomUUID(),
    now(),
  );
  mocks.refunds.mockResolvedValue({
    has_more: false,
    data: [{ amount: 299, status: "succeeded" }],
  });
  await reconcileCredits(user);
  expect(legacyBalance(user)).toBe(0);
  expect(
    get<{ n: number }>(
      "SELECT SUM(delta) n FROM credit_entries WHERE user_id=?",
      user,
    )!.n,
  ).toBe(-51);
});
it("another account cannot reuse a purchase request", async () => {
  purchased();
  const other = createSession().user;
  run(
    "INSERT INTO accounts VALUES(?,?,?,?,?)",
    other,
    `${other}@example.com`,
    "salt",
    "digest",
    now(),
  );
  run("UPDATE users SET customer=? WHERE id=?", `cus_${other}`, other);
  await expect(topup(other, purchase)).rejects.toThrow(/new payment request/);
});
it("ambiguous open payments fail closed", async () => {
  mocks.list.mockResolvedValue({
    has_more: false,
    data: [
      {
        mode: "payment",
        status: "open",
        metadata: { pack: "conversation-50" },
      },
      {
        mode: "payment",
        status: "open",
        metadata: { pack: "conversation-50" },
      },
    ],
  });
  await expect(topup(user, purchase)).rejects.toThrow(/review/);
  expect(mocks.create).not.toHaveBeenCalled();
});

it.each([
  ["france-travel-v1", 499, 50],
  ["delf-a1-v1", 799, 100],
] as const)(
  "one-time %s pack grants its exact credit quantity and cannot be bought twice",
  async (pack, cents, credits) => {
    run(
      "INSERT INTO goal_profiles VALUES(?,'travel','fr-FR','new',?)",
      user,
      now(),
    );
    await topup(user, purchase, pack);
    const body = mocks.create.mock.calls[0][0];
    expect(body.mode).toBe("payment");
    expect(body.metadata.pack).toBe(pack);
    expect(body.line_items[0].price_data.unit_amount).toBe(cents);
    run(
      "UPDATE credit_purchases SET session_id='cs_paid' WHERE id=?",
      purchase,
    );
    const p = paid();
    p.amount_total = cents;
    p.metadata.pack = pack;
    p.payment_intent.amount_received = cents;
    p.payment_intent.latest_charge.amount = cents;
    mocks.retrieve.mockResolvedValue(p);
    mocks.items.mockResolvedValue({
      has_more: false,
      data: [
        { quantity: 1, amount_total: cents, price: { unit_amount: cents } },
      ],
    });
    await reconcileCredits(user);
    expect(legacyBalance(user)).toBe(credits);
    expect(wallet(user).ownedPacks).toContain(pack);
    expect(await topup(user, randomUUID(), pack)).toEqual({
      completed: true,
      owned: true,
    });
    expect(mocks.create).toHaveBeenCalledTimes(1);
  },
);
it("a French pack cannot be charged to a learner who has not chosen France", async () => {
  await expect(topup(user, purchase, "delf-a1-v1")).rejects.toThrow(
    /Choose France/,
  );
  expect(mocks.create).not.toHaveBeenCalled();
});
