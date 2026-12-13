"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { languages, localeIds, type Locale } from "@/lib/locales";
import { sceneArt } from "@/lib/art";
import { useSpeech } from "./use-speech";
import { call as api } from "@/lib/client-api";
import { practicePacks, topicLabels, type PackId } from "@/lib/goals";
import { useGoal } from "./goal-gate";
import type { wallet } from "@/lib/server/credits";
import type {
  conversationStatus,
  readConversation,
  conversationList,
} from "@/lib/server/conversations";
type Wallet = ReturnType<typeof wallet> & {
  ai: Awaited<ReturnType<typeof conversationStatus>>;
};
type Chat = ReturnType<typeof readConversation>;
const topicNames = topicLabels;
const hello: Record<Locale, { text: string; english: string; hint: string }> = {
  "fr-FR": {
    text: "Bonjour ! Je m’appelle Noé. Comment tu t’appelles ?",
    english: "Hello! My name is Noé. What’s your name?",
    hint: "Je m’appelle… · My name is…",
  },
  "es-ES": {
    text: "¡Hola! Me llamo Noé. ¿Cómo te llamas?",
    english: "Hello! My name is Noé. What’s your name?",
    hint: "Me llamo… · My name is…",
  },
  "de-DE": {
    text: "Hallo! Ich heiße Noé. Wie heißt du?",
    english: "Hello! My name is Noé. What’s your name?",
    hint: "Ich heiße… · My name is…",
  },
  "ja-JP": {
    text: "こんにちは！ノエです。お名前は何ですか？",
    english: "Hello! I’m Noé. What’s your name?",
    hint: "…です。 · I’m…",
  },
};
const frenchOpeners: Partial<
  Record<
    keyof typeof topicNames,
    { text: string; english: string; hint: string }
  >
