import { randomBytes, randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { all, get, run, now } from "./db";
import { appUrl, lock, stripe } from "./billing";
import { fail } from "./game";
import { missions } from "../goals";
import { chapters, stories } from "../../content/catalog";
import { languages, type Locale } from "../locales";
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
  locale: Locale;
  tier: "sprint" | "core" | "certification" | "extension";
};
export type Order = {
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
  customer: string | null;
  kind: "self" | "gift";
  recipient_email: string | null;
  message: string | null;
  reference: string | null;
  receipt_json: string | null;
  promotion_id: string | null;
  refund_status: string | null;
  refund_id: string | null;
  pricing_version: number;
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
type Reward = {
  id: string;
  enrollment_id: string;
  user_id: string;
  customer: string | null;
  code: string;
  promotion_id: string | null;
  status: string;
  expires: number;
  used_order: string | null;
  created: number;
};
export type StripePanel = {
  amount: number;
  currency: string;
  method: string;
  tax: number;
  taxCurrency?: string;
  promotion: string | null;
  receiptUrl: string | null;
  reference: string;
  refundStatus: string | null;
};
const code = (prefix: string) =>
  `${prefix}-${randomBytes(12).toString("hex").toUpperCase()}`;
export const money = (amount: number, currency = "eur") =>
  new Intl.NumberFormat("en", { style: "currency", currency }).format(
    amount / 100,
  );
const countries: Record<
  Locale,
  { country: string; countryCode: string; slug: string }
> = {
  "fr-FR": { country: "France", countryCode: "FR", slug: "france" },
  "es-ES": { country: "Spain", countryCode: "ES", slug: "spain" },
  "de-DE": { country: "Germany", countryCode: "DE", slug: "germany" },
  "ja-JP": { country: "Japan", countryCode: "JP", slug: "japan" },
};
function describe(m: Offer) {
  const source = (JSON.parse(m.checkpoints) as string[]).some((id) =>
    id.startsWith("story:"),
  )
    ? ("story" as const)
    : ("goal" as const);
  return {
    ...m,
    country: countries[m.locale].country,
    countryCode: countries[m.locale].countryCode,
    language: languages[m.locale].name,
    source,
    topics:
      source === "story"
        ? ["airport", "cafe", "festival", "directions"]
        : m.goal === "exam"
          ? [
              "exam",
              "exam-reading",
              "exam-listening",
              "exam-writing",
              "exam-speaking",
            ]
          : ["airport", "customs", "directions", "hotel", "cafe"],
    summary:
      source === "story"
        ? `${m.tier === "core" ? "18 story chapters across six adventures" : "Three opening story chapters"}, a guided plan and ${languages[m.locale].name} AI role-play. The stories themselves remain free.`
        : m.goal === "exam"
          ? "Eight original DELF A1 starter tasks across reading, listening, writing and speaking. Not an official certificate."
          : "Six arrival checkpoints, from your first hello to a local conversation.",
  };
}
export function missionCatalog() {
  const seed = (
    slug: string,
    title: string,
    goal: string,
    amount: number,
    days: number,
    checkpoints: string[],
    locale: Locale | "en-GB",
    tier: Offer["tier"],
    active = 1,
  ) =>
    run(
      "INSERT OR IGNORE INTO mission_offers(slug,title,goal,amount,currency,days,reward,checkpoints,active,locale,tier) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
      slug,
      title,
      goal,
      amount,
      "eur",
      days,
      0,
      JSON.stringify(checkpoints),
      active,
      locale,
      tier,
    );
  seed(
    "france-arrival-sprint",
    "France Arrival Sprint",
    "travel",
    1900,
    21,
    missions.filter((m) => m.pack === "france-travel-v1").map((m) => m.id),
    "fr-FR",
    "sprint",
  );
  seed(
    "delf-a1-starter",
    "DELF A1 Starter Sprint",
    "exam",
    1900,
    21,
    missions.filter((m) => m.pack === "delf-a1-v1").map((m) => m.id),
    "fr-FR",
    "sprint",
  );
  for (const locale of ["fr-FR", "es-ES", "de-DE", "ja-JP"] as const) {
    const place = countries[locale];
    const editions = chapters.filter((c) => c.locale === locale);
    if (locale !== "fr-FR")
      seed(
        locale === "ja-JP" ? "japan-in-21-days" : `${place.slug}-story-sprint`,
        `${place.country} Story Sprint`,
        "travel",
        locale === "ja-JP" ? 2900 : 1900,
        21,
        editions
          .filter((c) => c.number === 1)
          .slice(0, 3)
          .map((c) => `story:${c.id}`),
        locale,
        "sprint",
      );
    seed(
      `${place.slug}-story-core`,
      `${place.country} Story Core`,
      "travel",
      5900,
      56,
      editions.map((c) => `story:${c.id}`),
      locale,
      "core",
    );
  }
  for (const [slug, title, amount, days, locale, tier] of [
    [
      "permiso-vtc-madrid",
      "Madrid VTC exam preparation",
      7900,
      56,
      "es-ES",
      "certification",
    ],
    [
      "primeros-30-dias-volante",
      "First 30 days driving",
      3900,
      30,
      "es-ES",
      "core",
    ],
    ["ielts-band-7", "IELTS Band 7", 14900, 84, "en-GB", "certification"],
    ["dele-b2", "DELE B2", 14900, 84, "es-ES", "certification"],
    [
      "pflege-b2-station-ready",
      "Pflege B2 Station Ready",
      24900,
      84,
      "de-DE",
      "certification",
    ],
    [
      "hotel-front-desk-english",
      "Hotel Front Desk English",
      7900,
      56,
      "en-GB",
      "core",
    ],
    ["extension-30", "30-day extension", 1900, 30, "fr-FR", "extension"],
  ] as const)
    seed(slug, title, "travel", amount, days, [], locale, tier, 0);
  return all<Offer>("SELECT * FROM mission_offers WHERE active=1").map(
    describe,
  );
}
function checkpointComplete(user: string, id: string, orderId?: string) {
  const story = id.startsWith("story:"),
    item = story ? id.slice(6) : id;
  const table = story ? "completions" : "goal_progress",
    key = story ? "edition" : "mission",
    completed = story ? "" : " AND completed IS NOT NULL";
  if (
    get(
      `SELECT 1 FROM ${table} WHERE user_id=? AND ${key}=?${completed}`,
      user,
      item,
    )
  )
    return true;
  return (
    !!orderId &&
    !!get(
      `SELECT 1 FROM ${table} p WHERE p.${key}=?${completed} AND (EXISTS(SELECT 1 FROM mission_access a WHERE a.order_id=? AND a.user_id=p.user_id) OR EXISTS(SELECT 1 FROM enrollments e WHERE e.order_id=? AND e.user_id=p.user_id))`,
      item,
      orderId,
      orderId,
    )
  );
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
    `SELECT 1 FROM enrollments e JOIN mission_orders o ON o.id=e.order_id WHERE (e.user_id=? OR EXISTS(SELECT 1 FROM mission_access a WHERE a.order_id=e.order_id AND a.user_id=?)) AND e.status IN ('active','completed') AND o.status='paid' AND e.starts<=? ${slug ? "AND e.slug=?" : ""}`,
    user,
    user,
    now(),
    ...(slug ? [slug] : []),
  );
}
function ownedOrders(user: string) {
  return all<Order>(
    "SELECT * FROM mission_orders o WHERE o.user_id=? OR EXISTS(SELECT 1 FROM mission_access a WHERE a.order_id=o.id AND a.user_id=?) OR EXISTS(SELECT 1 FROM mission_gift_viewers v WHERE v.order_id=o.id AND v.user_id=?) ORDER BY o.created DESC LIMIT 100",
    user,
    user,
    user,
  );
}
function rewards(user: string) {
  return all<Reward>(
    `SELECT DISTINCT r.* FROM mission_rewards r JOIN enrollments e ON e.id=r.enrollment_id WHERE r.user_id=? OR EXISTS(SELECT 1 FROM mission_access a WHERE a.order_id=e.order_id AND a.user_id=?) ORDER BY r.created DESC`,
    user,
    user,
  ).map((r) => ({
    id: r.id,
    code: r.promotion_id ? r.code : null,
    percent: 25 as const,
    expires: r.expires,
    used: r.status === "used" || !!r.used_order,
    status: r.status,
  }));
}
function view(o: Order, user: string) {
  const gift =
    o.kind === "gift" &&
    (o.user_id === user ||
      !!get(
        "SELECT 1 FROM mission_gift_viewers WHERE user_id=? AND order_id=?",
        user,
        o.id,
      ))
      ? get<{ code: string; redeemed_by: string | null }>(
          "SELECT * FROM mission_gifts WHERE order_id=?",
          o.id,
        )
      : undefined;
  const giftConsent =
    o.kind === "gift"
      ? get<{
          redeemed_by: string | null;
          waiver_at: number | null;
          waiver_text: string | null;
        }>(
          "SELECT redeemed_by,waiver_at,waiver_text FROM mission_gifts WHERE order_id=?",
          o.id,
        )
      : undefined;
  const receiptWaiver =
    giftConsent?.redeemed_by === user ? giftConsent.waiver_text : o.waiver_text;
  const receiptWaiverAt =
    giftConsent?.redeemed_by === user ? giftConsent.waiver_at : o.waiver_at;
  return {
    id: o.id,
    slug: o.slug,
    status:
      o.status === "withdrawn" && o.refund_status === "succeeded"
        ? "refunded"
        : o.status,
    kind: o.kind,
    waiver_at: o.waiver_at,
    paid_at: o.paid_at,
    canWithdraw:
      (o.user_id === user ||
        (!!get(
          "SELECT 1 FROM mission_access WHERE user_id=? AND order_id=?",
          user,
          o.id,
        ) &&
          o.kind === "self") ||
        !!get(
          "SELECT 1 FROM mission_gift_viewers WHERE user_id=? AND order_id=?",
          user,
          o.id,
        )) &&
      !get(
        "SELECT 1 FROM mission_gifts WHERE order_id=? AND waiver_at IS NOT NULL",
        o.id,
      ) &&
      ["paid", "withdrawal_pending"].includes(o.status) &&
      !o.waiver_at &&
      !!o.paid_at &&
      now() <= o.paid_at + 14 * 86400,
    receipt: o.paid_at
      ? {
          mission: offer(o.slug).title,
          waiver: receiptWaiver,
          waiverAt: receiptWaiverAt,
          guarantee: "No official certificate or exam guarantee.",
          reward: "Finish a Mission → 25% off your next one, issued by Stripe.",
        }
      : null,
    stripe: o.receipt_json
      ? ({
          ...JSON.parse(o.receipt_json),
          refundStatus: o.refund_status,
        } as StripePanel)
      : null,
    gift: gift
      ? {
          code: gift.code,
          link: `${appUrl()}/redeem?code=${gift.code}`,
          redeemed: !!gift.redeemed_by,
        }
      : null,
  };
}
export function missionReceipts(user: string) {
  return {
    orders: ownedOrders(user).map((o) => view(o, user)),
    rewards: rewards(user),
  };
}
export function missionState(user: string, slug: string) {
  const m = offer(slug);
  const enrollment =
    get<Enrollment>(
      `SELECT e.* FROM enrollments e WHERE e.slug=? AND (e.user_id=? OR EXISTS(SELECT 1 FROM mission_access a WHERE a.order_id=e.order_id AND a.user_id=?)) ORDER BY e.starts DESC LIMIT 1`,
      slug,
      user,
      user,
    ) || null;
  const ids = JSON.parse(m.checkpoints) as string[];
  const plan = ids.map((id) => {
    const c = id.startsWith("story:")
      ? chapters.find((c) => c.id === id.slice(6))
      : undefined;
    const lesson = missions.find((m) => m.id === id);
    return {
      id,
      title: c
        ? `${stories.find((s) => s.id === c.storyId)?.title} · ${c.title}`
        : lesson?.title || id,
      skill: c ? "Story role-play" : lesson?.skill || "Practice",
      href: c ? `/stories?edition=${encodeURIComponent(c.id)}` : "/journey",
      completed: checkpointComplete(user, id, enrollment?.order_id),
    };
  });
  return {
    mission: m,
    plan,
    checkpoints: JSON.parse(m.checkpoints) as string[],
    completedCheckpoints: plan.filter((p) => p.completed).length,
    enrollment,
    orders: ownedOrders(user)
      .filter((o) => o.slug === slug)
      .map((o) => view(o, user)),
    rewards: rewards(user),
    access: hasMissionAccess(user, slug),
    enabled: missionsEnabled(),
    demo: missionDemo(),
    waiver: {
      text: MONETIZATION.waiverText,
      version: MONETIZATION.waiverTextVersion,
    },
  };
}
export function pricingPreview(country: string) {
  return {
    country,
    currency: "eur",
    missions: missionCatalog().map((m) => ({
      slug: m.slug,
      amountMinor: m.amount,
      currency: m.currency,
      display: money(m.amount),
    })),
    note: "Prices are in EUR. Stripe Checkout offers eligible local currencies and payment methods; Stripe determines the exchange rate.",
  };
}
function attachCustomer(user: string, customer: string, email: string | null) {
  run(
    "INSERT INTO mission_customers VALUES(?,?,?) ON CONFLICT(user_id,customer) DO UPDATE SET email=COALESCE(excluded.email,mission_customers.email)",
    user,
    customer,
    email,
  );
  run(
    "UPDATE users SET customer=? WHERE id=? AND customer IS NULL AND NOT EXISTS(SELECT 1 FROM users WHERE customer=?)",
    customer,
    user,
    customer,
  );
}
function grant(o: Order, user: string, waiverAt: number | null) {
  const start = waiverAt ? now() : (o.paid_at || now()) + 14 * 86400;
  run(
    "INSERT OR IGNORE INTO enrollments(id,user_id,slug,order_id,starts,deadline) VALUES(?,?,?,?,?,0)",
    randomUUID(),
    user,
    o.slug,
    o.id,
    start,
  );
  run("INSERT OR IGNORE INTO mission_access VALUES(?,?)", user, o.id);
}
export function markCheckpointComplete(user: string) {
  for (const e of all<Enrollment>(
    `SELECT e.* FROM enrollments e JOIN mission_orders o ON o.id=e.order_id WHERE o.status='paid' AND e.status IN ('active','completed') AND e.starts<=? AND (e.user_id=? OR EXISTS(SELECT 1 FROM mission_access a WHERE a.user_id=? AND a.order_id=e.order_id))`,
    now(),
    user,
    user,
  )) {
    const ids = JSON.parse(offer(e.slug).checkpoints) as string[];
    if (!ids.every((id) => checkpointComplete(user, id, e.order_id))) continue;
    run(
      "UPDATE enrollments SET status='completed',completed=COALESCE(completed,?) WHERE id=?",
      now(),
      e.id,
    );
    run(
      "INSERT OR IGNORE INTO mission_rewards(id,enrollment_id,user_id,code,expires,created) VALUES(?,?,?,?,?,?)",
      randomUUID(),
      e.id,
      e.user_id,
      code("FINISH"),
      now() + 180 * 86400,
      now(),
    );
  }
}
export async function issueMissionRewards(user: string) {
  const pending = all<Reward>(
    `SELECT r.* FROM mission_rewards r JOIN enrollments e ON e.id=r.enrollment_id WHERE r.status='pending' AND (r.user_id=? OR EXISTS(SELECT 1 FROM mission_access a WHERE a.order_id=e.order_id AND a.user_id=?))`,
    user,
    user,
  );
  for (const r of pending) {
    await lock(r.user_id, async (commit) => {
      const fresh = get<Reward>(
        "SELECT * FROM mission_rewards WHERE id=?",
        r.id,
      )!;
      if (fresh.status !== "pending") return;
      const s = stripe();
      let customer =
        r.customer ||
        get<{ customer: string | null }>(
          "SELECT customer FROM users WHERE id=?",
          r.user_id,
        )?.customer;
      if (!customer) {
        customer = (
          await s.customers.create(
            { metadata: { userId: r.user_id } },
            { idempotencyKey: `reward:${r.id}:customer` },
          )
        ).id;
        commit(() => attachCustomer(r.user_id, customer!, null));
      }
      try {
        await s.coupons.create(
          {
            id: "PLAYTALK_FINISHER_25",
            percent_off: 25,
            duration: "once",
            name: "PlayTalk Mission finisher",
          },
          { idempotencyKey: "playtalk:finisher25:coupon:v1" },
        );
      } catch (e) {
        const existing = await s.coupons.retrieve("PLAYTALK_FINISHER_25");
        if (
          existing.deleted ||
          existing.percent_off !== 25 ||
          existing.duration !== "once"
        )
          throw e;
      }
      const p = await s.promotionCodes.create(
        {
          promotion: { type: "coupon", coupon: "PLAYTALK_FINISHER_25" },
          customer,
          code: r.code,
          max_redemptions: 1,
          expires_at: r.expires,
          metadata: { rewardId: r.id, userId: r.user_id },
        },
        { idempotencyKey: `reward:${r.id}:promotion` },
      );
      commit(() => {
        run(
          "UPDATE mission_rewards SET customer=?,promotion_id=?,status='available' WHERE id=?",
          customer!,
          p.id,
          r.id,
        );
        run(
          "UPDATE enrollments SET reward_issued=1 WHERE id=?",
          r.enrollment_id,
        );
      });
    });
  }
}
function idOf(v: string | { id: string } | null | undefined) {
  return typeof v === "string" ? v : v?.id || null;
}
async function verify(o: Order) {
  const s = stripe(),
    x = await s.checkout.sessions.retrieve(o.session_id!, {
      expand: ["payment_intent.latest_charge", "discounts.promotion_code"],
    });
  const customer = idOf(x.customer);
  if (
    x.livemode ||
    x.mode !== "payment" ||
    x.client_reference_id !== o.user_id ||
    x.metadata?.orderId !== o.id ||
    x.metadata?.userId !== o.user_id ||
    (o.customer && customer && customer !== o.customer)
  )
    fail("PAYMENT_REVIEW", "Payment ownership needs review.", 409);
  if (x.status === "expired") return { status: "cancelled" as const, customer };
  if (x.status !== "complete" || x.payment_status !== "paid")
    return { status: "pending" as const, customer };
  if (!customer) fail("PAYMENT_REVIEW", "Paid customer is missing.", 409);
  const pi = x.payment_intent as Stripe.PaymentIntent,
    c = pi?.latest_charge as Stripe.Charge,
    items = await s.checkout.sessions.listLineItems(x.id, { limit: 2 }),
    discount = x.total_details?.amount_discount || 0;
  if (
    x.currency !== o.currency ||
    x.amount_subtotal !== o.amount ||
    x.amount_total !== o.amount - discount ||
    items.has_more ||
    items.data.length !== 1 ||
    items.data[0].quantity !== 1 ||
    items.data[0].price?.unit_amount !== o.amount ||
    !Number.isSafeInteger(discount) ||
    discount < 0 ||
    discount > o.amount ||
    pi?.status !== "succeeded" ||
    pi.livemode ||
    pi.currency !== x.currency ||
    idOf(pi.customer) !== customer ||
    pi.amount_received !== x.amount_total ||
    !c?.paid ||
    !c.captured ||
    c.livemode ||
    c.amount !== x.amount_total ||
    c.currency !== x.currency ||
    idOf(c.customer) !== customer ||
    c.payment_intent !== pi.id
  )
    fail("PAYMENT_REVIEW", "Payment amount needs review.", 409);
  const refunds = await s.refunds.list({ charge: c.id, limit: 100 });
  if (refunds.has_more)
    fail("PAYMENT_REVIEW", "Refund history needs review.", 409);
  const returned = refunds.data
    .filter((r) =>
      ["succeeded", "pending", "requires_action"].includes(r.status || ""),
    )
    .reduce((n, r) => n + r.amount, 0);
  if (returned > c.amount)
    fail("PAYMENT_REVIEW", "Refund amount needs review.", 409);
  const promo = x.discounts?.map((d) => d.promotion_code).find(Boolean),
    promotion = typeof promo === "object" && promo ? promo.code : null;
  const presentment = x.presentment_details || pi.presentment_details;
  const panel: StripePanel = {
    amount: presentment?.presentment_amount ?? c.amount,
    currency: presentment?.presentment_currency ?? c.currency,
    method: c.payment_method_details?.type || "unknown",
    tax: x.total_details?.amount_tax || 0,
    taxCurrency: x.currency || o.currency,
    promotion,
    receiptUrl: c.receipt_url || null,
    reference: x.id.slice(-8),
    refundStatus: refunds.data[0]?.status || null,
  };
  return {
    status: c.disputed
      ? ("disputed" as const)
      : returned >= c.amount
        ? ("refunded" as const)
        : returned
          ? ("partially_refunded" as const)
          : ("paid" as const),
    customer,
    email: x.customer_details?.email?.trim().toLowerCase() || null,
    pi: pi.id,
    panel,
    discount,
    session: x,
    charge: c,
  };
}
function fulfill(o: Order, result: Awaited<ReturnType<typeof verify>>) {
  if (!result.panel || !result.pi || !result.customer) return;
  attachCustomer(o.user_id, result.customer, result.email || null);
  run(
    "UPDATE mission_orders SET status=?,customer=?,email=?,payment_intent=?,paid_at=COALESCE(paid_at,?),reference=?,receipt_json=?,refund_status=? WHERE id=?",
    result.status,
    result.customer,
    result.email || null,
    result.pi,
    now(),
    result.panel.reference,
    JSON.stringify(result.panel),
    result.panel.refundStatus,
    o.id,
  );
  if (result.status !== "paid") {
    run("UPDATE enrollments SET status='withdrawn' WHERE order_id=?", o.id);
    return;
  }
  if (o.promotion_id)
    run(
      "UPDATE mission_rewards SET status='used',used_order=? WHERE promotion_id=?",
      o.id,
      o.promotion_id,
    );
  run(
    "UPDATE enrollments SET status=CASE WHEN completed IS NULL THEN 'active' ELSE 'completed' END WHERE order_id=? AND status='withdrawn'",
    o.id,
  );
  const paid = { ...o, paid_at: o.paid_at || now() };
  if (o.kind === "gift")
    run(
      "INSERT OR IGNORE INTO mission_gifts(order_id,code) VALUES(?,?)",
      o.id,
      code("GIFT"),
    );
  else grant(paid, o.user_id, o.waiver_at);
  markCheckpointComplete(o.user_id);
}
export async function syncMissionOrders(user: string) {
  const list = ownedOrders(user).filter(
    (o) =>
      o.session_id &&
      [
        "pending",
        "paid",
        "partially_refunded",
        "refunded",
        "withdrawn",
        "disputed",
        "withdrawal_pending",
      ].includes(o.status),
  );
  for (const owner of new Set(list.map((o) => o.user_id)))
    await lock(owner, async (commit) => {
      for (const o of list.filter((o) => o.user_id === owner)) {
        if (o.status === "withdrawal_pending") continue;
        if (o.status === "withdrawn" && o.refund_id) {
          if (o.refund_status === "succeeded") continue;
          const refund = await stripe().refunds.retrieve(o.refund_id);
          if (
            refund.id !== o.refund_id ||
            (refund.payment_intent &&
              idOf(refund.payment_intent) !== o.payment_intent)
          )
            fail("PAYMENT_REVIEW", "Refund ownership needs review.", 409);
          commit(() => {
            run(
              "UPDATE mission_orders SET refund_status=? WHERE id=?",
              refund.status || "pending",
              o.id,
            );
            if (refund.status === "failed" || refund.status === "canceled") {
              run("UPDATE mission_orders SET status='paid' WHERE id=?", o.id);
              run(
                "UPDATE enrollments SET status=CASE WHEN completed IS NULL THEN 'active' ELSE 'completed' END WHERE order_id=?",
                o.id,
              );
            }
          });
          continue;
        }
        const result = await verify(o);
        if (result.status === "cancelled")
          commit(() =>
            run(
              "UPDATE mission_orders SET status='cancelled' WHERE id=? AND status='pending'",
              o.id,
            ),
          );
        else if (result.status !== "pending") commit(() => fulfill(o, result));
      }
    });
  await issueMissionRewards(user);
}
export async function checkoutMission(
  user: string,
  input: {
    missionSlug: string;
    waiverAccepted: boolean;
    waiverTextVersion: string;
    recipientEmail?: string;
    message?: string;
    useWalletCredit?: boolean;
  },
) {
  if (!missionsEnabled() || !missionDemo())
    fail(
      "MISSIONS_DISABLED",
      "Stripe sandbox Mission purchases are not enabled.",
      503,
    );
  if (input.waiverTextVersion !== MONETIZATION.waiverTextVersion)
    fail("TERMS_CHANGED", "Reload the current terms.", 409);
  const m = offer(input.missionSlug),
    kind = input.recipientEmail ? "gift" : "self";
  await syncMissionOrders(user);
  return lock(user, async (commit) => {
    if (kind === "self" && hasMissionAccess(user, m.slug))
      return { completed: true };
    const s = stripe();
    let o = get<Order>(
      "SELECT * FROM mission_orders WHERE user_id=? AND status='pending' ORDER BY created DESC LIMIT 1",
      user,
    );
    if (
      o &&
      (o.slug !== m.slug ||
        o.kind !== kind ||
        o.recipient_email !== (input.recipientEmail?.toLowerCase() || null) ||
        (kind === "self" && !!o.waiver_at !== input.waiverAccepted))
    )
      fail(
        "CHECKOUT_PENDING",
        "Finish or cancel your open checkout before changing its terms.",
        409,
      );
    if (!o) {
      const r = get<Reward>(
        `SELECT r.* FROM mission_rewards r JOIN mission_customers mc ON mc.customer=r.customer WHERE mc.user_id=? AND r.status='available' AND r.expires>? AND r.promotion_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM mission_orders o WHERE o.promotion_id=r.promotion_id AND o.status='pending') ORDER BY r.created LIMIT 1`,
        user,
        now(),
      );
      let usable = r;
      if (r) {
        const remote = await s.promotionCodes.retrieve(r.promotion_id!);
        if (!remote.active || remote.times_redeemed > 0) {
          commit(() =>
            run("UPDATE mission_rewards SET status='used' WHERE id=?", r.id),
          );
          usable = undefined;
        }
      }
      const customer =
          usable?.customer ||
          get<{ customer: string }>(
            "SELECT customer FROM mission_customers WHERE user_id=? ORDER BY rowid DESC LIMIT 1",
            user,
          )?.customer ||
          get<{ customer: string | null }>(
            "SELECT customer FROM users WHERE id=?",
            user,
          )?.customer ||
          null,
        id = randomUUID();
      commit(() => {
        if (
          usable?.promotion_id &&
          get(
            "SELECT 1 FROM mission_orders WHERE promotion_id=? AND status='pending'",
            usable.promotion_id,
          )
        )
          fail(
            "CHECKOUT_PENDING",
            "Your reward is reserved by another checkout.",
            409,
          );
        return run(
          "INSERT INTO mission_orders(id,user_id,slug,amount,currency,expires,waiver_at,waiver_text,waiver_version,created,customer,kind,recipient_email,message,promotion_id,pricing_version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,2)",
          id,
          user,
          m.slug,
          m.amount,
          m.currency,
          now() + 3600,
          kind === "self" && input.waiverAccepted ? now() : null,
          kind === "self" && input.waiverAccepted
            ? MONETIZATION.waiverText
            : null,
          MONETIZATION.waiverTextVersion,
          now(),
          customer,
          kind,
          input.recipientEmail?.toLowerCase() || null,
          input.message || null,
          usable?.promotion_id || null,
        );
      });
      o = get<Order>("SELECT * FROM mission_orders WHERE id=?", id)!;
    }
    if (o.expires <= now() + 1860 && !o.session_id)
      fail(
        "CHECKOUT_PENDING",
        "Cancel this expired payment attempt and start again.",
        409,
      );
    if (o.session_id && o.url) return { url: o.url, orderId: o.id };
    const metadata = {
      userId: user,
      orderId: o.id,
      kind,
      missionSlug: m.slug,
      ...(o.recipient_email ? { recipientEmail: o.recipient_email } : {}),
    };
    const x = await s.checkout.sessions.create(
      {
        mode: "payment",
        ...(o.customer
          ? {
              customer: o.customer,
              customer_update: { address: "auto" as const },
            }
          : { customer_creation: "always" as const }),
        client_reference_id: user,
        metadata,
        payment_intent_data: { metadata },
        adaptive_pricing: { enabled: true },
        automatic_tax: { enabled: process.env.STRIPE_TAX_ENABLED === "true" },
        billing_address_collection: "auto",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: m.currency,
              unit_amount: m.amount,
              tax_behavior: "inclusive",
              product_data: {
                name: `PlayTalk · ${m.title}${kind === "gift" ? " · Gift" : ""}`,
                description:
                  "Yours forever. AI practice included with daily fair-use limits. No subscription. No official exam guarantee.",
              },
            },
          },
        ],
        ...(o.promotion_id
          ? { discounts: [{ promotion_code: o.promotion_id }] }
          : { allow_promotion_codes: true }),
        success_url: `${appUrl()}/missions/${m.slug}/welcome?order=${o.id}`,
        cancel_url: `${appUrl()}/missions/${m.slug}?cancelled=1`,
        expires_at: o.expires,
      },
      { idempotencyKey: `order:${o.id}:checkout:v2` },
    );
    commit(() => {
      run(
        "UPDATE mission_orders SET session_id=?,url=?,customer=COALESCE(customer,?),reference=? WHERE id=?",
        x.id,
        x.url,
        idOf(x.customer),
        x.id.slice(-8),
        o!.id,
      );
      if (idOf(x.customer)) attachCustomer(user, idOf(x.customer)!, null);
    });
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
    if (o.status === "cancelled") return { cancelled: true };
    if (o.status !== "pending")
      fail("PAYMENT_STATE", "This order is already settled.", 409);
    if (o.session_id) {
      const s = stripe(),
        x = await s.checkout.sessions.retrieve(o.session_id);
      if (x.status === "complete")
        fail("PAYMENT_PENDING", "Payment completed; refresh its status.", 409);
      if (x.status === "open")
        await s.checkout.sessions.expire(
          x.id,
          {},
          { idempotencyKey: `order:${o.id}:expire` },
        );
    }
    commit(() =>
      run("UPDATE mission_orders SET status='cancelled' WHERE id=?", o.id),
    );
    return { cancelled: true };
  });
}
export async function restorePurchase(
  user: string,
  input: { email: string; reference: string },
) {
  const matches = all<Order>(
    "SELECT * FROM mission_orders WHERE reference=? AND lower(email)=? LIMIT 2",
    input.reference.trim(),
    input.email.trim().toLowerCase(),
  );
  if (matches.length !== 1)
    fail(
      "RESTORE_FAILED",
      "Email and order reference could not be verified.",
      404,
    );
  const o = matches[0];
  if (!o.session_id)
    fail("RESTORE_FAILED", "Purchase could not be verified.", 404);
  return lock(o.user_id, async (commit) => {
    const verified = await verify(o);
    if (
      verified.status !== "paid" ||
      !("email" in verified) ||
      verified.email !== input.email.trim().toLowerCase()
    )
      fail(
        "RESTORE_FAILED",
        "Purchase is not paid or email does not match.",
        404,
      );
    commit(() => {
      fulfill(o, verified);
      if (o.kind === "self") {
        run("INSERT OR IGNORE INTO mission_access VALUES(?,?)", user, o.id);
        attachCustomer(user, verified.customer, verified.email);
        run(
          `INSERT INTO goal_progress SELECT ?,mission,outcome,attempts,support,completed FROM goal_progress WHERE user_id=? ON CONFLICT(user_id,mission) DO UPDATE SET completed=COALESCE(goal_progress.completed,excluded.completed)`,
          user,
          o.user_id,
        );
      } else
        run(
          "INSERT OR IGNORE INTO mission_gift_viewers VALUES(?,?)",
          user,
          o.id,
        );
    });
    return { restored: true, missionSlug: o.slug };
  });
}
export async function redeemGift(
  user: string,
  input: { code: string; waiverAccepted: boolean; waiverTextVersion: string },
) {
  if (input.waiverTextVersion !== MONETIZATION.waiverTextVersion)
    fail("TERMS_CHANGED", "Reload the current terms.", 409);
  const g =
    get<{ order_id: string; redeemed_by: string | null }>(
      "SELECT * FROM mission_gifts WHERE code=?",
      input.code.trim().toUpperCase(),
    ) || fail("GIFT_INVALID", "Gift code was not found.", 404);
  const o = get<Order>("SELECT * FROM mission_orders WHERE id=?", g.order_id)!;
  await syncMissionOrders(o.user_id);
  return lock(o.user_id, async (commit) =>
    commit(() => {
      const gift = get<{ redeemed_by: string | null }>(
        "SELECT * FROM mission_gifts WHERE order_id=?",
        o.id,
      )!;
      if (gift.redeemed_by)
        fail("GIFT_USED", "This gift has already been redeemed.", 409);
      if (
        get<Order>("SELECT * FROM mission_orders WHERE id=?", o.id)!.status !==
        "paid"
      )
        fail("GIFT_UNPAID", "This gift is not available.", 409);
      if (!gift.redeemed_by) {
        run(
          "UPDATE mission_gifts SET redeemed_by=?,redeemed_at=?,waiver_at=?,waiver_text=? WHERE order_id=?",
          user,
          now(),
          input.waiverAccepted ? now() : null,
          input.waiverAccepted ? MONETIZATION.waiverText : null,
          o.id,
        );
        grant(
          { ...o, paid_at: now() },
          user,
          input.waiverAccepted ? now() : null,
        );
      }
      return { redeemed: true, missionSlug: o.slug };
    }),
  );
}
export async function withdrawMission(user: string, orderId: string) {
  await syncMissionOrders(user);
  return lock(user, async (commit) => {
    const o =
      get<Order>(
        "SELECT * FROM mission_orders o WHERE id=? AND (user_id=? OR (kind='self' AND EXISTS(SELECT 1 FROM mission_access a WHERE a.order_id=o.id AND a.user_id=?)) OR EXISTS(SELECT 1 FROM mission_gift_viewers v WHERE v.order_id=o.id AND v.user_id=?))",
        orderId,
        user,
        user,
        user,
      ) || fail("NOT_FOUND", "Order not found.", 404);
    if (o.status === "withdrawn")
      return { withdrawn: true, refundStatus: o.refund_status };
    const giftWaived = get(
      "SELECT 1 FROM mission_gifts WHERE order_id=? AND waiver_at IS NOT NULL",
      o.id,
    );
    if (
      !["paid", "withdrawal_pending"].includes(o.status) ||
      o.waiver_at ||
      giftWaived ||
      !o.paid_at ||
      now() > o.paid_at + 14 * 86400 ||
      !o.payment_intent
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
    const refund = await stripe().refunds.create(
      { payment_intent: o.payment_intent },
      { idempotencyKey: `order:${o.id}:withdraw` },
    );
    commit(() => {
      run(
        "UPDATE mission_orders SET status=?,refund_status=?,refund_id=? WHERE id=?",
        refund.status === "failed" || refund.status === "canceled"
          ? "paid"
          : "withdrawn",
        refund.status || "pending",
        refund.id,
        o.id,
      );
      if (!["failed", "canceled"].includes(refund.status || ""))
        run("UPDATE enrollments SET status='withdrawn' WHERE order_id=?", o.id);
    });
    return {
      withdrawn: !["failed", "canceled"].includes(refund.status || ""),
      refundStatus: refund.status,
    };
  });
}
