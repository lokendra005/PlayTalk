import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { resolve } from "node:path";
import { spawn } from "node:child_process";

if (!process.argv.includes("--run")) {
  console.log(
    "Sandbox only. Run with --run to create isolated synthetic customers, unpaid Checkouts and one unbilled meter unit. No existing customer or subscription is changed.",
  );
  process.exit(0);
}
process.loadEnvFile(".env.local");
process.umask(0o077);
const directory = resolve("data/qa/fintech-hardening-20261212");
mkdirSync(directory, { recursive: true, mode: 0o700 });
chmodSync(directory, 0o700);
const runId = randomUUID();
process.env.DATABASE_PATH = resolve(directory, `races-${runId}.sqlite`);
const { checkout, checkStripe, stripe, drain } =
  await import("../lib/server/billing");
const { createSession } = await import("../lib/server/security");
const { get, run, now } = await import("../lib/server/db");
const s = stripe();
const cases: { name: string; details: unknown }[] = [];
const customers: { user: string; customer: string }[] = [];
const sessions = new Set<string>();
const save = () =>
  writeFileSync(
    resolve(directory, `races-${runId}.json`),
    JSON.stringify({ runId, cases, customers }, null, 2),
    { mode: 0o600 },
  );
function passed(name: string, details: unknown) {
  cases.push({ name, details });
  save();
  console.log(`PASS: ${name}`);
}
async function customer() {
  const user = createSession().user;
  const remote = await s.customers.create(
    { metadata: { userId: user, playtalkRaceRun: runId } },
    { idempotencyKey: `race-customer-${user}` },
  );
  run("UPDATE users SET customer=? WHERE id=?", remote.id, user);
  const g = { user, customer: remote.id };
  customers.push(g);
  return g;
}
async function concurrentCheckout(user: string) {
  const children = Array.from({ length: 8 }, () => {
    const child = spawn(
      process.execPath,
      [
        "--import",
        "tsx",
        "--input-type=module",
        "-e",
        `
const {checkout}=await import('./lib/server/billing.ts');
process.send('ready');process.once('message',async()=>{try{await checkout(${JSON.stringify(user)});process.send({ok:true});}catch(e){process.send({ok:false,code:e.code});}finally{process.disconnect();}});
`,
      ],
      {
        cwd: process.cwd(),
        env: process.env,
        stdio: ["ignore", "ignore", "ignore", "ipc"],
      },
    );
    let ready!: () => void;
    const waiting = new Promise<void>((resolve) => {
      ready = resolve;
    });
    let result: { ok: boolean; code?: string } | undefined;
    const done = new Promise<typeof result>((resolve, reject) => {
      child.on("error", reject);
      child.on("message", (message) => {
        if (message === "ready") ready();
        else result = message as typeof result;
      });
      child.on("exit", (code) => {
        ready();
        if (code === 0 && result) resolve(result);
        else reject(new Error("Checkout child did not finish"));
      });
    });
    return { child, waiting, done };
  });
  const timeout = setTimeout(() => {
    for (const job of children) job.child.kill();
  }, 60000);
  try {
    await Promise.all(
      children.map((job) => Promise.race([job.waiting, job.done])),
    );
    for (const job of children) if (job.child.connected) job.child.send("go");
    return await Promise.all(children.map((job) => job.done));
  } finally {
    clearTimeout(timeout);
    for (const job of children)
      if (job.child.exitCode === null) job.child.kill();
  }
}
try {
  const { meter } = await checkStripe();
  passed("Actual sandbox price/meter contract", { valid: true });
  const race = await customer();
  const results = await concurrentCheckout(race.user);
  assert(results.some((result) => result?.ok));
  assert(
    results.every((result) => result?.ok || result?.code === "BILLING_BUSY"),
  );
  const created = await s.checkout.sessions.list({
    customer: race.customer,
    limit: 100,
  });
  assert.equal(created.data.length, 1);
  assert.equal(created.data[0].status, "open");
  sessions.add(created.data[0].id);
  for (let n = 0; n < 3; n++) await checkout(race.user);
  assert.equal(
    (await s.checkout.sessions.list({ customer: race.customer, limit: 100 }))
      .data.length,
    1,
  );
  passed(
    "Eight actual processes and repeated retries create one unpaid Checkout",
    {
      results,
      session: created.data[0].id,
      currency: created.data[0].currency,
      amount: created.data[0].amount_total,
    },
  );
  const lost = await customer(),
    attempt = randomUUID();
  const remote = await s.checkout.sessions.create(
    {
      mode: "subscription",
      customer: lost.customer,
      client_reference_id: lost.user,
      metadata: { userId: lost.user },
      subscription_data: { metadata: { userId: lost.user } },
      allowed_payment_method_types: ["card"],
      adaptive_pricing: { enabled: false },
      line_items: [
        { price: process.env.STRIPE_BASE_PRICE_ID, quantity: 1 },
        { price: process.env.STRIPE_METER_PRICE_ID },
      ],
      success_url: `${process.env.APP_URL}/stories?view=billing`,
      cancel_url: `${process.env.APP_URL}/stories?view=billing`,
      expires_at: now() + 1810,
    },
    { idempotencyKey: `race-${attempt}` },
  );
  sessions.add(remote.id);
  run(
    "INSERT INTO checkouts VALUES(?,?,?,?,?)",
    lost.user,
    attempt,
    null,
    null,
    remote.expires_at,
  );
  await checkout(lost.user);
  assert.equal(
    get<{ session_id: string }>(
      "SELECT session_id FROM checkouts WHERE user_id=?",
      lost.user,
    )?.session_id,
    remote.id,
  );
  assert.equal(
    (await s.checkout.sessions.list({ customer: lost.customer, limit: 100 }))
      .data.length,
    1,
  );
  passed(
    "Lost local response recovers the real provider session inside the old expiry-refresh window",
    {
      session: remote.id,
      secondsRemaining: remote.expires_at - now(),
      sessionCount: 1,
    },
  );
  const duplicate = await s.checkout.sessions.create(
    {
      mode: "subscription",
      customer: lost.customer,
      client_reference_id: lost.user,
      metadata: { userId: lost.user },
      line_items: [
        { price: process.env.STRIPE_BASE_PRICE_ID, quantity: 1 },
        { price: process.env.STRIPE_METER_PRICE_ID },
      ],
      success_url: `${process.env.APP_URL}/stories?view=billing`,
      cancel_url: `${process.env.APP_URL}/stories?view=billing`,
    },
    { idempotencyKey: `race-duplicate-${attempt}` },
  );
  sessions.add(duplicate.id);
  await assert.rejects(checkout(lost.user), { code: "BILLING_REVIEW" });
  assert.equal(
    (await s.checkout.sessions.list({ customer: lost.customer, limit: 100 }))
      .data.length,
    2,
  );
  passed("Two externally open Checkouts block a third", {
    open: 2,
    code: "BILLING_REVIEW",
  });
  const id = randomUUID(),
    timestamp = now();
  run(
    "INSERT INTO ledger VALUES(?,?,?,?,?,?,?)",
    id,
    race.user,
    "synthetic-delivery-fault",
    "test-only",
    race.customer,
    0,
    timestamp,
  );
  run("INSERT INTO outbox(id) VALUES(?)", id);
  await Promise.all([drain(), drain(), drain(), drain()]);
  assert.deepEqual(
    {
      ...get<{ status: string; attempts: number }>(
        "SELECT status,attempts FROM outbox WHERE id=?",
        id,
      ),
    },
    { status: "submitted", attempts: 1 },
  );
  passed("Concurrent real usage workers submit one durable event", {
    identifier: id,
    attempts: 1,
  });
  run(
    "UPDATE outbox SET status='pending',lease_until=0,next_at=0 WHERE id=?",
    id,
  );
  await drain();
  assert.equal(
    get<{ status: string }>("SELECT status FROM outbox WHERE id=?", id)?.status,
    "submitted",
  );
  let aggregate = 0;
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    const summary = await s.billing.meters.listEventSummaries(
      meter.recurring!.meter!,
      {
        customer: race.customer,
        start_time: Math.floor(timestamp / 60) * 60,
        end_time: Math.ceil(Date.now() / 60000) * 60,
      },
    );
    aggregate = summary.data.reduce(
      (sum, row) => sum + row.aggregated_value,
      0,
    );
    if (aggregate === 1) break;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  assert.equal(aggregate, 1);
  passed(
    "Provider-acknowledgement loss and redelivery aggregate exactly one actual meter unit",
    { identifier: id, aggregate, syntheticUnbilledFixture: true },
  );
  for (const g of customers) {
    const subs = await s.subscriptions.list({
      customer: g.customer,
      status: "all",
      limit: 100,
    });
    assert.equal(subs.data.length, 0);
  }
  passed("Fault tests create no subscriptions or payments", {
    customers: customers.length,
    subscriptions: 0,
  });
} catch (error) {
  save();
  console.error(
    error instanceof Error
      ? error.message.replace(
          /(?:whsec|sk_(?:test|live))_[A-Za-z0-9]+/g,
          "[REDACTED]",
        )
      : "Race test failed",
  );
  process.exitCode = 1;
} finally {
  for (const id of sessions) {
    const session = await s.checkout.sessions.retrieve(id);
    if (session.status === "open") await s.checkout.sessions.expire(id);
  }
  save();
  chmodSync(process.env.DATABASE_PATH, 0o600);
}
