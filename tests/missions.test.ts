import { beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  create: vi.fn(),
  retrieve: vi.fn(),
  items: vi.fn(),
  customer: vi.fn(),
  customerRetrieve: vi.fn(),
  coupon: vi.fn(),
  couponRetrieve: vi.fn(),
  promotion: vi.fn(),
  promotionRetrieve: vi.fn(),
  refund: vi.fn(),
  refundRetrieve: vi.fn(),
  refundList: vi.fn(),
  expire: vi.fn(),
}));
vi.mock("stripe", () => ({
  default: class {
    customers = { create: mock.customer, retrieve: mock.customerRetrieve };
    coupons = { create: mock.coupon, retrieve: mock.couponRetrieve };
    promotionCodes = {
      create: mock.promotion,
      retrieve: mock.promotionRetrieve,
    };
    refunds = {
      create: mock.refund,
      retrieve: mock.refundRetrieve,
      list: mock.refundList,
    };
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
  hasMissionAccess,
  withdrawMission,
  cancelMissionCheckout,
  issueMissionRewards,
  restorePurchase,
  redeemGift,
  missionReceipts,
} from "../lib/server/missions";
import { MONETIZATION } from "../config/monetization";
process.env.DATABASE_PATH = ":memory:";
process.env.DEMO_CONTENT = "true";
process.env.MISSIONS_PRICING_ENABLED = "true";
process.env.MISSION_DEMO_MODE = "true";
process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
process.env.APP_URL = "http://localhost:3001";
let user: string;
type Order = {
  id: string;
  user_id: string;
  slug: string;
  amount: number;
  applied: number;
  session_id: string;
  customer: string | null;
  waiver_at: number | null;
  waiver_text: string | null;
  status: string;
  reference: string | null;
  promotion_id: string | null;
};
const input = (waiver = true) => ({
  missionSlug: "france-arrival-sprint",
  waiverAccepted: waiver,
  waiverTextVersion: MONETIZATION.waiverTextVersion,
});
const order = (owner = user) =>
  get<Order>(
    "SELECT * FROM mission_orders WHERE user_id=? ORDER BY created DESC,rowid DESC LIMIT 1",
    owner,
  )!;
function paid(o = order(), changes: Record<string, unknown> = {}) {
  const amount = o.promotion_id ? 1425 : o.amount;
  const customer = o.customer || "cus_" + o.user_id;
  return {
    id: o.session_id,
    mode: "payment",
    livemode: false,
    customer,
    client_reference_id: o.user_id,
    metadata: {
      orderId: o.id,
      userId: o.user_id,
      missionSlug: o.slug,
      kind: "self",
    },
    status: "complete",
    payment_status: "paid",
    currency: "eur",
    amount_subtotal: 1900,
    amount_total: amount,
    total_details: { amount_discount: 1900 - amount, amount_tax: 0 },
    customer_details: { email: "demo@example.com" },
    discounts: o.promotion_id ? [{ promotion_code: o.promotion_id }] : [],
    payment_intent: {
      id: "pi_" + o.id,
      livemode: false,
      status: "succeeded",
      currency: "eur",
      customer,
      amount_received: amount,
      latest_charge: {
        id: "ch_" + o.id,
        paid: true,
        captured: true,
        status: "succeeded",
        livemode: false,
        amount,
        currency: "eur",
        customer,
        payment_intent: "pi_" + o.id,
        amount_refunded: 0,
        disputed: false,
        receipt_url: "https://pay.stripe.com/receipts/test",
        payment_method_details: { type: "card" },
      },
    },
    ...changes,
  };
}
function complete(owner = user) {
  for (const id of missionState(owner, "france-arrival-sprint").checkpoints)
    run(
      "INSERT OR REPLACE INTO goal_progress VALUES(?,?,'speech_matched',1,0,?)",
      owner,
      id,
      now(),
    );
  tx(() => markCheckpointComplete(owner));
}
beforeEach(() => {
  vi.clearAllMocks();
  process.env.STRIPE_TAX_ENABLED = "false";
  user = createSession().user;
  run("UPDATE users SET customer=? WHERE id=?", "cus_" + user, user);
  missionCatalog();
  mock.create.mockImplementation(async (b) => ({
    id: "cs_" + b.metadata.orderId,
    url: "https://checkout.stripe.com/test",
    customer: b.customer || null,
  }));
  mock.retrieve.mockImplementation(async (id) => {
    const o = get<Order>(
      "SELECT * FROM mission_orders WHERE session_id=?",
      id,
    )!;
    return paid(o);
  });
  mock.items.mockResolvedValue({
    has_more: false,
    data: [
      {
        quantity: 1,
        currency: "eur",
        amount_subtotal: 1900,
        amount_total: 1900,
        price: {
          unit_amount: 1900,
          currency: "eur",
          tax_behavior: "inclusive",
        },
      },
    ],
  });
  mock.customer.mockResolvedValue({ id: "cus_" + user });
  mock.customerRetrieve.mockResolvedValue({
    id: "cus_" + user,
    email: "demo@example.com",
    livemode: false,
  });
  mock.couponRetrieve.mockResolvedValue({
    id: "PLAYTALK_FINISHER_25",
    percent_off: 25,
    duration: "once",
    valid: true,
    livemode: false,
  });
  mock.coupon.mockResolvedValue({
    id: "PLAYTALK_FINISHER_25",
    percent_off: 25,
    duration: "once",
    valid: true,
    livemode: false,
  });
  mock.promotion.mockImplementation(async (b) => ({
    id: "promo_" + b.metadata.rewardId,
    code: b.code,
    customer: b.customer,
    expires_at: b.expires_at,
    max_redemptions: 1,
    active: true,
    times_redeemed: 0,
    livemode: false,
    promotion: { type: "coupon", coupon: "PLAYTALK_FINISHER_25" },
  }));
  mock.promotionRetrieve.mockImplementation(async (id) => {
    const p = get<{ code: string; customer: string; expires: number }>(
      "SELECT * FROM mission_rewards WHERE promotion_id=?",
      id,
    )!;
    return {
      id,
      code: p.code,
      customer: p.customer,
      expires_at: p.expires,
      max_redemptions: 1,
      active: true,
      times_redeemed: 0,
      livemode: false,
      promotion: { type: "coupon", coupon: "PLAYTALK_FINISHER_25" },
    };
  });
  mock.refund.mockResolvedValue({ id: "re_test", status: "succeeded" });
  mock.refundRetrieve.mockResolvedValue({ id: "re_test", status: "succeeded" });
  mock.refundList.mockResolvedValue({ data: [], has_more: false });
});
it("uses dynamic hosted one-time checkout, configurable tax, and preserves unwaived terms", async () => {
  await checkoutMission(user, input(false));
  const [b, key] = mock.create.mock.calls[0];
  expect(b.mode).toBe("payment");
  expect(Object.keys(b)).not.toContain("payment_method_types");
  expect(Object.keys(b)).not.toContain("allowed_payment_method_types");
  expect(b.payment_intent_data?.capture_method).not.toBe("manual");
  expect(b.billing_address_collection).toBe("auto");
  expect(b.automatic_tax).toEqual({ enabled: false });
  expect(b.adaptive_pricing).toEqual({ enabled: true });
  expect(b.customer).toBe("cus_" + user);
  expect(b.line_items[0].price_data.unit_amount).toBe(1900);
  expect(key.idempotencyKey).toBe(`order:${order().id}:checkout:v2`);
  expect(order().waiver_at).toBeNull();
});
it("creates a Stripe Customer at Checkout for a new guest", async () => {
  run("UPDATE users SET customer=NULL WHERE id=?", user);
  await checkoutMission(user, input());
  const [b] = mock.create.mock.calls[0];
  expect(b.customer).toBeUndefined();
  expect(b.customer_creation).toBe("always");
  await syncMissionOrders(user);
  expect(hasMissionAccess(user)).toBe(true);
  expect(
    get(
      "SELECT 1 FROM mission_customers WHERE user_id=? AND customer=?",
      user,
      "cus_" + user,
    ),
  ).toBeTruthy();
});
it("tax toggle reaches Stripe unchanged", async () => {
  process.env.STRIPE_TAX_ENABLED = "true";
  await checkoutMission(user, input());
  expect(mock.create.mock.calls[0][0].automatic_tax).toEqual({ enabled: true });
});
it("paid fulfillment is idempotent and access survives the former deadline", async () => {
  await checkoutMission(user, input());
  await syncMissionOrders(user);
  await syncMissionOrders(user);
  expect(all("SELECT * FROM enrollments WHERE user_id=?", user)).toHaveLength(
    1,
  );
  run("UPDATE enrollments SET deadline=? WHERE user_id=?", now() - 1, user);
  expect(hasMissionAccess(user)).toBe(true);
  expect(order().waiver_text).toBe(MONETIZATION.waiverText);
  expect(missionReceipts(user).orders[0].stripe?.receiptUrl).toBe(
    "https://pay.stripe.com/receipts/test",
  );
});
it("unpaid asynchronous checkout and inconsistent totals never grant access", async () => {
  await checkoutMission(user, input());
  mock.retrieve.mockResolvedValue(paid(order(), { payment_status: "unpaid" }));
  await syncMissionOrders(user);
  expect(hasMissionAccess(user)).toBe(false);
  mock.retrieve.mockResolvedValue(paid(order(), { amount_total: 1 }));
  await expect(syncMissionOrders(user)).rejects.toThrow(
    /amount|payment|review/i,
  );
  expect(hasMissionAccess(user)).toBe(false);
});
it("expired checkout becomes cancelled and can be replaced safely", async () => {
  await checkoutMission(user, input());
  mock.retrieve.mockResolvedValue(
    paid(order(), { status: "expired", payment_status: "unpaid" }),
  );
  await syncMissionOrders(user);
  expect(order().status).toBe("cancelled");
  expect(hasMissionAccess(user)).toBe(false);
});
it("completion writes no wallet money and issues one customer-restricted promotion even after old deadline", async () => {
  await checkoutMission(user, input());
  await syncMissionOrders(user);
  run("UPDATE enrollments SET deadline=? WHERE user_id=?", now() - 1, user);
  complete();
  await issueMissionRewards(user);
  complete();
  await issueMissionRewards(user);
  expect(
    all("SELECT * FROM mission_wallet_entries WHERE user_id=?", user),
  ).toHaveLength(0);
  expect(
    all("SELECT * FROM mission_rewards WHERE user_id=?", user),
  ).toHaveLength(1);
  expect(mock.promotion).toHaveBeenCalledTimes(1);
  const [b, key] = mock.promotion.mock.calls[0];
  expect(b.customer).toBe("cus_" + user);
  expect(b.promotion).toEqual({
    type: "coupon",
    coupon: "PLAYTALK_FINISHER_25",
  });
  expect(b.max_redemptions).toBe(1);
  expect(b.expires_at).toBeGreaterThanOrEqual(now() + 180 * 86400 - 2);
  expect(b.code).toMatch(/^FINISH-/);
  expect(key.idempotencyKey).toBeTruthy();
});
it("the next Mission automatically applies an unused Stripe promotion", async () => {
  await checkoutMission(user, input());
  await syncMissionOrders(user);
  complete();
  await issueMissionRewards(user);
  await checkoutMission(user, { ...input(), missionSlug: "delf-a1-starter" });
  const [b] = mock.create.mock.calls.at(-1)!;
  const reward = get<{ promotion_id: string }>(
    "SELECT promotion_id FROM mission_rewards WHERE user_id=?",
    user,
  )!;
  expect(b.discounts).toEqual([{ promotion_code: reward.promotion_id }]);
  expect(b.allow_promotion_codes).toBeUndefined();
});
it("gift payment gives a single-use code, and the buyer gets no learner access", async () => {
  await checkoutMission(user, {
    ...input(),
    recipientEmail: "friend@example.com",
    message: "Enjoy learning",
  });
  const o = order();
  mock.retrieve.mockResolvedValue(
    paid(o, {
      metadata: {
        orderId: o.id,
        userId: user,
        missionSlug: o.slug,
        recipientEmail: "friend@example.com",
      },
    }),
  );
  await syncMissionOrders(user);
  expect(hasMissionAccess(user, o.slug)).toBe(false);
  const gift = get<{ code: string }>(
    "SELECT code FROM mission_gifts WHERE order_id=?",
    o.id,
  )!;
  expect(gift.code).toMatch(/^GIFT-/);
  const other = createSession().user;
  await redeemGift(other, {
    code: gift.code,
    waiverAccepted: true,
    waiverTextVersion: MONETIZATION.waiverTextVersion,
  });
  expect(hasMissionAccess(other, o.slug)).toBe(true);
  await expect(
    redeemGift(other, {
      code: gift.code,
      waiverAccepted: true,
      waiverTextVersion: MONETIZATION.waiverTextVersion,
    }),
  ).rejects.toThrow(/already.*redeemed/i);
  expect(hasMissionAccess(other, o.slug)).toBe(true);
  await expect(
    redeemGift(createSession().user, {
      code: gift.code,
      waiverAccepted: true,
      waiverTextVersion: MONETIZATION.waiverTextVersion,
    }),
  ).rejects.toThrow(/used|redeemed/i);
});
it("restore verifies paid email/reference before granting cross-device access and refunds revoke both devices", async () => {
  await checkoutMission(user, input(false));
  await syncMissionOrders(user);
  const o = order(),
    other = createSession().user;
  await expect(
    restorePurchase(other, {
      email: "wrong@example.com",
      reference: o.session_id.slice(-8),
    }),
  ).rejects.toThrow();
  await restorePurchase(other, {
    email: "demo@example.com",
    reference: o.session_id.slice(-8),
  });
  expect(
    all("SELECT * FROM mission_access WHERE order_id=?", o.id),
  ).toHaveLength(2);
  expect(hasMissionAccess(other)).toBe(false);
  run("UPDATE enrollments SET starts=? WHERE order_id=?", now() - 1, o.id);
  expect(hasMissionAccess(other)).toBe(true);
  await withdrawMission(user, o.id);
  expect(hasMissionAccess(user)).toBe(false);
  expect(hasMissionAccess(other)).toBe(false);
  expect(mock.refund).toHaveBeenCalledTimes(1);
});
it("withdrawal failure is retryable with stable Stripe identity", async () => {
  await checkoutMission(user, input(false));
  await syncMissionOrders(user);
  mock.refund.mockRejectedValueOnce(new Error("network"));
  await expect(withdrawMission(user, order().id)).rejects.toThrow("network");
  expect(order().status).toBe("withdrawal_pending");
  await withdrawMission(user, order().id);
  await withdrawMission(user, order().id);
  expect(order().status).toBe("withdrawn");
  expect(mock.refund).toHaveBeenCalledTimes(2);
  expect(
    missionReceipts(user).orders.find((o) => o.id === order().id)?.status,
  ).toBe("refunded");
  expect(mock.refund.mock.calls[0][1]).toEqual(mock.refund.mock.calls[1][1]);
});
it("legacy access is preserved and another guest cannot cancel owned payments", async () => {
  await checkoutMission(user, input());
  await expect(
    cancelMissionCheckout(createSession().user, order().id),
  ).rejects.toThrow(/not found/);
  run(
    "INSERT INTO subscriptions VALUES(?,?,?,'active',?,?,?)",
    user,
    "sub_" + user,
    "cus_" + user,
    now() - 1,
    now() + 10000,
    now(),
  );
  expect(hasMissionAccess(user)).toBe(true);
});

it("a restored gift receipt never grants the buyer learner access", async () => {
  await checkoutMission(user, {
    ...input(),
    recipientEmail: "friend@example.com",
  });
  const o = order();
  await syncMissionOrders(user);
  const restoredBuyer = createSession().user;
  await restorePurchase(restoredBuyer, {
    email: "demo@example.com",
    reference: o.session_id.slice(-8),
  });
  const gift = get<{ code: string }>(
    "SELECT code FROM mission_gifts WHERE order_id=?",
    o.id,
  )!;
  const recipient = createSession().user;
  await redeemGift(recipient, {
    code: gift.code,
    waiverAccepted: true,
    waiverTextVersion: MONETIZATION.waiverTextVersion,
  });
  expect(hasMissionAccess(recipient)).toBe(true);
  expect(hasMissionAccess(restoredBuyer)).toBe(false);
  expect(missionReceipts(restoredBuyer).orders[0].gift?.code).toBe(gift.code);
});
it("buyer presentment currency is displayed without changing EUR payment validation", async () => {
  await checkoutMission(user, input());
  mock.retrieve.mockResolvedValue(
    paid(order(), {
      presentment_details: {
        presentment_amount: 1640,
        presentment_currency: "gbp",
      },
    }),
  );
  await syncMissionOrders(user);
  const panel = missionReceipts(user).orders[0].stripe!;
  expect(panel.amount).toBe(1640);
  expect(panel.currency).toBe("gbp");
  expect(hasMissionAccess(user)).toBe(true);
});
it("reward creation survives a remote error and retries with the same Stripe identity", async () => {
  await checkoutMission(user, input());
  await syncMissionOrders(user);
  complete();
  mock.promotion.mockRejectedValueOnce(new Error("network"));
  await expect(issueMissionRewards(user)).rejects.toThrow("network");
  await issueMissionRewards(user);
  expect(mock.promotion.mock.calls[0][1]).toEqual(
    mock.promotion.mock.calls[1][1],
  );
  expect(
    all("SELECT * FROM mission_rewards WHERE user_id=?", user),
  ).toHaveLength(1);
});

it("an existing completed paid Mission can receive the new Stripe reward without rewriting old wallet records", async () => {
  await checkoutMission(user, input());
  await syncMissionOrders(user);
  complete();
  run("DELETE FROM mission_rewards WHERE user_id=?", user);
  run("UPDATE enrollments SET reward_issued=1 WHERE user_id=?", user);
  run(
    "INSERT INTO mission_wallet_entries VALUES('historic-'||?, ?,500,500,'eur','completion_rebate','historic-'||?,NULL,?)",
    user,
    user,
    user,
    now(),
  );
  tx(() => markCheckpointComplete(user));
  await issueMissionRewards(user);
  expect(
    all("SELECT * FROM mission_rewards WHERE user_id=?", user),
  ).toHaveLength(1);
  expect(
    get<{ remaining: number }>(
      "SELECT remaining FROM mission_wallet_entries WHERE user_id=?",
      user,
    )?.remaining,
  ).toBe(500);
});

it.each([
  ["japan-in-21-days", 2900],
  ["spain-story-core", 5900],
  ["germany-story-core", 5900],
  ["japan-story-core", 5900],
  ["france-story-core", 5900],
] as const)("Stripe uses the catalog price for %s", async (slug, amount) => {
  await checkoutMission(user, { ...input(), missionSlug: slug });
  const [body] = mock.create.mock.calls[0];
  expect(body.line_items[0].price_data.unit_amount).toBe(amount);
  expect(body.line_items[0].price_data.currency).toBe("eur");
  expect(body.mode).toBe("payment");
  expect(body.adaptive_pricing).toEqual({ enabled: true });
  expect(body.line_items[0].price_data.product_data.description).toContain(
    "Yours forever",
  );
});