> = {
  airport: {
    text: "Bonjour. Quel est le motif de votre visite ?",
    english: "Hello. What is the purpose of your visit?",
    hint: "Je viens pour les vacances. · I am here on holiday.",
  },
  customs: {
    text: "Bonjour. Avez-vous une question sur votre bagage ?",
    english: "Hello. Do you have a question about your luggage?",
    hint: "Est-ce que je dois déclarer ceci ? · Do I need to declare this?",
  },
  hotel: {
    text: "Bonjour. Vous avez une réservation ?",
    english: "Hello. Do you have a reservation?",
    hint: "Oui, j’ai une réservation. · Yes, I have a reservation.",
  },
  driver: {
    text: "Bonjour ! Vous êtes bien mon chauffeur ?",
    english: "Hello! Are you my driver?",
    hint: "Oui, bonjour ! Où allez-vous ? · Yes, hello! Where are you going?",
  },
  kitchen: {
    text: "On prépare une soupe. Tu as les carottes ?",
    english: "We’re making soup. Do you have the carrots?",
    hint: "Oui, j’ai les carottes. · Yes, I have the carrots.",
  },
  campus: {
    text: "Salut ! Tu étudies quoi ?",
    english: "Hi! What do you study?",
    hint: "J’étudie la médecine. · I study medicine.",
  },
  exam: {
    text: "Bonjour. Présentez-vous, s’il vous plaît.",
    english: "Hello. Please introduce yourself.",
    hint: "Je m’appelle… · My name is…",
  },
};
export default function Conversations() {
  const goal = useGoal();
  const router = useRouter();
  const refreshGoal = goal?.refresh;
  const [credits, setCredits] = useState<Wallet | null>(null),
    [chat, setChat] = useState<Chat | null>(null),
    [saved, setSaved] = useState<ReturnType<typeof conversationList>>([]),
    [locale, setLocale] = useState<Locale>(
      goal?.data.profile?.locale || "fr-FR",
    ),
    [topic, setTopic] = useState<keyof typeof topicNames>("cafe"),
    [text, setText] = useState(""),
    [busy, setBusy] = useState(false),
    [hasPending, setHasPending] = useState(false),
    [checking, setChecking] = useState(true),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [hint, setHint] = useState(false),
    [topupOpen, setTopupOpen] = useState(false);
  const pending = useRef<{
      requestId: string;
      conversationId: string;
      text: string;
      modality: "text" | "speech";
    } | null>(null),
    sending = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [chat?.turns.length]);
  const speech = useSpeech({
    locale: chat?.locale || locale,
    audio: true,
    slow: true,
    scope: `conversation:${chat?.id || "new"}`,
    onTranscript: (t) => void send(t, "speech"),
    onNotice: setNotice,
  });
  async function refresh() {
    const w = await api<Wallet>("credits");
    setCredits(w);
    setSaved(await api("conversations"));
    return w;
  }
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const params = new URLSearchParams(location.search);
        const requestedPack = params.get("pack");
        if (requestedPack && requestedPack in practicePacks) {
          setTopupOpen(true);
        }
        const requestedTopic = params.get("topic");
        if (requestedTopic && requestedTopic in topicNames)
          setTopic(requestedTopic as keyof typeof topicNames);
        else if (goal?.data.profile)
          setTopic(
            goal.data.profile.goal === "exam" &&
              goal.data.profile.locale !== "fr-FR"
              ? "cafe"
              : (
                  {
                    travel: "airport",
                    driver: "driver",
                    cooking: "kitchen",
                    study: "campus",
                    exam: "exam",
                  } as const
                )[goal.data.profile.goal],
          );

        if (params.get("payment") === "cancelled") {
          setNotice("Checkout closed. Check your balance before trying again.");
          setTopupOpen(true);
        }
        if (params.get("payment") === "pending")
          setNotice(
            "Checking your top-up. Credits appear after payment is verified.",
          );
        let w = await api<Wallet>("credits");
        for (
          let i = 0;
          alive &&
          params.get("payment") === "pending" &&
          w.purchases.some((p) => p.status === "pending") &&
          i < 5;
          i++
        ) {
          await new Promise((r) => setTimeout(r, 2000));
          w = await api<Wallet>("credits");
        }
        if (!alive) return;
        setCredits(w);
        setSaved(await api("conversations"));
        const verifiedPurchase =
          w.purchases.find(
            (p) => p.pack === (requestedPack || "conversation-50"),
          ) || w.purchases[0];
        if (verifiedPurchase?.status === "paid")
          sessionStorage.removeItem(
            "playtalk-topup-" + (requestedPack || "conversation-50"),
          );
        if (
          params.get("payment") === "pending" &&
          requestedPack &&
          requestedPack !== "conversation-50" &&
          w.ownedPacks.includes(requestedPack as PackId)
        ) {
          await refreshGoal?.();
          router.push("/journey");
          return;
        }
        if (
          params.has("payment") &&
          (!w.purchases.some((p) => p.status === "pending") ||
            params.get("payment") === "cancelled")
        )
          history.replaceState(null, "", "/conversations");
        if (params.get("payment") === "pending")
          setNotice(
            verifiedPurchase?.status === "paid"
              ? "Payment confirmed. Your practice credits are ready."
              : "Payment hasn’t been confirmed yet. Check again before retrying payment.",
          );
        const stored = sessionStorage.getItem("playtalk-conversation");
        if (stored) {
          try {
            const c = await api<Chat>(`conversations/${stored}`);
            if (
              alive &&
              (!params.has("topic") ||
                (c.topic === requestedTopic &&
                  c.locale === goal?.data.profile?.locale))
            ) {
              setChat(c);
              setLocale(c.locale);
              setTopic(c.topic);
            }
          } catch {
            sessionStorage.removeItem("playtalk-conversation");
          }
        }
      } catch (e) {
        if (alive) setError((e as Error).message);
      } finally {
        if (alive) setChecking(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [goal?.data.profile, refreshGoal, router]);
  async function start() {
    if (sending.current) return;
    setBusy(true);
    setError("");
    try {
      const c = await api<Chat>("conversations/start", {
        requestId: crypto.randomUUID(),
        locale,
        topic,
      });
      setChat(c);
      setHint(false);
      sessionStorage.setItem("playtalk-conversation", c.id);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function send(value: string, modality: "text" | "speech") {
    if (!chat || sending.current || !value.trim()) return;
    if (
      pending.current &&
      (pending.current.text !== value.trim() ||
        pending.current.modality !== modality)
    ) {
      setError(
        "Retry your saved reply first, or clear it before sending something new.",
      );
      return;
    }
    sending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    speech.stopAudio();
    pending.current ||= {
      requestId: crypto.randomUUID(),
      conversationId: chat.id,
      text: value.trim(),
      modality,
    };
    setHasPending(true);
    try {
      const result = await api<Chat & { wallet: ReturnType<typeof wallet> }>(
        "conversations/reply",
        pending.current,
      );
      setChat(result);
      setCredits((old) => (old ? { ...old, ...result.wallet } : null));
      pending.current = null;
      setHasPending(false);
      setText("");
      setHint(false);
      setNotice("Reply saved · 1 credit used.");
    } catch (e) {
      setError((e as Error).message);
      try {
        await refresh();
      } catch {
        /* Keep the original retryable reply. */
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  const last = chat?.turns.at(-1),
    greeting =
      (chat?.locale || locale) === "fr-FR"
        ? frenchOpeners[chat?.topic || topic] || hello["fr-FR"]
        : hello[chat?.locale || locale];
  return (
    <div className="conversation-app">
      <a className="skip" href="#conversation-main">
        Skip to conversation
      </a>
      <header className="conversation-header">
        <Link
          href="/"
          className="conversation-brand"
          aria-label="PlayTalk home"
        >
          playtalk.
        </Link>
        <nav aria-label="Main navigation">
          <Link href="/stories?view=stories">Stories</Link>
          <Link href="/conversations" aria-current="page">
            AI conversations
          </Link>
          <Link href="/stories?view=settings">Account</Link>
        </nav>
        <button
          onClick={() => setTopupOpen(!topupOpen)}
          aria-expanded={topupOpen}
        >
          {checking
            ? "Checking credits…"
            : credits
              ? credits.missionIncluded
                ? "Mission practice included"
                : `${credits.available} trial / saved replies`
              : "Balance unavailable"}{" "}
          · Details
        </button>
      </header>
      <main id="conversation-main" className="conversation-layout">
        <aside className="conversation-intro">
          <span className="eyebrow">
            A LITTLE PRACTICE. A REAL CONVERSATION.
          </span>
          <h1>
            Find your words.
            <br />
            For your next step.
          </h1>
          <p>
            Practise the situations that matter to you. Noé plays the other
            person, with patient replies and English help.
          </p>
          <div className="conversation-cover">
            <Image
              src={sceneArt(
                ["airport", "customs"].includes(chat?.topic || topic)
                  ? "airport"
                  : (chat?.topic || topic) === "hotel"
                    ? "hotel"
                    : (chat?.topic || topic) === "kitchen"
                      ? "market"
                      : (chat?.topic || topic) === "campus"
                        ? "reading"
                        : "cafe",
              )}
              alt="The setting for your chosen practice situation"
              width={900}
              height={600}
            />
            <span>Noé · Your patient practice partner</span>
          </div>
          <p className="conversation-rule">
            <strong>
              {credits?.missionIncluded
                ? "AI practice is included with your Mission."
                : "3 free trial replies. Keep learning with a one-time Mission."}
            </strong>
            <br />
            English meanings, hints, listening and failed replies are free. Your
            saved reply balance is preserved.
          </p>
          <Link href="/france">← Back to the free France journey</Link>
        </aside>
        <section
          className="conversation-panel"
          aria-label="Conversation practice"
        >
          {topupOpen && (
            <section
              className="conversation-topup"
              aria-label="Conversation credit status"
            >
              <h2>Learn with a one-time Mission.</h2>
              <p>
                Your saved reply balance is preserved. Active Missions include
                AI practice. Use saved replies for AI conversations, or continue
                the free scout. Choose a one-time Mission to unlock the complete
                pilot.
              </p>
              <Link href="/journey">Continue my journey →</Link>
              <button onClick={() => setTopupOpen(false)}>
                Keep practising
              </button>
            </section>
          )}
          {error && (
            <div className="conversation-error" role="alert">
              <p>{error}</p>
              {hasPending && (
                <>
                  <button
                    disabled={busy}
                    onClick={() =>
                      void send(
                        pending.current!.text,
                        pending.current!.modality,
                      )
                    }
                  >
                    Retry saved reply · no duplicate charge
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      pending.current = null;
                      setHasPending(false);
                      setError("");
                    }}
                  >
                    Clear saved reply
                  </button>
                </>
              )}
            </div>
          )}
          {notice && (
            <p role="status" className="conversation-notice">
              {notice}
            </p>
          )}
          {!checking && credits?.ai.available === false && (
            <p className="conversation-notice">
              Noé is offline for a moment. Your credits are safe. Please check
              again before topping up.
            </p>
          )}
          {!chat ? (
            <div className="conversation-start">
              <h2>Where shall we begin?</h2>
              <p>A relaxed chat, with English help whenever you need it.</p>
              <label>
                Conversation language
                <select
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as Locale)}
                >
                  {localeIds.map((l) => (
                    <option key={l} value={l}>
                      {languages[l].name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                What’s happening?
                <select
                  value={topic}
                  onChange={(e) =>
                    setTopic(e.target.value as keyof typeof topicNames)
                  }
                >
                  {Object.entries(topicNames)
                    .filter(
                      ([id]) => locale === "fr-FR" || !id.startsWith("exam"),
                    )
                    .map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                </select>
              </label>
              <button
                className="conversation-primary"
                disabled={busy || checking || !credits}
                onClick={start}
              >
                Meet Noé · free introduction
              </button>
              <small>
                Sending your first message uses 1 credit when the AI reply is
                saved.
              </small>
            </div>
          ) : (
            <>
              <div className="conversation-title">
                <div>
                  <span className="eyebrow">
                    {languages[chat.locale].name} · {topicNames[chat.topic]}
                  </span>
                  <h2>You & Noé</h2>
                </div>
                <button
                  disabled={busy || speech.recording || hasPending}
                  onClick={() => {
                    speech.stopAudio();
                    setChat(null);
                    sessionStorage.removeItem("playtalk-conversation");
                  }}
                >
                  New conversation
                </button>
              </div>
              <div
                className="conversation-messages"
                ref={log}
                role="log"
                aria-label="Saved conversation"
              >
                <article className="conversation-bubble">
                  <small>NOÉ · FREE INTRODUCTION</small>
                  <p lang={chat.locale}>{greeting.text}</p>
                  <p className="conversation-english">{greeting.english}</p>
                  <button
                    disabled={speech.audioLoading}
                    onClick={() => void speech.speak(greeting.text)}
                  >
                    Listen to introduction
                  </button>
                </article>
                {chat.turns.map((t) => (
                  <div key={t.id}>
                    {t.text ? (
                      <p className="conversation-you">{t.text}</p>
                    ) : (
                      <p className="conversation-you">Voice reply sent</p>
                    )}
                    <article className="conversation-bubble">
                      <small>NOÉ · 1 CREDIT USED</small>
                      <p lang={chat.locale}>{t.reply}</p>
                      <p className="conversation-english">{t.english}</p>
                      <button
                        disabled={speech.audioLoading}
                        onClick={() => void speech.speak(t.reply)}
                      >
                        Listen to Noé
                      </button>
                    </article>
                  </div>
                ))}
              </div>
              <div className="conversation-hint">
                <button aria-expanded={hint} onClick={() => setHint(!hint)}>
                  {hint ? "Hide hint" : "Help me answer · free"}
                </button>
                {hint && <p>{last?.hint || greeting.hint}</p>}
              </div>
              {speech.caption && speech.speaking && (
                <p className="conversation-caption" role="status">
                  {speech.caption}
                </p>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(text, "text");
                }}
                className="conversation-compose"
              >
                <label>
                  Your reply
                  <textarea
                    value={text}
                    maxLength={500}
                    disabled={busy || speech.recording || hasPending}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="A few words are enough…"
                  />
                </label>
                <div>
                  <button
                    type="button"
                    disabled={
                      busy ||
                      !(credits?.available || credits?.missionIncluded) ||
                      !credits.ai.available ||
                      hasPending
                    }
                    onClick={speech.mic}
                  >
                    {speech.recording
                      ? speech.micStopping
                        ? "Listening to your reply…"
                        : "Stop & send · 1 credit on reply"
                      : "Speak your reply"}
                  </button>
                  <button
                    className="conversation-primary"
                    disabled={
                      busy ||
                      speech.recording ||
                      !text.trim() ||
                      !(credits?.available || credits?.missionIncluded) ||
                      !credits.ai.available ||
                      hasPending
                    }
                  >
                    {busy && hasPending
                      ? "Noé is replying…"
                      : credits?.missionIncluded
                        ? "Send · included"
                        : "Send · 1 credit"}
                  </button>
                </div>
                {speech.recording && (
                  <>
                    <meter
                      aria-label="Microphone input level"
                      min={0}
                      max={1}
                      value={speech.micLevel || 0}
                    />
                    <button type="button" onClick={speech.cancelRecording}>
                      Cancel recording · free
                    </button>
                  </>
                )}
                <small>
                  Active Mission practice is included. Saved reply balances are
                  used only outside Mission access. Audio is transcribed
                  locally; messages stay on this Mac’s app server. AI can make
                  mistakes.
                </small>
              </form>
              {credits &&
                !(credits.available || credits.missionIncluded) &&
                !busy && (
                  <div className="conversation-topup">
                    <h3>Your trial replies are complete.</h3>
                    <p>
                      Unlock a one-time Mission for more practice. Your free
                      scout lesson remains available.
                    </p>
                    <button onClick={() => setTopupOpen(true)}>
                      See credit status
                    </button>
                    <Link href="/france">Keep learning free</Link>
                  </div>
                )}
            </>
          )}
          <div className="conversation-balance">
            <Link href="/missions/france-arrival-sprint">
              Explore one-time Missions →
            </Link>
            <span>
              {credits
                ? credits.missionIncluded
                  ? "AI practice included with your Mission"
                  : `${credits.available} trial / saved replies available`
                : "Balance unavailable"}
              {credits?.held ? " · 1 reply in progress" : ""}
            </span>
            <button
              disabled={busy || checking}
              onClick={() => {
                setChecking(true);
                setError("");
                void refresh()
                  .catch((e) => setError(e.message))
                  .finally(() => setChecking(false));
              }}
            >
              Check credits
            </button>
          </div>
          {saved.length > 0 && (
            <details className="conversation-saved">
              <summary>Saved conversations</summary>
              {saved.map((c) => (
                <button
                  key={c.id}
                  disabled={busy || speech.recording || hasPending}
                  onClick={() => {
                    setError("");
                    void api<Chat>(`conversations/${c.id}`)
                      .then((x) => {
                        setChat(x);
                        setLocale(x.locale);
                        setTopic(x.topic);
                        sessionStorage.setItem("playtalk-conversation", x.id);
                      })
                      .catch((e) => setError(e.message));
                  }}
                >
                  {languages[c.locale].name} · {topicNames[c.topic]}
                </button>
              ))}
            </details>
          )}
          {credits && credits.history.length > 0 && (
            <details className="conversation-history">
              <summary>Credit activity</summary>
              <ul>
                {credits.history.map((h, i) => (
                  <li key={i}>
                    <span>
                      {{
                        starter: "Welcome credits",
                        topup: "Practice / credit purchase",
                        conversation: "Saved AI reply",
                        payment_reversal: "Payment refund or review",
                        restored: "Payment reverified",
                      }[h.kind] || h.kind}
                    </span>
                    <strong>
                      {h.delta > 0 ? "+" : ""}
                      {h.delta}
                    </strong>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </main>
    </div>
  );
}
