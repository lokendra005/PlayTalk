import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { all, get, run, now } from "./db";
import { appUrl, lock, stripe } from "./billing";
import { fail } from "./game";
import { missions } from "../goals";
import {
  MONETIZATION,
  missionDemo,
  missionsEnabled,
} from "../../config/monetization";
type Offer = {
  slug: string;
  title: string;
  goal: "travel" | "exam";
  amount: number;
  currency: string;
  days: number;
  reward: number;
  checkpoints: string;
  active: number;
};
type Order = {
  id: string;
  user_id: string;
  slug: string;
  amount: number;
  currency: string;
  applied: number;
  status: string;
  session_id: string | null;
  url: string | null;
  expires: number;
  payment_intent: string | null;
  waiver_at: number | null;
  waiver_text: string | null;
  waiver_version: string | null;
  paid_at: number | null;
  email: string | null;
  created: number;
};
type Enrollment = {
  id: string;
  user_id: string;
  slug: string;
  order_id: string;
  starts: number;
  deadline: number;
  status: string;
  completed: number | null;
  reward_issued: number;
};
export function missionCatalog() {
  for (const [slug, title, goal, pack, reward] of [
    [
      "france-arrival-sprint",
      "France Arrival Sprint",
      "travel",
      "france-travel-v1",
      500,
    ],
    ["delf-a1-starter", "DELF A1 Starter Sprint", "exam", "delf-a1-v1", 0],
  ] as const)
    run(
      "INSERT OR IGNORE INTO mission_offers VALUES(?,?,?,?,?,?,?,?,1)",
      slug,
      title,
      goal,
      1900,
      "eur",
      21,
      reward,
      JSON.stringify(missions.filter((m) => m.pack === pack).map((m) => m.id)),
    );
  return all<Offer>("SELECT * FROM mission_offers WHERE active=1");
}
function offer(slug: string) {
  return (
    missionCatalog().find((m) => m.slug === slug) ||
    fail("NOT_FOUND", "Mission not found.", 404)
  );
}
export function hasMissionAccess(user: string, slug?: string) {
  if (
    get(
      "SELECT 1 FROM subscriptions WHERE user_id=? AND status IN ('active','trialing') AND end_at>?",
      user,
      now(),
    )
  )
    return true;
  return !!get(
    `SELECT 1 FROM enrollments WHERE user_id=? AND status IN ('active','completed') AND starts<=? AND deadline>? ${slug ? "AND slug=?" : ""}`,
    user,
    now(),
    now(),
    ...(slug ? [slug] : []),
  );
}
export function missionWallet(user: string) {
  const entries = all<{
    id: string;
    amount: number;
    remaining: number;
    currency: string;
    reason: string;
    expires: number | null;
    created: number;
  }>(
    "SELECT * FROM mission_wallet_entries WHERE user_id=? ORDER BY created DESC",
    user,
  );
  const reserved = get<{ n: number }>(
    "SELECT COALESCE(SUM(a.amount),0) n FROM mission_wallet_allocations a JOIN mission_orders o ON o.id=a.order_id WHERE o.user_id=? AND o.status='pending'",
    user,
  )!.n;
  const balance = entries
    .filter((e) => e.amount > 0 && (!e.expires || e.expires > now()))
    .reduce((n, e) => n + e.remaining, 0);
  return {
    amountMinor: balance,
    currency: "eur",
    display: money(balance),
    available: Math.max(0, balance - reserved),
    reserved,
    entries,
  };
}
export const money = (n: number) =>
  new Intl.NumberFormat("en", { style: "currency", currency: "EUR" }).format(
    n / 100,
  );
