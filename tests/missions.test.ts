import { beforeEach, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
const mock = vi.hoisted(() => ({
  create: vi.fn(),
  retrieve: vi.fn(),
  items: vi.fn(),
  customer: vi.fn(),
  coupon: vi.fn(),
  refund: vi.fn(),
  expire: vi.fn(),
}));
vi.mock("stripe", () => ({
  default: class {
    customers = { create: mock.customer };
    coupons = { create: mock.coupon };
    refunds = { create: mock.refund };
    checkout = {
      sessions: {
        create: mock.create,
        retrieve: mock.retrieve,
        listLineItems: mock.items,
        expire: mock.expire,
      },
    };
  },
}));
import { createSession } from "../lib/server/security";
import { all, get, run, tx, now } from "../lib/server/db";
import {
  checkoutMission,
  missionCatalog,
  missionState,
  syncMissionOrders,
  markCheckpointComplete,
  missionWallet,
  hasMissionAccess,
  withdrawMission,
  cancelMissionCheckout,
} from "../lib/server/missions";
import { MONETIZATION } from "../config/monetization";
process.env.DATABASE_PATH = ":memory:";
process.env.DEMO_CONTENT = "true";
process.env.MISSIONS_PRICING_ENABLED = "true";
process.env.MISSION_DEMO_MODE = "true";
process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
process.env.APP_URL = "http://localhost:3001";
let user: string;
const input = (waiver = true, wallet = false) => ({
  missionSlug: "france-arrival-sprint",
  useWalletCredit: wallet,
  waiverAccepted: waiver,
  waiverTextVersion: MONETIZATION.waiverTextVersion,
});
const order = () =>
  get<{
    id: string;
    amount: number;
    applied: number;
    session_id: string;
    waiver_at: number | null;
    waiver_text: string | null;
    status: string;
  }>("SELECT * FROM mission_orders WHERE user_id=?", user)!;
function paid(o = order(), changes = {}) {
  const amount = o.amount - o.applied;
  return {
    id: o.session_id,
    mode: "payment",
    livemode: false,
    customer: "cus_" + user,
    client_reference_id: user,
    metadata: { orderId: o.id, userId: user },
    status: "complete",
    payment_status: "paid",
    currency: "eur",
    amount_total: amount,
    total_details: { amount_discount: o.applied },
    customer_details: { email: "demo@example.com" },
    payment_intent: {
      id: "pi_" + o.id,
      livemode: false,
      status: "succeeded",
      currency: "eur",
      customer: "cus_" + user,
      amount_received: amount,
      latest_charge: {
        id: "ch_" + o.id,
        paid: true,
        captured: true,
        livemode: false,
        amount,
        currency: "eur",
        customer: "cus_" + user,
        payment_intent: "pi_" + o.id,
        amount_refunded: 0,
        disputed: false,
      },
    },
    ...changes,
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  user = createSession().user;
  run("UPDATE users SET customer=? WHERE id=?", "cus_" + user, user);
  missionCatalog();
  mock.create.mockImplementation(async (b) => ({
    id: "cs_" + b.metadata.orderId,
    url: "https://checkout.stripe.com/test",
  }));
  mock.retrieve.mockImplementation(async () => paid());
  mock.items.mockResolvedValue({
    has_more: false,
    data: [{ quantity: 1, price: { unit_amount: 1900 } }],
  });
  mock.coupon.mockResolvedValue({ id: "coupon_test" });
  mock.refund.mockResolvedValue({ id: "re_test" });
});
it("guest checkout is one-time, uses dynamic methods and retains exact unchecked-waiver choice", async () => {
  await checkoutMission(user, input(false));
  const [body, key] = mock.create.mock.calls[0];
  expect(body.mode).toBe("payment");
  expect(body.payment_method_types).toBeUndefined();
  expect(body.line_items[0].price_data.tax_behavior).toBe("inclusive");
  expect(key.idempotencyKey).toBe(`order:${order().id}:checkout`);
  expect(order().waiver_at).toBeNull();
  expect(hasMissionAccess(user)).toBe(false);
});
it("paid verification creates one enrollment across retries and exact 21-day access", async () => {
  await checkoutMission(user, input());
  await syncMissionOrders(user);
  await syncMissionOrders(user);
  const e = missionState(user, "france-arrival-sprint").enrollment!;
  expect(e.deadline - e.starts).toBe(21 * 86400);
  expect(all("SELECT * FROM enrollments WHERE user_id=?", user)).toHaveLength(
    1,
  );
  expect(hasMissionAccess(user)).toBe(true);
  expect(order().waiver_text).toBe(MONETIZATION.waiverText);
});
it("asynchronous unpaid and wrong totals never grant access", async () => {
  await checkoutMission(user, input());
  mock.retrieve.mockResolvedValue(paid(order(), { payment_status: "unpaid" }));
  await syncMissionOrders(user);
  expect(hasMissionAccess(user)).toBe(false);
  mock.retrieve.mockResolvedValue(paid(order(), { amount_total: 1 }));
  await expect(syncMissionOrders(user)).rejects.toThrow(/amount/);
  expect(hasMissionAccess(user)).toBe(false);
});
it("unwaived access waits 14 days and withdrawal refunds exactly once", async () => {
  await checkoutMission(user, input(false));
  await syncMissionOrders(user);
  expect(
    missionState(user, "france-arrival-sprint").enrollment!.starts,
  ).toBeGreaterThanOrEqual(now() + 14 * 86400 - 1);
  expect(hasMissionAccess(user)).toBe(false);
  await withdrawMission(user, order().id);
  await withdrawMission(user, order().id);
  expect(mock.refund).toHaveBeenCalledTimes(1);
  expect(order().status).toBe("withdrawn");
});
it("completion hooks reuse lesson evidence and issue one noncash reward", async () => {
  await checkoutMission(user, input());
  await syncMissionOrders(user);
  const ids = missionState(user, "france-arrival-sprint").checkpoints;
  for (const id of ids)
    run(
      "INSERT INTO goal_progress VALUES(?,?,'speech_matched',1,0,?)",
      user,
      id,
      now(),
    );
  tx(() => markCheckpointComplete(user));
  tx(() => markCheckpointComplete(user));
  expect(missionWallet(user).amountMinor).toBe(500);
  expect(missionState(user, "france-arrival-sprint").enrollment?.status).toBe(
    "completed",
  );
  expect(
    all(
      "SELECT * FROM mission_wallet_entries WHERE user_id=? AND reason='completion_rebate'",
      user,
    ),
  ).toHaveLength(1);
});
it("expired deadline gives no reward", async () => {
  await checkoutMission(user, input());
  await syncMissionOrders(user);
  run("UPDATE enrollments SET deadline=? WHERE user_id=?", now() - 1, user);
  for (const id of missionState(user, "france-arrival-sprint").checkpoints)
    run(
      "INSERT INTO goal_progress VALUES(?,?,'speech_matched',1,0,?)",
      user,
      id,
      now(),
    );
  tx(() => markCheckpointComplete(user));
  expect(missionWallet(user).amountMinor).toBe(0);
});
it("wallet is reserved before payment and spent only after paid confirmation", async () => {
  run(
    "INSERT INTO mission_wallet_entries VALUES(?,?,500,500,'eur','completion_rebate',?,?,?)",
    randomUUID(),
    user,
    "test:" + user,
    now() + 30000,
    now(),
  );
  await checkoutMission(user, input(true, true));
  expect(missionWallet(user).amountMinor).toBe(500);
  expect(missionWallet(user).available).toBe(0);
  expect(order().applied).toBe(500);
  await syncMissionOrders(user);
  expect(missionWallet(user).amountMinor).toBe(0);
  expect(mock.coupon.mock.calls[0][1].idempotencyKey).toBe(
    `order:${order().id}:coupon`,
  );
});
it("wallet-only purchase skips Stripe Checkout", async () => {
  run(
    "INSERT INTO mission_wallet_entries VALUES(?,?,1900,1900,'eur','completion_rebate',?,?,?)",
    randomUUID(),
    user,
    "test:" + user,
    now() + 30000,
    now(),
  );
  await checkoutMission(user, input(true, true));
  expect(mock.create).not.toHaveBeenCalled();
  expect(hasMissionAccess(user)).toBe(true);
  expect(missionWallet(user).amountMinor).toBe(0);
});
it("legacy subscribers retain access and cannot be sold the same access", async () => {
  run(
    "INSERT INTO subscriptions VALUES(?,?,?,'active',?,?,?)",
    user,
    "sub_" + user,
    "cus_" + user,
    now() - 1,
    now() + 30000,
    now(),
  );
  expect(hasMissionAccess(user, "france-arrival-sprint")).toBe(true);
  await expect(checkoutMission(user, input())).resolves.toEqual({
    completed: true,
  });
  expect(mock.create).not.toHaveBeenCalled();
});
it("another guest cannot cancel or withdraw owned orders", async () => {
  await checkoutMission(user, input());
  const other = createSession().user;
  await expect(cancelMissionCheckout(other, order().id)).rejects.toThrow(
    /not found/,
  );
  await expect(withdrawMission(other, order().id)).rejects.toThrow(/not found/);
});

it("withdrawal network failure keeps a retryable intent and does not restore twice", async () => {
  await checkoutMission(user, input(false));
  await syncMissionOrders(user);
  mock.refund.mockRejectedValueOnce(new Error("network"));
  await expect(withdrawMission(user, order().id)).rejects.toThrow("network");
  expect(order().status).toBe("withdrawal_pending");
  await withdrawMission(user, order().id);
  expect(order().status).toBe("withdrawn");
  expect(mock.refund.mock.calls[0][1]).toEqual(mock.refund.mock.calls[1][1]);
});
