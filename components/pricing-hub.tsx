"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client-api";
import { languages, type Locale } from "@/lib/locales";
import { useGoal } from "./goal-gate";
type Offer = {
  slug: string;
  title: string;
  amount: number;
  currency: string;
  locale: Locale;
  tier: "sprint" | "core";
  country: string;
  language: string;
  source: "goal" | "story";
  summary: string;
  checkpoints: string;
};
const destinations: [Locale, string, string][] = [
  ["fr-FR", "France", "FR"],
  ["es-ES", "Spain", "ES"],
  ["de-DE", "Germany", "DE"],
  ["ja-JP", "Japan", "JP"],
];
const price = (o: Offer) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency: o.currency,
  }).format(o.amount / 100);
export default function PricingHub({
  initialLocale = "fr-FR",
}: {
  initialLocale?: Locale;
}) {
  const goal = useGoal(),
    router = useRouter();
  const [locale, setLocale] = useState<Locale>(initialLocale),
    [offers, setOffers] = useState<Offer[] | null>(null),
    [legacy, setLegacy] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    void call<Offer[]>("missions")
      .then(setOffers)
      .catch((e) => setError(e.message));
    void call<{ subscription: unknown }>("billing/status")
      .then((x) => setLegacy(!!x.subscription))
      .catch(() => {});
  }, []);
  const local = offers?.filter((o) => o.locale === locale) || [],
    sprint = local.find(
      (o) => o.tier === "sprint" && o.slug !== "delf-a1-starter",
    ),
    core = local.find((o) => o.tier === "core"),
    exam = local.find((o) => o.slug === "delf-a1-starter");
  async function startFree() {
    setBusy(true);
    setError("");
    try {
      await call("goals", {
        goal: "travel",
        locale,
        level: goal?.data.profile?.level || "new",
      });
      await goal?.refresh();
      router.push("/stories?view=stories");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="goal-app pricing-app">
      <header className="goal-header">
        <Link className="goal-brand" href="/">
          playtalk.
        </Link>
        <nav aria-label="Pricing navigation">
          <Link href="/journey">My journey</Link>
          <Link href="/pricing" aria-current="page">
            Missions & pricing
          </Link>
          <Link href="/account/withdraw">Rewards & receipts</Link>
        </nav>
      </header>
      <main className="goal-main">
        <section className="pricing-intro">
          <span className="eyebrow">
            YOUR GOAL. YOUR PACE. NO SUBSCRIPTION.
          </span>
          <h1>
            Pick a plan.
            <br />
            Keep it forever.
          </h1>
          <p>
            Free stories to explore. Guided Missions when you want more
            practice.
          </p>
        </section>
        <div
          className="pricing-destinations"
          role="group"
          aria-label="Choose your learning country"
        >
          {destinations.map(([id, country, code]) => (
            <button
              key={id}
              aria-pressed={locale === id}
              onClick={() => {
                setLocale(id);
                router.replace(`/pricing?locale=${id}`, { scroll: false });
              }}
            >
              <span aria-hidden="true">{code}</span>
              <strong>{country}</strong>
              <small>{languages[id].name}</small>
            </button>
          ))}
        </div>
        {error && (
          <p className="goal-alert" role="alert">
            {error}
          </p>
        )}
        <section
          className="pricing-grid"
          aria-label={`${languages[locale].name} plans`}
        >
          <article className="pricing-plan">
            <span className="eyebrow">EXPLORE</span>
            <h2>Free</h2>
            <p className="pricing-amount">€0</p>
            <span className="pricing-period">No payment needed</span>
            <ul>
              <li>All existing story chapters</li>
              <li>10 AI replies a day</li>
              <li>English hints & voice practice</li>
            </ul>
            <button
              className="primary"
              disabled={busy}
              onClick={() => void startFree()}
            >
              {busy ? "Opening your stories…" : "Start free"}
            </button>
          </article>
          <article className="pricing-plan pricing-plan-featured">
            <span className="eyebrow">ONE CLEAR GOAL</span>
            <h2>Sprint</h2>
            <p className="pricing-amount">
              {sprint ? price(sprint) : offers ? "Unavailable" : "…"}
            </p>
            <span className="pricing-period">One-time · yours forever</span>
            <ul>
              <li>
                {sprint
                  ? `${JSON.parse(sprint.checkpoints).length} checkpoints in your guided plan`
                  : "A focused practice plan"}
              </li>
              <li>40 AI replies a day in your scenarios</li>
              <li>Finish → 25% off your next Mission</li>
            </ul>
            {sprint ? (
              <Link
                className="primary pricing-cta"
                href={`/missions/${sprint.slug}`}
              >
                Explore Sprint →
              </Link>
            ) : (
              <button disabled>Not available yet</button>
            )}
          </article>
          <article className="pricing-plan">
            <span className="eyebrow">BUILD CONFIDENCE</span>
            <h2>Core</h2>
            <p className="pricing-amount">
              {core ? price(core) : offers ? "Unavailable" : "…"}
            </p>
            <span className="pricing-period">One-time · yours forever</span>
            <ul>
              <li>
                {core
                  ? `${JSON.parse(core.checkpoints).length} chapters across six stories`
                  : "A broader guided practice plan"}
              </li>
              <li>40 AI replies a day in your scenarios</li>
              <li>Finish → 25% off your next Mission</li>
            </ul>
            {core ? (
              <Link
                className="primary pricing-cta"
                href={`/missions/${core.slug}`}
              >
                Explore Core →
              </Link>
            ) : (
              <button disabled>Not available yet</button>
            )}
          </article>
          <article className="pricing-plan pricing-plan-soon">
            <span className="eyebrow">OFFICIAL EXAM GOALS</span>
            <h2>Certification</h2>
            <p className="pricing-coming">Coming soon</p>
            <span className="pricing-period">
              Full exam preparation is not on sale
            </span>
            <ul>
              <li>Exam-specific learning paths</li>
              <li>Mock exams & specialist review</li>
              <li>Verified-outcome support</li>
            </ul>
            <button disabled>Not available for purchase</button>
            {exam && (
              <Link className="pricing-starter" href={`/missions/${exam.slug}`}>
                Available now: DELF A1 starter · {price(exam)} →
              </Link>
            )}
          </article>
        </section>
        <p className="pricing-honesty">
          Existing stories stay free. Paid Missions add a guided plan, more AI
          practice and a Stripe finisher reward. Daily limits reset at midnight
          UTC.
        </p>
        <section className="pricing-extra">
          <div>
            <span className="eyebrow">MAKE IT A GIFT</span>
            <h2>Give someone their next chapter.</h2>
            <p>One Mission. One single-use code.</p>
            {sprint && (
              <Link href={`/missions/${sprint.slug}?gift=1`}>
                Gift this Mission →
              </Link>
            )}
          </div>
          <div>
            <span className="eyebrow">RESTORE OR REVIEW</span>
            <h2>Your purchases travel with you.</h2>
            <p>Restore with your checkout email and order reference.</p>
            <Link href="/account/withdraw">Rewards, receipts & restore →</Link>
          </div>
        </section>
        <details className="goal-secondary">
          <summary>Specialist, team & organization plans</summary>
          <p>
            VTC driving, Pflege B2, IELTS and DELE B2 need dedicated curricula
            and are not on sale. Team seats, sponsor invitations and
            outcome-based organization billing are coming later. Individual
            Mission gifting is available now.
          </p>
        </details>
        <details className="goal-secondary">
          <summary>Payment & access details</summary>
          <p>
            Stripe Checkout handles payment and eligible local methods. Prices
            begin in EUR; Checkout shows any available local-currency price.
            Access is permanent after its start date. The immediate-access
            choice and eligible withdrawal terms appear before payment. Finisher
            discounts are customer-restricted, single-use and expire after 180
            days. PlayTalk does not issue official diplomas.
          </p>
        </details>
        {legacy && (
          <section className="goal-exam-note">
            <h2>Your earlier test plan</h2>
            <p>Its renewal setting has not changed.</p>
            <button
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void call<{ url: string }>("billing/portal", {})
                  .then((x) => window.location.assign(x.url))
                  .catch((e) => {
                    setError(e.message);
                    setBusy(false);
                  });
              }}
            >
              Manage earlier test plan
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
