import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
const mocks = vi.hoisted(() => ({
  retrievePrice: vi.fn(),
  retrieveMeter: vi.fn(),
  listSubs: vi.fn(),
  listInvoices: vi.fn(),
  meterEvent: vi.fn(),
  createCheckout: vi.fn(),
  retrieveCheckout: vi.fn(),
  listCheckouts: vi.fn(),
  createCustomer: vi.fn(),
  updateCustomer: vi.fn(),
  createPortal: vi.fn(),
  listInvoicePayments: vi.fn(),
  listDisputes: vi.fn(),
  retrieveEvent: vi.fn(),
  retrieveCharge: vi.fn(),
  listRefunds: vi.fn(),
}));
vi.mock("stripe", async () => {
  const { default: Real } =
    await vi.importActual<typeof import("stripe")>("stripe");
  const signing = new Real("sk_test_fixture");
  return {
    default: class {
      prices = { retrieve: mocks.retrievePrice };
      billing = {
        meters: { retrieve: mocks.retrieveMeter },
        meterEvents: { create: mocks.meterEvent },
      };
      subscriptions = { list: mocks.listSubs };
      invoices = { list: mocks.listInvoices };
      invoicePayments = { list: mocks.listInvoicePayments };
      disputes = { list: mocks.listDisputes };
      events = { retrieve: mocks.retrieveEvent };
      charges = { retrieve: mocks.retrieveCharge };
      refunds = { list: mocks.listRefunds };
      checkout = {
        sessions: {
          create: mocks.createCheckout,
          retrieve: mocks.retrieveCheckout,
          list: mocks.listCheckouts,
        },
      };
      customers = {
        create: mocks.createCustomer,
        update: mocks.updateCustomer,
      };
      billingPortal = { sessions: { create: mocks.createPortal } };
      webhooks = signing.webhooks;
    },
  };
});
import Stripe from "stripe";
import {
  checkStripe,
  checkout,
  reconcile,
  webhook,
  drain,
  status,
  stripe,
  portal,
  appUrl,
  drainInbox,
} from "../lib/server/billing";
import { createSession } from "../lib/server/security";
import { get, run, now } from "../lib/server/db";
function signedEvent(
  customer: string,
  type = "invoice.paid",
  object: object = {},
) {
  const event = {
    id: `evt_${randomUUID()}`,
    type,
    livemode: false,
    data: { object: { customer, ...object } },
  };
  const raw = JSON.stringify(event);
  const signature = new Stripe(
    "sk_test_fixture",
  ).webhooks.generateTestHeaderString({
    payload: raw,
    secret: "whsec_fixture",
  });
  return { event, raw, signature };
}
process.env.DATABASE_PATH = ":memory:";
const base = {
  id: "price_base",
  livemode: false,
  active: true,
  currency: "usd",
  unit_amount: 799,
  recurring: { interval: "month", interval_count: 1, usage_type: "licensed" },
};
const meter = {
  id: "price_meter",
  livemode: false,
  active: true,
  currency: "usd",
  tiers_mode: "graduated",
  tiers: [
    { up_to: 1, unit_amount: 0, flat_amount: null },
    { up_to: null, unit_amount: 99, flat_amount: null },
  ],
  recurring: {
    interval: "month",
    interval_count: 1,
    usage_type: "metered",
    meter: "mtr_fixture",
  },
};
let fixtureUser = "";
function user() {
  const u = createSession().user;
  run("UPDATE users SET customer=? WHERE id=?", `cus_${u}`, u);
  fixtureUser = u;
  return u;
}
function subscription(u: string, status = "active") {
  return {
    id: `sub_${u}`,
    created: now(),
    status,
    metadata: { userId: u },
    items: {
      data: [
        { price: { id: "price_base" }, quantity: 1 },
        {
          price: { id: "price_meter" },
          current_period_start: now() - 100,
          current_period_end: now() + 10000,
        },
      ],
    },
  };
}
function invoice() {
  return {
    id: "in_fixture",
    currency: "usd",
    amount_paid: 799,
    lines: {
      data: [
        {
          pricing: { price_details: { price: "price_base" } },
          period: { start: now() - 100, end: now() + 10000 },
        },
      ],
    },
  };
}
function usage(u: string) {
  const id = randomUUID();
  run(
    "INSERT INTO ledger VALUES(?,?,?,?,?,?,?)",
    id,
    u,
    id,
    "period",
    `cus_${u}`,
    0,
    now(),
  );
  run("INSERT INTO outbox(id) VALUES(?)", id);
  return id;
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
beforeEach(() => {
  vi.clearAllMocks();
  run("DELETE FROM inbox_jobs");
  run("DELETE FROM inbox");
  run("DELETE FROM outbox");
  run("DELETE FROM ledger");
  process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_fixture";
  process.env.STRIPE_BASE_PRICE_ID = "price_base";
  process.env.STRIPE_METER_PRICE_ID = "price_meter";
  mocks.retrievePrice.mockImplementation(async (id: string) =>
    id === "price_base" ? structuredClone(base) : structuredClone(meter),
  );
  mocks.retrieveMeter.mockResolvedValue({
    status: "active",
    event_name: "playtalk_premium_chapter_completed",
    default_aggregation: { formula: "sum" },
    customer_mapping: { event_payload_key: "stripe_customer_id" },
    value_settings: { event_payload_key: "value" },
  });
  mocks.listSubs.mockResolvedValue({ data: [] });
  mocks.listCheckouts.mockResolvedValue({ data: [], has_more: false });
  mocks.listInvoices.mockResolvedValue({ data: [] });
  mocks.listInvoicePayments.mockImplementation(async () => ({
    data: [
      {
        id: "inpay_fixture",
        invoice: "in_fixture",
        amount_paid: 799,
        currency: "usd",
        status: "paid",
        livemode: false,
        payment: {
          payment_intent: {
            latest_charge: {
              id: "ch_fixture",
              customer: `cus_${fixtureUser}`,
              livemode: false,
              captured: true,
              amount_captured: 799,
              paid: true,
              status: "succeeded",
              currency: "usd",
              amount: 799,
              amount_refunded: 0,
              refunded: false,
              disputed: false,
            },
          },
        },
      },
    ],
  }));
  mocks.listDisputes.mockResolvedValue({ data: [] });
  mocks.listRefunds.mockResolvedValue({ data: [] });
});
describe("sandbox billing integration with isolated SDK fixtures", () => {
  it("prefills account email while keeping customer-creation retry parameters immutable", async () => {
    const u = user(),
      email = `${u}@example.com`;
    run("UPDATE users SET customer=NULL WHERE id=?", u);
    run(
      "INSERT INTO accounts VALUES(?,?,?,?,?)",
      u,
      email,
      "salt",
      "digest",
      now(),
    );
    mocks.createCustomer.mockResolvedValue({ id: `cus_${u}` });
    mocks.createCheckout.mockResolvedValue({
      id: "cs_profile",
      url: "https://checkout.stripe.com/profile",
    });
    await checkout(u);
    expect(mocks.createCustomer).toHaveBeenCalledWith(
      { metadata: { userId: u } },
      { idempotencyKey: `customer-${u}` },
    );
    expect(mocks.updateCustomer).toHaveBeenCalledWith(`cus_${u}`, { email });
  });
  it("does not extend cached entitlement freshness during a Stripe outage", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    await reconcile(u);
    run("UPDATE subscriptions SET synced_at=? WHERE user_id=?", now() - 301, u);
    const before = get("SELECT * FROM subscriptions WHERE user_id=?", u);
    mocks.listInvoices.mockRejectedValueOnce(new Error("provider outage"));
    await expect(reconcile(u)).rejects.toThrow("provider outage");
    expect(get("SELECT * FROM subscriptions WHERE user_id=?", u)).toEqual(
      before,
    );
    expect(
      get("SELECT 1 FROM billing_locks WHERE user_id=?", u),
    ).toBeUndefined();
  });
  it("stops webhook claim loops even if every previous worker crashed before its catch handler", async () => {
    const u = user(),
      event = signedEvent(`cus_${u}`);
    await webhook(event.raw, event.signature);
    run(
      "UPDATE inbox_jobs SET attempts=16,lease_until=0 WHERE id=?",
      event.event.id,
    );
    await drainInbox();
    expect(mocks.listSubs).not.toHaveBeenCalled();
    expect(
      get<{ status: string }>(
        "SELECT status FROM inbox WHERE id=?",
        event.event.id,
      )?.status,
    ).toBe("needs_review");
  });
  it("recovers a created session after its lease expires before local commit", async () => {
    const u = user(),
      session = {
        id: "cs_lease_lost",
        mode: "subscription",
        status: "open",
        livemode: false,
        customer: `cus_${u}`,
        client_reference_id: u,
        metadata: { userId: u },
        expires_at: now() + 3600,
        url: "https://checkout.stripe.com/lease-recovery",
      };
    mocks.createCheckout.mockImplementationOnce(async () => {
      run("UPDATE billing_locks SET expires=? WHERE user_id=?", now() + 900, u);
      return session;
    });
    await expect(checkout(u)).rejects.toThrow("lease");
    expect(
      get<{ session_id: string | null }>(
        "SELECT session_id FROM checkouts WHERE user_id=?",
        u,
      )?.session_id,
    ).toBeNull();
    run("DELETE FROM billing_locks WHERE user_id=?", u);
    mocks.listCheckouts.mockResolvedValue({ data: [session] });
    expect(await checkout(u)).toEqual({ url: session.url });
    expect(mocks.createCheckout).toHaveBeenCalledTimes(1);
  });
  it("does not hide a second active subscription behind incorrect ownership metadata", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({
      data: [
        subscription(u),
        {
          ...subscription(u),
          id: "sub_duplicate",
          metadata: { userId: "someone_else" },
        },
      ],
    });
    await expect(reconcile(u)).rejects.toThrow("Multiple subscriptions");
  });
  it.each([0, 2])(
    "refuses a subscription with base quantity %s",
    async (quantity) => {
      const u = user(),
        sub = subscription(u);
      sub.items.data[0].quantity = quantity;
      mocks.listSubs.mockResolvedValue({ data: [sub] });
      await reconcile(u);
      expect(status(u).subscription?.status).not.toBe("active");
    },
  );
  it("suspends a pending full refund even before charge summary flags update", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    mocks.listRefunds.mockResolvedValue({
      data: [{ status: "pending", amount: 799 }],
    });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("refund_pending");
  });
  it("does not invent a won dispute when the charge is disputed but details are missing", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    const payments = await mocks.listInvoicePayments();
    payments.data[0].payment.payment_intent.latest_charge.disputed = true;
    mocks.listInvoicePayments.mockResolvedValue(payments);
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("disputed");
  });
  it.each([0, -1, 0.5, Number.MAX_SAFE_INTEGER + 1, null])(
    "rejects invalid invoice allocation %s",
    async (amount) => {
      const u = user();
      mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
      mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
      const payments = await mocks.listInvoicePayments();
      payments.data[0].amount_paid = amount;
      mocks.listInvoicePayments.mockResolvedValue(payments);
      await reconcile(u);
      expect(status(u).subscription?.status).toBe("unverified");
    },
  );
  it("counts distinct valid payment allocations, never duplicate charge entries", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    const payment = (await mocks.listInvoicePayments()).data[0];
    payment.amount_paid = 400;
    mocks.listInvoicePayments.mockResolvedValue({
      data: [payment, structuredClone(payment)],
    });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("unverified");
    const second = structuredClone(payment);
    second.payment.payment_intent.latest_charge.id = "ch_second";
    second.amount_paid = 399;
    mocks.listInvoicePayments.mockResolvedValue({ data: [payment, second] });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("active");
  });
  it("retries lost Checkout responses with exactly the same payload and idempotency key", async () => {
    const u = user();
    mocks.createCheckout
      .mockRejectedValueOnce(new Error("lost response"))
      .mockResolvedValueOnce({
        id: "cs_retry",
        url: "https://checkout.stripe.com/retry",
      });
    await expect(checkout(u)).rejects.toThrow("lost response");
    await checkout(u);
    expect(mocks.createCheckout.mock.calls[0]).toEqual(
      mocks.createCheckout.mock.calls[1],
    );
  });
  it("does not cross customer boundaries when recovering an open Checkout", async () => {
    const u = user();
    mocks.listCheckouts.mockResolvedValue({
      data: [
        {
          id: "cs_foreign",
          mode: "subscription",
          status: "open",
          customer: "cus_other",
          metadata: { userId: u },
          client_reference_id: u,
          url: "https://checkout.stripe.com/foreign",
        },
      ],
    });
    await expect(checkout(u)).rejects.toThrow("ownership");
    expect(mocks.createCheckout).not.toHaveBeenCalled();
  });
  it("duplicates and out-of-order webhook storms reconcile current state without resurrecting refunded access", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    const paid = signedEvent(`cus_${u}`, "invoice.paid", { status: "paid" });
    const refunded = signedEvent(`cus_${u}`, "charge.refunded", {
      refunded: true,
    });
    mocks.listRefunds.mockResolvedValue({
      data: [{ status: "succeeded", amount: 799 }],
    });
    await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        webhook(
          i % 2 ? paid.raw : refunded.raw,
          i % 2 ? paid.signature : refunded.signature,
        ),
      ),
    );
    expect(get<{ n: number }>("SELECT count(*) n FROM inbox")?.n).toBe(2);
    await drainInbox();
    await drainInbox();
    expect(status(u).subscription?.status).toBe("refunded");
    const late = signedEvent(`cus_${u}`, "customer.subscription.updated", {
      status: "active",
    });
    await webhook(late.raw, late.signature);
    await drainInbox();
    expect(status(u).subscription?.status).toBe("refunded");
    expect(
      get<{ n: number }>(
        "SELECT count(*) n FROM inbox WHERE status='processed'",
      )?.n,
    ).toBe(3);
  });
  it("recovers a worker crash after provider acknowledgement with the same usage payload", async () => {
    const u = user(),
      id = usage(u),
      lost = deferred<object>();
    mocks.meterEvent
      .mockReturnValueOnce(lost.promise)
      .mockResolvedValueOnce({});
    const old = drain();
    run("UPDATE outbox SET lease_until=0 WHERE id=?", id);
    await drain();
    expect(mocks.meterEvent.mock.calls[0]).toEqual(
      mocks.meterEvent.mock.calls[1],
    );
    lost.resolve({});
    await old;
    expect(
      get("SELECT status,attempts,error FROM outbox WHERE id=?", id),
    ).toEqual({ status: "submitted", attempts: 2, error: null });
  });
  it("bounds repeated crashed-worker claims and never blindly resends after the retry window", async () => {
    const u = user(),
      id = usage(u);
    run("UPDATE outbox SET attempts=8 WHERE id=?", id);
    await drain();
    expect(mocks.meterEvent).not.toHaveBeenCalled();
    expect(
      get<{ status: string }>("SELECT status FROM outbox WHERE id=?", id)
        ?.status,
    ).toBe("needs_review");
  });
  it("recovers a remotely created Checkout after the local response was lost, even near expiry", async () => {
    const u = user();
    run(
      "INSERT INTO checkouts VALUES(?,?,?,?,?)",
      u,
      "lost-response",
      null,
      null,
      now() + 1200,
    );
    const session = {
      id: "cs_recovered",
      status: "open",
      mode: "subscription",
      livemode: false,
      customer: `cus_${u}`,
      client_reference_id: u,
      metadata: { userId: u },
      expires_at: now() + 1200,
      url: "https://checkout.stripe.com/recovered",
    };
    mocks.listCheckouts.mockResolvedValue({ data: [session], has_more: false });
    mocks.createCheckout.mockResolvedValue({
      id: "cs_wrong",
      url: "https://checkout.stripe.com/wrong",
    });
    expect(await checkout(u)).toEqual({ url: session.url });
    expect(mocks.createCheckout).not.toHaveBeenCalled();
    expect(
      get<{ session_id: string }>(
        "SELECT session_id FROM checkouts WHERE user_id=?",
        u,
      )?.session_id,
    ).toBe(session.id);
  });
  it("refuses ambiguous multiple open Checkouts rather than creating a third", async () => {
    const u = user();
    const session = {
      status: "open",
      mode: "subscription",
      livemode: false,
      customer: `cus_${u}`,
      client_reference_id: u,
      metadata: { userId: u },
      expires_at: now() + 3600,
      url: "https://checkout.stripe.com/open",
    };
    mocks.listCheckouts.mockResolvedValue({
      data: [
        { ...session, id: "cs_one" },
        { ...session, id: "cs_two" },
      ],
      has_more: false,
    });
    await expect(checkout(u)).rejects.toThrow("Multiple open");
    expect(mocks.createCheckout).not.toHaveBeenCalled();
  });
  it("cannot commit stale reconciliation after losing its billing lease", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockImplementationOnce(async () => {
      run("UPDATE billing_locks SET expires=? WHERE user_id=?", now() + 900, u);
      run(
        "INSERT OR REPLACE INTO subscriptions VALUES(?,?,?,?,?,?,?)",
        u,
        `sub_${u}`,
        `cus_${u}`,
        "refunded",
        now() - 100,
        now() + 10000,
        now(),
      );
      return { data: [invoice()] };
    });
    await expect(reconcile(u)).rejects.toThrow("lease");
    expect(status(u).subscription?.status).toBe("refunded");
  });
  it("a stale usage failure cannot reset another worker's submitted result", async () => {
    const u = user(),
      id = usage(u),
      first = deferred<object>();
    mocks.meterEvent
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({});
    const old = drain();
    await Promise.resolve();
    run("UPDATE outbox SET lease_until=0 WHERE id=?", id);
    await drain();
    first.reject(new Error("late network failure"));
    await old;
    expect(get("SELECT status,error FROM outbox WHERE id=?", id)).toEqual({
      status: "submitted",
      error: null,
    });
  });
  it("a stale usage success cannot clear a replacement worker's lease", async () => {
    const u = user(),
      id = usage(u),
      first = deferred<object>(),
      second = deferred<object>();
    mocks.meterEvent
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const old = drain();
    await Promise.resolve();
    run("UPDATE outbox SET lease_until=0 WHERE id=?", id);
    const replacement = drain();
    first.resolve({});
    await old;
    expect(
      get<{ status: string }>("SELECT status FROM outbox WHERE id=?", id)
        ?.status,
    ).toBe("pending");
    second.resolve({});
    await replacement;
    expect(
      get<{ status: string }>("SELECT status FROM outbox WHERE id=?", id)
        ?.status,
    ).toBe("submitted");
  });
  it("concurrent usage workers claim one event once and keep its immutable provider key", async () => {
    const u = user(),
      id = usage(u),
      pending = deferred<object>();
    mocks.meterEvent.mockReturnValueOnce(pending.promise);
    const jobs = [drain(), drain(), drain()];
    expect(mocks.meterEvent).toHaveBeenCalledTimes(1);
    pending.resolve({});
    await Promise.all(jobs);
    expect(mocks.meterEvent.mock.calls[0][1]).toEqual({
      idempotencyKey: `playtalk-${id}`,
    });
  });
  it.each([
    ["wrong customer", { customer: "cus_someone_else" }],
    ["wrong currency", { currency: "eur" }],
    ["live charge", { livemode: true }],
    ["insufficient charge", { amount: 1, amount_captured: 1 }],
    ["uncaptured authorization", { captured: false, amount_captured: 0 }],
  ])("rejects payment evidence with %s", async (_name, fields) => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    const result = await mocks.listInvoicePayments();
    Object.assign(result.data[0].payment.payment_intent.latest_charge, fields);
    mocks.listInvoicePayments.mockResolvedValue(result);
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("unverified");
  });
  it("does not treat a tiny invoice payment allocation as the full base payment", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    const result = await mocks.listInvoicePayments();
    result.data[0].amount_paid = 1;
    mocks.listInvoicePayments.mockResolvedValue(result);
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("unverified");
  });
  it("acknowledges concurrent webhooks durably and recovers a busy lease automatically", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    run("INSERT INTO billing_locks VALUES(?,?)", u, now() + 100);
    const events = [signedEvent(`cus_${u}`), signedEvent(`cus_${u}`)];
    await Promise.all(events.map((e) => webhook(e.raw, e.signature)));
    await drainInbox();
    expect(
      get<{ status: string }>(
        "SELECT status FROM inbox WHERE id=?",
        events[0].event.id,
      )?.status,
    ).toBe("pending");
    run("DELETE FROM billing_locks WHERE user_id=?", u);
    run("UPDATE inbox_jobs SET next_at=0");
    await Promise.all([drainInbox(), drainInbox()]);
    run("UPDATE inbox_jobs SET next_at=0");
    await drainInbox();
    expect(
      get<{ n: number }>("SELECT COUNT(*) n FROM inbox WHERE status='pending'")
        ?.n,
    ).toBe(0);
    expect(status(u).subscription?.status).toBe("active");
  });
  it("recovers pre-migration pending receipts and never overwrites another worker's lease", async () => {
    const u = user();
    const e = signedEvent(`cus_${u}`);
    run("INSERT INTO inbox VALUES(?,'pending',?)", e.event.id, now());
    run("INSERT INTO inbox_jobs(id) VALUES(?)", e.event.id);
    mocks.retrieveEvent.mockResolvedValue(e.event);
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    await drainInbox();
    expect(mocks.retrieveEvent).toHaveBeenCalledWith(e.event.id);
    expect(
      get<{ status: string }>("SELECT status FROM inbox WHERE id=?", e.event.id)
        ?.status,
    ).toBe("processed");
    const next = signedEvent(`cus_${u}`);
    await webhook(next.raw, next.signature);
    mocks.listSubs.mockImplementationOnce(async () => {
      run(
        "UPDATE inbox_jobs SET lease_token='replacement',lease_until=? WHERE id=?",
        now() + 360,
        next.event.id,
      );
      return { data: [subscription(u)] };
    });
    await drainInbox();
    expect(
      get<{ status: string }>(
        "SELECT status FROM inbox WHERE id=?",
        next.event.id,
      )?.status,
    ).toBe("pending");
    expect(
      get<{ lease_token: string }>(
        "SELECT lease_token FROM inbox_jobs WHERE id=?",
        next.event.id,
      )?.lease_token,
    ).toBe("replacement");
  });
  it("keeps unknown customers retryable and flags repeated failures for review", async () => {
    const e = signedEvent("cus_unknown");
    await webhook(e.raw, e.signature);
    await drainInbox();
    expect(
      get<{ status: string }>("SELECT status FROM inbox WHERE id=?", e.event.id)
        ?.status,
    ).toBe("pending");
    run("UPDATE inbox_jobs SET attempts=15,next_at=0 WHERE id=?", e.event.id);
    await drainInbox();
    expect(
      get<{ status: string }>("SELECT status FROM inbox WHERE id=?", e.event.id)
        ?.status,
    ).toBe("needs_review");
    expect((await webhook(e.raw, e.signature)).queued).toBe(true);
    expect(
      get<{ status: string }>("SELECT status FROM inbox WHERE id=?", e.event.id)
        ?.status,
    ).toBe("needs_review");
  });
  it("handles refund/dispute event customer references and full refunds fail closed", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    const payment = {
      invoice: "in_fixture",
      amount_paid: 799,
      currency: "usd",
      status: "paid",
      livemode: false,
      payment: {
        charge: {
          id: "ch_refund",
          customer: `cus_${u}`,
          livemode: false,
          captured: true,
          amount_captured: 799,
          paid: true,
          status: "succeeded",
          currency: "usd",
          amount: 799,
          amount_refunded: 100,
          refunded: false,
          disputed: false,
        },
      },
    };
    mocks.listInvoicePayments.mockResolvedValue({ data: [payment] });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("active");
    mocks.listInvoicePayments.mockResolvedValue({
      data: [
        {
          ...payment,
          payment: {
            charge: {
              ...payment.payment.charge,
              amount_refunded: 799,
              refunded: true,
            },
          },
        },
      ],
    });
    mocks.listRefunds.mockResolvedValue({
      data: [{ status: "succeeded", amount: 799 }],
    });
    mocks.retrieveCharge.mockResolvedValue({ customer: `cus_${u}` });
    const e = signedEvent("", "refund.updated", {
      customer: undefined,
      charge: "ch_refund",
    });
    await webhook(e.raw, e.signature);
    await drainInbox();
    expect(status(u).subscription?.status).toBe("refunded");
    mocks.listInvoicePayments.mockResolvedValue({
      data: [
        {
          ...payment,
          payment: {
            charge: {
              ...payment.payment.charge,
              amount_refunded: 0,
              disputed: true,
            },
          },
        },
      ],
    });
    mocks.listDisputes.mockResolvedValue({
      data: [{ status: "needs_response" }],
    });
    mocks.listRefunds.mockResolvedValue({ data: [] });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("disputed");
    mocks.listDisputes.mockResolvedValue({ data: [{ status: "won" }] });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("active");
  });
  it("refuses partial/unexpanded payment evidence and oversized histories", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    mocks.listInvoicePayments.mockResolvedValue({
      data: [{ status: "paid", payment: { payment_intent: "pi_unexpanded" } }],
    });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("unverified");
    mocks.listSubs.mockResolvedValue({
      data: [subscription(u)],
      has_more: true,
    });
    await expect(reconcile(u)).rejects.toThrow("history");
  });
  it("distinguishes a pending full refund from a failed refund", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    mocks.listInvoicePayments.mockResolvedValue({
      data: [
        {
          invoice: "in_fixture",
          amount_paid: 799,
          currency: "usd",
          status: "paid",
          livemode: false,
          payment: {
            charge: {
              id: "ch_pending",
              customer: `cus_${u}`,
              livemode: false,
              captured: true,
              amount_captured: 799,
              amount: 799,
              amount_refunded: 799,
              refunded: true,
              paid: true,
              status: "succeeded",
              currency: "usd",
              disputed: false,
            },
          },
        },
      ],
    });
    mocks.listRefunds.mockResolvedValue({
      data: [{ status: "pending", amount: 799 }],
    });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("refund_pending");
    mocks.listRefunds.mockResolvedValue({
      data: [{ status: "failed", amount: 799 }],
    });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("active");
  });
  it("allows a fresh Checkout after a verified canceled subscription", async () => {
    const u = user();
    const old = subscription(u, "canceled");
    mocks.listSubs.mockResolvedValue({ data: [old] });
    run(
      "INSERT INTO checkouts VALUES(?,?,?,?,?)",
      u,
      "old",
      "https://checkout.stripe.com/old",
      "cs_old",
      now() + 3600,
    );
    mocks.retrieveCheckout.mockResolvedValue({
      status: "complete",
      subscription: old.id,
    });
    mocks.createCheckout.mockResolvedValue({
      id: "cs_new",
      url: "https://checkout.stripe.com/new",
    });
    expect((await checkout(u)).url).toBe("https://checkout.stripe.com/new");
    expect(mocks.createCheckout).toHaveBeenCalledTimes(1);
  });
  it("invalidates cached paid access when multiple active subscriptions are discovered", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("active");
    mocks.listSubs.mockResolvedValue({
      data: [subscription(u), { ...subscription(u), id: "sub_duplicate" }],
    });
    await expect(reconcile(u)).rejects.toThrow("Multiple subscriptions");
    expect(status(u).subscription?.status).toBe("billing_review");
  });
  it("never releases a replacement billing lease after its own operation completes", async () => {
    const u = user();
    mocks.listSubs.mockImplementationOnce(async () => {
      run("UPDATE billing_locks SET expires=? WHERE user_id=?", now() + 900, u);
      return { data: [] };
    });
    await expect(reconcile(u)).rejects.toThrow("lease");
    expect(get("SELECT 1 FROM billing_locks WHERE user_id=?", u)).toBeDefined();
  });
  it("refuses live keys and mismatched tiers", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_live_fixture";
    expect(() => stripe()).toThrow("live keys");
    process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
    mocks.retrievePrice.mockImplementation(async (id: string) =>
      id === "price_base"
        ? base
        : {
            ...meter,
            tiers: [
              { up_to: 8, unit_amount: 0 },
              { up_to: null, unit_amount: 99 },
            ],
          },
    );
    await expect(checkStripe()).rejects.toThrow("prices");
  });
  it("reads configured prices and validates meter mappings", async () => {
    await expect(checkStripe()).resolves.toBeDefined();
    mocks.retrieveMeter.mockResolvedValue({
      status: "active",
      event_name: "wrong",
      default_aggregation: { formula: "sum" },
      customer_mapping: { event_payload_key: "stripe_customer_id" },
      value_settings: { event_payload_key: "value" },
    });
    await expect(checkStripe()).rejects.toThrow("meter");
  });
  it("requires current paid base coverage; invoice.paid alone is insufficient", async () => {
    const u = user(),
      sub = subscription(u);
    mocks.listSubs.mockResolvedValue({ data: [sub] });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("unverified");
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("active");
    mocks.listSubs.mockResolvedValue({
      data: [{ ...sub, status: "past_due" }],
    });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("past_due");
  });
  it("old invoice coverage and unrelated prices never grant new paid access", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({
      data: [
        {
          lines: {
            data: [
              {
                pricing: { price_details: { price: "other" } },
                period: { start: now() - 100, end: now() + 10000 },
              },
            ],
          },
        },
      ],
    });
    await reconcile(u);
    expect(status(u).subscription?.status).toBe("unverified");
  });
  it("signed duplicate and out-of-order events use current subscription state", async () => {
    const u = user();
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    mocks.listInvoices.mockResolvedValue({ data: [invoice()] });
    const event = {
      id: `evt_${randomUUID()}`,
      type: "invoice.paid",
      livemode: false,
      data: { object: { customer: `cus_${u}` } },
    };
    const raw = JSON.stringify(event);
    const signature = new Stripe(
      "sk_test_fixture",
    ).webhooks.generateTestHeaderString({
      payload: raw,
      secret: "whsec_fixture",
    });
    await webhook(raw, signature);
    await drainInbox();
    expect(status(u).subscription?.status).toBe("active");
    const calls = mocks.listSubs.mock.calls.length;
    await expect(webhook(raw, signature)).resolves.toEqual({ duplicate: true });
    expect(mocks.listSubs).toHaveBeenCalledTimes(calls);
    mocks.listSubs.mockResolvedValue({ data: [subscription(u, "canceled")] });
    const old = JSON.stringify({ ...event, id: `evt_${randomUUID()}` });
    await webhook(
      old,
      new Stripe("sk_test_fixture").webhooks.generateTestHeaderString({
        payload: old,
        secret: "whsec_fixture",
      }),
    );
    await drainInbox();
    expect(status(u).subscription?.status).toBe("canceled");
  });
  it("rejects bad signatures and never grants entitlement from redirects", async () => {
    await expect(webhook("{}", "invalid")).rejects.toThrow("signature");
    expect(status(user()).subscription).toBeNull();
  });
  it("rejects stale signatures, tampered payloads and signed live events before receipt", async () => {
    const e = signedEvent("cus_test");
    const stale = new Stripe(
      "sk_test_fixture",
    ).webhooks.generateTestHeaderString({
      payload: e.raw,
      secret: "whsec_fixture",
      timestamp: now() - 600,
    });
    await expect(webhook(e.raw, stale)).rejects.toThrow("signature");
    await expect(
      webhook(e.raw.replace("cus_test", "cus_changed"), e.signature),
    ).rejects.toThrow("signature");
    const live = JSON.stringify({ ...e.event, livemode: true });
    const signature = new Stripe(
      "sk_test_fixture",
    ).webhooks.generateTestHeaderString({
      payload: live,
      secret: "whsec_fixture",
    });
    await expect(webhook(live, signature)).rejects.toThrow("Live events");
    expect(get<{ n: number }>("SELECT COUNT(*) n FROM inbox")?.n).toBe(0);
  });
  it("reuses an open Checkout and refuses overlapping subscriptions", async () => {
    const u = user();
    mocks.createCheckout.mockResolvedValue({
      url: "https://checkout.stripe.com/test",
      id: "cs_fixture",
    });
    mocks.retrieveCheckout.mockResolvedValue({
      customer: `cus_${u}`,
      metadata: { userId: u },
      client_reference_id: u,
      livemode: false,
      status: "open",
      url: "https://checkout.stripe.com/test",
    });
    expect((await checkout(u)).url).toContain("checkout.stripe.com");
    await checkout(u);
    expect(mocks.createCheckout).toHaveBeenCalledTimes(1);
    const params = mocks.createCheckout.mock.calls[0][0];
    expect(params.allowed_payment_method_types).toEqual(["card"]);
    expect(params.adaptive_pricing).toEqual({ enabled: false });
    expect(params.success_url).toBe(
      `${appUrl()}/stories?view=billing&payment=pending`,
    );
    expect(params.cancel_url).toBe(
      `${appUrl()}/stories?view=billing&payment=cancelled`,
    );
    expect(params.line_items).toEqual([
      { price: "price_base", quantity: 1 },
      { price: "price_meter" },
    ]);
    mocks.listSubs.mockResolvedValue({ data: [subscription(u)] });
    await expect(checkout(u)).rejects.toThrow("existing subscription");
  });
  it("returns Customer Portal to the current billing screen", async () => {
    const u = user();
    mocks.createPortal.mockResolvedValue({
      url: "https://billing.stripe.com/test",
    });
    await portal(u);
    expect(mocks.createPortal).toHaveBeenCalledWith({
      customer: `cus_${u}`,
      return_url: `${appUrl()}/stories?view=billing`,
    });
  });
  it("refreshes an uncreated Checkout attempt before Stripe's minimum expiry window", async () => {
    const u = user();
    run(
      "INSERT INTO checkouts VALUES(?,?,?,?,?)",
      u,
      "old-attempt",
      null,
      null,
      now() + 1200,
    );
    mocks.createCheckout.mockResolvedValue({
      url: "https://checkout.stripe.com/test",
      id: "cs_new",
    });
    await checkout(u);
    const [params, options] = mocks.createCheckout.mock.calls[0];
    expect(params.expires_at).toBeGreaterThanOrEqual(now() + 3500);
    expect(options.idempotencyKey).not.toBe("checkout-old-attempt");
  });
  it("worker retries the same identifier and timestamp, then marks submitted", async () => {
    const u = user(),
      id = randomUUID(),
      timestamp = now();
    run(
      "INSERT INTO ledger VALUES(?,?,?,?,?,?,?)",
      id,
      u,
      "fixture",
      "period",
      `cus_${u}`,
      0,
      timestamp,
    );
    run("INSERT INTO outbox(id) VALUES(?)", id);
    mocks.meterEvent
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValue({});
    await drain();
    expect(
      get<{ status: string }>("SELECT status FROM outbox WHERE id=?", id)!
        .status,
    ).toBe("pending");
    run("UPDATE outbox SET next_at=0 WHERE id=?", id);
    await drain();
    expect(mocks.meterEvent.mock.calls[0]).toEqual(
      mocks.meterEvent.mock.calls[1],
    );
    expect(mocks.meterEvent.mock.calls[1][0]).toMatchObject({
      identifier: id,
      timestamp,
      payload: { stripe_customer_id: `cus_${u}`, value: "1" },
    });
    expect(
      get<{ status: string }>("SELECT status FROM outbox WHERE id=?", id)!
        .status,
    ).toBe("submitted");
  });
  it("old ambiguous events require manual review instead of blind replay", async () => {
    const u = user(),
      id = randomUUID();
    run(
      "INSERT INTO ledger VALUES(?,?,?,?,?,?,?)",
      id,
      u,
      "old",
      "period",
      `cus_${u}`,
      0,
      now() - 24 * 3600,
    );
    run("INSERT INTO outbox(id) VALUES(?)", id);
    await drain();
    expect(mocks.meterEvent).not.toHaveBeenCalled();
    expect(
      get<{ status: string }>("SELECT status FROM outbox WHERE id=?", id)!
        .status,
    ).toBe("needs_review");
  });
});
