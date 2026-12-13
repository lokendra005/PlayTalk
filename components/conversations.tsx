"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { languages, localeIds, type Locale } from "@/lib/locales";
import { sceneArt } from "@/lib/art";
import { useSpeech } from "./use-speech";
import { call as api } from "@/lib/client-api";
import { topicLabels } from "@/lib/goals";
import { useGoal } from "./goal-gate";
import type { wallet } from "@/lib/server/credits";
import type {
  conversationStatus,
  readConversation,
  conversationList,
} from "@/lib/server/conversations";
type Allowance = ReturnType<typeof wallet> & {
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
  const [allowance, setAllowance] = useState<Allowance | null>(null),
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
    [detailsOpen, setDetailsOpen] = useState(false);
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
    const w = await api<Allowance>(
      `conversations/allowance?locale=${chat?.locale || locale}&topic=${chat?.topic || topic}`,
    );
    setAllowance(w);
    setSaved(await api("conversations"));
    return w;
  }
  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams(location.search),
      requested = params.get("topic");
    const chosen =
      requested && requested in topicNames
        ? (requested as keyof typeof topicNames)
        : goal?.data.profile?.goal === "exam" &&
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
            )[goal?.data.profile?.goal || "travel"];
    void Promise.resolve().then(() => {
      if (alive) setTopic(chosen);
    });
    void (async () => {
      try {
        const stored = sessionStorage.getItem("playtalk-conversation");
        if (stored) {
          try {
            const c = await api<Chat>(`conversations/${stored}`);
            if (
              alive &&
              (!requested ||
                (c.topic === requested &&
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
        if (alive) setSaved(await api("conversations"));
      } catch (e) {
        if (alive) setError((e as Error).message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [goal?.data.profile]);
  useEffect(() => {
    let alive = true;
    void api<Allowance>(
      `conversations/allowance?locale=${chat?.locale || locale}&topic=${chat?.topic || topic}`,
    )
      .then((a) => {
        if (alive) {
          setAllowance(a);
          setChecking(false);
        }
      })
      .catch((e) => {
        if (alive) {
          setError(e.message);
          setChecking(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [chat?.locale, chat?.topic, locale, topic]);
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
      const result = await api<Chat & { allowance: ReturnType<typeof wallet> }>(
        "conversations/reply",
        pending.current,
      );
      setChat(result);
      setAllowance((old) => (old ? { ...old, ...result.allowance } : null));
      pending.current = null;
      setHasPending(false);
      setText("");
      setHint(false);
      setNotice("Reply saved · AI practice included.");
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
        : hello[chat?.locale || locale],
    hintText = last?.hint || greeting.hint,
    hintPhrase = hintText.split("·")[0].trim();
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
          onClick={() => setDetailsOpen(!detailsOpen)}
          aria-expanded={detailsOpen}
        >
          {checking
            ? "Checking daily allowance…"
            : allowance
              ? `${allowance.remaining} replies left today`
              : "Daily allowance unavailable"}{" "}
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
          <p>A patient partner. Real situations. English help.</p>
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
            <strong>{"AI practice included. Daily fair-use limit."}</strong>
          </p>
          <Link href="/france">← Back to the free France journey</Link>
        </aside>
        <section
          className="conversation-panel"
          aria-label="Conversation practice"
        >
          {detailsOpen && (
            <section
              className="conversation-topup"
              aria-label="Daily AI practice allowance"
            >
              <h2>Learn with a one-time Mission.</h2>
              <p>
                Replies reset at midnight UTC. Hints, listening and failed
                replies don’t count. Mission owners get more practice in their
                scenarios.
              </p>
              <Link href="/journey">Continue my journey →</Link>
              <button onClick={() => setDetailsOpen(false)}>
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
                    Retry saved reply · counted once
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
          {!checking && allowance?.ai.available === false && (
            <p className="conversation-notice">
              Noé is offline for a moment. Your daily allowance is safe. Try
              again shortly.
            </p>
          )}
          {!chat ? (
            <div className="conversation-start">
              <h2>Where shall we begin?</h2>
              <p>Choose a situation and start talking.</p>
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
                disabled={busy || checking || !allowance}
                onClick={start}
              >
                Meet Noé · free introduction
              </button>
              <small>
                A reply counts towards today’s allowance only after it is saved.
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
                      <small>NOÉ · YOUR PRACTICE PARTNER</small>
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
                {hint && (
                  <>
                    <p>{hintText}</p>
                    <button
                      type="button"
                      disabled={
                        speech.audioLoading || speech.recording || !hintPhrase
                      }
                      onClick={() => void speech.speak(hintPhrase, chat.locale)}
                    >
                      {speech.audioLoading
                        ? "Preparing voice…"
                        : "Listen to hint"}
                    </button>
                    {speech.speaking && (
                      <button type="button" onClick={speech.stopAudio}>
                        Stop audio
                      </button>
                    )}
                  </>
                )}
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
                      !allowance?.remaining ||
                      !allowance.ai.available ||
                      hasPending
                    }
                    onClick={speech.mic}
                  >
                    {speech.recording
                      ? speech.micStopping
                        ? "Listening to your reply…"
                        : "Stop & send my voice"
                      : "Speak your reply"}
                  </button>
                  <button
                    className="conversation-primary"
                    disabled={
                      busy ||
                      speech.recording ||
                      !text.trim() ||
                      !allowance?.remaining ||
                      !allowance.ai.available ||
                      hasPending
                    }
                  >
                    {busy && hasPending ? "Noé is replying…" : "Send reply"}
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
                  AI practice included. Daily fair-use limit. Audio is
                  transcribed locally; messages stay on this Mac’s app server.
                  AI can make mistakes.
                </small>
              </form>
              {allowance && !allowance.remaining && !busy && (
                <div className="conversation-topup">
                  <h3>Today’s practice is complete.</h3>
                  <p>
                    Your replies reset at midnight UTC. Lessons and stories
                    remain available.
                  </p>
                  <button onClick={() => setDetailsOpen(true)}>
                    See daily allowance
                  </button>
                  <Link href="/france">Keep learning free</Link>
                </div>
              )}
            </>
          )}
          <div className="conversation-balance">
            <Link href={`/pricing?locale=${chat?.locale || locale}`}>
              Explore Missions & pricing →
            </Link>
            <span>
              {allowance
                ? `${allowance.remaining} replies left today`
                : "Daily allowance unavailable"}
              {allowance?.held ? " · 1 reply in progress" : ""}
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
              Refresh daily allowance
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
        </section>
      </main>
    </div>
  );
}
