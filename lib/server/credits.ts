import { hasMissionAccess, missionCatalog } from "./missions";
import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { all, get, run, now } from "./db";
import { appUrl, lock, stripe } from "./billing";
import { requireAccount } from "./auth";
import { practicePacks, type PackId } from "../goals";
import { fail } from "./game";

export const creditPack = practicePacks["conversation-50"];
type Purchase = {
  pack: PackId;
  id: string;
  user_id: string;
  session_id: string | null;
  url: string | null;
  expires: number;
  status: string;
  credits: number;
  synced_at: number;
};
export function wallet(user: string, locale = "fr-FR", topic = "cafe") {
  if (!get("SELECT 1 FROM users WHERE id=?", user))
    fail("SESSION", "Open your journey first.", 401);
  run(
    "UPDATE conversation_turns SET status='failed',lease_token=NULL WHERE user_id=? AND status='pending' AND lease_until<=?",
    user,
    now(),
  );
  const dayStart = Math.floor(now() / 86400) * 86400;
  const travel = ["airport", "customs", "directions", "hotel", "cafe"].includes(
    topic,
  );
  const missionIncluded =
    (locale === "fr-FR" && ((travel && hasMissionAccess(user,"france-arrival-sprint")) || (topic.startsWith("exam") && hasMissionAccess(user,"delf-a1-starter")))) ||
    (!topic.startsWith("exam") && missionCatalog().some(m=>m.locale===locale && m.source==="story" && hasMissionAccess(user,m.slug)));
  const configured = Number(
    missionIncluded
      ? process.env.MISSION_AI_REPLIES_PER_DAY
      : process.env.FREE_AI_REPLIES_PER_DAY,
  );
  const limit =
    Number.isSafeInteger(configured) && configured > 0
      ? configured
      : missionIncluded
        ? 40
        : 10;
  const used = get<{ n: number }>(
    "SELECT COUNT(*) n FROM conversation_turns WHERE user_id=? AND status='completed' AND created>=?",
    user,
    dayStart,
  )!.n;
  const held = get<{ n: number }>(
    "SELECT COUNT(*) n FROM conversation_turns WHERE user_id=? AND status='pending' AND lease_until>?",
    user,
    now(),
  )!.n;
  return {
    limit,
    remaining: Math.max(0, limit - used - held),
    used,
    held,
    resetsAt: dayStart + 86400,
    missionIncluded,
    ownedPacks: all<{ pack: PackId }>(
      "SELECT DISTINCT pack FROM credit_purchases WHERE user_id=? AND credits>0 AND status IN ('paid','partially_refunded')",
      user,
    ).map((p) => p.pack),
  };
}
function allocation(p: Purchase, credits: number, status: string) {
  const current = get<Purchase>(
    "SELECT * FROM credit_purchases WHERE id=?",
    p.id,
  )!;
  const delta = credits - current.credits;
  if (delta)
    run(
      "INSERT INTO credit_entries VALUES(?,?,?,?,?,?)",
      randomUUID(),
      p.user_id,
      delta,
      delta > 0
        ? current.status === "pending"
          ? "topup"
          : "restored"
        : "payment_reversal",
      `purchase:${p.id}:${randomUUID()}`,
      now(),
    );
  run(
    "UPDATE credit_purchases SET credits=?,status=?,synced_at=? WHERE id=?",
    credits,
    status,
    now(),
    p.id,
  );
}
async function verify(p: Purchase, customer: string) {
  const creditPack =
    practicePacks[p.pack] ||
    fail("CREDIT_REVIEW", "Unknown practice pack.", 409);
  const s = stripe();
  const session = await s.checkout.sessions.retrieve(p.session_id!, {
    expand: ["payment_intent.latest_charge"],
  });
  if (
    session.livemode ||
    session.mode !== "payment" ||
    session.customer !== customer ||
    session.client_reference_id !== p.user_id ||
    session.metadata?.purchaseId !== p.id ||
    session.metadata?.pack !== creditPack.id ||
    session.metadata?.userId !== p.user_id
  )
    fail(
      "CREDIT_REVIEW",
      "This payment needs a review. No credits were added.",
      409,
    );
  if (session.status !== "complete" || session.payment_status !== "paid")
    return {
      credits: 0,
      status: session.status === "expired" ? "expired" : "pending",
    };
  const pi = session.payment_intent as Stripe.PaymentIntent;
  const charge = pi?.latest_charge as Stripe.Charge;
  const items = await s.checkout.sessions.listLineItems(session.id, {
    limit: 2,
  });
  if (
    session.amount_total !== creditPack.cents ||
    session.currency !== "usd" ||
    session.total_details?.amount_discount ||
    session.total_details?.amount_tax ||
    items.has_more ||
    items.data.length !== 1 ||
    items.data[0].quantity !== 1 ||
    items.data[0].amount_total !== creditPack.cents ||
    items.data[0].price?.unit_amount !== creditPack.cents ||
    pi?.livemode !== false ||
    pi.status !== "succeeded" ||
    pi.amount_received !== creditPack.cents ||
    pi.currency !== "usd" ||
    pi.customer !== customer ||
    charge?.livemode !== false ||
    !charge.paid ||
    !charge.captured ||
    charge.status !== "succeeded" ||
    charge.amount !== creditPack.cents ||
    charge.currency !== "usd" ||
    charge.customer !== customer ||
    charge.payment_intent !== pi.id
  )
    fail(
      "CREDIT_REVIEW",
      "Payment confirmation needs a review. No credits were added.",
      409,
    );
  const refunds = await s.refunds.list({ charge: charge.id, limit: 100 });
  if (refunds.has_more)
    fail("CREDIT_REVIEW", "Refund history needs a review.", 409);
  const returned = refunds.data
    .filter((r) =>
      ["succeeded", "pending", "requires_action"].includes(r.status || ""),
    )
    .reduce((sum, r) => sum + r.amount, 0);
  if (
    !Number.isSafeInteger(returned) ||
    returned < 0 ||
    returned > creditPack.cents ||
    (charge.refunded && returned < creditPack.cents)
  )
    fail("CREDIT_REVIEW", "Refund confirmation needs a review.", 409);
  if (charge.disputed) {
    const disputes = await s.disputes.list({ charge: charge.id, limit: 100 });
    if (
      disputes.has_more ||
      !disputes.data.length ||
      disputes.data.some((d) => !["won", "warning_closed"].includes(d.status))
    )
      return { credits: 0, status: "disputed" };
  }
  const credits = Math.floor(
    ((creditPack.cents - returned) * creditPack.credits) / creditPack.cents,
  );
  return {
    credits,
    status: returned ? (credits ? "partially_refunded" : "refunded") : "paid",
  };
}
export async function reconcileCredits(user: string) {
  if (!get("SELECT 1 FROM credit_purchases WHERE user_id=?", user)) return;
  await lock(user, async (commit) => {
    const customer = get<{ customer: string }>(
      "SELECT customer FROM users WHERE id=?",
      user,
    )?.customer;
    if (!customer) fail("CREDIT_REVIEW", "Payment customer is missing.", 409);
    // shortcut: bounded history fails closed; add paginated reconciliation before large-scale release.
    const purchases = all<Purchase>(
      "SELECT * FROM credit_purchases WHERE user_id=? ORDER BY created LIMIT 101",
      user,
    );
    if (purchases.length > 100)
      fail("CREDIT_REVIEW", "Credit history needs an operator review.", 409);
    for (const p of purchases) {
      if (!p.session_id) continue;
      try {
        const result = await verify(p, customer);
        commit(() => allocation(p, result.credits, result.status));
      } catch (error) {
        commit(() => allocation(p, 0, "review"));
        throw error;
      }
    }
  });
}
export async function topup(
  user: string,
  requestId: string,
  packId: PackId = "conversation-50",
) {
  const creditPack = practicePacks[packId];
  if (
    !creditPack.repeatable &&
    !get("SELECT 1 FROM goal_profiles WHERE user_id=? AND locale='fr-FR'", user)
  )
    fail(
      "PILOT_SCOPE",
      "Choose France as your learning destination before purchasing a French practice pack.",
      409,
    );
  requireAccount(user);
  return lock(user, async (commit) => {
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
    const profile = requireAccount(user);
    await s.customers.update(customer, { email: profile.email });
    if (
      !creditPack.repeatable &&
      get(
        "SELECT 1 FROM credit_purchases WHERE user_id=? AND pack=? AND credits>0 AND status IN ('paid','partially_refunded')",
        user,
        packId,
      )
    )
      return { completed: true, owned: true };
    let p = get<Purchase>(
      "SELECT * FROM credit_purchases WHERE id=?",
      requestId,
    );
    if (p && (p.user_id !== user || p.pack !== packId))
      fail("CREDIT_REQUEST", "Use a new payment request.", 409);
    if (p?.status && p.status !== "pending")
      return { completed: true, purchaseId: p.id };
    const remote = await s.checkout.sessions.list({ customer, limit: 100 });
    const packSessions = remote.data.filter(
      (x) => x.mode === "payment" && x.metadata?.pack === creditPack.id,
    );
    const open = packSessions.filter((x) => x.status === "open");
    if (remote.has_more || open.length > 1)
      fail("CREDIT_REVIEW", "Open credit payments need a review.", 409);
    if (open[0]) {
      const x = open[0];
      const owned = get<Purchase>(
        "SELECT * FROM credit_purchases WHERE id=? AND user_id=?",
        x.metadata?.purchaseId || "",
        user,
      );
      if (
        !owned ||
        owned.status !== "pending" ||
        (owned.session_id !== null && owned.session_id !== x.id) ||
        x.livemode ||
        x.client_reference_id !== user ||
        x.metadata?.userId !== user ||
        !x.url
      )
        fail("CREDIT_REVIEW", "Payment ownership needs a review.", 409);
      commit(() =>
        run(
          "UPDATE credit_purchases SET session_id=?,url=?,expires=? WHERE id=?",
          x.id,
          x.url,
          x.expires_at,
          owned.id,
        ),
      );
      return { url: x.url, purchaseId: owned.id };
    }
    p ||= get<Purchase>(
      "SELECT * FROM credit_purchases WHERE user_id=? AND pack=? AND status='pending' ORDER BY created DESC LIMIT 1",
      user,
      packId,
    );
    if (p && !p.session_id) {
      const recovered = packSessions.filter(
        (x) => x.metadata?.purchaseId === p!.id,
      );
      if (recovered.length > 1)
        fail("CREDIT_REVIEW", "Duplicate payments need a review.", 409);
      if (recovered[0]) {
        commit(() =>
          run(
            "UPDATE credit_purchases SET session_id=? WHERE id=?",
            recovered[0].id,
            p!.id,
          ),
        );
        p = get<Purchase>("SELECT * FROM credit_purchases WHERE id=?", p.id)!;
      }
    }
    if (p?.session_id) {
      const result = await verify(p, customer);
      commit(() => allocation(p!, result.credits, result.status));
      if (result.status !== "expired")
        return { completed: true, purchaseId: p.id };
      p = undefined;
    }
    if (p && p.expires < now() + 1860) {
      commit(() =>
        run("UPDATE credit_purchases SET status='expired' WHERE id=?", p!.id),
      );
      p = undefined;
    }
    if (!p) {
      const id = get("SELECT 1 FROM credit_purchases WHERE id=?", requestId)
        ? randomUUID()
        : requestId;
      commit(() =>
        run(
          "INSERT INTO credit_purchases(id,user_id,expires,created,pack) VALUES(?,?,?,?,?)",
          id,
          user,
          now() + 3600,
          now(),
          packId,
        ),
      );
      p = get<Purchase>("SELECT * FROM credit_purchases WHERE id=?", id)!;
    }
    const result = await s.checkout.sessions.create(
      {
        mode: "payment",
        customer,
        client_reference_id: user,
        automatic_tax: { enabled: process.env.STRIPE_TAX_ENABLED === "true" },
        billing_address_collection: "auto",
        metadata: { userId: user, purchaseId: p.id, pack: creditPack.id },
        payment_intent_data: {
          metadata: { userId: user, purchaseId: p.id, pack: creditPack.id },
        },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              tax_behavior: "inclusive",
              unit_amount: creditPack.cents,
              product_data: {
                name: `PlayTalk · ${creditPack.title}`,
                description: `${creditPack.credits} AI replies. ${creditPack.detail} One-time purchase; no automatic renewal.`,
              },
            },
          },
        ],
        success_url: `${appUrl()}/conversations?payment=pending&pack=${creditPack.id}`,
        cancel_url: `${appUrl()}/conversations?payment=cancelled&pack=${creditPack.id}`,
        expires_at: p.expires,
      },
      { idempotencyKey: `credits-${p.id}` },
    );
    commit(() =>
      run(
        "UPDATE credit_purchases SET session_id=?,url=? WHERE id=?",
        result.id,
        result.url,
        p!.id,
      ),
    );
    return { url: result.url, purchaseId: p.id };
  });
}
