import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import type Stripe from "stripe";
import type { start } from "../lib/server/game";

if (!process.argv.includes("--run")) {
  console.log(
    "Sandbox only. Start the isolated app/listener/worker described in docs/DEMO.md, then run with --run. Creates fresh test customers, renewals, refunds and disputes; never changes the existing demo subscription.",
  );
  process.exit(0);
}
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const directory = resolve(
  process.env.STRIPE_TEST_DIR || "data/qa/stripe-lifecycle-20261212",
);
assert(
  directory.startsWith(resolve("data/qa") + "/"),
  "Use an isolated data/qa directory",
);
process.env.DATABASE_PATH = `${directory}/billing.sqlite`;
const base = "http://127.0.0.1:3003";
process.env.APP_URL = base;
const { stripe, checkStripe } = await import("../lib/server/billing");
const { get, run, now } = await import("../lib/server/db");
const s = stripe();
mkdirSync(directory, { recursive: true });
if (existsSync(`${directory}/results.json`)) {
  const previous = readFileSync(`${directory}/results.json`, "utf8");
  const previousId = JSON.parse(previous).runId;
  if (!existsSync(`${directory}/results-${previousId}.json`))
    writeFileSync(`${directory}/results-${previousId}.json`, previous, {
      mode: 0o600,
    });
}
const resumeRefund = process.argv.includes("--resume-refund");
const previousResults = resumeRefund
  ? JSON.parse(readFileSync(`${directory}/results.json`, "utf8"))
  : null;
const runId = previousResults?.runId || randomUUID();
const evidence: {
  runId: string;
  started: string;
  cases: { name: string; passed: boolean; details?: unknown }[];
  resources: unknown[];
  providerTimeouts?: unknown[];
} = previousResults || {
  runId,
  started: new Date().toISOString(),
  cases: [],
  resources: [],
};
const save = () =>
  writeFileSync(
    `${directory}/results.json`,
    JSON.stringify(evidence, null, 2),
    { mode: 0o600 },
  );
