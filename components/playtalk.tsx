"use client";
import { useEffect, useState, useRef, useEffectEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { StoryScene } from "./story-scene";
import { sceneArt } from "@/lib/art";
import { languages, localeIds, type Locale } from "@/lib/locales";
import { useSpeech } from "./use-speech";
import { useAccount } from "./auth-gate";
import { GoalPricing } from "./goal-journey";
import type { library, view } from "@/lib/server/game";
import type { status } from "@/lib/server/billing";
type Game = ReturnType<typeof view>;
type Library = ReturnType<typeof library>;
type Billing = ReturnType<typeof status>;
type Prefs = {
  audio: boolean;
  slow: boolean;
  largeText: boolean;
  comfort: "new" | "basics";
  voiceEs?: string;
  voiceFr?: string;
  voiceDe?: string;
  voiceJa?: string;
};
type Learning = {
  serverTime: number;
  items: {
    item: string;
    phrase: string;
    prompt: string;
    due: number;
    stage: number;
  }[];
  evidence: {
    skill: string;
    outcome: string;
    modality: string;
    count: number;
  }[];
};
const uid = () => crypto.randomUUID();
async function api<T>(
  path: string,
  body?: unknown,
  refreshed = false,
  busyRetries = 0,
): Promise<T> {
  const res = await fetch(`/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok && data.error.code === "BILLING_BUSY" && busyRetries < 3) {
    await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** busyRetries));
    return api<T>(path, body, refreshed, busyRetries + 1);
  }
  if (!data.ok && data.error.code === "BILLING_SYNC" && !refreshed) {
    await api("billing/status", undefined, true);
    return api<T>(path, body, true);
  }
  if (!data.ok)
    throw Object.assign(new Error(data.error.message), {
      code: data.error.code,
    });
  return data.data;
}
const labels: Record<string, string> = {
  greet: "Greet someone politely",
  introduce: "Introduce yourself",
  ask_help: "Ask for help",
  repair: "Ask for clarification",
  numbers: "Use numbers and quantities",
  preference: "Express a preference",
  choose: "Compare and choose",
  invite: "Suggest a plan",
  routine: "Explain what you do",
  sequence: "Follow steps in order",

  find: "Find something missing",
  describe: "Describe an object",
  locate: "Ask for directions",
  order: "Make a polite request",
  time: "Understand times",
  possession: "Identify what is yours",
  confirm: "Confirm a detail",
  apologize: "Handle a misunderstanding",
};
export default function PlayTalk() {
  const accountContext = useAccount();
  const [screen, setScreen] = useState("stories"),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [paymentReturn, setPaymentReturn] = useState(""),
    [verifying, setVerifying] = useState(false);
  const [targetChapter, setTargetChapter] = useState<{
    edition: string;
    storyRun?: string;
  } | null>(null);
  const [locale, setLocale] = useState<Locale>("es-ES"),
    [genre, setGenre] = useState("All genres"),
    [catalog, setCatalog] = useState<Library>([]),
    [draft, setDraft] = useState(false);
  const [game, setGame] = useState<Game | null>(null),
    [answer, setAnswer] = useState(""),
    [billing, setBilling] = useState<Billing | null>(null),
    [learning, setLearning] = useState<Learning | null>(null),
    [name, setName] = useState("");
  const [prefs, setPrefs] = useState<Prefs>({
      audio: true,
      slow: false,
      largeText: false,
      comfort: "new",
    }),
    [consentKey, setConsentKey] = useState("");
  const extraNeeded = !!billing && billing.used >= billing.plan.included;
  const quoteKey = `${targetChapter?.edition}:${targetChapter?.storyRun}:${billing?.subscription?.paidThrough}:${extraNeeded}`;
  const consent = consentKey === quoteKey;
  const speechLocale = screen === "play" && game ? game.locale : locale;
  const voiceKey = languages[speechLocale].voiceKey;
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [audioRole, setAudioRole] = useState<
    "narrator" | "character" | "answer"
  >("narrator");
  const narrationRun = useRef(0);
  const [storyMode, setStoryMode] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const narratedScene = useRef("");
  const speech = useSpeech({
    locale: speechLocale,
    audio: prefs.audio,
    slow: prefs.slow,
    preferredVoice: prefs[voiceKey],
    scope: `${screen}:${game?.id}:${game?.node}:${speechLocale}`,
    onTranscript: (text) => {
      void submit("speech", selectedAnswer || undefined, text);
    },
    onNotice: setNotice,
  });
  const { mic } = speech;
  function speak(text: string) {
    setAudioRole("answer");
    return speech.speak(text);
  }
  async function narrateScene() {
    if (!game) return;
    const run = ++narrationRun.current;
    setAudioRole("narrator");
    const finished = await speech.speak(game.narrationEn, "en-GB");
    if (finished && run === narrationRun.current) {
      setAudioRole("character");
      await speech.speak(game.lineTarget, game.locale);
    }
  }
  function stopNarration() {
    narrationRun.current++;
    speech.stopAudio();
  }
  useEffect(() => {
    const key = game ? `${game.id}:${game.node}` : "";
    if (!storyMode || !prefs.audio || screen !== "play" || !key) {
      narratedScene.current = "";
      return;
    }
    if (narratedScene.current === key) return;
    narratedScene.current = key;
    void narrateScene();
  });

  const pending = useRef<{ path: string; body: unknown } | null>(null);
  const committing = useRef(false);
  const [awaitingRetry, setAwaitingRetry] = useState(false);
  const startFromLink = useEffectEvent((edition: string) =>
    openChapter(edition),
  );
  function navigate(s: string) {
    if (s === "billing") {
      setBilling(null);
      setVerifying(true);
    }
    if (
      s === "billing" &&
      screen === "play" &&
      game?.status === "active" &&
      game.number > 1
    ) {
      setTargetChapter({ edition: game.edition, storyRun: game.storyRun });
      sessionStorage.setItem(
        "playtalk-next",
        JSON.stringify({ edition: game.edition, storyRun: game.storyRun }),
      );
    }
    setConsentKey("");
    setPaymentReturn("");
    setScreen(s);
    setError("");
    setNotice("");
    const url = new URL(location.href);
    url.search = "";
    url.searchParams.set("view", s);
    if (s === "play" && game) url.searchParams.set("play", game.id);
    history.replaceState(null, "", url);
  }
  async function attempt(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  async function refreshLibrary() {
    const data = await api<{ stories: Library; draftPreview: boolean }>(
      "stories",
    );
    setCatalog(data.stories);
    setDraft(data.draftPreview);
  }
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        await api("session", {});
        const u = await api<{
          locale: string;
          name: string;
          prefs: Partial<Prefs>;
        }>("session");
        if (!alive) return;
        setLocale(u.locale as Locale);
        setName(u.name || "");
        setPrefs((p) => ({ ...p, ...u.prefs }));
        const data = await api<{ stories: Library; draftPreview: boolean }>(
          "stories",
        );
        setCatalog(data.stories);
        setDraft(data.draftPreview);
        const saved = sessionStorage.getItem("playtalk-next");
        if (saved) {
          try {
            setTargetChapter(JSON.parse(saved));
          } catch {
            sessionStorage.removeItem("playtalk-next");
          }
        }
        const url = new URL(location.href),
          s = url.searchParams.get("view") || "stories",
          play = url.searchParams.get("play");
        setPaymentReturn(url.searchParams.get("payment") || "");
        if (play) {
          const g = await api<Game>(`play/${play}`);
          setGame(g);
          setScreen("play");
        } else if (url.searchParams.has("edition")) {
          if (!alive) return;
          const chosenLocale = url.searchParams
            .get("edition")!
            .split(":")
            .at(-1);
          if (localeIds.includes(chosenLocale as Locale)) {
            await api("settings", { locale: chosenLocale });
            setLocale(chosenLocale as Locale);
          }
          await startFromLink(url.searchParams.get("edition")!);
        } else {
          const next = ["stories", "learn", "billing", "settings"].includes(s)
            ? s
            : "stories";
          setScreen(next);
          if (next !== s) {
            url.searchParams.set("view", next);
            history.replaceState(null, "", url);
          }
        }
        setReady(true);
      } catch (e) {
        if (alive) {
          setError(e instanceof Error ? e.message : "Could not connect.");
          setReady(true);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    let alive = true;
    if (!ready) return;
    void (async () => {
      try {
        if (screen === "billing") {
          setVerifying(true);
          for (let checks = 0; alive && checks < 6; checks++) {
            const b = await api<Billing>("billing/status");
            if (!alive) return;
            setBilling(b);
            if (
              paymentReturn !== "pending" ||
              !b.configured ||
              b.subscription?.status === "active"
            )
              break;
            if (checks < 5)
              await new Promise((resolve) => setTimeout(resolve, 2000));
          }
          if (alive) setVerifying(false);
        }
        if (screen === "learn") {
          const l = await api<Learning>(`learning?locale=${locale}`);
          if (alive) setLearning(l);
        }
      } catch (e) {
        if (alive) {
          setVerifying(false);
          setError(
            e instanceof Error ? e.message : "Could not load this page.",
          );
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [screen, locale, ready, paymentReturn]);
  async function changeLocale(value: string) {
    setLocale(value as Locale);
    await api("settings", { locale: value });
  }
  async function openChapter(
    edition: string,
    storyRun?: string,
    restart = false,
  ) {
    if (pending.current) {
      setError(
        "Retry the saved response or reload the saved game before starting another chapter.",
      );
      return;
    }
    setTargetChapter({ edition, storyRun });
    sessionStorage.setItem(
      "playtalk-next",
      JSON.stringify({ edition, storyRun }),
    );
    await attempt(async () => {
      const confirmed =
        consent &&
        targetChapter?.edition === edition &&
        targetChapter?.storyRun === storyRun;
      let g: Game;
      try {
        g = await api<Game>("play/start", {
          edition,
          requestId: uid(),
          storyRun,
          restart,
          confirm: confirmed,
          acceptExtra: confirmed && extraNeeded,
        });
      } catch (e) {
        if (
          e instanceof Error &&
          "code" in e &&
          [
            "PAYMENT_REQUIRED",
            "BILLING_SYNC",
            "PRICE_CONFIRM_REQUIRED",
            "REAUTHORIZE",
            "SPEND_CAP",
          ].includes(String(e.code))
        ) {
          navigate("billing");
          if (screen === "billing") {
            setBilling(await api<Billing>("billing/status"));
            setVerifying(false);
          }
          setNotice(
            String(e.code) === "SPEND_CAP"
              ? "You’ve reached this month’s limit. Replays stay free."
              : "Your chapter is saved. Continue below when you’re ready.",
          );
          return;
        }
        throw e;
      }
      setGame(g);
      setModelOpen(false);
      setSelectedAnswer(null);
      setAnswer("");
      setConsentKey("");
      setTargetChapter(null);
      sessionStorage.removeItem("playtalk-next");
      setScreen("play");
      const url = new URL(location.href);
      url.search = `?view=play&play=${g.id}`;
      history.replaceState(null, "", url);
    });
  }
  function applyResponse(g: Game & { feedback?: string }) {
    const advanced =
      !game ||
      game.id !== g.id ||
      game.node !== g.node ||
      game.status !== g.status;
    setGame(g);
    if (advanced) {
      setModelOpen(false);
      setSelectedAnswer(null);
      setAnswer("");
    }
    setNotice(g.feedback || "");
  }
  async function submit(
    kind: "continue" | "text" | "choice" | "speech",
    choiceId?: string,
    spokenAnswer?: string,
  ) {
    if (!game || committing.current) return;
    if (pending.current) {
      setError("Retry the saved response or reload the saved game first.");
      return;
    }
    committing.current = true;
    stopNarration();
    try {
      await attempt(async () => {
        const path = `play/${game.id}/action`,
          body = {
            requestId: uid(),
            expectedVersion: game.version,
            kind,
            ...(choiceId ? { choiceId } : {}),
            ...(kind === "text" || kind === "speech"
              ? { text: spokenAnswer ?? answer }
              : {}),
          };
        pending.current = { path, body };
        setAwaitingRetry(true);
        const g = await api<Game & { feedback?: string }>(path, body);
        pending.current = null;
        setAwaitingRetry(false);
        applyResponse(g);
        if (g.status === "completed") await refreshLibrary();
      });
    } finally {
      committing.current = false;
    }
  }
  async function retry() {
    const p = pending.current;
    if (!p || committing.current) return;
    committing.current = true;
    try {
      await attempt(async () => {
        applyResponse(await api<Game & { feedback?: string }>(p.path, p.body));
        pending.current = null;
        setAwaitingRetry(false);
      });
    } finally {
      committing.current = false;
    }
  }
  async function support(kind: "hint" | "translation" | "model") {
    if (!game || pending.current) return;
    await attempt(async () =>
      setGame(
        await api<Game>(`play/${game.id}/hint`, {
          requestId: uid(),
          expectedVersion: game.version,
          kind,
        }),
      ),
    );
  }
  async function chooseVoice(value: string) {
    const next = { ...prefs, [voiceKey]: value };
    setPrefs(next);
    await attempt(async () => {
      await api("settings", { prefs: next });
    });
  }
  const voiceControls = (
    <details className="speech-settings">
      <summary>Voice & playback</summary>
      <p>
        English is your support language. Listen and speak in{" "}
        {languages[speechLocale].name}.
      </p>
      <label>
        Pronunciation voice
        <select
          value={
            speech.voices.some((v) => v.voiceURI === prefs[voiceKey])
              ? prefs[voiceKey]
              : ""
          }
          onChange={(e) => chooseVoice(e.target.value)}
        >
          <option value="">
            {speech.recordedVoice
              ? `Automatic — recorded ${speech.recordedVoice}`
              : "Automatic — prefer a standard or enhanced voice"}
          </option>
          {speech.voices.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>
              {v.name} ({v.lang})
            </option>
          ))}
        </select>
      </label>
      <p className="muted">
        {speech.recordedVoice
          ? `Using recorded ${speech.recordedVoice}.`
          : speech.selected
            ? `Using ${speech.selected.name}.`
            : "Waiting for a matching voice…"}{" "}
        {speech.selected && `Voice language: ${speech.selected.lang}. `}
        {speech.selected &&
          speech.selected.lang.replaceAll("_", "-").toLowerCase() !==
            speechLocale.toLowerCase() &&
          `This accent differs from the story language (${speechLocale}). `}
        For more natural audio, choose an enhanced voice installed on your
        device.
      </p>
      <div className="actions">
        <button
          type="button"
          disabled={!prefs.audio || (!speech.selected && !speech.recordedVoice)}
          onClick={() => speak(languages[speechLocale].preview)}
        >
          Preview voice
        </button>
        {(speech.speaking || speech.audioLoading) && (
          <button type="button" onClick={speech.stopAudio}>
            Stop audio
          </button>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={prefs.slow}
            onChange={(e) => {
              const next = { ...prefs, slow: e.target.checked };
              setPrefs(next);
              void attempt(async () => {
                await api("settings", { prefs: next });
              });
            }}
          />
          Slower practice playback
        </label>
      </div>
    </details>
  );
  const activeStory = catalog.find((s) => s.id === game?.storyId);
  const count = catalog.reduce(
    (n, s) =>
      n + (s.editions.find((e) => e.locale === locale)?.chapters.length || 0),
    0,
  );
  return (
    <div
      className={`app story-app ${prefs.largeText ? "large-text" : ""} ${screen === "play" ? "is-playing" : ""}`}
    >
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header>
        <Link className="brand text-button" href="/" aria-label="PlayTalk home">
          <span className="brand-icon">p</span>playtalk
          <span className="brand-period">.</span>
        </Link>
        <nav aria-label="Main navigation">
          <button
            className={screen === "stories" ? "active" : ""}
            onClick={() => navigate("stories")}
          >
            Stories
          </button>
          <button
            className={screen === "learn" ? "active" : ""}
            onClick={() => navigate("learn")}
          >
            My phrasebook
          </button>
          <button onClick={() => navigate("billing")}>Billing</button>
        </nav>
        <button
          className="profile"
          onClick={() => navigate("settings")}
          aria-label="Open settings"
        >
          {name ? name[0].toUpperCase() : "You"}
        </button>
      </header>
      <main id="main">
        {!ready ? (
          <div className="loading">Opening your story…</div>
        ) : (
          <>
            {error && (
              <div className="alert" role="alert" aria-label="PlayTalk error">
                {error}
                <div className="actions">
                  {
                    <button
                      onClick={awaitingRetry ? retry : () => location.reload()}
                      disabled={busy}
                    >
                      {awaitingRetry ? "Retry saved request" : "Reload page"}
                    </button>
                  }
                  {game && (
                    <button
                      onClick={() =>
                        attempt(async () => {
                          const saved = await api<Game>(`play/${game.id}`);
                          pending.current = null;
                          setAwaitingRetry(false);
                          applyResponse(saved);
                        })
                      }
                      disabled={busy}
                    >
                      Reload saved game
                    </button>
                  )}
                  <button onClick={() => navigate("billing")}>
                    Open billing
                  </button>
                  {!!catalog.length && (
                    <button onClick={() => navigate("stories")}>
                      Back to stories
                    </button>
                  )}
                </div>
              </div>
            )}
            {notice && screen !== "play" && (
              <div className="notice" role="status">
                {notice}
              </div>
            )}
            {screen === "stories" && (
              <section className="library">
                <div className="section-top">
                  <div>
                    <span className="eyebrow">
                      SMALL ADVENTURES. USEFUL WORDS.
                    </span>
                    <h1>Pick your next chapter.</h1>
                    <p>
                      {count} draft chapters in {languages[locale].name}. Start
                      any opening for free.
                    </p>
                  </div>
                  <div className="filters">
                    <label>
                      Language
                      <select
                        value={locale}
                        onChange={(e) =>
                          attempt(() => changeLocale(e.target.value))
                        }
                      >
                        {localeIds.map((id) => (
                          <option key={id} value={id}>
                            {languages[id].name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Genre
                      <select
                        value={genre}
                        onChange={(e) => setGenre(e.target.value)}
                      >
                        {[
                          "All genres",
                          "Mystery",
                          "Adventure",
                          "Everyday life & comedy",
                        ].map((g) => (
                          <option key={g}>{g}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
                {draft ? (
                  <div className="draft-note">
                    Draft stories · Language review is in progress.
                  </div>
                ) : (
                  <p>New stories are on their way. Check back soon.</p>
                )}
                <div className="story-grid">
                  {locale === "fr-FR" &&
                    (genre === "All genres" || genre === "Adventure") && (
                      <Link className="story-city-banner" href="/france">
                        <span>STORY 01 · ADVENTURE · FRANCE</span>
                        <strong>The Lantern Promise</strong>
                        <p>
                          Bring back a lantern festival, meet your neighbours
                          and shape the neighbourhood through voice quests.
                        </p>
                        <b>Enter the city ↗</b>
                      </Link>
                    )}
                  {catalog
                    .filter(
                      (s) =>
                        s.editions.some((e) => e.locale === locale) &&
                        (genre === "All genres" || s.genre === genre),
                    )
                    .map((s) => (
                      <article className="story-card" key={s.id}>
                        <div className="story-art">
                          <Image
                            width={900}
                            height={900}
                            unoptimized
                            src={sceneArt(s.art)}
                            alt={`${s.place}, the fictional setting of ${s.title}`}
                          />
                          <span className="tag">{s.genre}</span>
                        </div>
                        <div className="story-body">
                          <span className="eyebrow">
                            STORY{" "}
                            {String(
                              catalog.indexOf(s) + (locale === "fr-FR" ? 2 : 1),
                            ).padStart(2, "0")}{" "}
                            · {s.place} · BEGINNER
                          </span>
                          <h2>{s.title}</h2>
                          <p>{s.hook}</p>
                          <div className="chapter-list">
                            {s.editions
                              .find((e) => e.locale === locale)!
                              .chapters.map((c) => (
                                <button
                                  key={c.id}
                                  disabled={busy}
                                  onClick={() =>
                                    openChapter(c.id, c.activeStoryRun)
                                  }
                                >
                                  <span>
                                    {c.number.toString().padStart(2, "0")}
                                    <strong>{c.title}</strong>
                                  </span>
                                  <small>
                                    {c.active
                                      ? "Resume"
                                      : c.earned
                                        ? "Replay free"
                                        : c.number === 1
                                          ? "Free"
                                          : "Free"}
                                  </small>
                                </button>
                              ))}
                          </div>
                        </div>
                      </article>
                    ))}
                </div>
              </section>
            )}
            {screen === "play" && game && (
              <section className="game">
                <div className="game-top">
                  <button
                    className="text-button"
                    onClick={() => {
                      void refreshLibrary();
                      navigate("stories");
                    }}
                  >
                    ‹ Save & library
                  </button>
                  <span>
                    {activeStory?.title}{" "}
                    <span className="muted">/ Chapter {game.number}</span>
                  </span>
                  <span className="tag">{languages[game.locale].name}</span>
                </div>
                {game.journey && (
                  <aside
                    className="character-journey"
                    aria-label="Your character journey"
                  >
                    <span className="chapter-pill">{game.number} / 3</span>
                    <div>
                      <span className="eyebrow">{game.journey.title}</span>
                      <strong className="journey-act">
                        {game.journey.act}
                      </strong>
                    </div>
                    <details>
                      <summary>Story so far</summary>
                      <p>{game.episode?.question}</p>
                      <p>{game.journey.stakes}</p>
                      <small>
                        {game.status === "completed"
                          ? game.journey.growth
                          : game.journey.relationship}
                      </small>
                    </details>
                  </aside>
                )}
                <div className="game-grid">
                  <div className="world-panel">
                    <StoryScene
                      title={game.title}
                      number={game.number}
                      art={game.sceneArt}
                      speaker={game.speaker}
                      character={game.character}
                      lineTarget={game.lineTarget}
                      lineEn={game.lineEn}
                      narration={game.narrationEn}
                      discovery={game.episode?.discoveries.at(-1)}
                      caption={speech.caption}
                      speaking={speech.speaking}
                      loading={speech.audioLoading}
                      role={audioRole}
                      locale={game.locale}
                      sceneKey={`${game.id}:${game.sceneArt}:${game.speaker}`}
                      completed={game.status === "completed"}
                      onNarrate={() => void narrateScene()}
                      onCharacter={() => {
                        setAudioRole("character");
                        void speech.speak(game.lineTarget);
                      }}
                      onStop={() => {
                        setStoryMode(false);
                        stopNarration();
                      }}
                      storyMode={storyMode}
                      onStoryMode={() => {
                        if (storyMode) stopNarration();
                        setStoryMode(!storyMode);
                      }}
                    />
                  </div>
                  <div className="dialogue-panel">
                    {notice && !speech.recording && (
                      <div className="play-feedback" role="status">
                        {notice.includes("moved the story")
                          ? "Nice work. The story is moving."
                          : notice}
                      </div>
                    )}
                    {game.guide ? (
                      <>
                        <span className="eyebrow">YOUR PHRASE GUIDE</span>
                        <h2>A few words before you go.</h2>
                        <div className="learning-goals">
                          <span className="eyebrow">
                            {game.number === 1
                              ? "GUIDED FOUNDATIONS"
                              : game.number === 2
                                ? "RECALL IN CONTEXT"
                                : "APPLY & RESOLVE"}
                          </span>
                          {game.goals.map((skill) => (
                            <p key={skill}>
                              {labels[skill] || skill.replaceAll("_", " ")}
                            </p>
                          ))}
                        </div>
                        <p>{game.guide.grammar}</p>
                        {voiceControls}
                        <details
                          className="phrase-preparation"
                          open={game.number === 1}
                        >
                          <summary>
                            {game.number === 1
                              ? "Listen, then try your first conversation"
                              : "Need a refresher? Open the phrase guide"}
                          </summary>
                          <div className="phrase-list">
                            {game.guide.items.map((item, i) => (
                              <div key={i}>
                                <button
                                  className="audio"
                                  aria-label={`Listen to ${item.phrase}`}
                                  onClick={() => speak(item.phrase)}
                                >
                                  ♪
                                </button>
                                <div>
                                  <strong lang={game.locale}>
                                    {item.phrase}
                                  </strong>
                                  <small lang="en">{item.meaning}</small>
                                </div>
                              </div>
                            ))}
                          </div>
                        </details>
                        <p className="muted">
                          Bring along: {game.guide.recycled.join(" · ")}
                        </p>
                        <button
                          className="primary"
                          disabled={busy}
                          onClick={() => submit("continue")}
                        >
                          Step into the story
                        </button>
                      </>
                    ) : game.status === "completed" ? (
                      <>
                        <span className="eyebrow">CHAPTER COMPLETE</span>
                        <h2>{game.journey?.act || game.title}</h2>
                        <p>{game.episode?.payoff || game.ending}</p>
                        {game.episode?.cliffhanger && (
                          <aside
                            className="chapter-next"
                            aria-label={
                              game.next
                                ? "Next in the story"
                                : "Your story’s final moment"
                            }
                          >
                            <strong>
                              {game.next
                                ? "The story isn’t over…"
                                : "One last moment"}
                            </strong>
                            <p>{game.episode.cliffhanger}</p>
                          </aside>
                        )}
                        <div className="evidence">
                          {game.goals.map((skill) => (
                            <div key={skill}>
                              <strong>
                                {labels[skill] || skill.replaceAll("_", " ")}
                              </strong>
                              <small>
                                {game.evidence.some(
                                  (e) =>
                                    e.skill === skill &&
                                    e.outcome === "independent_transfer",
                                )
                                  ? "Applied in a new written context"
                                  : game.evidence.some(
                                        (e) =>
                                          e.skill === skill &&
                                          e.outcome === "independent_recall",
                                      )
                                    ? "Recalled independently"
                                    : game.evidence.some(
                                          (e) =>
                                            e.skill === skill &&
                                            [
                                              "recognition",
                                              "assisted_recall",
                                            ].includes(e.outcome),
                                        )
                                      ? "Practiced with support"
                                      : "Introduced; independent use not assessed"}
                              </small>
                            </div>
                          ))}
                        </div>
                        <h3>Three little things to remember.</h3>
                        {game.recap.map((t, i) => (
                          <Review
                            key={t.id}
                            index={i}
                            task={t}
                            onResult={setNotice}
                            onSpeak={speak}
                          />
                        ))}
                        <div className="actions">
                          {game.next && (
                            <button
                              className="primary"
                              disabled={busy}
                              onClick={() =>
                                openChapter(game.next!, game.storyRun)
                              }
                            >
                              Continue the story
                            </button>
                          )}
                          <button
                            onClick={() =>
                              openChapter(
                                `${game.storyId}:c1:${game.locale}`,
                                undefined,
                                true,
                              )
                            }
                            disabled={busy}
                          >
                            Try another route
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div
                          className="progress"
                          aria-label={`Chapter progress ${Math.round(game.progress * 100)} percent`}
                        >
                          <span style={{ width: `${game.progress * 100}%` }} />
                        </div>
                        <span className="eyebrow">
                          {game.scene?.phase === "branch"
                            ? "YOUR STORY, YOUR CHOICE"
                            : game.scene?.phase === "transfer"
                              ? "TRY IT SOMEWHERE NEW"
                              : "YOUR TURN"}
                        </span>
                        <h2>{game.scene?.prompt}</h2>
                        {game.scene?.phase !== "branch" && (
                          <>
                            <div
                              className="learning-support"
                              aria-label="Learning support"
                            >
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => support("hint")}
                              >
                                Get a hint
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => support("translation")}
                              >
                                Translate to English
                              </button>
                            </div>
                            {game.scene?.hint && (
                              <aside
                                className="hint-box"
                                aria-label="Hint"
                                aria-live="polite"
                              >
                                <strong>A hint, in English</strong>
                                <p>{game.scene.hint}</p>
                              </aside>
                            )}
                            {game.scene?.translationEn && (
                              <aside
                                className="translation-box"
                                aria-label="English translation"
                              >
                                <strong>In English</strong>
                                <p lang="en">{game.scene.instructionEn}</p>
                                <small>Response meaning</small>
                                <p lang="en">{game.scene.translationEn}</p>
                              </aside>
                            )}
                          </>
                        )}

                        {game.scene?.model && modelOpen && (
                          <div className="model">
                            <span>A PHRASE TO HELP</span>
                            <p lang={game.locale}>{game.scene.model}</p>
                            <button
                              className="text-button"
                              onClick={() => speak(game.scene!.model!)}
                            >
                              ♪ Listen to the phrase
                            </button>
                            {(speech.speaking || speech.audioLoading) && (
                              <button
                                className="text-button"
                                type="button"
                                onClick={speech.stopAudio}
                              >
                                Stop audio
                              </button>
                            )}
                          </div>
                        )}
                        <p className="reply-instructions">
                          Pick what you mean. Listen, then say it your way.
                        </p>
                        <div
                          className="response-options"
                          aria-label="Bilingual answer choices"
                        >
                          {game.scene?.options.map((o) => (
                            <button
                              key={o.id}
                              type="button"
                              data-choice-id={o.id}
                              aria-pressed={selectedAnswer === o.id}
                              disabled={
                                busy || speech.recording || awaitingRetry
                              }
                              onClick={() => {
                                setSelectedAnswer(o.id);
                                void speak(o.label);
                              }}
                            >
                              <span className="choice-sound" aria-hidden>
                                ♪
                              </span>
                              <span>
                                <strong lang={game.locale}>{o.label}</strong>
                                <small lang="en">{o.translationEn}</small>
                              </span>
                              <span className="choice-listen">Listen</span>
                            </button>
                          ))}
                        </div>
                        <div className="voice-practice">
                          <div className="voice-actions">
                            {" "}
                            <button
                              type="button"
                              className="primary voice-button"
                              onClick={mic}
                              aria-describedby="microphone-privacy"
                              disabled={
                                speech.micStopping || busy || awaitingRetry
                              }
                              aria-pressed={speech.recording}
                            >
                              <svg
                                viewBox="0 0 24 24"
                                width="21"
                                height="21"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                aria-hidden="true"
                              >
                                <rect
                                  x="8"
                                  y="2"
                                  width="8"
                                  height="13"
                                  rx="4"
                                />
                                <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" />
                              </svg>
                              {speech.recording
                                ? speech.micStarting
                                  ? "Cancel microphone"
                                  : speech.micStopping
                                    ? "Sending voice answer…"
                                    : "Stop and send voice"
                                : "Speak your answer"}
                            </button>
                            {speech.recording && !speech.micStarting && (
                              <button
                                type="button"
                                onClick={speech.cancelRecording}
                              >
                                Cancel recording
                              </button>
                            )}
                          </div>
                          {speech.recording && (
                            <div
                              className="live-transcript"
                              role="status"
                              aria-live="polite"
                            >
                              <strong>
                                {speech.micStarting
                                  ? "Connecting to microphone…"
                                  : speech.micStopping
                                    ? "Sending voice answer…"
                                    : `Listening in ${languages[speechLocale].name}…`}
                              </strong>
                              <p>
                                {speech.micStarting
                                  ? "Allow microphone access if your browser asks."
                                  : speech.micStopping
                                    ? "Checking what you meant…"
                                    : "Say your answer. Stop to send it directly. A close beginner attempt is welcome."}
                              </p>
                              {!speech.micStarting &&
                                !speech.micStopping &&
                                speech.micLevel !== null && (
                                  <div
                                    className="microphone-level"
                                    aria-live="off"
                                  >
                                    <label>
                                      Microphone input
                                      <meter
                                        min="0"
                                        max="1"
                                        value={speech.micLevel}
                                        aria-label="Microphone input level"
                                      />
                                    </label>
                                    <small>
                                      {speech.micHeard
                                        ? "Sound detected. Stop when you finish to send your voice answer."
                                        : "No sound detected yet. Speak near your microphone; if this stays flat, check your browser’s selected input and microphone permission."}
                                    </small>
                                  </div>
                                )}
                            </div>
                          )}

                          <p className="voice-note">
                            {selectedAnswer
                              ? "Guided speaking: your selected reply can carry you forward if recognition misses parts."
                              : "Pick a reply for guided speaking, or answer in your own words."}{" "}
                            Stop to send; recording also sends after 20 seconds.
                          </p>
                          <details className="voice-privacy">
                            <summary>Microphone privacy</summary>
                            <p id="microphone-privacy">
                              {speech.localRecognition
                                ? "Processed on this PlayTalk server. Temporary audio is deleted and recognition text stays hidden. Recording sends when you stop or after 20 seconds."
                                : "Your browser may process audio remotely. PlayTalk stores no audio. Recording sends when you stop or after 20 seconds."}
                            </p>
                          </details>
                        </div>
                        <details className="typed-reply">
                          <summary>Type instead</summary>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              void submit("text");
                            }}
                          >
                            <label>
                              Your response{" "}
                              <span>{languages[game.locale].nativeName}</span>
                              <textarea
                                maxLength={500}
                                readOnly={speech.recording}
                                value={answer}
                                onChange={(e) => setAnswer(e.target.value)}
                                placeholder="Find your words…"
                                required
                              />
                            </label>
                            <button
                              disabled={
                                busy ||
                                awaitingRetry ||
                                speech.recording ||
                                !answer.trim()
                              }
                            >
                              Send my response
                            </button>
                          </form>
                        </details>

                        {selectedAnswer && (
                          <button
                            className="text-button fallback-answer"
                            disabled={busy || speech.recording}
                            onClick={() => submit("choice", selectedAnswer)}
                          >
                            Continue without microphone
                          </button>
                        )}
                        {game.scene?.phase !== "branch" && (
                          <>
                            <button
                              className="text-button help"
                              disabled={busy}
                              onClick={() => {
                                setModelOpen(true);
                                void support("model");
                              }}
                            >
                              Show a model answer
                            </button>
                            {voiceControls}
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
                <details className="journal">
                  <summary>Your clue journal & chapter goals</summary>
                  {game.episode && game.status !== "completed" && (
                    <aside
                      className="story-mission"
                      aria-label="Your story mission"
                    >
                      <span className="eyebrow">
                        {game.number === 1
                          ? "FIRST STEPS"
                          : game.number === 2
                            ? "CONNECT THE CLUES"
                            : "TAKE THE LEAD"}
                      </span>
                      <p>{game.episode.mission}</p>
                    </aside>
                  )}
                  <div className="journal-grid">
                    <div>
                      <h3>Clues in your pocket</h3>
                      {game.episode?.discoveries.map((discovery) => (
                        <p className="earned-discovery" key={discovery}>
                          {discovery}
                        </p>
                      ))}
                      {game.state.clues.length ? (
                        game.state.clues.map((c: string, i: number) => (
                          <p key={i}>{c}</p>
                        ))
                      ) : (
                        <p>Your clues will appear as you explore.</p>
                      )}
                    </div>
                    <div>
                      <h3>What you’re practicing</h3>
                      {game.goals.map((s) => (
                        <p key={s}>{labels[s] || s.replaceAll("_", " ")}</p>
                      ))}
                    </div>
                  </div>
                </details>
                {game.number > 1 && game.status === "active" && (
                  <button
                    className="text-button"
                    disabled={busy}
                    onClick={() =>
                      attempt(async () => {
                        await api(`play/${game.id}/abandon`, {
                          requestId: uid(),
                          expectedVersion: game.version,
                        });
                        setGame(null);
                        await refreshLibrary();
                        navigate("stories");
                      })
                    }
                  >
                    Abandon this run and release its reservation
                  </button>
                )}
              </section>
            )}
            {screen === "learn" && (
              <section className="library">
                <div className="section-top">
                  <div>
                    <span className="eyebrow">KEEP THE WORDS. KEEP GOING.</span>
                    <h1>Your phrasebook.</h1>
                    <p>
                      Review is always free. A completed story and an
                      independently recalled phrase are different achievements.
                    </p>
                  </div>
                  <label>
                    Language
                    <select
                      value={locale}
                      onChange={(e) =>
                        attempt(() => changeLocale(e.target.value))
                      }
                    >
                      {localeIds.map((id) => (
                        <option key={id} value={id}>
                          {languages[id].name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {learning?.items.length ? (
                  <>
                    <div className="review-summary">
                      <strong>
                        {
                          learning.items.filter(
                            (i) => i.due <= learning.serverTime,
                          ).length
                        }
                      </strong>{" "}
                      phrases due for review · {learning.items.length}{" "}
                      encountered phrases
                    </div>
                    <div className="review-grid">
                      {learning.items.map((item) => (
                        <article key={item.item}>
                          <span className="eyebrow">
                            {item.due <= learning.serverTime
                              ? "DUE TODAY"
                              : `REVIEW ${new Date(item.due * 1000).toLocaleDateString()}`}
                          </span>
                          <h2>Recall a useful phrase</h2>
                          <Review
                            index={0}
                            task={{
                              id: item.item.replace(
                                /:v(\d+)(:route[01])?$/,
                                ":t$1$2",
                              ),
                              prompt: item.prompt,
                              kind: "recall",
                              options: [],
                            }}
                            onResult={setNotice}
                            onSpeak={speak}
                          />
                        </article>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="empty">
                    <h2>Your first words are waiting.</h2>
                    <p>Open a free chapter to start your phrasebook.</p>
                    <button
                      className="primary"
                      onClick={() => navigate("stories")}
                    >
                      Explore stories
                    </button>
                  </div>
                )}
              </section>
            )}
            {screen === "billing" && (
              <section className="billing-page">
                <span className="eyebrow">
                  YOUR GOAL. YOUR PACE. NO MONTHLY PLAN.
                </span>
                <h1>Pay for the practice you need.</h1>
                <p>
                  Buy a Mission once and keep it forever. AI practice is
                  included with a daily fair-use limit. Your city journey and
                  story chapters stay free.
                </p>
                <GoalPricing />
                {billing?.subscription && (
                  <aside className="goal-exam-note">
                    <p>
                      You have an earlier sandbox plan on this account. New
                      subscriptions are no longer offered. Its existing renewal
                      setting has not been changed automatically.
                    </p>
                    <button
                      disabled={busy || verifying}
                      onClick={() =>
                        attempt(async () => {
                          const r = await api<{ url: string }>(
                            "billing/portal",
                            {},
                          );
                          location.assign(r.url);
                        })
                      }
                    >
                      Manage earlier test plan
                    </button>
                  </aside>
                )}
                <Link href="/journey">Back to my journey →</Link>
              </section>
            )}
            {screen === "settings" && (
              <section className="narrow">
                <span className="eyebrow">MAKE YOURSELF COMFORTABLE</span>
                <h1>Your settings.</h1>
                <p>
                  <Link href="/account/withdraw">Rewards & receipts →</Link>
                </p>
                <label>
                  Name
                  <input
                    maxLength={40}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                {(
                  [
                    ["audio", "Enable phrase playback"],
                    ["slow", "Use slower playback"],
                    ["largeText", "Use larger text"],
                  ] as const
                ).map(([key, label]) => (
                  <label className="check" key={key}>
                    <input
                      type="checkbox"
                      checked={prefs[key]}
                      onChange={(e) =>
                        setPrefs({ ...prefs, [key]: e.target.checked })
                      }
                    />
                    {label}
                  </label>
                ))}
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    attempt(async () => {
                      await api("settings", { name, locale, prefs });
                      setNotice("Settings saved.");
                    })
                  }
                >
                  Save settings
                </button>
                {voiceControls}
                <h2>Your privacy</h2>
                <p>
                  PlayTalk saves your progress on this server. It does not store
                  microphone audio or your submitted answer text. Your browser’s
                  optional speech service may process audio remotely.
                </p>
                <p>
                  {accountContext?.guest
                    ? "Saved in this browser · keep your cookies"
                    : accountContext?.account.email}
                </p>
                <p>Your progress and purchases are saved to your account.</p>
                {!accountContext?.guest && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      attempt(async () => {
                        await accountContext?.signOut();
                      })
                    }
                  >
                    Sign out
                  </button>
                )}
                <button
                  onClick={() =>
                    attempt(async () => {
                      const r = await api<{ message: string }>(
                        "deletion-request",
                        {},
                      );
                      setNotice(r.message);
                    })
                  }
                  disabled={busy}
                >
                  Request deletion of my data
                </button>
              </section>
            )}
          </>
        )}
      </main>
      <footer>
        <span className="brand-footer">playtalk.</span>
        <p>Original stories. Useful conversations.</p>
        <span>
          Local prototype · Draft language content · Test payments only
        </span>
      </footer>
    </div>
  );
}
function Review({
  task,
  index,
  onResult,
  onSpeak,
}: {
  task: {
    id: string;
    prompt: string;
    kind: string;
    options: { id: string; label: string }[];
  };
  index: number;
  onResult: (s: string) => void;
  onSpeak: (text: string) => void;
}) {
  const [answer, setAnswer] = useState(""),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState(""),
    [reviewId, setReviewId] = useState(""),
    [model, setModel] = useState(""),
    [english, setEnglish] = useState("");
  async function begin() {
    setBusy(true);
    setModel("");
    setEnglish("");
    setResult("");
    setAnswer("");
    try {
      const r = await api<{ id: string }>("review/start", {
        requestId: uid(),
        taskId: task.id,
      });
      setReviewId(r.id);
    } catch (e) {
      setResult(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  async function send(choiceId?: string) {
    setBusy(true);
    try {
      const r = await api<{
        correct: boolean;
        model: string;
        outcome: string;
        translationEn: string;
      }>("vocabulary/review", {
        requestId: uid(),
        reviewId,
        ...(choiceId ? { choiceId } : { answer }),
      });
      setModel(r.model);
      setEnglish(r.translationEn);
      setResult(
        `${r.correct ? "Matched" : "Try this phrase"}: ${r.model} · ${r.outcome.replaceAll("_", " ")}`,
      );
      setReviewId("");
      onResult("Free practice saved. No billable usage.");
    } catch (e) {
      setResult(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  async function help() {
    try {
      const r = await api<{ model: string; translationEn: string }>(
        "review/hint",
        { reviewId },
      );
      setModel(r.model);
      setEnglish(r.translationEn);
    } catch (e) {
      setResult(e instanceof Error ? e.message : "Please retry.");
    }
  }
  return (
    <form
      className="recap-task"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <label>
        {index + 1}. {task.prompt}
        {reviewId && task.options.length === 0 && (
          <input
            value={answer}
            onChange={(e) => {
              setAnswer(e.target.value);
            }}
            required
            maxLength={500}
            placeholder="Try the phrase…"
          />
        )}
      </label>
      {!reviewId ? (
        <button type="button" onClick={begin} disabled={busy}>
          Practice this phrase
        </button>
      ) : task.options.length ? (
        task.options.map((o) => (
          <button
            type="button"
            key={o.id}
            disabled={busy}
            onClick={() => send(o.id)}
          >
            {o.label}
          </button>
        ))
      ) : (
        <>
          <button disabled={busy || !answer.trim()}>Check my phrase</button>
          <button type="button" onClick={help} disabled={busy}>
            Show a model
          </button>
        </>
      )}
      {model && (
        <div className="review-model">
          <p>{model}</p>
          <p lang="en">{english}</p>
          <button type="button" onClick={() => onSpeak(model)}>
            Listen to model
          </button>
        </div>
      )}
      {result && <p role="status">{result}</p>}
    </form>
  );
}
