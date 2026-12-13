"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client-api";
import { useGoal } from "./goal-gate";
import { MONETIZATION } from "@/config/monetization";
import { languages, type Locale } from "@/lib/locales";

type Reward = {
  id: string;
  code: string | null;
  percent: number;
  expires: number;
  used: boolean;
};
type Order = {
  id: string;
  slug: string;
  status: string;
  kind: "self" | "gift";
  waiver_at: number | null;
  paid_at: number | null;
  canWithdraw: boolean;
  receipt: {
    mission: string;
    waiver: string | null;
    waiverAt: number | null;
    guarantee: string;
    reward: string;
  } | null;
  stripe: {
    amount: number;
    currency: string;
    method: string;
    tax: number;
    taxCurrency?: string;
    promotion: string | null;
    receiptUrl: string | null;
    reference: string;
    refundStatus: string | null;
  } | null;
  gift: { code: string; link: string; redeemed: boolean } | null;
};
type State = {
  mission: {
    slug: string;
    title: string;
    goal: "travel" | "exam";
    amount: number;
    currency: string;
    locale?: Locale;
    tier?: "sprint" | "core";
    country?: string;
    language?: string;
    summary?: string;
    source?: "goal" | "story";
  };
  plan?: {
    id: string;
    title: string;
    skill: string;
    href: string;
    completed: boolean;
  }[];
  checkpoints: string[];
  completedCheckpoints?: number;
  enrollment: {
    id: string;
    status: string;
    starts: number;
    completed: number | null;
  } | null;
  orders: Order[];
  rewards: Reward[];
  access: boolean;
  enabled: boolean;
  demo: boolean;
  waiver: { text: string; version: string };
};
type Receipts = { orders: Order[]; rewards: Reward[] };
const money = (n: number, currency = "eur") =>
  new Intl.NumberFormat("en", { style: "currency", currency }).format(n / 100);
