"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { call } from "@/lib/client-api";
import { goalIds, goalOptions, examSources, type GoalId } from "@/lib/goals";
import { languages, localeIds, type Locale } from "@/lib/locales";
import type { goalProfile } from "@/lib/server/goals";
import { useRouter } from "next/navigation";
export type GoalState = ReturnType<typeof goalProfile>;
const GoalContext = createContext<{
  data: GoalState;
  refresh: () => Promise<void>;
  edit: () => void;
} | null>(null);
export const useGoal = () => useContext(GoalContext);
export default function GoalGate({
  children,
  name,
}: {
  children: ReactNode;
  name: string;
}) {
  const router = useRouter();
  const [data, setData] = useState<GoalState | null>(null),
    [editing, setEditing] = useState(false),
    [goal, setGoal] = useState<GoalId>("travel"),
    [locale, setLocale] = useState<Locale>("fr-FR"),
    [level, setLevel] = useState<"new" | "basics">("new"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setData(await call<GoalState>("goals"));
  }, []);
  useEffect(() => {
    let alive = true;
    void call<GoalState>("goals")
      .then((d) => {
        if (alive) setData(d);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, []);
  if (!data && !error)
    return (
      <main className="auth-loading" role="status">
        Finding your starting point…
      </main>
    );
  if (!data?.profile || editing)
    return (
      <div className="goal-onboarding">
        <div className="goal-onboarding-art">
          <Image
            src="/art/story/airport.webp"
            alt="Your next chapter begins with a real reason to travel"
            fill
            sizes="50vw"
            priority
          />
          <div>
            <span>PLAYTALK · YOUR REASON TO SPEAK</span>
            <h1>
              What do you
              <br />
              want to do
              <br />
              with your words?
            </h1>
          </div>
        </div>
        <main className="goal-onboarding-form">
          <span className="eyebrow">YOUR PERSONAL STARTING POINT</span>
          <h2>Let’s make this useful, {name}.</h2>
          <p>
            Choose a goal. We’ll start with the basics and build towards the
            situations you actually need.
          </p>
          {error && <p role="alert">{error}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              void call<GoalState>("goals", { goal, locale, level })
                .then((d) => {
                  setData(d);
                  setEditing(false);
                  router.replace("/journey");
                })
                .catch((e) => setError(e.message))
                .finally(() => setBusy(false));
            }}
          >
            <label>
              Where will you use the language?
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
              >
                {localeIds.map((l) => (
                  <option key={l} value={l}>
                    {
                      {
                        "fr-FR": "France",
                        "de-DE": "Germany",
                        "es-ES": "Spain",
                        "ja-JP": "Japan",
                      }[l]
                    }{" "}
                    · {languages[l].name}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend>What brings you here?</legend>
              {goalIds.map((id) => (
                <label className="goal-radio" key={id}>
                  <input
                    type="radio"
                    name="goal"
                    value={id}
                    checked={goal === id}
                    onChange={() => setGoal(id)}
                  />
                  <span>
                    <strong>{goalOptions[id].title}</strong>
                    <small>{goalOptions[id].detail}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            <label>
              Your starting point
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as "new" | "basics")}
              >
                <option value="new">I’m starting from hello</option>
                <option value="basics">I know some basics</option>
              </select>
            </label>
            {goal === "exam" && (
              <p className="goal-note">
                {examSources[locale].name}:{" "}
                {locale === "fr-FR"
                  ? "A1 starter preparation is available. A1 is a foundation, not proof of admission or work eligibility."
                  : "You can explore role-play and official exam information; a complete prep pack is not offered yet."}
              </p>
            )}
            <p className="goal-note">
              The complete structured pilot is France travel + DELF A1 starter
              preparation. Other goals have personalised AI role-play previews.
              No monthly subscription.
            </p>
            <button className="primary" disabled={busy}>
              {busy ? "Saving your plan…" : "Build my journey · start free"}
            </button>
            {data?.profile && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditing(false)}
              >
                Keep my current goal
              </button>
            )}
          </form>
          <p>
            <Link href="/account/withdraw">Restore a purchase →</Link>
          </p>
        </main>
      </div>
    );
  return (
    <GoalContext.Provider
      value={{
        data,
        refresh,
        edit: () => {
          setGoal(data.profile!.goal);
          setLocale(data.profile!.locale);
          setLevel(data.profile!.level);
          setEditing(true);
        },
      }}
    >
      {children}
    </GoalContext.Provider>
  );
}
