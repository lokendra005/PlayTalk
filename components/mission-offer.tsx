"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client-api";
import { useGoal } from "./goal-gate";
import type { missionState, missionReceipts } from "@/lib/server/missions";
type State = ReturnType<typeof missionState>;
const euros = (n: number) =>
  new Intl.NumberFormat("en", { style: "currency", currency: "EUR" }).format(
    n / 100,
  );
export default function MissionOffer({
  slug,
  welcome = false,
}: {
  slug: string;
  welcome?: boolean;
}) {
  const [data, setData] = useState<State | null>(null),
    [waiver, setWaiver] = useState(false),
    [wallet, setWallet] = useState(false),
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
    void call<State>(`missions/${slug}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [slug]);
  async function buy() {
    setBusy(true);
    setError("");
    try {
      const x = await call<{ url?: string; completed?: boolean }>(
        "checkout/mission",
        {
          missionSlug: slug,
          useWalletCredit: wallet,
          waiverAccepted: waiver,
          waiverTextVersion: data!.waiver.version,
        },
      );
      if (x.url) window.location.assign(x.url);
      else await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function enter() {
    setBusy(true);
    try {
      await call("goals", {
        goal: data!.mission.goal,
        locale: "fr-FR",
        level: goal?.data.profile?.level || "new",
      });
      await goal?.refresh();
      router.push("/journey");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const e = data?.enrollment,
    m = data?.mission,
    pending = data?.orders.find((o) => o.status === "pending");
  const done =
    data?.checkpoints.filter((id) =>
      goal?.data.progress.some((p) => p.mission === id && p.completed),
    ).length || 0;
  return (
    <div className="goal-app">
      <header className="goal-header">
        <Link className="goal-brand" href="/">
          playtalk.
        </Link>
        <nav>
          <Link href="/journey">My journey</Link>
          <Link href="/account/withdraw">Wallet & receipts</Link>
        </nav>
      </header>
      <main className="goal-main">
        <section className="goal-overview">
          <div>
            <span className="eyebrow">A REAL REASON TO SPEAK · FRANCE</span>
            <h1>{m?.title || "Finding your Mission…"}</h1>
            <p>
              {slug === "france-arrival-sprint"
                ? "From your first bonjour to finding your way, checking in and ordering at a café."
                : "Build your foundation with reading, listening, writing and speaking practice."}
            </p>
          </div>
          <Image
            src={
              slug === "france-arrival-sprint"
                ? "/art/story/airport.webp"
                : "/art/story/cafe.webp"
            }
            alt="Your French journey"
            width="260"
            height="175"
            style={{ objectFit: "cover", borderRadius: 18 }}
          />
        </section>
        {error && (
          <p role="alert" className="goal-alert">
            {error}
          </p>
        )}
        {m && data && (
          <section className="goal-exam-note">
            <span className="eyebrow">
              ONE MISSION · {m.days} DAYS · NO AUTOMATIC RENEWAL
            </span>
            <h2>
              {e?.status === "completed"
                ? "Mission complete ✦"
                : e && data.access
                  ? "Your Mission is ready"
                  : welcome
                    ? "Confirming your payment"
                    : `${euros(m.amount)} one-time`}
            </h2>
            <p>
              {data.checkpoints.length} guided checkpoints · English hints ·
              beginner-friendly speaking · AI role-play included during your
              Mission.
            </p>
            <p>
              {m.reward
                ? `Finish every checkpoint before your deadline and earn ${euros(m.reward)} towards another PlayTalk Mission.`
                : "Build confidence for your next learning step."}{" "}
              No official certificate or exam outcome guarantee.
            </p>
            {data.demo && (
              <p className="goal-note">
                Sandbox demo · test payments only. Tax and email delivery are
                not enabled.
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
                  Starts {new Date(e.starts * 1000).toLocaleDateString()} ·
                  deadline {new Date(e.deadline * 1000).toLocaleDateString()}.
                </p>
                {data.access ? (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => void enter()}
                  >
                    Continue my Mission →
                  </button>
                ) : (
                  <p>
                    Access starts after the 14-day waiting period. Your
                    confirmation is saved in receipts.
                  </p>
                )}
              </>
            )}
            {!e && (
              <>
                <p>
                  Try the first scout lesson free. Your progress counts when you
                  unlock this Mission.
                </p>
                <Link href="/journey">Try the free scout →</Link>
                {m.reward > 0 && (
                  <p className="goal-note">
                    Completion credit is internal to PlayTalk, non-transferable
                    and non-cashable. It expires after 12 months. Missing the
                    deadline never causes another charge.
                  </p>
                )}
                <p>
                  Your Mission wallet: <strong>{data.wallet.display}</strong>
                </p>
                {data.wallet.available > 0 && (
                  <label className="goal-radio">
                    <input
                      type="checkbox"
                      checked={wallet}
                      onChange={(ev) => setWallet(ev.target.checked)}
                    />
                    Use {euros(Math.min(m.amount, data.wallet.available))}{" "}
                    earned credit
                  </label>
                )}
                <label className="goal-radio">
                  <input
                    type="checkbox"
                    checked={waiver}
                    onChange={(ev) => setWaiver(ev.target.checked)}
                  />
                  <span>{data.waiver.text}</span>
                </label>
                <p className="goal-note">
                  Leave unchecked to start after 14 days, with withdrawal
                  available during that period. Your learning is saved in this
                  browser; keep its cookies.
                </p>
                <button
                  disabled={busy || !data.enabled}
                  className="primary"
                  onClick={() => void buy()}
                >
                  {busy
                    ? "Opening secure checkout…"
                    : pending
                      ? "Resume secure checkout"
                      : `Continue to Stripe · ${euros(m.amount - (wallet ? Math.min(m.amount, data.wallet.available) : 0))}`}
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
              </>
            )}
            <p>
              <Link href="/account/withdraw">
                Payment status, receipts & withdrawal →
              </Link>
            </p>
            <button disabled={busy} onClick={() => void refresh()}>
              Refresh payment status
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
export function MissionWallet() {
  const [orders, setOrders] = useState<ReturnType<typeof missionReceipts>>([]),
    [wallet, setWallet] = useState<{
      display: string;
      entries: {
        id: string;
        amount: number;
        reason: string;
        expires: number | null;
      }[];
    } | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function refresh() {
    try {
      setOrders(await call("account/withdraw"));
      setWallet(await call("wallet"));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void call<ReturnType<typeof missionReceipts>>("account/withdraw")
      .then(setOrders)
      .catch((e) => setError(e.message));
    void call<{
      display: string;
      entries: {
        id: string;
        amount: number;
        reason: string;
        expires: number | null;
      }[];
    }>("wallet")
      .then(setWallet)
      .catch((e) => setError(e.message));
  }, []);
  return (
    <div className="goal-app">
      <header className="goal-header">
        <Link href="/journey">← My journey</Link>
      </header>
      <main className="goal-main">
        <h1>Your Mission wallet</h1>
        <p>
          {wallet?.display || "Loading…"} earned credit · non-cashable ·
          non-transferable · use only for PlayTalk Missions.
        </p>
        {error && <p role="alert">{error}</p>}
        {wallet?.entries.map((e) => (
          <p key={e.id}>
            {e.reason.replaceAll("_", " ")} · {euros(e.amount)}
            {e.expires
              ? ` · expires ${new Date(e.expires * 1000).toLocaleDateString()}`
              : ""}
          </p>
        ))}
        <h2>Receipts & withdrawal</h2>
        <p>
          Guest purchases stay with this browser. Keep its cookies. Confirmation
          email delivery is not configured in this sandbox.
        </p>
        {orders.length === 0 && <p>No Mission purchases yet.</p>}
        {orders.map((o) => (
          <section className="goal-exam-note" key={o.id}>
            <h3>{o.receipt?.mission || "Payment in progress"}</h3>
            <p>Status: {o.status}</p>
            {o.receipt && (
              <>
                <p>
                  {o.receipt.amount} · wallet applied {o.receipt.wallet} ·
                  Stripe payment {o.receipt.paid}
                </p>
                <p>{o.receipt.reward}</p>
                <p>{o.receipt.guarantee}</p>
                <p>
                  {o.receipt.waiver
                    ? `${o.receipt.waiver} Accepted ${new Date(o.receipt.waiverAt * 1000).toLocaleString()}`
                    : "Immediate access waiver not given."}
                </p>
              </>
            )}
            {o.canWithdraw && (
              <button
                disabled={busy}
                onClick={() => {
                  setBusy(true);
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
        ))}
        <Link href="/missions/france-arrival-sprint">
          France Arrival Sprint →
        </Link>
        <p>
          <Link href="/missions/delf-a1-starter">DELF A1 Starter Sprint →</Link>
        </p>
      </main>
    </div>
  );
}