function Header() {
  return (
    <header className="goal-header">
      <Link className="goal-brand" href="/">
        playtalk.
      </Link>
      <nav aria-label="Mission navigation">
        <Link href="/journey">My journey</Link>
        <Link href="/pricing">Missions & pricing</Link>
        <Link href="/account/withdraw">Rewards & receipts</Link>
      </nav>
    </header>
  );
}
function Rewards({ rewards }: { rewards: Reward[] }) {
  return (
    <section className="goal-exam-note">
      <h2>Your finisher rewards</h2>
      <p>Finish a Mission → 25% off your next one, issued by Stripe.</p>
      {rewards.length === 0 && (
        <p>Finish your first Mission to unlock a reward.</p>
      )}
      {rewards.map((r) => (
        <div key={r.id}>
          <strong>{r.code || "Preparing your Stripe reward…"}</strong>
          <p>
            {r.used
              ? "Used"
              : `${r.percent}% off your next eligible Mission · expires ${new Date(r.expires * 1000).toLocaleDateString()}`}
          </p>
          {!r.used && r.code && <p>Applied automatically at checkout.</p>}
        </div>
      ))}
    </section>
  );
}
function StripePanel({ order }: { order: Order }) {
  const p = order.stripe;
  if (!p) return null;
  return (
    <section className="goal-exam-note" aria-label="Powered by Stripe">
      <h3>Powered by Stripe</h3>
      <dl>
        <dt>Payment</dt>
        <dd>
          {money(p.amount, p.currency)} · {p.currency.toUpperCase()}
        </dd>
        <dt>Payment method</dt>
        <dd>{p.method || "Awaiting confirmation"}</dd>
        <dt>Tax included</dt>
        <dd>{money(p.tax, p.taxCurrency || p.currency)}</dd>
        <dt>Promotion</dt>
        <dd>{p.promotion || "None"}</dd>
        <dt>Order reference</dt>
        <dd>
          <strong>{p.reference}</strong>
        </dd>
        {p.refundStatus && (
          <>
            <dt>Refund</dt>
            <dd>{p.refundStatus}</dd>
          </>
        )}
      </dl>
      {p.receiptUrl && (
        <a href={p.receiptUrl} target="_blank" rel="noreferrer">
          View Stripe receipt ↗
        </a>
      )}
    </section>
  );
}
function GiftCode({ order }: { order: Order }) {
  if (!order.gift) return null;
  return (
    <section className="goal-exam-note">
      <h3>Your gift is ready</h3>
      <p>Share this single-use code.</p>
      <strong>{order.gift.code}</strong>
      <p>
        <a href={order.gift.link} style={{ overflowWrap: "anywhere" }}>
          {order.gift.link}
        </a>
      </p>
      <p>
        {order.gift.redeemed
          ? "This gift has been redeemed."
          : "Recipient chooses when to start."}
      </p>
      <p className="goal-note">Sandbox: share the link yourself.</p>
    </section>
  );
}
export default function MissionOffer({
  slug,
  welcome = false,
}: {
  slug: string;
  welcome?: boolean;
}) {
  const [data, setData] = useState<State | null>(null),
    [waiver, setWaiver] = useState(false),
    [gifting, setGifting] = useState(false),
    [email, setEmail] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const goal = useGoal(),
    router = useRouter();
  async function refresh() {
    setError("");
    try {
      setData(await call<State>(`missions/${slug}`));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    let alive = true,
      timer: ReturnType<typeof setTimeout> | undefined;
    let checks = 0;
    let cancelAttempted = false;
    const cancelledReturn =
      !welcome &&
      new URLSearchParams(window.location.search).get("cancelled") === "1";
    async function load() {
      try {
        let next = await call<State>(`missions/${slug}`);
        if (!alive) return;
        if (cancelledReturn && !cancelAttempted) {
          cancelAttempted = true;
          const open = next.orders.find(
            (o) => o.slug === slug && o.status === "pending",
          );
          if (open) {
            try {
              await call("checkout/mission/cancel", { orderId: open.id });
            } catch (cancelError) {
              next = await call<State>(`missions/${slug}`);
              if (
                next.orders.some(
                  (o) => o.id === open.id && o.status === "pending",
                )
              )
                throw cancelError;
            }
            next = await call<State>(`missions/${slug}`);
          }
        }
        if (!alive) return;
        setData(next);
        if (new URLSearchParams(window.location.search).get("gift") === "1")
          setGifting(true);
        if (
          welcome &&
          checks++ < 5 &&
          (!next.orders.length ||
            next.orders.some((o) => o.status === "pending"))
        )
          timer = setTimeout(() => void load(), 2000);
      } catch (e) {
        if (alive) setError((e as Error).message);
      }
    }
    void load();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [slug, welcome]);
  async function buy() {
    setBusy(true);
    setError("");
    try {
      const result = await call<{ url?: string; completed?: boolean }>(
        "checkout/mission",
        {
          missionSlug: slug,
          waiverAccepted: gifting ? false : waiver,
          waiverTextVersion: data!.waiver.version,
          ...(gifting
            ? { recipientEmail: email.trim(), message: message.trim() }
            : {}),
        },
      );
      if (result.url) window.location.assign(result.url);
      else await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function enter(href?: string) {
    setBusy(true);
    try {
      await call("goals", {
        goal: data!.mission.goal,
        locale: data!.mission.locale || "fr-FR",
        level: goal?.data.profile?.level || "new",
      });
      await goal?.refresh();
      router.push(
        href ||
          (data!.mission.source === "story"
            ? data!.plan?.find((p) => !p.completed)?.href ||
              data!.plan?.[0]?.href
            : undefined) ||
          "/journey",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const e = data?.enrollment,
    m = data?.mission,
    paid = data?.orders.find((o) => o.status === "paid"),
    pending = data?.orders.find((o) => o.status === "pending"),
    last = data?.orders[0];
  const done =
    data?.completedCheckpoints ??
    (data?.checkpoints.filter((id) =>
      goal?.data.progress.some((p) => p.mission === id && p.completed),
    ).length ||
      0);
  return (
    <div className="goal-app">
      <Header />
      <main className="goal-main">
        <section className="goal-overview">
          <div>
            <span className="eyebrow">
              {data?.mission.country || "YOUR MISSION"} ·{" "}
              {data?.mission.tier === "core" ? "CORE" : "SPRINT"}
            </span>
            <h1>{m?.title || "Finding your Mission…"}</h1>
            <p>
              {data?.mission.summary ||
                (slug === "france-arrival-sprint"
                  ? "From bonjour to your first day in France."
                  : slug === "delf-a1-starter"
                    ? "Build your French across four skills."
                    : "A guided plan for your next adventure.")}
            </p>
          </div>
          <Image
            src={
              data?.mission.source === "story"
                ? "/art/story/city.webp"
                : slug === "france-arrival-sprint"
                  ? "/art/story/airport.webp"
                  : "/art/story/reading.webp"
            }
            alt={
              data?.mission.locale
                ? `Your ${data.mission.language || languages[data.mission.locale].name} journey`
                : "Your learning journey"
            }
            width={260}
            height={175}
            style={{ objectFit: "cover", borderRadius: 18 }}
          />
        </section>
        {error && (
          <p role="alert" className="goal-alert">
            {error}
          </p>
        )}
        {data && m && (
          <>
            <section className="goal-exam-note">
              <span className="eyebrow">
                ONE MISSION · YOURS FOREVER · NO SUBSCRIPTION
              </span>
              <h2>
                {e?.status === "completed"
                  ? "Mission complete ✦"
                  : paid
                    ? "Paid with Stripe"
                    : welcome
                      ? "Checking your payment"
                      : `${money(m.amount, m.currency)} one-time`}
              </h2>
              <p>
                {data.checkpoints.length} checkpoints · English hints ·
                beginner-friendly speaking.
              </p>
              <p>
                AI practice included. Daily fair-use limit. Finish a Mission →
                25% off your next one, issued by Stripe.
              </p>
              <p className="goal-note">
                No official certificate or exam outcome guarantee.
              </p>
              {data.demo && (
                <p className="goal-note">
                  Stripe sandbox · test payments only.
                </p>
              )}
              {last && ["cancelled", "expired"].includes(last.status) && (
                <p role="status">
                  Checkout cancelled. No Mission was purchased from that
                  checkout.
                </p>
              )}
              {pending && (
                <p role="status">
                  Your payment is awaiting Stripe confirmation. Access unlocks
                  after payment succeeds.
                </p>
              )}
              {e && (
                <>
                  <progress
                    value={done}
                    max={data.checkpoints.length}
                    aria-label="Mission progress"
                  />
                  <p>
                    {done}/{data.checkpoints.length} checkpoints · {e.status}.
                    Yours forever after access starts.
                  </p>
                  {data.access ? (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() => void enter()}
                    >
                      Continue my Mission →
                    </button>
                  ) : e.status === "withdrawn" ? (
                    <p>
                      Access was revoked after a refund or withdrawal. See your
                      payment status below.
                    </p>
                  ) : (
                    <p>
                      Access starts{" "}
                      {new Date(e.starts * 1000).toLocaleDateString()} after the
                      14-day waiting period. Your confirmation is saved in
                      receipts.
                    </p>
                  )}
                </>
              )}
              {((!e && !data.access) ||
                e?.status === "withdrawn" ||
                gifting) && (
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    void buy();
                  }}
                >
                  {!gifting && (
                    <>
                      <Link href="/journey">Try the free scout →</Link>
                      <label className="goal-radio">
                        <input
                          type="checkbox"
                          checked={waiver}
                          onChange={(ev) => setWaiver(ev.target.checked)}
                        />
                        <span>{data.waiver.text}</span>
                      </label>
                      <p className="goal-note">
                        Unchecked: start after 14 days. Withdraw during that
                        period.
                      </p>
                    </>
                  )}
                  {gifting && (
                    <fieldset>
                      <legend>Gift this Mission</legend>
                      <label>
                        Recipient email
                        <input
                          type="email"
                          autoComplete="off"
                          required
                          maxLength={254}
                          value={email}
                          onChange={(ev) => setEmail(ev.target.value)}
                        />
                      </label>
                      <label>
                        Message (optional)
                        <textarea
                          maxLength={500}
                          value={message}
                          onChange={(ev) => setMessage(ev.target.value)}
                        />
                      </label>
                      <p>
                        A permanent Mission. You’ll get a single-use link to
                        share.
                      </p>
                    </fieldset>
                  )}
                  <button className="primary" disabled={busy || !data.enabled}>
                    {busy
                      ? "Opening secure checkout…"
                      : pending
                        ? "Resume secure checkout"
                        : gifting
                          ? "Gift through Stripe"
                          : "Continue to Stripe"}
                  </button>
                </form>
              )}
              <button
                disabled={busy}
                onClick={() => {
                  setGifting(!gifting);
                  setError("");
                }}
              >
                {gifting ? "Buy for myself instead" : "Gift this Mission"}
              </button>
              {pending && (
                <button
                  disabled={busy}
                  onClick={() => {
                    setBusy(true);
                    void call("checkout/mission/cancel", {
                      orderId: pending.id,
                    })
                      .then(refresh)
                      .catch((e) => setError(e.message))
                      .finally(() => setBusy(false));
                  }}
                >
                  Cancel open checkout
                </button>
              )}
              <p>
                <Link href="/account/withdraw">
                  Rewards, receipts & restore →
                </Link>
              </p>
              <button disabled={busy} onClick={() => void refresh()}>
                Refresh payment status
              </button>
            </section>
            {paid && (
              <>
                <StripePanel order={paid} />
                <GiftCode order={paid} />
              </>
            )}
            {data.access && !!data.plan?.length && (
              <section className="goal-exam-note">
                <h2>Your guided plan</h2>
                <ol className="mission-plan">
                  {data.plan.map((p) => (
                    <li key={p.id}>
                      <button
                        disabled={busy}
                        onClick={() => void enter(p.href)}
                      >
                        {p.completed ? "✓ " : ""}
                        {p.title} <small>· {p.skill}</small>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {e?.status === "completed" && <Rewards rewards={data.rewards} />}
          </>
        )}
      </main>
    </div>
  );
}
export function RewardsReceipts() {
  const [data, setData] = useState<Receipts | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [email, setEmail] = useState(""),
    [reference, setReference] = useState("");
  const router = useRouter();
  async function refresh() {
    try {
      setData(await call<Receipts>("account/withdraw"));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void call<Receipts>("account/withdraw")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  async function restore() {
    setBusy(true);
    setError("");
    try {
      const result = await call<{ restored: true; missionSlug: string }>(
        "purchases/restore",
        { email: email.trim(), reference: reference.trim() },
      );
      router.push(`/missions/${result.missionSlug}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="goal-app">
      <Header />
      <main className="goal-main">
        <h1>Rewards & receipts</h1>
        <p>Your purchases, rewards and saved payment details.</p>
        {error && (
          <p role="alert" className="goal-alert">
            {error}
          </p>
        )}
        {data && <Rewards rewards={data.rewards} />}
        <section className="goal-exam-note">
          <h2>Restore a purchase</h2>
          <p>Use your checkout email and eight-character order reference.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void restore();
            }}
          >
            <label>
              Checkout email
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
              />
            </label>
            <label>
              Order reference
              <input
                required
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                maxLength={8}
                minLength={8}
                autoCapitalize="none"
                autoComplete="off"
              />
            </label>
            <button className="primary" disabled={busy}>
              {busy ? "Verifying with Stripe…" : "Restore my purchase"}
            </button>
          </form>
        </section>
        <h2>Your purchases</h2>
        {!data ? (
          <p role="status">Checking your receipts…</p>
        ) : !data.orders.length ? (
          <p>No Mission purchases yet.</p>
        ) : (
          data.orders.map((o) => (
            <section className="goal-exam-note" key={o.id}>
              <h3>{o.receipt?.mission || o.slug}</h3>
              <p>Status: {o.status}</p>
              {o.receipt && (
                <details className="goal-secondary">
                  <summary>Purchase terms</summary>
                  <p>{o.receipt.reward}</p>
                  <p>{o.receipt.guarantee}</p>
                  <p>
                    {o.receipt.waiver
                      ? `${o.receipt.waiver} Accepted ${new Date((o.receipt.waiverAt || 0) * 1000).toLocaleString()}`
                      : "Immediate access waiver not given."}
                  </p>
                </details>
              )}
              <details className="goal-secondary">
                <summary>Powered by Stripe · payment details</summary>
                <StripePanel order={o} />
              </details>
              <GiftCode order={o} />
              {o.canWithdraw && (
                <button
                  disabled={busy}
                  onClick={() => {
                    setBusy(true);
                    setError("");
                    void call("account/withdraw", { orderId: o.id })
                      .then(refresh)
                      .catch((e) => setError(e.message))
                      .finally(() => setBusy(false));
                  }}
                >
                  Withdraw & refund this payment
                </button>
              )}
            </section>
          ))
        )}
        <p className="goal-note">
          Sandbox: save your receipt and reference; email is off.
        </p>
        <Link href="/pricing">Find your next Mission →</Link>
      </main>
    </div>
  );
}
export function RedeemMission({ initialCode = "" }: { initialCode?: string }) {
  const [code, setCode] = useState(initialCode),
    [waiver, setWaiver] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const router = useRouter();
  async function redeem() {
    setBusy(true);
    setError("");
    try {
      const result = await call<{ redeemed: true; missionSlug: string }>(
        "gifts/redeem",
        {
          code: code.trim(),
          waiverAccepted: waiver,
          waiverTextVersion: MONETIZATION.waiverTextVersion,
        },
      );
      router.push(`/missions/${result.missionSlug}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="goal-app">
      <Header />
      <main className="goal-main">
        <section className="goal-exam-note">
          <h1>A Mission, just for you.</h1>
          <p>Your gift. Your Mission. Yours forever.</p>
          {error && (
            <p role="alert" className="goal-alert">
              {error}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void redeem();
            }}
          >
            <label>
              Gift code
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={80}
                autoComplete="off"
                autoCapitalize="characters"
              />
            </label>
            <label className="goal-radio">
              <input
                type="checkbox"
                checked={waiver}
                onChange={(e) => setWaiver(e.target.checked)}
              />
              <span>{MONETIZATION.waiverText}</span>
            </label>
            <p>
              Unchecked: start after 14 days. Buyer withdrawal rights still
              apply.
            </p>
            <button className="primary" disabled={busy}>
              {busy ? "Redeeming your Mission…" : "Redeem my Mission"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
