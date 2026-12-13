import { beforeEach, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
const mock = vi.hoisted(() => ({
  session: vi.fn(),
  items: vi.fn(),
  refunds: vi.fn(),
}));
vi.mock("stripe", async () => {
  const { default: Real } =
    await vi.importActual<typeof import("stripe")>("stripe");
  const signer = new Real("sk_test_fixture");
  return {
    default: class {
      webhooks = signer.webhooks;
      checkout = {
        sessions: { retrieve: mock.session, listLineItems: mock.items },
      };
      refunds = { list: mock.refunds };
    },
  };
});
import Stripe from "stripe";
import { webhook, drainInbox } from "../lib/server/billing";
import { createSession } from "../lib/server/security";
import { get, run, now } from "../lib/server/db";
import { missionCatalog, hasMissionAccess } from "../lib/server/missions";
process.env.DATABASE_PATH = ":memory:";
process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_fixture";
process.env.STRIPE_BASE_PRICE_ID = "";
process.env.STRIPE_METER_PRICE_ID = "";
let user: string, order: string, session: string;
function remote(paid = false) {
  return {
    id: session,
    mode: "payment",
    livemode: false,
    customer: paid ? "cus_" + user : null,
    client_reference_id: user,
    metadata: {
      orderId: order,
      userId: user,
      kind: "self",
      missionSlug: "france-arrival-sprint",
    },
    status: paid ? "complete" : "expired",
    payment_status: paid ? "paid" : "unpaid",
    currency: "eur",
    amount_subtotal: 1900,
    amount_total: 1900,
    total_details: { amount_discount: 0, amount_tax: 0 },
    customer_details: { email: "sandbox@example.com" },
    payment_intent: paid
      ? {
          id: "pi_" + order,
          status: "succeeded",
          livemode: false,
          customer: "cus_" + user,
          amount_received: 1900,
          currency: "eur",
          latest_charge: {
            id: "ch_" + order,
            paid: true,
            captured: true,
            status: "succeeded",
            livemode: false,
            amount: 1900,
            currency: "eur",
            customer: "cus_" + user,
            payment_intent: "pi_" + order,
            amount_refunded: 0,
            disputed: false,
            payment_method_details: { type: "card" },
            receipt_url: "https://pay.stripe.com/receipts/test",
          },
        }
      : null,
  };
}
function event(type: string, object: Record<string, unknown>) {
  const data = {
    id: "evt_" + randomUUID(),
    type,
    livemode: false,
    data: { object },
  };
  const raw = JSON.stringify(data),
    signature = new Stripe("sk_test_fixture").webhooks.generateTestHeaderString(
      { payload: raw, secret: "whsec_fixture" },
    );
  return { id: data.id, raw, signature };
}
beforeEach(() => {
  vi.clearAllMocks();
  run("DELETE FROM inbox_jobs");
  run("DELETE FROM inbox");
  user = createSession().user;
  order = randomUUID();
  session = "cs_" + randomUUID();
  missionCatalog();
  run(
    "INSERT INTO mission_orders(id,user_id,slug,amount,currency,expires,waiver_at,created,session_id,pricing_version) VALUES(?,?,'france-arrival-sprint',1900,'eur',?,?,?,?,2)",
    order,
    user,
    now() + 3600,
    now(),
    now(),
    session,
  );
  mock.session.mockResolvedValue(remote());
  mock.items.mockResolvedValue({
    has_more: false,
    data: [{ quantity: 1, price: { unit_amount: 1900, currency: "eur" } }],
  });
  mock.refunds.mockResolvedValue({ has_more: false, data: [] });
});
it("customerless expired Checkout is cancelled and replay is processed once", async () => {
  const e = event("checkout.session.expired", remote());
  await webhook(e.raw, e.signature);
  await drainInbox();
  expect(
    get<{ status: string }>(
      "SELECT status FROM mission_orders WHERE id=?",
      order,
    )?.status,
  ).toBe("cancelled");
  expect(
    get<{ status: string }>("SELECT status FROM inbox WHERE id=?", e.id)
      ?.status,
  ).toBe("processed");
  await expect(webhook(e.raw, e.signature)).resolves.toEqual({
    duplicate: true,
  });
  expect(mock.session).toHaveBeenCalledTimes(1);
  expect(hasMissionAccess(user)).toBe(false);
});
it("async failure is cancelled even when complete but unpaid and has no Customer", async () => {
  mock.session.mockResolvedValue({ ...remote(), status: "complete" });
  const e = event("checkout.session.async_payment_failed", {
    ...remote(),
    status: "complete",
  });
  await webhook(e.raw, e.signature);
  await drainInbox();
  expect(
    get<{ status: string }>(
      "SELECT status FROM mission_orders WHERE id=?",
      order,
    )?.status,
  ).toBe("cancelled");
  expect(
    get<{ status: string }>("SELECT status FROM inbox WHERE id=?", e.id)
      ?.status,
  ).toBe("processed");
  expect(hasMissionAccess(user)).toBe(false);
});
it("new-customer paid Checkout grants access from fetched Stripe state, not the event body", async () => {
  mock.session.mockResolvedValue(remote(true));
  const e = event("checkout.session.completed", remote(true));
  await webhook(e.raw, e.signature);
  await drainInbox();
  expect(hasMissionAccess(user)).toBe(true);
  expect(
    get<{ status: string }>("SELECT status FROM inbox WHERE id=?", e.id)
      ?.status,
  ).toBe("processed");
  expect(
    get(
      "SELECT 1 FROM mission_customers WHERE user_id=? AND customer=?",
      user,
      "cus_" + user,
    ),
  ).toBeTruthy();
});
it("late failure event cannot cancel a payment that Stripe already confirms paid", async () => {
  mock.session.mockResolvedValue(remote(true));
  const e = event("checkout.session.async_payment_failed", {
    ...remote(),
    status: "complete",
  });
  await webhook(e.raw, e.signature);
  await drainInbox();
  expect(hasMissionAccess(user)).toBe(true);
  expect(
    get<{ status: string }>(
      "SELECT status FROM mission_orders WHERE id=?",
      order,
    )?.status,
  ).toBe("paid");
});
it("forged order metadata fails closed despite a signed payload", async () => {
  mock.session.mockResolvedValue({
    ...remote(true),
    metadata: { orderId: order, userId: "someone-else" },
  });
  const e = event("checkout.session.completed", remote(true));
  await webhook(e.raw, e.signature);
  await drainInbox();
  expect(hasMissionAccess(user)).toBe(false);
  expect(
    get<{ status: string }>("SELECT status FROM inbox WHERE id=?", e.id)
      ?.status,
  ).toBe("pending");
});
it("a charge-refunded event revokes access idempotently after authoritative refund verification", async () => {
  mock.session.mockResolvedValue(remote(true));
  const paid = event("checkout.session.completed", remote(true));
  await webhook(paid.raw, paid.signature);
  await drainInbox();
  expect(hasMissionAccess(user)).toBe(true);
  mock.refunds.mockResolvedValue({
    has_more: false,
    data: [{ id: "re_test", amount: 1900, status: "succeeded" }],
  });
  const refund = event("charge.refunded", {
    id: "ch_" + order,
    customer: "cus_" + user,
  });
  await webhook(refund.raw, refund.signature);
  await drainInbox();
  expect(hasMissionAccess(user)).toBe(false);
  expect(
    get<{ status: string }>(
      "SELECT status FROM mission_orders WHERE id=?",
      order,
    )?.status,
  ).toBe("refunded");
  await expect(webhook(refund.raw, refund.signature)).resolves.toEqual({
    duplicate: true,
  });
});