const key = (name: string) => ({ idempotencyKey: `playtalk-${runId}-${name}` });
async function check(name: string, fn: () => Promise<unknown>) {
  console.log(`RUN: ${name}`);
  try {
    const details = await fn();
    evidence.cases.push({ name, passed: true, details });
    save();
    console.log(`PASS: ${name}`);
  } catch (error) {
    const message = String(
      error instanceof Error ? error.message : error,
    ).replace(
      /(?:whsec|(?:sk|rk)_(?:test|live))_[A-Za-z0-9_*.-]+/g,
      "[REDACTED]",
    );
    evidence.cases.push({ name, passed: false, details: message });
    save();
    throw new Error(`${name}: ${message}`);
  }
}
async function until<T>(
  name: string,
  fn: () => Promise<T | null | false | undefined>,
  seconds = 180,
): Promise<T> {
  const deadline = Date.now() + seconds * 1000;
  let polls = 0;
  while (Date.now() < deadline) {
    const result = await fn();
    if (result) return result;
    if (++polls % 10 === 0) console.log(`Waiting: ${name}`);
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Timed out: ${name}`);
}
type Guest = {
  user: string;
  token: string;
  customer: string;
  sub?: Stripe.Subscription;
  clock?: string;
};
type Game = ReturnType<typeof start>;
async function guest(): Promise<Guest> {
  const response = await fetch(`${base}/api/auth/signup`, {
    method: "POST",
    headers: { Origin: base, "content-type": "application/json" },
    body: JSON.stringify({
      name: "Sandbox learner",
      email: `playtalk-${randomUUID()}@example.com`,
      password: randomUUID() + "Aa1!",
    }),
  });
  const body = await response.json();
  assert(response.ok);
  const token = response.headers
    .get("set-cookie")
    ?.match(/playtalk=([^;]+)/)?.[1];
  assert(token);
  assert(
    get("SELECT 1 FROM users WHERE id=?", body.data.id),
    "The test server must use this isolated database",
  );
  return { user: body.data.id, token, customer: "" };
}
async function request<T>(g: Guest, path: string, body?: unknown) {
  const response = await fetch(`${base}/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Origin: base,
      "content-type": "application/json",
      Cookie: `playtalk=${g.token}`,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = (await response.json()) as {
    data: T;
    error?: { code: string; message: string };
  };
  return { http: response.status, ...result };
}
async function ok<T>(g: Guest, path: string, body?: unknown): Promise<T> {
  const r = await until("billing lease released", async () => {
    const response = await request<T>(g, path, body);
    return response.error?.code === "BILLING_BUSY" ? null : response;
  });
  assert.equal(r.http, 200, r.error?.message);
  return r.data;
}
async function denied(g: Guest, path: string, body: unknown, code: string) {
  const r = await until("billing lease released", async () => {
    const response = await request(g, path, body);
    return response.error?.code === "BILLING_BUSY" ? null : response;
  });
  assert.equal(r.error?.code, code);
  return { http: r.http, code };
}
async function begin(
  g: Guest,
  edition: string,
  confirm = false,
  extra = false,
) {
  return ok<Game>(g, "play/start", {
    edition,
    requestId: randomUUID(),
    confirm,
    acceptExtra: extra,
  });
}
async function finish(g: Guest, p: Game, retryFinal = false) {
  for (let steps = 0; p.status !== "completed" && steps < 10; steps++) {
    const body = {
      requestId: randomUUID(),
      expectedVersion: p.version,
      kind: p.node === -1 ? "continue" : "choice",
      ...(p.node === -1 ? {} : { choiceId: p.node === 3 ? "0" : "model" }),
    };
    const path = `play/${p.id}/action`;
    p = await ok<Game>(g, path, body);
    if (retryFinal && p.status === "completed")
      assert.deepEqual(await ok(g, path, body), p);
  }
  assert.equal(p.status, "completed");
  return p;
}
const usage = (g: Guest) =>
  get<{ n: number }>("SELECT COUNT(*) n FROM ledger WHERE user_id=?", g.user)!
    .n;
async function customer(
  label: string,
  paymentMethod = "pm_card_visa",
  clock?: string,
) {
  const g = await guest();
  const c = await s.customers.create(
    {
      name: `PlayTalk QA ${label}`,
      ...(clock ? { test_clock: clock } : {}),
      metadata: { userId: g.user, playtalkTestRun: runId },
    },
    key(`${label}-customer`),
  );
  assert.equal(c.livemode, false);
  g.customer = c.id;
  g.clock = clock;
  run("UPDATE users SET customer=? WHERE id=?", c.id, g.user);
  const method = await s.paymentMethods.attach(paymentMethod, {
    customer: c.id,
  });
  await s.customers.update(c.id, {
    invoice_settings: { default_payment_method: method.id },
  });
  const sub = await s.subscriptions.create(
    {
      customer: c.id,
      default_payment_method: method.id,
      payment_behavior: "allow_incomplete",
      items: [
        { price: process.env.STRIPE_BASE_PRICE_ID!, quantity: 1 },
        { price: process.env.STRIPE_METER_PRICE_ID! },
      ],
      metadata: { userId: g.user, playtalkTestRun: runId },
    },
    key(`${label}-subscription`),
  );
  assert.equal(sub.livemode, false);
  g.sub = sub;
  evidence.resources.push({
    label,
    user: g.user,
    customer: c.id,
    subscription: sub.id,
    clock,
  });
  save();
  return g;
}
async function state(g: Guest, expected: string) {
  return until(`worker entitlement ${expected}`, async () => {
    const row = get<{ status: string; start_at: number; end_at: number }>(
      "SELECT * FROM subscriptions WHERE user_id=?",
      g.user,
    );
    return row?.status === expected ? row : null;
  });
}
async function invoice(g: Guest) {
  const sub = await s.subscriptions.retrieve(g.sub!.id);
  const id =
    typeof sub.latest_invoice === "string"
      ? sub.latest_invoice
      : sub.latest_invoice!.id;
  return s.invoices.retrieve(id);
}
async function chargeFor(i: Stripe.Invoice) {
  const payments = await s.invoicePayments.list({
    invoice: i.id,
    status: "paid",
    expand: ["data.payment.payment_intent.latest_charge"],
  });
  const intent = payments.data[0]?.payment.payment_intent;
  assert(intent && typeof intent === "object");
  const charge = intent.latest_charge;
  assert(charge && typeof charge === "object" && !charge.livemode);
  return charge;
}
async function advance(
  g: Guest,
  timestamp: number,
): Promise<Stripe.TestHelpers.TestClock> {
  await s.testHelpers.testClocks.advance(g.clock!, { frozen_time: timestamp });
  const clock = await until("Stripe test clock ready", async () => {
    const c = await s.testHelpers.testClocks.retrieve(g.clock!);
    assert.notEqual(c.status, "internal_failure");
    return c.status === "ready" ? c : null;
  });
  const current = await invoice(g);
  if (
    current.status === "draft" &&
    current.automatically_finalizes_at &&
    current.automatically_finalizes_at > clock.frozen_time
  )
    return advance(g, current.automatically_finalizes_at + 60);
  return clock;
}
let workerStopped = false;
function stopWorker() {
  const pid = Number(readFileSync(`${directory}/worker.pid`, "utf8"));
  const args = spawnSync("/bin/ps", ["-p", String(pid), "-o", "args="], {
    encoding: "utf8",
  }).stdout;
  assert(args.includes("scripts/worker.ts"), "Only stop this test worker");
  process.kill(pid, "SIGTERM");
  workerStopped = true;
}
function startWorker() {
  const fd = openSync(`${directory}/worker.log`, "a", 0o600);
  const child = spawn(
    process.execPath,
    ["--import", "tsx", "scripts/worker.ts"],
    { env: process.env, detached: true, stdio: ["ignore", fd, fd] },
  );
  child.unref();
  writeFileSync(`${directory}/worker.pid`, String(child.pid));
  workerStopped = false;
}

if (resumeRefund) {
  try {
    const resource = evidence.resources.find(
      (x) => (x as { label: string }).label === "failed-refund",
    ) as { user: string; customer: string; subscription: string };
    assert(resource);
    const sub = await s.subscriptions.retrieve(resource.subscription);
    assert.equal(sub.metadata.playtalkTestRun, runId);
    const g: Guest = {
      user: resource.user,
      customer: resource.customer,
      sub,
      token: "",
    };
    const charge = await chargeFor(await invoice(g));
    assert.equal(charge.customer, g.customer);
    const refunds = await s.refunds.list({ charge: charge.id, limit: 100 });
    const refund = refunds.data[0];
    assert(refund);
    console.log(
      `Resuming provider outcome for ${refund.id}; no new charge or refund is created.`,
    );
    const settled = await until(
      "delayed refund failure",
      async () => {
        const r = await s.refunds.retrieve(refund.id);
        return r.status === "failed" ? r : null;
      },
      900,
    );
    await state(g, "active");
    await s.subscriptions.cancel(sub.id);
    const failed = evidence.cases.find(
      (x) =>
        x.name ===
        "Asynchronous failed-refund reaches its actual Stripe outcome",
    );
    assert(failed);
    evidence.providerTimeouts = [
      ...(evidence.providerTimeouts || []),
      { ...failed },
    ];
    failed.passed = true;
    failed.details = {
      id: settled.id,
      initial: "succeeded",
      final: settled.status,
      amount: settled.amount,
      resumedAfterTimeout: true,
    };
    save();
    await check(
      "The owner's pre-existing demo subscription is unchanged",
      async () => {
        const prior = JSON.parse(
          readFileSync("data/qa/stripe-smoke/evidence.json", "utf8"),
        );
        const original = await s.subscriptions.retrieve(prior.subscription);
        assert.equal(original.status, "active");
        assert.equal(original.cancel_at_period_end, false);
        return {
          subscription: original.id,
          status: original.status,
          renewalEnabled: true,
        };
      },
    );
    await check(
      "Malformed signatures are rejected without creating an inbox receipt",
      async () => {
        const before = get<{ n: number }>("SELECT COUNT(*) n FROM inbox")!.n;
        const r = await fetch(`${base}/api/stripe/webhook`, {
          method: "POST",
          headers: {
            "stripe-signature": "invalid",
            "content-type": "application/json",
          },
          body: "{}",
        });
        assert.equal(r.status, 400);
        assert.equal(
          get<{ n: number }>("SELECT COUNT(*) n FROM inbox")!.n,
          before,
        );
      },
    );
    assert(evidence.cases.every((x) => x.passed));
    save();
    console.log(
      `PASS: ${evidence.cases.length} actual sandbox lifecycle cases, including resumed provider verification.`,
    );
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : "Refund resume failed",
    );
    process.exitCode = 1;
  }
  process.exit(process.exitCode || 0);
}
try {
  await check("Actual sandbox prices and meter contract", () =>
    checkStripe().then(() => ({ valid: true })),
  );
  const retry = await guest();
  await check(
    "Concurrent Checkout clicks produce one session; retries reuse it",
    async () => {
      const responses = await Promise.all([
        request<{ url: string }>(retry, "billing/checkout", {}),
        request<{ url: string }>(retry, "billing/checkout", {}),
      ]);
      assert.equal(responses.filter((r) => r.http === 200).length, 1);
      assert(responses.some((r) => r.error?.code === "BILLING_BUSY"));
      const again = await ok<{ url: string }>(retry, "billing/checkout", {});
      assert.equal(again.url, responses.find((r) => r.http === 200)!.data.url);
      return get(
        "SELECT session_id FROM checkouts WHERE user_id=?",
        retry.user,
      );
    },
  );
  await check(
    "Expired Checkout recovers with a fresh session and no subscription",
    async () => {
      const old = get<{ session_id: string }>(
        "SELECT session_id FROM checkouts WHERE user_id=?",
        retry.user,
      )!;
      await s.checkout.sessions.expire(old.session_id);
      await ok(retry, "billing/checkout", {});
      const next = get<{ session_id: string }>(
        "SELECT session_id FROM checkouts WHERE user_id=?",
        retry.user,
      )!;
      assert.notEqual(next.session_id, old.session_id);
      return next;
    },
  );
  const clock = await s.testHelpers.testClocks.create({
    frozen_time: now() - 60,
    name: `PlayTalk lifecycle ${runId}`,
  });
  const learner = await customer("renewal-refund", "pm_card_visa", clock.id);
  await check(
    "Initial actual subscription payment unlocks via the durable webhook worker",
    async () => {
      await state(learner, "active");
      const i = await invoice(learner);
      assert.equal(i.status, "paid");
      assert.equal(i.amount_paid, 799);
      return { invoice: i.id, paid: i.amount_paid };
    },
  );
  await check("Active subscription blocks duplicate payments", () =>
    denied(learner, "billing/checkout", {}, "SUBSCRIPTION_EXISTS"),
  );
  await finish(learner, await begin(learner, "coast:c1:fr-FR"));
  await check(
    "Free chapters and rejected confirmation create no usage",
    async () => {
      assert.equal(usage(learner), 0);
      await denied(
        learner,
        "play/start",
        { edition: "coast:c2:fr-FR", requestId: randomUUID() },
        "PRICE_CONFIRM_REQUIRED",
      );
      assert.equal(usage(learner), 0);
    },
  );
  await check(
    "Included completion and repeated final submission create one unit",
    async () => {
      await finish(learner, await begin(learner, "coast:c2:fr-FR", true), true);
      assert.equal(usage(learner), 1);
    },
  );
  await check(
    "Extra requires separate authorization; abandonment is unmetered",
    async () => {
      await denied(
        learner,
        "play/start",
        { edition: "coast:c3:fr-FR", requestId: randomUUID(), confirm: true },
        "PRICE_CONFIRM_REQUIRED",
      );
      const p = await begin(learner, "coast:c3:fr-FR", true, true);
      await ok(learner, `play/${p.id}/abandon`, {
        requestId: randomUUID(),
        expectedVersion: p.version,
      });
      assert.equal(usage(learner), 1);
    },
  );
  await check(
    "Consented extra completion creates exactly 99 cents of extra usage",
    async () => {
      await finish(learner, await begin(learner, "coast:c3:fr-FR", true, true));
      assert.equal(usage(learner), 2);
      assert.equal(
        get<{ total: number }>(
          "SELECT SUM(price) total FROM ledger WHERE user_id=?",
          learner.user,
        )!.total,
        99,
      );
    },
  );
  await finish(learner, await begin(learner, "letter:c1:fr-FR"));
  await check("Spend cap rejects another premium chapter", () =>
    denied(
      learner,
      "play/start",
      {
        edition: "letter:c2:fr-FR",
        requestId: randomUUID(),
        confirm: true,
        acceptExtra: true,
      },
      "SPEND_CAP",
    ),
  );
  await check(
    "Earned premium replay creates no new ledger or meter entry",
    async () => {
      await finish(learner, await begin(learner, "coast:c2:fr-FR"));
      assert.equal(usage(learner), 2);
    },
  );
  await check("Usage worker submits both durable events", async () => {
    await until(
      "usage delivered",
      async () =>
        get<{ n: number }>(
          "SELECT COUNT(*) n FROM outbox JOIN ledger USING(id) WHERE user_id=? AND status='submitted'",
          learner.user,
        )!.n === 2,
    );
  });
  const meterPrice = await s.prices.retrieve(
    process.env.STRIPE_METER_PRICE_ID!,
  );
  const meter = meterPrice.recurring!.meter!;
  const summaries = () =>
    s.billing.meters.listEventSummaries(meter, {
      customer: learner.customer,
      start_time: Math.floor(clock.frozen_time / 60) * 60,
      end_time: Math.ceil(Date.now() / 60000) * 60,
    });
  await check("Stripe aggregates exactly two usage units", async () => {
    const summary = await until("meter aggregation", async () => {
      const r = await summaries();
      return r.data.reduce((n, x) => n + x.aggregated_value, 0) === 2
        ? r.data
        : null;
    });
    return summary;
  });
  await check(
    "Retrying an already submitted meter event preserves its identifier",
    async () => {
      const row = get<{ id: string; created: number }>(
        "SELECT id,created FROM ledger WHERE user_id=? ORDER BY created LIMIT 1",
        learner.user,
      )!;
      const event = await s.billing.meterEvents.create(
        {
          event_name: process.env.STRIPE_METER_EVENT_NAME!,
          identifier: row.id,
          timestamp: row.created,
          payload: { stripe_customer_id: learner.customer, value: "1" },
        },
        { idempotencyKey: `playtalk-${row.id}` },
      );
      assert.equal(event.identifier, row.id);
      return { identifier: row.id };
    },
  );
  await check(
    "Renewal collects the real base plus metered overage; worker restart recovers queued events",
    async () => {
      stopWorker();
      const old = await s.subscriptions.retrieve(learner.sub!.id);
      const end = old.items.data[0].current_period_end;
      await advance(learner, end + 7200);
      const renewed = await until("renewal collection", async () => {
        const i = await invoice(learner);
        return i.billing_reason === "subscription_cycle" && i.status === "paid"
          ? i
          : null;
      });
      assert.equal(renewed.amount_paid, 898);
      assert.equal(renewed.currency, "usd");
      assert(
        get(
          "SELECT 1 FROM inbox_jobs JOIN inbox USING(id) WHERE customer=? AND inbox.status='pending'",
          learner.customer,
        ),
      );
      startWorker();
      await until("restart recovery", async () => {
        const r = get<{ start_at: number }>(
          "SELECT start_at FROM subscriptions WHERE user_id=?",
          learner.user,
        );
        return r && r.start_at >= end;
      });
      return {
        invoice: renewed.id,
        status: renewed.status,
        amountPaid: renewed.amount_paid,
      };
    },
  );
  await check(
    "New billing period resets allowance and usage totals",
    async () => {
      const b = await ok<{ used: number; estimatedExtrasCents: number }>(
        learner,
        "billing/status",
      );
      assert.equal(b.used, 0);
      assert.equal(b.estimatedExtrasCents, 0);
    },
  );
  const failMethod = await s.paymentMethods.attach(
    "pm_card_chargeCustomerFail",
    { customer: learner.customer },
  );
  await s.subscriptions.update(learner.sub!.id, {
    default_payment_method: failMethod.id,
  });
  await check(
    "Failed renewal produces no paid access or successful duplicate charge",
    async () => {
      const sub = await s.subscriptions.retrieve(learner.sub!.id);
      await advance(learner, sub.items.data[0].current_period_end + 7200);
      await until("failed renewal", async () => {
        const x = await s.subscriptions.retrieve(sub.id);
        return x.status === "past_due" ? x : null;
      });
      await state(learner, "past_due");
      const i = await invoice(learner);
      assert.equal(i.status, "open");
      assert.equal(i.amount_paid, 0);
      return { invoice: i.id, status: i.status };
    },
  );
  await check(
    "Repeated failed-payment retry stays on the same unpaid invoice",
    async () => {
      const i = await invoice(learner);
      for (let n = 0; n < 2; n++) {
        await assert.rejects(
          s.invoices.pay(i.id, {}, key("declined-invoice-retry")),
        );
      }
      const current = await s.invoices.retrieve(i.id);
      assert.equal(current.amount_paid, 0);
      assert.equal(current.status, "open");
    },
  );
  await check(
    "Updated card recovers the failed renewal once; duplicate retry is idempotent",
    async () => {
      const method = await s.paymentMethods.attach("pm_card_visa", {
        customer: learner.customer,
      });
      await s.subscriptions.update(learner.sub!.id, {
        default_payment_method: method.id,
      });
      const i = await invoice(learner);
      const paid = await s.invoices.pay(
        i.id,
        { payment_method: method.id },
        key("successful-invoice-retry"),
      );
      const duplicate = await s.invoices.pay(
        i.id,
        { payment_method: method.id },
        key("successful-invoice-retry"),
      );
      assert.equal(paid.id, duplicate.id);
      assert.equal(paid.amount_paid, 799);
      await state(learner, "active");
      return { invoice: paid.id, amountPaid: paid.amount_paid };
    },
  );
  const paid = await invoice(learner);
  const charge = await chargeFor(paid);
  assert.equal(charge.customer, learner.customer);
  await check(
    "Partial refund succeeds; replaying its idempotency key cannot refund twice",
    async () => {
      const refund = await s.refunds.create(
        { charge: charge.id, amount: 100 },
        key("partial-refund"),
      );
      const duplicate = await s.refunds.create(
        { charge: charge.id, amount: 100 },
        key("partial-refund"),
      );
      assert.equal(refund.id, duplicate.id);
      assert.equal(refund.status, "succeeded");
      assert.equal((await s.charges.retrieve(charge.id)).amount_refunded, 100);
      return { id: refund.id, amount: refund.amount, status: refund.status };
    },
  );
  await check(
    "Partial goodwill refund retains paid-period access",
    async () => {
      const b = await ok<{ subscription: { status: string } }>(
        learner,
        "billing/status",
      );
      assert.equal(b.subscription.status, "active");
    },
  );
  await check(
    "Refunding the remaining balance revokes new premium access",
    async () => {
      const refund = await s.refunds.create(
        { charge: charge.id, amount: 699 },
        key("remaining-refund"),
      );
      assert.equal(refund.status, "succeeded");
      await state(learner, "refunded");
      await denied(
        learner,
        "play/start",
        { edition: "letter:c2:fr-FR", requestId: randomUUID(), confirm: true },
        "PAYMENT_REQUIRED",
      );
      return { id: refund.id, amount: refund.amount, status: refund.status };
    },
  );
  await check(
    "Over-refund is rejected; earned replay remains free after full refund",
    async () => {
      await assert.rejects(
        s.refunds.create({ charge: charge.id, amount: 1 }, key("over-refund")),
      );
      await finish(learner, await begin(learner, "coast:c2:fr-FR"));
      assert.equal(usage(learner), 2);
    },
  );
  const disputed = await customer(
    "dispute",
    "pm_card_createDisputeProductNotReceived",
  );
  const disputeCharge = await chargeFor(await invoice(disputed));
  let dispute: Stripe.Dispute;
  await check("Actual test dispute blocks paid access", async () => {
    dispute = await until("dispute creation", async () => {
      const r = await s.disputes.list({ charge: disputeCharge.id });
      return r.data[0];
    });
    await state(disputed, "disputed");
    return { id: dispute.id, status: dispute.status };
  });
  await check("Winning test dispute restores verified access", async () => {
    await s.disputes.update(dispute!.id, {
      evidence: { uncategorized_text: "winning_evidence" },
      submit: true,
    });
    await until("dispute won", async () => {
      const r = await s.disputes.retrieve(dispute!.id);
      return r.status === "won" ? r : null;
    });
    await state(disputed, "active");
  });
  await check(
    "Period-end cancellation can be undone without another payment",
    async () => {
      const canceled = await s.subscriptions.update(disputed.sub!.id, {
        cancel_at_period_end: true,
      });
      assert(canceled.cancel_at_period_end);
      const resumed = await s.subscriptions.update(disputed.sub!.id, {
        cancel_at_period_end: false,
      });
      assert(!resumed.cancel_at_period_end);
      assert.equal(resumed.status, "active");
    },
  );
  await check("Immediate cancellation blocks new premium access", async () => {
    await s.subscriptions.cancel(disputed.sub!.id);
    await state(disputed, "canceled");
  });
  await check("Canceled customer can start a fresh Checkout", async () => {
    const result = await ok<{ url: string }>(disputed, "billing/checkout", {});
    assert(result.url.startsWith("https://checkout.stripe.com/"));
  });
  await check(
    "Incomplete 3DS authentication never grants premium access",
    async () => {
      const auth = await customer(
        "authentication",
        "pm_card_authenticationRequired",
      );
      await state(auth, "incomplete");
      const i = await invoice(auth);
      assert.notEqual(i.status, "paid");
      const payments = await s.invoicePayments.list({
        invoice: i.id,
        expand: ["data.payment.payment_intent"],
      });
      const intent = payments.data[0]?.payment.payment_intent;
      assert(intent && typeof intent === "object");
      assert.equal(intent.status, "requires_action");
      await finish(auth, await begin(auth, "coast:c1:fr-FR"));
      await denied(
        auth,
        "play/start",
        { edition: "coast:c2:fr-FR", requestId: randomUUID(), confirm: true },
        "PAYMENT_REQUIRED",
      );
      await s.subscriptions.cancel(auth.sub!.id);
      return {
        invoice: i.id,
        paymentStatus: intent.status,
        amountPaid: i.amount_paid,
      };
    },
  );
  const duplicate = await customer("duplicate-review");
  await state(duplicate, "active");
  const extraSubscription = await s.subscriptions.create(
    {
      customer: duplicate.customer,
      items: [
        { price: process.env.STRIPE_BASE_PRICE_ID!, quantity: 1 },
        { price: process.env.STRIPE_METER_PRICE_ID! },
      ],
      payment_behavior: "allow_incomplete",
      metadata: { userId: duplicate.user, playtalkTestRun: runId },
    },
    key("forced-external-duplicate"),
  );
  await check(
    "Externally created duplicate subscriptions invalidate cached access",
    async () => {
      await state(duplicate, "billing_review");
      return denied(duplicate, "billing/status", undefined, "BILLING_REVIEW");
    },
  );
  await check(
    "Refunding and canceling only the duplicate restores the original test plan",
    async () => {
      const id =
        typeof extraSubscription.latest_invoice === "string"
          ? extraSubscription.latest_invoice
          : extraSubscription.latest_invoice!.id;
      const i = await s.invoices.retrieve(id);
      assert.equal(i.amount_paid, 799);
      const charge = await chargeFor(i);
      assert.equal(charge.customer, duplicate.customer);
      const refund = await s.refunds.create(
        { charge: charge.id, amount: 799 },
        key("duplicate-refund"),
      );
      assert.equal(refund.status, "succeeded");
      await s.subscriptions.cancel(extraSubscription.id);
      await state(duplicate, "active");
      const original = await s.subscriptions.retrieve(duplicate.sub!.id);
      assert.equal(original.status, "active");
      await s.subscriptions.cancel(original.id);
      return {
        duplicate: extraSubscription.id,
        refund: refund.id,
        amountReturned: refund.amount,
      };
    },
  );
  await check(
    "Period-end cancellation happens automatically without another base payment",
    async () => {
      const before = await s.invoices.list({
        subscription: learner.sub!.id,
        status: "paid",
        limit: 100,
      });
      const sub = await s.subscriptions.update(learner.sub!.id, {
        cancel_at_period_end: true,
      });
      await advance(learner, sub.items.data[0].current_period_end + 7200);
      await state(learner, "canceled");
      const after = await s.invoices.list({
        subscription: sub.id,
        status: "paid",
        limit: 100,
      });
      assert.equal(
        after.data.reduce((n, i) => n + i.amount_paid, 0),
        before.data.reduce((n, i) => n + i.amount_paid, 0),
      );
      return { subscription: sub.id, status: "canceled" };
    },
  );
  for (const [label, fixture, target] of [
    ["pending-refund", "pm_card_pendingRefund", "succeeded"],
    ["failed-refund", "pm_card_refundFail", "failed"],
  ] as const) {
    const g = await customer(label, fixture);
    await state(g, "active");
    const c = await chargeFor(await invoice(g));
    await check(
      `Asynchronous ${label} reaches its actual Stripe outcome`,
      async () => {
        const refund = await s.refunds.create(
          { charge: c.id, amount: 799 },
          key(label),
        );
        const settled = await until(
          `refund ${target}`,
          async () => {
            const r = await s.refunds.retrieve(refund.id);
            return r.status === target ? r : null;
          },
          900,
        );
        await state(g, target === "succeeded" ? "refunded" : "active");
        await s.subscriptions.cancel(g.sub!.id);
        return {
          id: settled.id,
          initial: refund.status,
          final: settled.status,
          amount: settled.amount,
        };
      },
    );
  }
  await check(
    "The owner's pre-existing demo subscription is unchanged",
    async () => {
      const prior = JSON.parse(
        readFileSync("data/qa/stripe-smoke/evidence.json", "utf8"),
      );
      const sub = await s.subscriptions.retrieve(prior.subscription);
      assert.equal(sub.status, "active");
      assert.equal(sub.cancel_at_period_end, false);
      return { subscription: sub.id, status: sub.status, renewalEnabled: true };
    },
  );
  await check(
    "Malformed signatures are rejected without creating an inbox receipt",
    async () => {
      const before = get<{ n: number }>("SELECT COUNT(*) n FROM inbox")!.n;
      const r = await fetch(`${base}/api/stripe/webhook`, {
        method: "POST",
        headers: {
          "stripe-signature": "invalid",
          "content-type": "application/json",
        },
        body: "{}",
      });
      assert.equal(r.status, 400);
      assert.equal(
        get<{ n: number }>("SELECT COUNT(*) n FROM inbox")!.n,
        before,
      );
    },
  );
  save();
  console.log(
    `PASS: ${evidence.cases.length} actual sandbox lifecycle cases. Evidence: ${directory}/results.json`,
  );
} catch (error) {
  if (workerStopped) startWorker();
  console.error(
    error instanceof Error ? error.message : "Lifecycle test failed",
  );
  process.exitCode = 1;
}
