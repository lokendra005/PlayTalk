"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useGoal } from "./goal-gate";
import { useAccount } from "./auth-gate";
import { useSpeech } from "./use-speech";
import { VoxelPerson } from "./france-world";
import { call } from "@/lib/client-api";
import { goalOptions, examSources } from "@/lib/goals";
import { languages } from "@/lib/locales";
import { sceneArt } from "@/lib/art";
import type { readMission } from "@/lib/server/goals";
type Mission = ReturnType<typeof readMission>;
export function GoalPricing() {
  return (
    <section className="goal-exam-note">
      <h2>One goal. One Mission. One payment.</h2>
      <p>
        Try the scout free. Unlock 21 days of guided checkpoints and AI
        role-play, without a monthly subscription.
      </p>
      <p>
        <Link href="/missions/france-arrival-sprint">
          France Arrival Sprint · €19 →
        </Link>
      </p>
      <p>
        <Link href="/missions/delf-a1-starter">
          DELF A1 Starter Sprint · €19 →
        </Link>
      </p>
      <Link href="/account/withdraw">Earned wallet credit & receipts →</Link>
    </section>
  );
}
export function GoalOverview() {
  const g = useGoal(),
    a = useAccount();
  if (!g?.data.profile) return null;
  const p = g.data.profile;
  return (
    <section className="goal-overview">
      <div>
        <span className="eyebrow">MADE FOR YOUR REASON TO SPEAK</span>
        <h2>
          {a?.account.name}, let’s make {languages[p.locale].name} useful.
        </h2>
        <p>
          {goalOptions[p.goal].title} ·{" "}
          {p.level === "new" ? "Start from hello" : "Build on your basics"}
          {p.goal === "exam" && p.locale === "fr-FR"
            ? " · DELF A1 starter preparation"
            : ""}
        </p>
      </div>
      <Link href="/journey">Continue my journey →</Link>
      <button onClick={g.edit}>Change my goal</button>
    </section>
  );
}
export default function GoalJourney() {
  const g = useGoal(),
    a = useAccount();
  const [active, setActive] = useState<Mission | null>(null),
    [tab, setTab] = useState<"travel" | "exam">(
      g?.data.profile?.goal === "exam" ? "exam" : "travel",
    ),
    [answer, setAnswer] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [feedback, setFeedback] = useState("");
  const pending = useRef<{
      requestId: string;
      kind: "text" | "speech" | "choice" | "hint";
      text?: string;
      choice?: number;
    } | null>(null),
    sending = useRef(false);
  const [hasPending, setHasPending] = useState(false);
  const speech = useSpeech({
    locale: "fr-FR",
    audio: true,
    slow: true,
    scope: `goal:${active?.id || "plan"}`,
    onTranscript: (t) => void submit("speech", t),
    onNotice: setFeedback,
  });

  const p = g?.data.profile;
  if (!p) return null;
  const packId = tab === "travel" ? "france-travel-v1" : "delf-a1-v1";
  const list = g.data.missions.filter((m) => m.pack === packId),
    progress = g.data.progress;
  const done = (id: string) =>
    progress.some((x) => x.mission === id && x.completed);
  async function open(id: string) {
    if (sending.current) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      setActive(await call<Mission>(`goals/${id}`));
      setAnswer("");
      pending.current = null;
      setHasPending(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function submit(
    kind: "text" | "speech" | "choice" | "hint",
    text?: string,
    choice?: number,
  ) {
    if (!active || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const next = {
        requestId: crypto.randomUUID(),
        kind,
        ...(text ? { text } : {}),
        ...(choice !== undefined ? { choice } : {}),
      };
      if (
        pending.current &&
        JSON.stringify({ ...pending.current, requestId: "" }) !==
          JSON.stringify({ ...next, requestId: "" })
      ) {
        setError("Retry the saved answer before starting a different action.");
        return;
      }
      pending.current ||= next;
      setHasPending(true);
      const result = await call<
        Mission & { feedback: string; matched: boolean }
      >(`goals/${active.id}/action`, pending.current);
      setActive(result);
      setFeedback(result.feedback);
      pending.current = null;
      setHasPending(false);
      await g!.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="goal-app">
      <header className="goal-header">
        <Link href="/" className="goal-brand">
          playtalk.
        </Link>
        <nav aria-label="Main navigation">
          <Link href="/journey" aria-current="page">
            My journey
          </Link>
          <Link href="/stories?view=stories">Stories</Link>
          <Link href="/conversations">AI practice & credits</Link>
          <Link href="/stories?view=settings">Account</Link>
        </nav>
      </header>
      <main className="goal-main" id="journey-main">
        <GoalOverview />
        {error && (
          <div role="alert" className="goal-alert">
            <p>{error}</p>
            <Link
              href={
                tab === "travel"
                  ? "/missions/france-arrival-sprint"
                  : "/missions/delf-a1-starter"
              }
            >
              View this Mission →
            </Link>
            {hasPending && (
              <button
                disabled={busy}
                onClick={() => {
                  const b = pending.current!;
                  void submit(b.kind, b.text, b.choice);
                }}
              >
                Retry saved answer · free
              </button>
            )}
          </div>
        )}
        {p.locale !== "fr-FR" ||
        !["travel", "exam", "study"].includes(p.goal) ? (
          <section className="goal-preview">
            <span className="eyebrow">PERSONALISED ROLE-PLAY PREVIEW</span>
            <h1>{goalOptions[p.goal].title}</h1>
            <p>
              Your practice partner will focus on{" "}
              {goalOptions[p.goal].detail.toLowerCase()}. Use your 3 starter
              credits to try it; every saved AI reply uses 1 credit.
            </p>
            <Link
              className="goal-start"
              href={`/conversations?topic=${goalOptions[p.goal].topic}`}
            >
              Try my situation →
            </Link>
            <p>
              Complete structured packs are currently available only for France
              travel and DELF A1 starter preparation. No paid pack for this goal
              is advertised as complete.
            </p>
            {p.goal === "exam" && (
              <>
                <a
                  href={examSources[p.locale].url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Official {examSources[p.locale].name} information ↗
                </a>
                <p>{examSources[p.locale].note}</p>
              </>
            )}
          </section>
        ) : (
          <>
            <div
              className="goal-tabs"
              role="group"
              aria-label="My practice paths"
            >
              <button
                aria-pressed={tab === "travel"}
                disabled={busy || speech.recording || hasPending}
                onClick={() => {
                  speech.stopAudio();
                  setActive(null);
                  setTab("travel");
                }}
              >
                France travel
              </button>
              <button
                aria-pressed={tab === "exam"}
                disabled={busy || speech.recording || hasPending}
                onClick={() => {
                  speech.stopAudio();
                  setActive(null);
                  setTab("exam");
                }}
              >
                DELF A1 starter prep
              </button>
            </div>
            <section className="goal-story">
              <div className="goal-story-heading">
                <div>
                  <span className="eyebrow">
                    {tab === "travel"
                      ? "FROM FIRST WORDS TO YOUR FIRST DAY IN FRANCE"
                      : "FOUR SKILLS. ONE CLEAR STARTING POINT."}
                  </span>
                  <h1>
                    {tab === "travel"
                      ? `Your first day in France, ${a?.account.name}.`
                      : "Your DELF A1 practice studio."}
                  </h1>
                  <p>
                    {tab === "travel"
                      ? "Arrive, find your way, settle in and meet Noé. Each mission builds on the last."
                      : "Work through original reading, listening, writing and speaking exercises, then a short four-task checkpoint."}
                  </p>
                </div>
                <div className="goal-progress">
                  <strong>
                    {list.filter((m) => done(m.id)).length} / {list.length}
                  </strong>
                  <span>practices completed</span>
                </div>
              </div>
              <div className="goal-lesson-grid">
                <ol className="goal-missions">
                  {list.map((m, index) => {
                    const complete = done(m.id),
                      earlier = list.slice(0, index).every((x) => done(x.id));
                    return (
                      <li key={m.id}>
                        <button
                          disabled={
                            busy || speech.recording || hasPending || !earlier
                          }
                          aria-current={
                            active?.id === m.id ? "step" : undefined
                          }
                          onClick={() => void open(m.id)}
                        >
                          <span>
                            {complete
                              ? "✓"
                              : String(index + 1).padStart(2, "0")}
                          </span>
                          <div>
                            <strong>{m.title.replace(/^\d+ · /, "")}</strong>
                            <small>
                              {m.skill} ·{" "}
                              {complete
                                ? "Saved practice"
                                : m.preview
                                  ? "Free preview"
                                  : "Pilot practice"}
                            </small>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                <div className="goal-stage">
                  {active ? (
                    <>
                      <div className="goal-scene">
                        <Image
                          src={sceneArt(active.scene)}
                          alt={`The setting for ${active.title}`}
                          width={900}
                          height={600}
                        />
                        <svg
                          viewBox="-30 -95 60 105"
                          aria-label={`${active.speaker}, your practice partner`}
                          className="goal-character"
                        >
                          <VoxelPerson
                            person={active.character}
                            speaking={
                              speech.speaking && speech.spokenLocale === "fr-FR"
                            }
                          />
                        </svg>
                        <div className="goal-dialogue">
                          <small>
                            {speech.speaking && speech.spokenLocale === "en-US"
                              ? "NARRATOR · ENGLISH"
                              : `${active.speaker.toUpperCase()} · ${active.skill.toUpperCase()} PRACTICE`}
                          </small>
                          <strong>
                            {speech.speaking
                              ? active.audio &&
                                !active.support &&
                                speech.spokenLocale === "fr-FR"
                                ? "Listening… Open the free hint for a transcript."
                                : speech.caption
                              : active.prompt}
                          </strong>
                          {active.model && !speech.speaking && (
                            <span lang="fr">
                              {active.model}
                              <small>{active.english}</small>
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="goal-task">
                        <h2>{active.title}</h2>
                        <p>{active.plot}</p>
                        <button
                          disabled={speech.audioLoading}
                          onClick={() =>
                            void speech.speak(active.plot, "en-US")
                          }
                        >
                          Listen to the story setup · free
                        </button>
                        {active.material && (
                          <blockquote lang="fr">{active.material}</blockquote>
                        )}
                        {active.audio && (
                          <button
                            disabled={speech.audioLoading}
                            onClick={() => void speech.speak(active.audio!)}
                          >
                            Listen to the French prompt · free
                          </button>
                        )}
                        {active.support && active.audio && (
                          <blockquote lang="fr">{active.audio}</blockquote>
                        )}
                        {feedback && (
                          <p role="status" className="goal-feedback">
                            {feedback}
                          </p>
                        )}
                        {active.completed ? (
                          <>
                            <p>
                              Your{" "}
                              {progress
                                .find((x) => x.mission === active.id)
                                ?.outcome?.replaceAll("_", " ")}{" "}
                              practice is saved. This is practice evidence, not
                              a qualification.
                            </p>
                            {list[
                              list.findIndex((m) => m.id === active.id) + 1
                            ] && (
                              <button
                                className="primary"
                                onClick={() =>
                                  void open(
                                    list[
                                      list.findIndex(
                                        (m) => m.id === active.id,
                                      ) + 1
                                    ].id,
                                  )
                                }
                              >
                                Next mission →
                              </button>
                            )}
                            <Link href={`/conversations?topic=${active.topic}`}>
                              Try a new variation with AI · 1 credit per saved
                              reply →
                            </Link>
                          </>
                        ) : (
                          <>
                            <p>
                              <strong>{active.prompt}</strong>
                            </p>
                            {active.choices ? (
                              <div className="goal-answer-choices">
                                {active.choices.map((c, index) => (
                                  <button
                                    disabled={busy || hasPending}
                                    key={c}
                                    onClick={() =>
                                      void submit("choice", undefined, index)
                                    }
                                  >
                                    {c}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <>
                                <label>
                                  Your response
                                  <input
                                    value={answer}
                                    maxLength={500}
                                    disabled={
                                      busy || hasPending || speech.recording
                                    }
                                    onChange={(e) => setAnswer(e.target.value)}
                                    placeholder={
                                      active.skill === "Writing"
                                        ? "Write the sentence…"
                                        : "Speak, or type if you prefer…"
                                    }
                                  />
                                </label>
                                <div className="goal-actions">
                                  {active.skill !== "Writing" && (
                                    <button
                                      disabled={busy || hasPending}
                                      onClick={speech.mic}
                                    >
                                      {speech.recording
                                        ? "Stop & submit voice · free"
                                        : "Speak your answer · free"}
                                    </button>
                                  )}
                                  <button
                                    disabled={
                                      busy ||
                                      hasPending ||
                                      speech.recording ||
                                      !answer.trim()
                                    }
                                    onClick={() => void submit("text", answer)}
                                  >
                                    Submit practice · free
                                  </button>
                                </div>
                              </>
                            )}
                            <button
                              disabled={busy || hasPending || speech.recording}
                              onClick={() => void submit("hint")}
                            >
                              Hint / model / transcript · free
                            </button>
                            {active.model && (
                              <button
                                disabled={speech.audioLoading}
                                onClick={() => void speech.speak(active.model!)}
                              >
                                Listen to the model · free
                              </button>
                            )}
                          </>
                        )}
                        {speech.recording && (
                          <>
                            <meter
                              min={0}
                              max={1}
                              value={speech.micLevel || 0}
                              aria-label="Microphone input level"
                            />
                            <button onClick={speech.cancelRecording}>
                              Cancel microphone · free
                            </button>
                          </>
                        )}
                        <small>
                          Authored practice does not use AI credits. Speech
                          matching supports beginner pronunciation; opening help
                          stays recorded.
                        </small>
                      </div>
                    </>
                  ) : (
                    <div className="goal-welcome">
                      <Image
                        src={sceneArt(tab === "travel" ? "airport" : "reading")}
                        alt="Your next practice scene"
                        width={900}
                        height={600}
                      />
                      <h2>
                        {tab === "travel"
                          ? "A first hello can open a city."
                          : "Find your starting point."}
                      </h2>
                      <p>
                        Choose your first mission. The preview is free, with
                        English help and patient retries.
                      </p>
                      <button
                        className="primary"
                        onClick={() =>
                          void open(
                            list.find((m) => !done(m.id))?.id || list[0].id,
                          )
                        }
                      >
                        Start / resume my next mission
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <p className="goal-note">
                Your first scout is free. A one-time Mission unlocks the
                remaining checkpoints and includes AI practice for 21 days.
              </p>
              {tab === "exam" && (
                <aside className="goal-exam-note">
                  <h2>Prepare for the exam. Know what the proof means.</h2>
                  <p>
                    This is an original A1 starter workshop and short practice
                    checkpoint, not a full-length official mock or a complete
                    accredited course. PlayTalk does not issue DELF diplomas,
                    guarantee a pass or establish study/work/visa eligibility.
                    Exam registration and fees are separate.
                  </p>
                  <p>{examSources["fr-FR"].note}</p>
                  <a
                    href={examSources["fr-FR"].url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Official DELF A1 format and sample materials ↗
                  </a>
                  {list.every((m) => done(m.id)) && (
                    <div className="goal-record">
                      <h3>A1 starter practice completed</h3>
                      <p>
                        {a?.account.name} · {list.length} original tasks ·{" "}
                        {
                          progress.filter(
                            (x) =>
                              list.some((m) => m.id === x.mission) && x.support,
                          ).length
                        }{" "}
                        used support. This is your saved practice record, not an
                        official certificate.
                      </p>
                    </div>
                  )}
                </aside>
              )}
            </section>
          </>
        )}
        <GoalPricing />
        <section className="goal-next-world">
          <h2>Keep the story alive.</h2>
          <p>
            Your free city journey and stories are still here. Use the language
            you practise to help a neighbourhood’s lantern festival.
          </p>
          <Link href="/france">Enter The Lantern Promise →</Link>
          <Link href="/stories?view=stories">Explore free stories →</Link>
        </section>
      </main>
    </div>
  );
}