export function missionState(user: string, slug: string) {
  const m = offer(slug);
  return {
    mission: m,
    checkpoints: JSON.parse(m.checkpoints) as string[],
    enrollment:
      get<Enrollment>(
        "SELECT * FROM enrollments WHERE user_id=? AND slug=? ORDER BY starts DESC LIMIT 1",
        user,
        slug,
      ) || null,
    orders: all<Order>(
      "SELECT * FROM mission_orders WHERE user_id=? AND slug=? ORDER BY created DESC LIMIT 5",
      user,
      slug,
    ),
    wallet: missionWallet(user),
    access: hasMissionAccess(user, slug),
    enabled: missionsEnabled(),
    demo: missionDemo(),
    waiver: {
      text: MONETIZATION.waiverText,
      version: MONETIZATION.waiverTextVersion,
    },
  };
}
function fulfill(o: Order, email: string | null, pi: string | null) {
  if (o.status === "paid") return;
  if (o.status !== "pending")
    fail("PAYMENT_REVIEW", "This payment needs review.", 409);
  const m = offer(o.slug),
    start = o.waiver_at ? now() : now() + MONETIZATION.withdrawalDays * 86400;
  const allocations = all<{ entry_id: string; amount: number }>(
    "SELECT * FROM mission_wallet_allocations WHERE order_id=?",
    o.id,
  );
  for (const a of allocations) {
    if (
      !get(
        "SELECT 1 FROM mission_wallet_entries WHERE id=? AND remaining>=?",
        a.entry_id,
        a.amount,
      )
    )
      fail("WALLET_REVIEW", "Reserved credit needs review.", 409);
    run(
      "UPDATE mission_wallet_entries SET remaining=remaining-? WHERE id=?",
      a.amount,
      a.entry_id,
    );
  }
  if (o.applied)
    run(
      "INSERT OR IGNORE INTO mission_wallet_entries VALUES(?,?,?,0,?,'spend',?,NULL,?)",
      randomUUID(),
      o.user_id,
      -o.applied,
      o.currency,
      `spend:${o.id}`,
      now(),
    );
  run(
    "UPDATE mission_orders SET status='paid',paid_at=?,email=?,payment_intent=? WHERE id=?",
    now(),
    email,
    pi,
    o.id,
  );
  run(
    "INSERT OR IGNORE INTO enrollments(id,user_id,slug,order_id,starts,deadline) VALUES(?,?,?,?,?,?)",
    randomUUID(),
    o.user_id,
    o.slug,
    o.id,
    start,
    start + m.days * 86400,
  );
  run(
    "INSERT OR IGNORE INTO mission_confirmations(order_id,receipt) VALUES(?,?)",
    o.id,
    JSON.stringify({
      mission: m.title,
      amount: money(o.amount),
      wallet: money(o.applied),
      paid: money(o.amount - o.applied),
      date: now(),
      waiver: o.waiver_text,
      waiverAt: o.waiver_at,
      reward: m.reward
        ? `${money(m.reward)} internal credit for completing every checkpoint before the deadline. Expires after 12 months; non-transferable and non-cashable.`
        : "No completion credit.",
      guarantee: "No official certification or outcome guarantee.",
      withdrawal: "/account/withdraw",
      emailDelivery: "Not configured in this sandbox demo.",
    }),
  );
  markCheckpointComplete(o.user_id);
}
export function markCheckpointComplete(user: string) {
  for (const e of all<Enrollment>(
    "SELECT * FROM enrollments WHERE user_id=? AND status='active' AND starts<=? AND deadline>?",
    user,
    now(),
    now(),
  )) {
    const m = offer(e.slug),
      ids = JSON.parse(m.checkpoints) as string[];
    if (
      !ids.every((id) =>
        get(
          "SELECT 1 FROM goal_progress WHERE user_id=? AND mission=? AND completed IS NOT NULL",
          user,
          id,
        ),
      )
    )
      continue;
    run(
      "UPDATE enrollments SET status='completed',completed=?,reward_issued=1 WHERE id=?",
      now(),
      e.id,
    );
    if (m.reward) {
      const expiry = new Date();
      expiry.setUTCMonth(
        expiry.getUTCMonth() + MONETIZATION.rebateCreditExpiryMonths,
      );
      run(
        "INSERT OR IGNORE INTO mission_wallet_entries VALUES(?,?,?,?,?,'completion_rebate',?,?,?)",
        randomUUID(),
        user,
        m.reward,
        m.reward,
        m.currency,
        `reward:${e.id}`,
        Math.floor(expiry.getTime() / 1000),
        now(),
      );
    }
  }
}
export async function syncMissionOrders(user: string) {
  if (
    !get(
      "SELECT 1 FROM mission_orders WHERE user_id=? AND session_id IS NOT NULL",
      user,
    )
  )
    return;
  await lock(user, async (commit) => {
    const s = stripe(),
      customer = get<{ customer: string }>(
        "SELECT customer FROM users WHERE id=?",
        user,
      )?.customer;
    for (const o of all<Order>(
      "SELECT * FROM mission_orders WHERE user_id=? AND session_id IS NOT NULL AND status IN ('pending','paid')",
      user,
    )) {
      const x = await s.checkout.sessions.retrieve(o.session_id!, {
        expand: ["payment_intent.latest_charge"],
      });
      if (
        x.livemode ||
        x.mode !== "payment" ||
        x.customer !== customer ||
        x.client_reference_id !== user ||
        x.metadata?.orderId !== o.id ||
        x.metadata?.userId !== user
      )
        fail("PAYMENT_REVIEW", "Payment ownership needs review.", 409);
      if (x.status === "expired") {
        commit(() =>
          run(
            "UPDATE mission_orders SET status='expired' WHERE id=? AND status='pending'",
            o.id,
          ),
        );
        continue;
      }
      if (x.status !== "complete" || x.payment_status !== "paid") continue;
      const pi = x.payment_intent as Stripe.PaymentIntent,
        c = pi?.latest_charge as Stripe.Charge,
        items = await s.checkout.sessions.listLineItems(x.id, { limit: 2 });
      if (
        x.currency !== o.currency ||
        x.amount_total !== o.amount - o.applied ||
        x.total_details?.amount_discount !== o.applied ||
        items.has_more ||
        items.data.length !== 1 ||
        items.data[0].quantity !== 1 ||
        items.data[0].price?.unit_amount !== o.amount ||
        pi?.status !== "succeeded" ||
        pi.livemode ||
        pi.currency !== o.currency ||
        pi.customer !== customer ||
        pi.amount_received !== o.amount - o.applied ||
        !c?.paid ||
        !c.captured ||
        c.livemode ||
        c.amount !== o.amount - o.applied ||
        c.currency !== o.currency ||
        c.customer !== customer ||
        c.payment_intent !== pi.id
      )
        fail("PAYMENT_REVIEW", "Payment amount needs review.", 409);
      if (c.disputed || c.amount_refunded) {
        commit(() => {
          run(
            "UPDATE mission_orders SET status=? WHERE id=?",
            c.disputed ? "disputed" : "refunded",
            o.id,
          );
          run(
            "UPDATE enrollments SET status='withdrawn' WHERE order_id=?",
            o.id,
          );
          run(
            "UPDATE mission_wallet_entries SET remaining=0 WHERE ref IN (SELECT 'reward:'||id FROM enrollments WHERE order_id=?)",
            o.id,
          );
        });
        continue;
      }
      commit(() => fulfill(o, x.customer_details?.email || null, pi.id));
    }
  });
}
export async function checkoutMission(
  user: string,
  input: {
    missionSlug: string;
    useWalletCredit: boolean;
    waiverAccepted: boolean;
    waiverTextVersion: string;
  },
) {
  if (!missionsEnabled())
    fail("MISSIONS_DISABLED", "Mission purchases are not enabled.", 503);
  if (!missionDemo())
    fail(
      "LAUNCH_SETUP",
      "Live checkout needs Stripe Tax, email delivery and reviewed terms. This build supports sandbox demonstrations.",
      503,
    );
  if (input.waiverTextVersion !== MONETIZATION.waiverTextVersion)
    fail("TERMS_CHANGED", "Reload the current Mission terms.", 409);
  const m = offer(input.missionSlug);
  await syncMissionOrders(user);
  return lock(user, async (commit) => {
    if (hasMissionAccess(user, m.slug)) return { completed: true };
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
    let o = get<Order>(
      "SELECT * FROM mission_orders WHERE user_id=? AND status='pending' ORDER BY created DESC LIMIT 1",
      user,
    );
    if (
      o &&
      (o.slug !== m.slug ||
        !!o.waiver_at !== input.waiverAccepted ||
        !!o.applied !==
          (input.useWalletCredit && missionWallet(user).amountMinor > 0))
    )
      fail(
        "CHECKOUT_PENDING",
        "Finish or cancel the open payment before changing its terms.",
        409,
      );
    if (!o) {
      const id = randomUUID();
      commit(() => {
        const applied = input.useWalletCredit
          ? Math.min(m.amount, missionWallet(user).available)
          : 0;
        run(
          "INSERT INTO mission_orders(id,user_id,slug,amount,currency,applied,expires,waiver_at,waiver_text,waiver_version,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
          id,
          user,
          m.slug,
          m.amount,
          m.currency,
          applied,
          now() + 3600,
          input.waiverAccepted ? now() : null,
          input.waiverAccepted ? MONETIZATION.waiverText : null,
          MONETIZATION.waiverTextVersion,
          now(),
        );
        let needed = applied;
        for (const e of all<{ id: string; remaining: number; held: number }>(
          "SELECT e.id,e.remaining,COALESCE((SELECT SUM(a.amount) FROM mission_wallet_allocations a JOIN mission_orders o ON o.id=a.order_id WHERE a.entry_id=e.id AND o.status='pending'),0) held FROM mission_wallet_entries e WHERE e.user_id=? AND e.amount>0 AND (e.expires IS NULL OR e.expires>?) ORDER BY e.expires",
          user,
          now(),
        )) {
          const n = Math.min(needed, e.remaining - e.held);
          if (n > 0) {
            run(
              "INSERT INTO mission_wallet_allocations VALUES(?,?,?)",
              id,
              e.id,
              n,
            );
            needed -= n;
          }
        }
        if (needed)
          fail("WALLET_REVIEW", "Credit is reserved by another payment.", 409);
      });
      o = get<Order>("SELECT * FROM mission_orders WHERE id=?", id)!;
    }
    if (o.applied === o.amount) {
      commit(() => fulfill(o!, null, null));
      return { completed: true, orderId: o.id };
    }
    if (o.session_id && o.url) return { url: o.url, orderId: o.id };
    let coupon: string | undefined;
    if (o.applied)
      coupon = (
        await s.coupons.create(
          {
            amount_off: o.applied,
            currency: o.currency,
            duration: "once",
            max_redemptions: 1,
            metadata: { orderId: o.id },
          },
          { idempotencyKey: `order:${o.id}:coupon` },
        )
      ).id;
    const x = await s.checkout.sessions.create(
      {
        mode: "payment",
        customer,
        client_reference_id: user,
        metadata: { userId: user, orderId: o.id },
        payment_intent_data: { metadata: { userId: user, orderId: o.id } },
        /* shortcut: sandbox only until merchant Tax settings and confirmation email are configured. */ automatic_tax:
          { enabled: false },
        adaptive_pricing: { enabled: false },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: o.currency,
              unit_amount: o.amount,
              tax_behavior: "inclusive",
              product_data: {
                name: `PlayTalk · ${m.title}`,
                description: `${m.days} days. One-time payment. ${m.reward ? money(m.reward) + " internal completion credit. " : ""}No official certificate or guarantee. Sandbox demo; no real charge.`,
              },
            },
          },
        ],
        ...(coupon ? { discounts: [{ coupon }] } : {}),
        success_url: `${appUrl()}/missions/${m.slug}/welcome`,
        cancel_url: `${appUrl()}/missions/${m.slug}?cancelled=1`,
        expires_at: o.expires,
      },
      { idempotencyKey: `order:${o.id}:checkout` },
    );
    commit(() =>
      run(
        "UPDATE mission_orders SET session_id=?,url=? WHERE id=?",
        x.id,
        x.url,
        o!.id,
      ),
    );
    return { url: x.url, orderId: o.id };
  });
}
export async function cancelMissionCheckout(user: string, orderId: string) {
  return lock(user, async (commit) => {
    const o =
      get<Order>(
        "SELECT * FROM mission_orders WHERE id=? AND user_id=?",
        orderId,
        user,
      ) || fail("NOT_FOUND", "Order not found.", 404);
    if (o.status !== "pending")
      fail("PAYMENT_STATE", "This order is already settled.", 409);
    if (o.session_id) {
      const s = stripe(),
        x = await s.checkout.sessions.retrieve(o.session_id);
      if (x.status === "complete")
        fail(
          "PAYMENT_PENDING",
          "Payment completed; refresh to confirm it.",
          409,
        );
      if (x.status === "open")
        await s.checkout.sessions.expire(
          x.id,
          {},
          { idempotencyKey: `order:${o.id}:expire` },
        );
    }
    commit(() =>
      run("UPDATE mission_orders SET status='expired' WHERE id=?", o.id),
    );
    return { cancelled: true };
  });
}
export async function withdrawMission(user: string, orderId: string) {
  await syncMissionOrders(user);
  return lock(user, async (commit) => {
    const o =
      get<Order>(
        "SELECT * FROM mission_orders WHERE id=? AND user_id=?",
        orderId,
        user,
      ) || fail("NOT_FOUND", "Order not found.", 404);
    if (o.status === "withdrawn") return { withdrawn: true };
    if (
      !["paid", "withdrawal_pending"].includes(o.status) ||
      o.waiver_at ||
      !o.paid_at ||
      now() > o.paid_at + MONETIZATION.withdrawalDays * 86400
    )
      fail(
        "WITHDRAWAL_UNAVAILABLE",
        "This order is outside the unwaived withdrawal window.",
        409,
      );
    commit(() =>
      run(
        "UPDATE mission_orders SET status='withdrawal_pending' WHERE id=?",
        o.id,
      ),
    );
    if (o.payment_intent)
      await stripe().refunds.create(
        { payment_intent: o.payment_intent },
        { idempotencyKey: `order:${o.id}:withdraw` },
      );
    commit(() => {
      run("UPDATE mission_orders SET status='withdrawn' WHERE id=?", o.id);
      run("UPDATE enrollments SET status='withdrawn' WHERE order_id=?", o.id);
      for (const a of all<{ entry_id: string; amount: number }>(
        "SELECT * FROM mission_wallet_allocations WHERE order_id=?",
        o.id,
      ))
        run(
          "UPDATE mission_wallet_entries SET remaining=remaining+? WHERE id=?",
          a.amount,
          a.entry_id,
        );
      if (o.applied)
        run(
          "INSERT OR IGNORE INTO mission_wallet_entries VALUES(?,?,?,0,?,'withdrawal_restore',?,NULL,?)",
          randomUUID(),
          user,
          o.applied,
          o.currency,
          `withdraw:${o.id}`,
          now(),
        );
    });
    return { withdrawn: true };
  });
}
export function missionReceipts(user: string) {
  return all<{
    id: string;
    status: string;
    waiver_at: number | null;
    paid_at: number | null;
    receipt: string | null;
  }>(
    "SELECT o.id,o.status,o.waiver_at,o.paid_at,c.receipt FROM mission_orders o LEFT JOIN mission_confirmations c ON c.order_id=o.id WHERE o.user_id=? ORDER BY o.created DESC",
    user,
  ).map((o) => ({
    ...o,
    receipt: o.receipt ? JSON.parse(o.receipt) : null,
    canWithdraw:
      ["paid", "withdrawal_pending"].includes(o.status) &&
      !o.waiver_at &&
      !!o.paid_at &&
      now() <= o.paid_at + MONETIZATION.withdrawalDays * 86400,
  }));
}
