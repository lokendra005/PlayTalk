import Stripe from "stripe";
import { randomUUID } from "node:crypto";
import { all, get, run, tx, now } from "./db";
import { fail, plan, type Subscription } from "./game";
export const configured = () =>
  !!(
    process.env.STRIPE_SECRET_KEY &&
    process.env.STRIPE_WEBHOOK_SECRET &&
    process.env.STRIPE_BASE_PRICE_ID &&
    process.env.STRIPE_METER_PRICE_ID
  );
export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key?.startsWith("sk_test_"))
    fail(
      "STRIPE_CONFIG",
      "Configure a Stripe test secret key locally; live keys are refused.",
      503,
    );
  return new Stripe(key, { maxNetworkRetries: 2, timeout: 15000 });
}
export async function checkStripe() {
  const s = stripe();
  const [base, meter] = await Promise.all([
    s.prices.retrieve(process.env.STRIPE_BASE_PRICE_ID!, { expand: ["tiers"] }),
    s.prices.retrieve(process.env.STRIPE_METER_PRICE_ID!, {
      expand: ["tiers"],
    }),
  ]);
  const tiers = meter.tiers;
  if (
    base.livemode ||
    meter.livemode ||
    !base.active ||
    !meter.active ||
    base.currency !== "usd" ||
    meter.currency !== "usd" ||
    base.unit_amount !== 799 ||
    base.recurring?.interval !== "month" ||
    base.recurring.interval_count !== 1 ||
    base.recurring.usage_type !== "licensed" ||
    meter.recurring?.interval !== "month" ||
    meter.recurring.interval_count !== 1 ||
    meter.recurring.usage_type !== "metered" ||
    meter.tiers_mode !== "graduated" ||
    tiers?.length !== 2 ||
    tiers[0].up_to !== 1 ||
    tiers[0].unit_amount !== 0 ||
    tiers[1].up_to !== null ||
    tiers[1].unit_amount !== 99 ||
    tiers.some((t) => (t.flat_amount || 0) !== 0) ||
    !meter.recurring.meter
  )
    fail(
      "PRICE_CONFIG",
      "Stripe prices must match the sandbox $7.99 / 1 included / $0.99 extra plan.",
      503,
    );
  const m = await s.billing.meters.retrieve(meter.recurring.meter);
  if (
    m.event_name !==
      (process.env.STRIPE_METER_EVENT_NAME ||
        "playtalk_premium_chapter_completed") ||
    m.default_aggregation.formula !== "sum" ||
    m.customer_mapping.event_payload_key !== "stripe_customer_id" ||
    m.value_settings.event_payload_key !== "value" ||
    m.status !== "active"
  )
    fail("METER_CONFIG", "The configured meter does not match the app.", 503);
  return { base, meter };
}
type BillingCommit = <T>(fn: () => T) => T;
export async function lock<T>(
  user: string,
  fn: (commit: BillingCommit) => Promise<T>,
) {
  const expires = now() + 300;
  tx(() => {
    run(
      "DELETE FROM billing_locks WHERE user_id=? AND expires<=?",
      user,
      now(),
    );
    if (get("SELECT 1 FROM billing_locks WHERE user_id=?", user))
      fail("BILLING_BUSY", "Billing is updating. Try again shortly.", 409);
    run("INSERT INTO billing_locks VALUES(?,?)", user, expires);
  });
  try {
    return await fn((operation) =>
      tx(() => {
        if (
          !get(
            "SELECT 1 FROM billing_locks WHERE user_id=? AND expires=? AND expires>?",
            user,
            expires,
            now(),
          )
        )
          fail(
            "BILLING_BUSY",
            "Your billing lease expired. Retry safely.",
            409,
          );
        return operation();
      }),
    );
  } finally {
    run(
      "DELETE FROM billing_locks WHERE user_id=? AND expires=?",
      user,
      expires,
    );
  }
}
function billingReview(
  user: string,
  message: string,
  commit: BillingCommit,
): never {
  commit(() =>
    run(
      "UPDATE subscriptions SET status='billing_review',synced_at=? WHERE user_id=?",
      now(),
      user,
    ),
  );
  fail("BILLING_REVIEW", message, 503);
}
export async function checkout(user: string) {
  return lock(user, async (commit) => {
    if (!configured())
      fail(
        "STRIPE_CONFIG",
        "Stripe sandbox is not configured. Free chapters and earned replays are available.",
        503,
      );
    await checkStripe();
    const s = stripe();
    let customer = get<{ customer: string | null }>(
      "SELECT customer FROM users WHERE id=?",
      user,
    )?.customer;
    if (!customer) {
      customer = (
        await s.customers.create(
          { metadata: { userId: user } },
          { idempotencyKey: `customer-${user}` },
        )
      ).id;
      commit(() =>
        run("UPDATE users SET customer=? WHERE id=?", customer!, user),
      );
    }
    const profile = get<{ email: string }>(
      "SELECT email FROM accounts WHERE user_id=?",
      user,
    );
    if (profile) await s.customers.update(customer, { email: profile.email });
    const subs = await s.subscriptions.list({
      customer,
      status: "all",
      limit: 100,
    });
    if (subs.has_more)
      billingReview(
        user,
        "Subscription history needs operator review.",
        commit,
      );
    if (
      subs.data.some(
        (x) => !["canceled", "incomplete_expired"].includes(x.status),
      )
    )
      fail(
        "SUBSCRIPTION_EXISTS",
        "Manage your existing subscription from Billing.",
        409,
      );
    let old = get<{
      attempt: string;
      url: string | null;
      session_id: string | null;
      expires: number;
    }>("SELECT * FROM checkouts WHERE user_id=?", user);
    const sessions = await s.checkout.sessions.list({
      customer,
      status: "open",
      limit: 100,
    });
    if (sessions.has_more)
      billingReview(user, "Checkout history needs operator review.", commit);
    const open = sessions.data.filter(
      (session) => session.mode === "subscription",
    );
    if (open.length > 1)
      billingReview(
        user,
        "Multiple open Checkouts require operator review.",
        commit,
      );
    const recovered = open[0];
    if (recovered) {
      if (
        recovered.livemode ||
        recovered.customer !== customer ||
        recovered.metadata?.userId !== user ||
        recovered.client_reference_id !== user ||
        !recovered.url
      )
        billingReview(
          user,
          "Open Checkout ownership needs operator review.",
          commit,
        );
      commit(() =>
        run(
          "INSERT INTO checkouts VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET attempt=excluded.attempt,url=excluded.url,session_id=excluded.session_id,expires=excluded.expires",
          user,
          old?.attempt || randomUUID(),
          recovered.url,
          recovered.id,
          recovered.expires_at,
        ),
      );
      return { url: recovered.url };
    }
    if (old?.session_id) {
      const session = await s.checkout.sessions.retrieve(old.session_id);
      if (session.status === "open" && session.url) {
        if (
          session.livemode ||
          session.customer !== customer ||
          session.metadata?.userId !== user ||
          session.client_reference_id !== user
        )
          billingReview(
            user,
            "Open Checkout ownership needs operator review.",
            commit,
          );
        commit(() => undefined);
        return { url: session.url };
      }
      const previousSubscription =
        typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id;
      if (
        session.status === "complete" &&
        !subs.data.some(
          (x) =>
            x.id === previousSubscription &&
            ["canceled", "incomplete_expired"].includes(x.status),
        )
      )
        fail(
          "PAYMENT_PENDING",
          "Your payment is being verified. Open Billing.",
          409,
        );
      old = undefined;
    }
    // Stripe needs 30 minutes remaining at creation; allow request latency.
    if (!old || old.expires < now() + 1860) {
      old = {
        attempt: randomUUID(),
        url: null,
        session_id: null,
        expires: now() + 3600,
      };
      const attempt = old;
      commit(() =>
        run(
          "INSERT INTO checkouts VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET attempt=excluded.attempt,url=NULL,session_id=NULL,expires=excluded.expires",
          user,
          attempt.attempt,
          null,
          null,
          attempt.expires,
        ),
      );
    }
    commit(() => undefined);
    const url = appUrl();
    const session = await s.checkout.sessions.create(
      {
        mode: "subscription",

        customer,

        client_reference_id: user,
        metadata: { userId: user },
        subscription_data: { metadata: { userId: user } },
        line_items: [
          { price: process.env.STRIPE_BASE_PRICE_ID, quantity: 1 },
          { price: process.env.STRIPE_METER_PRICE_ID },
        ],
        success_url: `${url}/stories?view=billing&payment=pending`,
        cancel_url: `${url}/stories?view=billing&payment=cancelled`,
        expires_at: old.expires,
      },
      { idempotencyKey: `checkout-${old.attempt}` },
    );
    commit(() =>
      run(
        "UPDATE checkouts SET url=?,session_id=? WHERE user_id=?",
        session.url,
        session.id,
        user,
      ),
    );
    return { url: session.url };
  });
}
export function appUrl() {
  const url = new URL(process.env.APP_URL || "http://127.0.0.1:3000");
  if (
    url.protocol !== "https:" &&
    !["127.0.0.1", "localhost"].includes(url.hostname)
  )
    fail("APP_URL", "Use HTTPS outside localhost.", 503);
  return url.origin;
}
export async function reconcile(user: string) {
  return lock(user, async (commit) => {
    const customer = get<{ customer: string | null }>(
      "SELECT customer FROM users WHERE id=?",
      user,
    )?.customer;
    if (!customer) return;
    await checkStripe();
    const s = stripe();
    const list = await s.subscriptions.list({
      customer,
      status: "all",
      limit: 100,
    });
    if (list.has_more)
      billingReview(
        user,
        "Subscription history needs operator review.",
        commit,
      );
    const relevant = list.data.filter((sub) =>
      sub.items.data.some(
        (i) => i.price.id === process.env.STRIPE_METER_PRICE_ID,
      ),
    );
    const valid = relevant.filter(
      (sub) =>
        !sub.items.has_more &&
        sub.items.data.length === 2 &&
        sub.items.data.some(
          (i) =>
            i.price.id === process.env.STRIPE_BASE_PRICE_ID && i.quantity === 1,
        ) &&
        sub.metadata.userId === user,
    );
    const active = valid.filter(
      (sub) => !["canceled", "incomplete_expired"].includes(sub.status),
    );
    if (
      relevant.filter(
        (sub) => !["canceled", "incomplete_expired"].includes(sub.status),
      ).length > 1
    )
      billingReview(
        user,
        "Multiple subscriptions require manual reconciliation.",
        commit,
      );
    const sub = active[0] || valid.sort((a, b) => b.created - a.created)[0];
    if (!sub) {
      commit(() =>
        run(
          "UPDATE subscriptions SET status='unverified',synced_at=? WHERE user_id=?",
          now(),
          user,
        ),
      );
      return;
    }
    const item = sub.items.data.find(
      (i) => i.price.id === process.env.STRIPE_METER_PRICE_ID,
    )!;
    const invoices = await s.invoices.list({
      subscription: sub.id,
      status: "paid",
      limit: 100,
      expand: ["data.lines"],
    });
    if (invoices.has_more)
      billingReview(user, "Invoice history needs operator review.", commit);
    let paid = false;
    let reversed = "unverified";
    for (const invoice of invoices.data.filter((invoice) =>
      invoice.lines.data.some(
        (line) =>
          line.pricing?.price_details?.price ===
            process.env.STRIPE_BASE_PRICE_ID &&
          line.period.start <= item.current_period_start &&
          line.period.end >= item.current_period_end,
      ),
    )) {
      if (invoice.currency !== "usd" || invoice.amount_paid < plan.baseCents)
        continue;
      const payments = await s.invoicePayments.list({
        invoice: invoice.id,
        status: "paid",
        limit: 100,
        expand: [
          "data.payment.payment_intent.latest_charge",
          "data.payment.charge",
        ],
      });
      if (payments.has_more)
        billingReview(
          user,
          "Invoice payment history needs operator review.",
          commit,
        );
      let covered = 0;
      const charges = new Set<string>();
      for (const payment of payments.data) {
        const intent = payment.payment.payment_intent;
        const charge =
          payment.payment.charge ||
          (typeof intent === "object" ? intent.latest_charge : null);
        if (!charge || typeof charge === "string") continue;
        if (charges.has(charge.id)) continue;
        if (
          payment.status !== "paid" ||
          payment.livemode !== false ||
          payment.currency !== "usd" ||
          (typeof payment.invoice === "string"
            ? payment.invoice
            : payment.invoice?.id) !== invoice.id ||
          !Number.isSafeInteger(payment.amount_paid) ||
          !payment.amount_paid ||
          payment.amount_paid < 0 ||
          !Number.isSafeInteger(charge.amount) ||
          charge.amount < payment.amount_paid ||
          charge.livemode !== false ||
          (typeof charge.customer === "string"
            ? charge.customer
            : charge.customer?.id) !== customer ||
          !charge.paid ||
          charge.status !== "succeeded" ||
          charge.currency !== "usd" ||
          !charge.captured ||
          !Number.isSafeInteger(charge.amount_captured) ||
          charge.amount_captured < payment.amount_paid
        )
          continue;
        charges.add(charge.id);
        {
          const refunds = await s.refunds.list({
            charge: charge.id,
            limit: 100,
          });
          if (refunds.has_more)
            billingReview(
              user,
              "Refund history needs operator review.",
              commit,
            );
          const returned = refunds.data
            .filter((r) => r.status === "succeeded")
            .reduce((n, r) => n + r.amount, 0);
          const pending = refunds.data
            .filter((r) =>
              ["pending", "requires_action"].includes(r.status || ""),
            )
            .reduce((n, r) => n + r.amount, 0);
          if (
            returned >= charge.amount ||
            returned + pending >= charge.amount
          ) {
            reversed =
              returned >= charge.amount ? "refunded" : "refund_pending";
            continue;
          }
          if (charge.refunded && !refunds.data.length) continue;
        }
        if (charge.disputed) {
          const disputes = await s.disputes.list({
            charge: charge.id,
            limit: 100,
          });
          if (
            disputes.has_more ||
            !disputes.data.length ||
            disputes.data.some(
              (d) => !["won", "warning_closed"].includes(d.status),
            )
          ) {
            reversed = "disputed";
            continue;
          }
        }
        covered += payment.amount_paid;
      }
      paid = covered >= plan.baseCents;
      if (paid) break;
    }
    commit(() =>
      run(
        "INSERT INTO subscriptions VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET subscription_id=excluded.subscription_id,customer=excluded.customer,status=excluded.status,start_at=excluded.start_at,end_at=excluded.end_at,synced_at=excluded.synced_at",
        user,
        sub.id,
        customer,
        sub.status !== "active" ? sub.status : paid ? sub.status : reversed,
        item.current_period_start,
        item.current_period_end,
        now(),
      ),
    );
  });
}
export async function webhook(raw: string, signature: string) {
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(
      raw,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET || "",
    );
  } catch {
    fail("SIGNATURE", "Invalid webhook signature.", 400);
  }
  if (event.livemode) fail("LIVE_MODE", "Live events are refused.");
  if (get("SELECT 1 FROM inbox WHERE id=? AND status='processed'", event.id))
    return { duplicate: true };
  const customer = eventCustomer(event);
  const checkoutEvent = event.type.startsWith("checkout.session.")
    ? (event.data.object as Stripe.Checkout.Session)
    : null;
  tx(() => {
    run("INSERT OR IGNORE INTO inbox VALUES(?,'pending',?)", event.id, now());
    run(
      "INSERT OR IGNORE INTO inbox_jobs(id,customer,charge,event_type,order_id,session_id) VALUES(?,?,?,?,?,?)",
      event.id,
      customer,
      eventCharge(event),
      event.type,
      checkoutEvent?.metadata?.orderId || null,
      checkoutEvent?.id || null,
    );
  });
  return { received: true, queued: true };
}
function eventCustomer(event: Stripe.Event) {
  if (!needsCustomer(event.type)) return null;
  const obj = event.data.object as { customer?: string | { id: string } };
  return typeof obj.customer === "string"
    ? obj.customer
    : obj.customer?.id || null;
}
function needsCustomer(type: string) {
  return (
    /^(customer\.subscription\.|invoice\.|charge\.|refund\.)/.test(type) ||
    /^checkout\.session\.(completed|async_payment_succeeded|async_payment_failed|expired)$/.test(
      type,
    )
  );
}
function eventCharge(event: Stripe.Event) {
  const obj = event.data.object as { charge?: string | { id: string } };
  return typeof obj.charge === "string" ? obj.charge : obj.charge?.id || null;
}
export async function drainInbox() {
  const token = randomUUID();
  const row = tx(() => {
    const job = get<{
      id: string;
      customer: string | null;
      charge: string | null;
      event_type: string | null;
      attempts: number;
      order_id: string | null;
      session_id: string | null;
    }>(
      "SELECT inbox_jobs.* FROM inbox_jobs JOIN inbox USING(id) WHERE inbox.status='pending' AND next_at<=? AND lease_until<=? ORDER BY inbox.received LIMIT 1",
      now(),
      now(),
    );
    if (job && job.attempts >= 16) {
      run("UPDATE inbox SET status='needs_review' WHERE id=?", job.id);
      run(
        "UPDATE inbox_jobs SET lease_until=0,lease_token=NULL,error='Claim limit exceeded; reconcile before replay' WHERE id=?",
        job.id,
      );
      return;
    }
    if (job)
      run(
        "UPDATE inbox_jobs SET attempts=attempts+1,lease_until=?,lease_token=? WHERE id=?",
        now() + 360,
        token,
        job.id,
      );
    return job;
  });
  if (!row) return false;
  try {
    let customer = row.customer;
    let type = row.event_type;
    let charge = row.charge;
    if (!type) {
      const event = await stripe().events.retrieve(row.id);
      if (event.livemode) throw new Error("Live event refused");
      customer = eventCustomer(event);
      type = event.type;
      charge = eventCharge(event);
      run(
        "UPDATE inbox_jobs SET customer=?,charge=?,event_type=? WHERE id=? AND lease_token=?",
        customer,
        charge,
        type,
        row.id,
        token,
      );
    }
    let orderId = row.order_id,
      sessionId = row.session_id,
      missionHandled = false;
    if (
      type.startsWith("checkout.session.") &&
      !customer &&
      !orderId &&
      !sessionId
    ) {
      const event = await stripe().events.retrieve(row.id);
      if (event.livemode) throw new Error("Live event refused");
      const object = event.data.object as Stripe.Checkout.Session;
      orderId = object.metadata?.orderId || null;
      sessionId = object.id;
      run(
        "UPDATE inbox_jobs SET order_id=?,session_id=? WHERE id=? AND lease_token=?",
        orderId,
        sessionId,
        row.id,
        token,
      );
    }
    if (type.startsWith("checkout.session.") && orderId) {
      const order = get<{
        id: string;
        user_id: string;
        customer: string | null;
        session_id: string | null;
      }>(
        "SELECT id,user_id,customer,session_id FROM mission_orders WHERE id=?",
        orderId,
      );
      if (!order || !sessionId)
        fail("EVENT_ORDER", "Waiting for payment order mapping.", 409);
      const x = await stripe().checkout.sessions.retrieve(sessionId);
      const remoteCustomer =
        typeof x.customer === "string" ? x.customer : x.customer?.id || null;
      if (
        x.livemode ||
        x.mode !== "payment" ||
        x.metadata?.orderId !== order.id ||
        x.metadata?.userId !== order.user_id ||
        x.client_reference_id !== order.user_id ||
        (order.session_id && order.session_id !== x.id) ||
        (order.customer && order.customer !== remoteCustomer)
      )
        fail("EVENT_ORDER", "Payment ownership needs review.", 409);
      if (
        x.payment_status !== "paid" &&
        (x.status === "expired" ||
          type === "checkout.session.async_payment_failed")
      ) {
        await lock(order.user_id, async (commit) =>
          commit(() => {
            run(
              "UPDATE mission_orders SET status='cancelled',session_id=COALESCE(session_id,?) WHERE id=? AND status='pending'",
              x.id,
              order.id,
            );
          }),
        );
      } else {
        if (!order.session_id)
          await lock(order.user_id, async (commit) =>
            commit(() =>
              run(
                "UPDATE mission_orders SET session_id=? WHERE id=? AND session_id IS NULL",
                x.id,
                order.id,
              ),
            ),
          );
        await (await import("./missions")).syncMissionOrders(order.user_id);
      }
      missionHandled = true;
    }
    if (!customer && charge) {
      const payment = await stripe().charges.retrieve(charge);
      customer =
        typeof payment.customer === "string"
          ? payment.customer
          : payment.customer?.id || null;
    }
    if (!missionHandled && needsCustomer(type) && !customer)
      fail("EVENT_CUSTOMER", "Waiting for payment customer.", 409);
    if (!missionHandled && customer) {
      let user =
        get<{ id: string }>(
          "SELECT id FROM users WHERE customer=?",
          customer,
        ) ||
        get<{ id: string }>(
          "SELECT user_id id FROM mission_orders WHERE customer=? LIMIT 1",
          customer,
        );
      if (!user && type?.startsWith("checkout.session.")) {
        const event = await stripe().events.retrieve(row.id);
        const object = event.data.object as Stripe.Checkout.Session;
        const order = get<{
          user_id: string;
          customer: string | null;
          session_id: string | null;
        }>(
          "SELECT * FROM mission_orders WHERE id=?",
          object.metadata?.orderId || "",
        );
        if (
          order &&
          object.metadata?.userId === order.user_id &&
          object.client_reference_id === order.user_id &&
          (!order.session_id || order.session_id === object.id) &&
          (!order.customer || order.customer === customer)
        )
          user = { id: order.user_id };
      }

      if (!user) fail("UNKNOWN_CUSTOMER", "Waiting for customer mapping.", 409);
      if (configured()) await reconcile(user.id);
      if (get("SELECT 1 FROM mission_orders WHERE user_id=?", user.id))
        await (await import("./missions")).syncMissionOrders(user.id);
      if (get("SELECT 1 FROM credit_purchases WHERE user_id=?", user.id))
        await (await import("./credits")).reconcileCredits(user.id);
    }
    tx(() => {
      if (
        !get(
          "SELECT 1 FROM inbox_jobs WHERE id=? AND lease_token=?",
          row.id,
          token,
        )
      )
        return;
      run("UPDATE inbox SET status='processed' WHERE id=?", row.id);
      run(
        "UPDATE inbox_jobs SET lease_until=0,lease_token=NULL,error=NULL WHERE id=?",
        row.id,
      );
    });
  } catch {
    tx(() => {
      if (
        !get(
          "SELECT 1 FROM inbox_jobs WHERE id=? AND lease_token=?",
          row.id,
          token,
        )
      )
        return;
      if (row.attempts >= 15)
        run("UPDATE inbox SET status='needs_review' WHERE id=?", row.id);
      run(
        "UPDATE inbox_jobs SET lease_until=0,lease_token=NULL,next_at=?,error='Reconciliation failed; automatic retry scheduled' WHERE id=?",
        now() + Math.min(3600, 2 ** Math.min(row.attempts, 10) * 5),
        row.id,
      );
    });
  }
  return true;
}
export function status(user: string) {
  const s = get<Subscription>(
    "SELECT * FROM subscriptions WHERE user_id=?",
    user,
  );
  const period = s ? `${s.subscription_id}:${s.start_at}:${s.end_at}` : "";
  const rows = all<{ id: string; price: number; status: string }>(
    "SELECT ledger.id,ledger.price,outbox.status FROM ledger JOIN outbox USING(id) WHERE user_id=? AND period=?",
    user,
    period,
  );
  return {
    configured: configured(),
    plan,
    subscription: s
      ? { status: s.status, paidThrough: s.end_at, verifiedAt: s.synced_at }
      : null,
    used: rows.length,
    estimatedExtrasCents: rows.reduce((a, r) => a + r.price, 0),
    events: rows.map((r) => ({ id: r.id, status: r.status })),
  };
}
export async function portal(user: string) {
  const customer = get<{ customer: string | null }>(
    "SELECT customer FROM users WHERE id=?",
    user,
  )?.customer;
  if (!customer)
    fail("NO_CUSTOMER", "No Stripe customer exists for this browser yet.", 404);
  return {
    url: (
      await stripe().billingPortal.sessions.create({
        customer,
        return_url: `${appUrl()}/stories?view=billing`,
      })
    ).url,
  };
}
export async function drain() {
  const token = randomUUID();
  const row = tx(() => {
    const r = get<{
      id: string;
      customer: string;
      created: number;
      attempts: number;
    }>(
      "SELECT outbox.*,ledger.customer,ledger.created FROM outbox JOIN ledger USING(id) WHERE status='pending' AND next_at<=? AND lease_until<=? ORDER BY ledger.created LIMIT 1",
      now(),
      now(),
    );
    if (r)
      run(
        "UPDATE outbox SET attempts=attempts+1,lease_until=?,lease_token=? WHERE id=?",
        now() + 360,
        token,
        r.id,
      );
    return r;
  });
  if (!row) return false;
  if (row.created < now() - 23 * 3600 || row.attempts >= 8) {
    run(
      "UPDATE outbox SET status='needs_review',lease_until=0,lease_token=NULL,error='Retry window exceeded; reconcile before resubmitting' WHERE id=? AND lease_token=?",
      row.id,
      token,
    );
    return true;
  }
  try {
    await stripe().billing.meterEvents.create(
      {
        event_name:
          process.env.STRIPE_METER_EVENT_NAME ||
          "playtalk_premium_chapter_completed",
        identifier: row.id,
        timestamp: row.created,
        payload: { stripe_customer_id: row.customer, value: "1" },
      },
      { idempotencyKey: `playtalk-${row.id}` },
    );
    run(
      "UPDATE outbox SET status='submitted',lease_until=0,lease_token=NULL,error=NULL WHERE id=? AND lease_token=?",
      row.id,
      token,
    );
  } catch {
    run(
      "UPDATE outbox SET next_at=?,lease_until=0,lease_token=NULL,error=? WHERE id=? AND lease_token=?",
      now() +
        Math.min(3600, 2 ** (row.attempts + 1) * 10) +
        Math.floor(Math.random() * 10),
      "Stripe delivery failed; inspect sanitized account logs",
      row.id,
      token,
    );
  }
  return true;
}
