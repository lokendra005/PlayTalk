"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import FranceWorld, { VoxelPerson } from "./france-world";
import { useSpeech } from "./use-speech";
import {
  franceCards,
  franceBasics,
  franceLevels,
  franceLevel,
  franceCharacters,
  franceDiscoveries,
  franceEnding,
  franceIntro,
  francePlaces,
  franceSteps,
  type Place,
  type Point,
} from "@/content/france";
import {
  cityProjects,
  cityMemory,
  type CityDialogue,
} from "@/content/france-city";
import { franceDecisions } from "@/content/france-story";
import { walkable, walkingPath } from "@/lib/france-world";
import type { FranceAction, FranceRun } from "@/lib/server/france";

function Icon({ name, size = 19 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    arrow: (
      <>
        <path d="M5 12h14m-6-6 6 6-6 6" />
      </>
    ),
    mic: (
      <>
        <rect x="9" y="3" width="6" height="12" rx="3" />
        <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" />
      </>
    ),
    sound: (
      <>
        <path d="m11 4-6 5H2v6h3l6 5zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
      </>
    ),
    mute: (
      <>
        <path d="m11 4-6 5H2v6h3l6 5zM16 9l6 6m0-6-6 6" />
      </>
    ),
    compass: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m16 8-2 6-6 2 2-6z" />
      </>
    ),
    book: (
      <>
        <path d="M12 5v16M3 3c5-1 7 0 9 2 2-2 4-3 9-2v16c-4-1-7 0-9 2-2-2-5-3-9-2z" />
      </>
    ),
    bag: (
      <>
        <rect x="4" y="7" width="16" height="14" rx="2" />
        <path d="M9 7V3h6v4M8 7v14m8-14v14" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    pause: (
      <>
        <path d="M8 5v14m8-14v14" strokeWidth="4" />
      </>
    ),
    play: <path d="m8 4 12 8-12 8z" />,
    help: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9 8a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3v1" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2" />
      </>
    ),
    pin: (
      <>
        <path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 0 1 14 0Z" />
        <circle cx="12" cy="10" r="2" />
      </>
    ),
    coffee: (
      <>
        <path d="M4 7h12v8a5 5 0 0 1-10 0V7m10 1h2a3 3 0 0 1 0 6h-2M3 22h16M8 2v2m5-2v2" />
      </>
    ),
    home: (
      <>
        <path d="m2 11 10-9 10 9M5 9v12h14V9M10 21v-7h4v7" />
      </>
    ),
    tram: (
      <>
        <rect x="5" y="4" width="14" height="15" rx="3" />
        <path d="M9 1h6m-3 0v3M5 12h14M8 22l2-3m4 0 2 3M8 15h1m6 0h1" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.compass}
    </svg>
  );
}
async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const result = await response.json();
  if (!result.ok)
    throw new Error(
      result.error?.message ||
        "Your journey could not be loaded. Please try again.",
    );
  return result.data;
}
type Modal =
  { kind: "journal" | "controls" | "city" } | { kind: "discovery"; id: string };
const locationIcons: Record<Place, string> = {
  airport: "bag",
  tram: "tram",
  cafe: "coffee",
  lodging: "home",
};
export default function FrancePilot() {
  const [run, setRun] = useState<FranceRun | null>(null),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [goal, setGoal] = useState<"visit" | "live">("visit");
  const [position, setPosition] = useState<Point>({ x: 11, y: 9 }),
    [path, setPath] = useState<Point[]>([]);
  const [dialogue, setDialogue] = useState(false),
    [selected, setSelected] = useState<string | null>(null),
    [typed, setTyped] = useState("");
  const [moment, setMoment] = useState<{
    step: number;
    message: string;
    assisted: boolean;
  } | null>(null);
  const [modal, setModal] = useState<Modal | null>(null),
    [audio, setAudio] = useState(true),
    [slow, setSlow] = useState(true);
  const [english, setEnglish] = useState(true),
    [paused, setPaused] = useState(false),
    [zoom, setZoom] = useState(1.04);
  const [role, setRole] = useState("narrator"),
    [consent, setConsent] = useState(false),
    [askConsent, setAskConsent] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [basicPhase, setBasicPhase] = useState<"listen" | "meaning" | "speak">(
    "listen",
  );
  const busyRef = useRef(false),
    runRef = useRef(run),
    positionRef = useRef(position);
  const pending = useRef<{ path: string; body: unknown } | null>(null);
  const arrival = useRef<(() => void) | null>(null),
    dialogRef = useRef<HTMLDialogElement>(null);
  const narrated = useRef(new Set<string>()),
    narration = useRef(0);
  const learningBasics = !!run && run.basics < franceBasics.length;
  const preJourney = !run?.entered;
  const level = learningBasics || preJourney ? 0 : franceLevel(run?.step || 0);
  const levelStart = franceLevels[level].from;
  const levelEnd = franceLevels[level + 1]?.from ?? franceSteps.length;
  const levelTasks = learningBasics
    ? franceBasics
    : franceSteps.slice(Math.max(0, levelStart), levelEnd);
  const levelProgress = learningBasics
    ? run?.basics || 0
    : (run?.step || 0) - levelStart;
  const storyStep = learningBasics
    ? franceBasics[run.basics]
    : franceSteps[Math.min(run?.step || 0, franceSteps.length - 1)];
  const project = run?.activeProject
    ? cityProjects.find((p) => p.id === run.activeProject)
    : undefined;
  const projectProgress = project ? run?.projects[project.id] : undefined;
  const projectChoice = project?.choices.find(
    (choice) => choice.id === projectProgress?.choiceId,
  );
  const memory =
    !project && run
      ? cityMemory(storyStep.person, run.projects, run.projectOrder)
      : undefined;
  const step: CityDialogue = project
    ? projectProgress?.stage === 3 && projectChoice
      ? {
          ...project.dialogue,
          narration: projectChoice.payoff,
          line: projectChoice.memory.fr,
          english: projectChoice.memory.en,
        }
      : project.dialogue
    : memory
      ? {
          ...storyStep,
          line: `${memory.fr} ${storyStep.line}`,
          english: `${memory.en} ${storyStep.english}`,
        }
      : storyStep;
  const completed = !!run?.completed && !project;
  const support = projectProgress?.support ?? run?.support ?? 0;
  const cityBuilt = Object.values(run?.projects || {}).filter(
    (p) => p.stage === 3,
  ).length;
  const storyDecision =
    run?.entered && !project
      ? franceDecisions.find(
          (d) => d.step === run.step && !run.storyChoices[d.id],
        )
      : undefined;
  const sceneId = `${run?.id}:${run?.step}:${project?.id || "story"}:${projectProgress?.stage || 0}:${Object.values(run?.storyChoices || {}).join(":")}`;
  const progressTasks = project
    ? [{ id: "talk" }, { id: "collect" }, { id: "build" }]
    : levelTasks;
  const progressValue = projectProgress?.stage ?? levelProgress;
  const speech = useSpeech({
    locale: "fr-FR",
    recordingManifest: "/audio/france-manifest.json",
    audio,
    slow,
    scope: `france:${sceneId}:${run?.basics}:${run?.entered}:${basicPhase}`,
    onTranscript: (text) => {
      void act({
        kind: "speech",
        text,
        ...(selected ? { choiceId: selected } : {}),
      });
    },
    onNotice: setNotice,
  });
  useEffect(() => {
    runRef.current = run;
  }, [run]);
  useEffect(() => {
    if (
      learningBasics &&
      basicPhase === "speak" &&
      matchMedia("(max-width: 1000px)").matches
    )
      document.getElementById("france-panel")?.scrollIntoView({
        block: "start",
        behavior: reducedMotion ? "instant" : "smooth",
      });
  }, [learningBasics, basicPhase, reducedMotion]);
  useEffect(() => {
    positionRef.current = position;
  }, [position]);
  useEffect(() => {
    let alive = true;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setReducedMotion(media.matches);
    const timer = setTimeout(motion, 0);
    media.addEventListener("change", motion);
    void (async () => {
      try {
        await api("session", {});
        await api("settings", { locale: "fr-FR" });
        const saved = await api<FranceRun | null>("france");
        if (!alive) return;
        setRun(saved);
        if (saved) {
          setGoal(saved.goal);
          try {
            const p = JSON.parse(
              localStorage.getItem(`france-position:${saved.id}`) || "null",
            );
            if (p && walkable(p.x, p.y)) setPosition(p);
          } catch {}
        }
        try {
          setConsent(localStorage.getItem("france-voice-consent") === "yes");
          const prefs = JSON.parse(
            localStorage.getItem("france-preferences") || "null",
          );
          if (prefs) {
            setAudio(prefs.audio !== false);
            setSlow(prefs.slow !== false);
            setEnglish(prefs.english !== false);
            setPaused(prefs.paused === true);
          }
        } catch {}
      } catch (e) {
        if (alive)
          setError(
            e instanceof Error ? e.message : "The journey could not load.",
          );
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
      clearTimeout(timer);
      media.removeEventListener("change", motion);
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(
        "france-preferences",
        JSON.stringify({ audio, slow, english, paused }),
      );
    } catch {}
  }, [ready, audio, slow, english, paused]);
  useEffect(() => {
    if (!run?.id) return;
    try {
      localStorage.setItem(
        `france-position:${run.id}`,
        JSON.stringify(position),
      );
    } catch {}
  }, [run?.id, position]);
  useEffect(() => {
    if (!path.length) return;
    const timer = setTimeout(
      () => {
        const point = path[0];
        setPosition(point);
        positionRef.current = point;
        setPath(path.slice(1));
        if (path.length === 1) {
          const done = arrival.current;
          arrival.current = null;
          done?.();
        }
      },
      reducedMotion ? 0 : 85,
    );
    return () => clearTimeout(timer);
  }, [path, reducedMotion]);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (
        (event.target as HTMLElement).closest(
          "input,textarea,button,a,summary,dialog,[data-interactive]",
        ) ||
        !runRef.current?.entered ||
        modal ||
        dialogue ||
        speech.recording ||
        busyRef.current
      )
        return;
      const direction: Record<string, Point> = {
        ArrowUp: { x: -1, y: -1 },
        w: { x: -1, y: -1 },
        ArrowDown: { x: 1, y: 1 },
        s: { x: 1, y: 1 },
        ArrowLeft: { x: -1, y: 1 },
        a: { x: -1, y: 1 },
        ArrowRight: { x: 1, y: -1 },
        d: { x: 1, y: -1 },
      };
      const delta = direction[event.key] || direction[event.key.toLowerCase()];
      if (delta) {
        event.preventDefault();
        // Key-repeat must not restart the active walking timer.
        if (event.repeat && path.length) return;
        walk({
          x: positionRef.current.x + delta.x,
          y: positionRef.current.y + delta.y,
        });
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (!modal) return;
    const element = dialogRef.current;
    element?.showModal();
    return () => element?.close();
  }, [modal]);
  useEffect(() => {
    const intro = !project && run?.step === 0 && !dialogue && !run.completed;
    const key = `${sceneId}:${intro ? "intro" : completed ? "ending" : "scene"}`;
    if (
      !run?.entered ||
      !audio ||
      moment ||
      storyDecision ||
      modal ||
      speech.recording ||
      (!dialogue && !completed && !intro && projectProgress?.stage !== 3) ||
      narrated.current.has(key)
    )
      return;
    const timer = setTimeout(() => {
      narrated.current.add(key);
      void playScene(intro);
    }, 220);
    return () => {
      clearTimeout(timer);
    };
  });
  async function playScene(introduction = false) {
    const ticket = ++narration.current;
    setRole("narrator");
    const done = await speech.speak(
      introduction ? franceIntro : completed ? franceEnding : step.narration,
      "en-GB",
    );
    if (done && ticket === narration.current && !completed && !introduction) {
      setRole("character");
      await speech.speak(step.line, "fr-FR");
    }
  }
  function silence() {
    narration.current++;
    speech.stopAudio();
  }
  function walk(to: Point, done?: () => void) {
    if (
      !runRef.current?.entered ||
      busyRef.current ||
      speech.recording ||
      pending.current
    )
      return;
    silence();
    setDialogue(false);
    setMoment(null);
    if (!walkable(Math.round(to.x), Math.round(to.y))) {
      setNotice("Choose a path, or use a location below to find your way.");
      return;
    }
    const next = walkingPath(positionRef.current, to);
    arrival.current = done || null;
    if (!next.length || reducedMotion) {
      if (
        next.length ||
        (Math.round(to.x) === positionRef.current.x &&
          Math.round(to.y) === positionRef.current.y)
      ) {
        setPosition({ x: Math.round(to.x), y: Math.round(to.y) });
        positionRef.current = { x: Math.round(to.x), y: Math.round(to.y) };
        arrival.current = null;
        done?.();
      } else
        setNotice(
          "That path is blocked. Try a nearby path or a location button.",
        );
      setPath([]);
    } else setPath(next);
  }
  function visit(place: Place) {
    if (
      !runRef.current?.entered ||
      (runRef.current.step <
        [0, 2, 4, 5][francePlaces.findIndex((p) => p.id === place)] &&
        cityProjects.find((p) => p.id === runRef.current?.activeProject)
          ?.dialogue.place !== place)
    )
      return;
    const destination = francePlaces.find((p) => p.id === place)!;
    const active = cityProjects.find(
      (p) => p.id === runRef.current?.activeProject,
    );
    const current =
      active?.dialogue ||
      franceSteps[Math.min(runRef.current?.step || 0, franceSteps.length - 1)];
    const target = {
      x: destination.point.x + (place === "lodging" ? 1 : 0),
      y: destination.point.y + 1,
    };
    walk(target, () => {
      if (place === current.place && (!runRef.current?.completed || active)) {
        setDialogue(
          !active || runRef.current?.projects[active.id]?.stage === 0,
        );
        setNotice("");
      } else
        setNotice(
          `${destination.name}: ${destination.description} ${runRef.current?.completed ? "Your evening is complete. You are welcome to explore." : `Your next conversation is with ${franceCharacters[current.person].name}.`}`,
        );
    });
  }
  async function execute(request: { path: string; body: unknown }) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    pending.current = request;
    try {
      const previous = runRef.current;
      const updated = await api<FranceRun>(request.path, request.body);
      pending.current = null;
      runRef.current = updated;
      setRun(updated);
      setGoal(updated.goal);
      if (previous && updated.basics > previous.basics) {
        silence();
        setBasicPhase("listen");
        setSelected(null);
        setTyped("");
        setAskConsent(false);
        setNotice(updated.feedback || "A small word, a step forward.");
      } else if (
        previous &&
        (updated.activeProject !== previous.activeProject ||
          (updated.activeProject &&
            updated.projects[updated.activeProject]?.stage !==
              previous.projects[updated.activeProject]?.stage))
      ) {
        silence();
        speech.cancelRecording();
        setDialogue(false);
        setSelected(null);
        setTyped("");
        setAskConsent(false);
        setMoment(null);
        setPath([]);
        arrival.current = null;
        setNotice(updated.feedback || "");
      } else if (previous && updated.step > previous.step) {
        silence();
        setDialogue(false);
        setSelected(null);
        setTyped("");
        setAskConsent(false);
        setMoment({
          step: previous.step,
          message: franceSteps[previous.step].payoff,
          assisted:
            updated.result === "guided" || updated.result === "selected",
        });
        setNotice(updated.feedback || "Your story continues.");
      } else if (updated.result === "retry") setNotice(updated.feedback!);
      return updated;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The connection dropped. Your confirmed progress is saved.",
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function start(restart = false) {
    const updated = await execute({
      path: "france/start",
      body: {
        requestId: crypto.randomUUID(),
        goal,
        ...(restart ? { restart: true } : {}),
      },
    });
    if (updated) {
      setPosition({ x: 11, y: 9 });
      positionRef.current = { x: 11, y: 9 };
      setMoment(null);
      setPath([]);
      setDialogue(false);
      narrated.current.clear();
    }
  }
  function act(
    input: Omit<FranceAction, "requestId" | "expectedVersion" | "runId">,
  ) {
    if (!runRef.current || pending.current || busyRef.current) return;
    return execute({
      path: "france/action",
      body: {
        ...input,
        requestId: crypto.randomUUID(),
        runId: runRef.current.id,
        expectedVersion: runRef.current.version,
      },
    });
  }
  function openModal(value: Modal) {
    silence();
    speech.cancelRecording();
    setPath([]);
    arrival.current = null;
    setModal(value);
  }
  async function selectProject(id?: string) {
    setModal(null);
    silence();
    speech.cancelRecording();
    setPath([]);
    arrival.current = null;
    const saved = await act({
      kind: "project",
      ...(id ? { projectId: id } : {}),
    });
    if (saved) {
      const chosen = cityProjects.find((p) => p.id === saved.activeProject);
      visit(
        chosen?.dialogue.place ||
          (saved.completed ? "lodging" : franceSteps[saved.step].place),
      );
    }
  }
  function cityInteract(kind: "collect" | "build") {
    const active = cityProjects.find(
      (p) => p.id === runRef.current?.activeProject,
    );
    if (!active || locked) return;
    walk(
      kind === "collect"
        ? active.collect
        : { x: active.build.x + 2, y: active.build.y },
      () => {
        void act({ kind });
      },
    );
  }
  async function discover(id: string) {
    const d = franceDiscoveries.find((item) => item.id === id)!;
    const destination = { x: d.point.x, y: d.point.y };
    walk(destination, () => {
      void (async () => {
        const saved = await act({ kind: "discover", discoveryId: id });
        if (saved) openModal({ kind: "discovery", id });
      })();
    });
  }
  function microphone() {
    if (busy || pending.current) return;
    if (!consent) {
      silence();
      setAskConsent(true);
      return;
    }
    if (speech.micStarting)
      setNotice("Recording cancelled. Try again whenever you are ready.");
    narration.current++;
    narrated.current.add(`${sceneId}:scene`);
    setPath([]);
    arrival.current = null;
    speech.mic();
  }
  function allowVoice() {
    try {
      localStorage.setItem("france-voice-consent", "yes");
    } catch {}
    setConsent(true);
    setAskConsent(false);
    narration.current++;
    narrated.current.add(`${sceneId}:scene`);
    speech.mic();
  }
  async function reload() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    silence();
    speech.cancelRecording();
    try {
      const saved = await api<FranceRun | null>("france");
      setRun(saved);
      runRef.current = saved;
      pending.current = null;
      setError("");
      setDialogue(false);
      setMoment(null);
      setSelected(null);
      setPath([]);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "The journey could not reload.",
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  const locked = busy || speech.recording || !!error;
  const journalCount =
    (run?.practisedBasics || 0) + (run?.practisedSteps.length || 0) + cityBuilt;
  const person = franceCharacters[step.person];
  const currentPlace = francePlaces.find((p) => p.id === step.place)!;
  const cards = project
    ? project.choices.map((c) => ({
        id: c.id,
        text: c.text,
        english: c.english,
      }))
    : franceCards(storyStep);
  const orderedCards = [
    ...cards.slice((run?.step || 0) % 3),
    ...cards.slice(0, (run?.step || 0) % 3),
  ];
  const cardsVisible = step.phase !== "transfer" || (support & 2) !== 0;
  const selectedCard = cards.find((c) => c.id === selected);
  const discovery =
    modal?.kind === "discovery"
      ? franceDiscoveries.find((d) => d.id === modal.id)!
      : null;
  return (
    <main
      className={`fr-app ${preJourney ? "fr-prejourney" : ""}`}
      id="france-main"
      data-testid="france-pilot"
      data-step={run?.step ?? -1}
      data-basics={run?.basics ?? 0}
      data-entered={!!run?.entered}
    >
      <a className="fr-skip" href="#france-panel">
        Skip to conversation
      </a>
      <header className="fr-header">
        <Link href="/" className="fr-brand" aria-label="PlayTalk home">
          <span className="fr-brand-mark">p</span>playtalk
          <span className="fr-brand-dot">.</span>
        </Link>
        <div className="fr-destination">
          <span className="fr-flag" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>
            FRANCE{" "}
            <small>{`Level ${level + 1} · ${franceLevels[level].title}`}</small>
          </span>
          <span className="fr-pilot-badge">FIRST STEPS</span>
        </div>
        <nav aria-label="World controls">
          <button
            className="fr-icon-button"
            aria-label={audio ? "Mute narration" : "Enable narration"}
            aria-pressed={!audio}
            onClick={() => {
              silence();
              setAudio(!audio);
            }}
          >
            <Icon name={audio ? "sound" : "mute"} />
          </button>
          <button
            className="fr-icon-button"
            aria-label={paused ? "Resume world motion" : "Pause world motion"}
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
          >
            <Icon name={paused ? "play" : "pause"} />
          </button>
          <button
            className="fr-journal-button"
            aria-label={`My journal ${journalCount}`}
            onClick={() => openModal({ kind: "journal" })}
            disabled={!run}
          >
            <Icon name="book" />
            <span>My journal</span>
            {run && <b>{journalCount}</b>}
          </button>
        </nav>
      </header>
      <div className="fr-layout">
        <section
          className="fr-world-viewport"
          aria-label={
            preJourney ? "Your first French words" : "The neighbourhood"
          }
        >
          {preJourney ? (
            <div
              className={`fr-first-scene ${learningBasics ? "is-learning" : ""} ${paused || reducedMotion || speech.recording ? "fr-motion-paused" : ""}`}
            >
              <span className="fr-kicker">FRANCE · THE LANTERN PROMISE</span>
              <h1>
                {!run
                  ? "Every journey starts with a hello."
                  : learningBasics
                    ? "A small word. A new connection."
                    : "Your story is waiting."}
              </h1>
              <p>
                {!run
                  ? "Three little words. Then a whole neighbourhood to discover."
                  : learningBasics
                    ? "Lucie is here to help. Take your time."
                    : "A forgotten festival, new teammates and a lantern waiting for you."}
              </p>
              <div className="fr-first-character">
                <div className="fr-first-bubble" role="status">
                  <small>LUCIE</small>
                  <strong lang="fr">
                    {learningBasics ? step.line : "Bonjour !"}
                  </strong>
                  {(!learningBasics || basicPhase !== "meaning") && (
                    <span>
                      {learningBasics
                        ? step.english
                        : "Hello! Welcome to your first adventure."}
                    </span>
                  )}
                  {speech.speaking && (
                    <span className="fr-speaking-caption">
                      {speech.caption}
                    </span>
                  )}
                </div>
                <svg
                  viewBox="-80 -90 160 155"
                  aria-label="Lucie beside your first festival lantern"
                  role="img"
                >
                  <path d="m-100 28 100-35 100 35-100 38Z" fill="#a4b791" />
                  <path d="m-100 28 100 38v10l-100-38Z" fill="#82946e" />
                  <path d="m0 66 100-38v10L0 76Z" fill="#6d8460" />
                  <g transform="translate(0 24) scale(1.5)">
                    <VoxelPerson person="lucie" speaking={speech.speaking} />
                  </g>
                  <g transform="translate(45 20)">
                    <path
                      d="M-4-18v-6h8v6"
                      fill="none"
                      stroke="#6e5b42"
                      strokeWidth="2"
                    />
                    <path d="m-10-17 10-4 10 4v22L0 10l-10-5Z" fill="#e8b861" />
                    <path
                      d="M0-20v29M-9-15l18 4M-9-3 9 1"
                      stroke="#ab783d"
                      fill="none"
                    />
                    <path
                      d="M-12-17h24M-12 6h24"
                      stroke="#6e5b42"
                      strokeWidth="3"
                    />
                  </g>
                </svg>
                <span className="fr-first-name">
                  Lucie <small>Your first ally in France</small>
                </span>
              </div>
              <div className="fr-first-trail" aria-label="Your first steps">
                {franceBasics.map((word, i) => (
                  <span
                    key={word.id}
                    className={
                      (run?.basics || 0) > i
                        ? "done"
                        : run?.basics === i
                          ? "current"
                          : ""
                    }
                  >
                    <b>{(run?.basics || 0) > i ? "✓" : i + 1}</b>
                    {word.responseEn.replace(/[!.]/g, "")}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="fr-world-heading">
                <span className="fr-kicker">THE LANTERN PROMISE</span>
                <h1>
                  {completed
                    ? "You belong here."
                    : "A little lost. A little braver."}
                </h1>
                <p>
                  <Icon name="sun" size={14} />
                  {(run?.step || 0) >= 4 ? "Golden hour" : "Late afternoon"}
                  <span />
                  Le Petit Quartier · a fictional neighbourhood
                </p>
              </div>
              <FranceWorld
                position={position}
                path={path}
                activePlace={step.place}
                person={step.person}
                step={run?.step || 0}
                completed={completed}
                paused={paused || reducedMotion || speech.recording || !!modal}
                speaking={speech.speaking}
                audioRole={role}
                caption={speech.caption}
                line={step.line}
                english={step.english}
                showEnglish={english}
                recording={speech.recording}
                open={
                  (dialogue || projectProgress?.stage === 3) &&
                  !moment &&
                  !storyDecision
                }
                zoom={zoom}
                discoveries={run?.discoveries || []}
                projects={run?.projects || {}}
                activeProject={project?.id}
                onProject={(id) => {
                  if (!locked) void selectProject(id);
                }}
                onProjectAction={cityInteract}
                onWalk={(p) => walk(p)}
                onVisit={visit}
                onDiscover={(id) => {
                  if (!locked && run) void discover(id);
                }}
              />
              <button
                className="fr-city-hud"
                disabled={!run || locked}
                onClick={() => openModal({ kind: "city" })}
                aria-label={`City quests ${cityBuilt} of 3`}
              >
                <span>
                  {run?.goal === "live"
                    ? "YOUR NEW NEIGHBOURHOOD"
                    : "LEAVE A LITTLE GOOD BEHIND"}
                </span>
                <strong>
                  <Icon name="home" size={18} /> City quests{" "}
                  <b>{cityBuilt}/3</b>
                </strong>
                <small>Choose a neighbour to help</small>
              </button>
              <div className="fr-map-tools">
                <button
                  className="fr-icon-button"
                  aria-label="Zoom in"
                  disabled={zoom >= 1.5}
                  onClick={() => setZoom(Math.min(1.5, zoom + 0.15))}
                >
                  +
                </button>
                <button
                  className="fr-icon-button"
                  aria-label="Zoom out"
                  disabled={zoom <= 0.8}
                  onClick={() => setZoom(Math.max(0.8, zoom - 0.15))}
                >
                  −
                </button>
                <button
                  className="fr-icon-button"
                  aria-label="Movement help"
                  onClick={() => openModal({ kind: "controls" })}
                >
                  <Icon name="help" />
                </button>
              </div>
              {speech.speaking && role === "narrator" && (
                <div className="fr-narrator-caption" role="status">
                  <span>THE STORY</span>
                  <p>{speech.caption}</p>
                </div>
              )}
              {ready && !run && !error && (
                <button
                  className="fr-world-objective"
                  disabled={busy}
                  onClick={() => void start()}
                >
                  <span className="fr-objective-icon">
                    <Icon name="compass" />
                  </span>
                  <span>
                    <small>THE LANTERN PROMISE</small>
                    <strong>Begin your evening in France</strong>
                  </span>
                  <Icon name="arrow" />
                </button>
              )}
              {!dialogue &&
                run &&
                !completed &&
                !moment &&
                (!project || projectProgress?.stage === 0) && (
                  <button
                    className="fr-world-objective"
                    disabled={locked}
                    onClick={() => visit(step.place)}
                  >
                    <span className="fr-objective-icon">
                      <Icon name="compass" />
                    </span>
                    <span>
                      <small>YOUR NEXT CONVERSATION</small>
                      <strong>
                        Find {person.name} · {currentPlace.name}
                      </strong>
                    </span>
                    <Icon name="arrow" />
                  </button>
                )}
              <div className="fr-world-bottom">
                <span>
                  <kbd>W</kbd>
                  <kbd>A</kbd>
                  <kbd>S</kbd>
                  <kbd>D</kbd> to walk{" "}
                  <span className="fr-control-divider">/</span> click a path to
                  explore
                </span>
                <span className="fr-world-live">
                  <i />
                  {paused || reducedMotion || speech.recording
                    ? "A quiet moment"
                    : "A world with a little life"}
                </span>
              </div>
            </>
          )}
        </section>
        <aside
          className="fr-panel"
          id="france-panel"
          aria-label="Story and conversation"
        >
          {!ready && (
            <div className="fr-panel-loading" role="status">
              <span className="fr-loading-dots" />
              Opening your neighbourhood…
            </div>
          )}
          {error && (
            <div className="fr-error" role="alert">
              <strong>Your place in the story is safe.</strong>
              <p>{error}</p>
              <div>
                {pending.current && (
                  <button
                    className="fr-button fr-button-dark"
                    disabled={busy}
                    onClick={() =>
                      pending.current && void execute(pending.current)
                    }
                  >
                    Retry saved action
                  </button>
                )}
                <button
                  className="fr-button fr-button-light"
                  disabled={busy}
                  onClick={() => {
                    if (!run && !pending.current) location.reload();
                    else void reload();
                  }}
                >
                  Reload saved journey
                </button>
              </div>
            </div>
          )}
          {ready && !run && (
            <div className="fr-intro">
              <div className="fr-postcard">
                <span className="fr-postmark">
                  FRANCE
                  <br />
                  BONJOUR
                </span>
                <span className="fr-postcard-line">Une place vous attend.</span>
                <p>A place is waiting for you.</p>
                <span className="fr-postcard-signature">À bientôt, Noé</span>
              </div>
              <span className="fr-kicker">LEVEL 1 · NO FRENCH NEEDED</span>
              <h2>
                The Lantern
                <br />
                <em>Promise.</em>
              </h2>
              <p>
                A festival nobody thinks will happen. A lantern keeper waiting
                behind a blue door. And you, a newcomer with a part to play.
              </p>
              <p>
                First, learn hello, thank you and please with Lucie. Then use
                your words to make allies, invite Jeanne back and bring the
                neighbourhood’s lantern festival to life.
              </p>
              <div className="fr-intro-facts">
                <span>
                  <Icon name="compass" size={16} />3 city projects to shape
                </span>
                <span>
                  <Icon name="mic" size={16} />
                  Beginner French
                </span>
              </div>
              <fieldset className="fr-goals">
                <legend>What brings you to France?</legend>
                <button
                  type="button"
                  aria-pressed={goal === "visit"}
                  onClick={() => setGoal("visit")}
                >
                  <Icon name="bag" size={17} />
                  I’m visiting
                </button>
                <button
                  type="button"
                  aria-pressed={goal === "live"}
                  onClick={() => setGoal("live")}
                >
                  <Icon name="home" size={17} />
                  I’m settling in
                </button>
              </fieldset>
              <button
                className="fr-button fr-button-dark fr-start-button"
                disabled={busy || !!error}
                onClick={() => void start()}
              >
                Start Level 1
                <Icon name="arrow" />
              </button>
              <p className="fr-fineprint">
                Listen → understand → speak. No timer, no lost lives. Your first
                attempts are welcome. Both journeys share this first chapter.
              </p>
            </div>
          )}
          {run && !learningBasics && !run.entered && (
            <div className="fr-level-ready">
              <span className="fr-moment-check">
                <Icon name="check" size={27} />
              </span>
              <span className="fr-kicker">LEVEL 1 COMPLETE</span>
              <h2>
                Three words.
                <br />
                <em>A world opening.</em>
              </h2>
              <p>
                You have practised hello, thank you and please. Now put your
                first words to work in a story.
              </p>
              <ol className="fr-level-path" aria-label="Your learning journey">
                {franceLevels.map((item, i) => (
                  <li
                    key={item.title}
                    aria-current={i === 1 ? "step" : undefined}
                    className={
                      i === 0 ? "done" : i === 1 ? "current" : "locked"
                    }
                  >
                    <b>{i === 0 ? "✓" : i + 1}</b>
                    <span>
                      <strong>{item.title}</strong>
                      <small>
                        {i > 1
                          ? "Unlocks as your story grows"
                          : item.description}
                      </small>
                    </span>
                    {i > 1 && <span aria-label="Locked">◇</span>}
                  </li>
                ))}
              </ol>
              <button
                className="fr-button fr-button-dark"
                disabled={locked}
                onClick={() => {
                  silence();
                  setNotice("");
                  void act({ kind: "enter" });
                }}
              >
                Enter France · Level 2 <Icon name="arrow" />
              </button>
            </div>
          )}
          {project &&
            projectProgress &&
            projectProgress.stage > 0 &&
            projectChoice && (
              <div
                className="fr-city-task"
                data-testid="city-project-task"
                data-stage={projectProgress.stage}
              >
                <span className="fr-kicker">
                  {projectProgress.stage === 3
                    ? "YOUR CITY HAS CHANGED"
                    : `CITY PROJECT · ${projectProgress.stage + 1}/3`}
                </span>
                <div
                  className="fr-city-material"
                  style={{ background: projectChoice.color }}
                  aria-hidden="true"
                >
                  <Icon
                    name={
                      projectChoice.structure === "sign"
                        ? "pin"
                        : projectChoice.structure === "table"
                          ? "coffee"
                          : "home"
                    }
                    size={32}
                  />
                </div>
                <h2>
                  {projectProgress.stage === 1
                    ? "Make your choice real."
                    : projectProgress.stage === 2
                      ? "Carry it into the city."
                      : projectChoice.item}
                </h2>
                <p>
                  {projectProgress.stage === 1
                    ? `${person.name} has prepared your ${projectChoice.item.toLowerCase()}. Walk over and collect it.`
                    : projectProgress.stage === 2
                      ? "Your materials are with you. Follow the hammer marker and place your upgrade."
                      : projectChoice.payoff}
                </p>
                {projectProgress.stage < 3 && (
                  <div className="fr-city-memory">
                    <strong lang="fr">{projectChoice.text}</strong>
                    <p>{projectChoice.english}</p>
                    <button
                      className="fr-text-button"
                      disabled={!audio || locked}
                      onClick={() => {
                        setRole("answer");
                        narration.current++;
                        void speech.speak(projectChoice.text);
                      }}
                    >
                      <Icon name="sound" size={16} /> Hear my phrase again
                    </button>
                  </div>
                )}
                {projectProgress.stage === 3 && (
                  <div className="fr-city-memory">
                    <strong>{person.name} remembers</strong>
                    <p lang="fr">{projectChoice.memory.fr}</p>
                    <small>{projectChoice.memory.en}</small>
                    <button
                      className="fr-text-button"
                      disabled={!audio || locked}
                      onClick={() => {
                        setRole("character");
                        narration.current++;
                        void speech.speak(projectChoice.memory.fr);
                      }}
                    >
                      <Icon name="sound" size={16} /> Hear {person.name}
                    </button>
                  </div>
                )}
                <button
                  className="fr-button fr-button-dark"
                  disabled={locked}
                  onClick={() =>
                    projectProgress.stage === 3
                      ? void selectProject()
                      : cityInteract(
                          projectProgress.stage === 1 ? "collect" : "build",
                        )
                  }
                >
                  {projectProgress.stage === 1
                    ? "Collect my materials"
                    : projectProgress.stage === 2
                      ? "Place my city upgrade"
                      : "Continue my story"}
                  <Icon name="arrow" />
                </button>
                <button
                  className="fr-text-button"
                  disabled={locked}
                  onClick={() => openModal({ kind: "city" })}
                >
                  Meet another neighbour
                </button>
                {projectProgress.stage !== 3 && (
                  <button
                    className="fr-text-button"
                    disabled={locked}
                    onClick={() => void selectProject()}
                  >
                    Return to my story · project stays saved
                  </button>
                )}
                {notice && (
                  <p className="fr-basic-feedback" role="status">
                    {notice}
                  </p>
                )}
              </div>
            )}
          {storyDecision && !moment && (
            <div
              className="fr-story-decision"
              data-testid="story-decision"
              data-decision={storyDecision.id}
            >
              <span className="fr-kicker">YOUR STORY · YOUR CHOICE</span>
              <h2>{storyDecision.title}</h2>
              <p>{storyDecision.scene}</p>
              <div>
                {storyDecision.choices.map((choice) => (
                  <button
                    className="fr-decision-path"
                    key={choice.id}
                    disabled={locked}
                    data-path={choice.id}
                    onClick={async () => {
                      silence();
                      speech.cancelRecording();
                      setDialogue(false);
                      setSelected(null);
                      setTyped("");
                      const saved = await act({
                        kind: "decision",
                        decisionId: storyDecision.id,
                        choiceId: choice.id,
                      });
                      if (saved) {
                        setMoment(null);
                        const chosen = cityProjects.find(
                          (p) => p.id === saved.activeProject,
                        );
                        visit(
                          chosen?.dialogue.place ||
                            franceSteps[saved.step].place,
                        );
                      }
                    }}
                  >
                    <strong>
                      {choice.title} <span aria-hidden="true">↗</span>
                    </strong>
                    <span>{choice.detail}</span>
                  </button>
                ))}
              </div>
              <small>
                Your words still move the story. This choice changes what you do
                next.
              </small>
            </div>
          )}
          {run && moment && (
            <div className="fr-moment" role="status">
              <span className="fr-moment-check">
                <Icon name="check" size={27} />
              </span>
              <span className="fr-kicker">
                {completed || franceLevel(moment.step) !== level
                  ? `LEVEL ${franceLevel(moment.step) + 1} COMPLETE`
                  : "A LITTLE FURTHER FROM LOST"}
              </span>
              <h2>{franceSteps[moment.step].item}</h2>
              <p>{moment.message}</p>
              {moment.assisted && (
                <p className="fr-support-note">
                  A supported step still moves your story forward. Your journal
                  keeps this separate from a meaning-matched voice answer.
                </p>
              )}
              <button
                className="fr-button fr-button-dark"
                disabled={busy}
                onClick={() => {
                  setMoment(null);
                  visit(completed ? "lodging" : step.place);
                }}
              >
                {completed
                  ? "Light the first lantern"
                  : step.place === franceSteps[moment.step].place
                    ? "Continue the conversation"
                    : `Start Level ${level + 1} · Find ${person.name}`}
                <Icon name="arrow" />
              </button>
            </div>
          )}
          {run && !moment && completed && (
            <div className="fr-ending">
              <span className="fr-kicker">CHAPTER COMPLETE</span>
              <div className="fr-ending-portrait">
                <svg viewBox="-70 -75 140 95" aria-hidden="true">
                  <g transform="translate(-35 4)">
                    <VoxelPerson person="jeanne" />
                  </g>
                  <g transform="translate(0 14)">
                    <VoxelPerson player />
                  </g>
                  <g transform="translate(35 4)">
                    <VoxelPerson person="noe" />
                  </g>
                </svg>
              </div>
              <h2>
                The Lantern
                <br />
                <em>Promise.</em>
              </h2>
              <p>{franceEnding}</p>
              {cityBuilt > 0 && (
                <div className="fr-city-memory">
                  <strong>{cityBuilt}/3 places carry your choices</strong>
                  <p>
                    {run.projectOrder
                      .map(
                        (id) =>
                          cityProjects
                            .find((p) => p.id === id)!
                            .choices.find(
                              (c) => c.id === run.projects[id].choiceId,
                            )!.item,
                      )
                      .join(" · ")}
                  </p>
                  <small>
                    {run.goal === "live"
                      ? "This is becoming your neighbourhood."
                      : "You leave this place better than you found it."}
                  </small>
                  <button
                    className="fr-text-button"
                    onClick={() => openModal({ kind: "city" })}
                  >
                    Visit the city you helped grow
                  </button>
                </div>
              )}
              <div className="fr-ending-stats">
                <span>
                  <b>
                    {run.evidence.find((e) => e.outcome === "speech_matched")
                      ?.count || 0}
                  </b>
                  voice meanings matched
                </span>
                <span>
                  <b>
                    {run.evidence
                      .filter((e) =>
                        ["guided", "recognition"].includes(e.outcome),
                      )
                      .reduce((n, e) => n + e.count, 0)}
                  </b>
                  guided or selected replies
                </span>
              </div>
              <p className="fr-fineprint">
                These describe this evening’s practice. They are not a
                pronunciation score or a measure of independent recall.
              </p>
              <button
                className="fr-button fr-button-dark"
                onClick={() => openModal({ kind: "journal" })}
              >
                <Icon name="book" />
                Revisit my phrases
              </button>
              <button
                className="fr-text-button"
                disabled={busy}
                onClick={() => void start(true)}
              >
                Play this evening again
                <Icon name="arrow" size={16} />
              </button>
              <Link className="fr-text-button" href="/#stories">
                Choose another story
                <Icon name="arrow" size={16} />
              </Link>
              <Link className="fr-text-button" href="/pricing?locale=fr-FR">
                Explore Missions & pricing
                <Icon name="arrow" size={16} />
              </Link>
            </div>
          )}
          {run &&
            (run.entered || learningBasics) &&
            !moment &&
            !completed &&
            !storyDecision &&
            (!project || projectProgress?.stage === 0) && (
              <>
                <div className="fr-quest-progress">
                  <span>
                    {project ? "CITY PROJECT" : `LEVEL ${level + 1}`} ·{" "}
                    {project
                      ? project.title.toUpperCase()
                      : franceLevels[level].title.toUpperCase()}{" "}
                    <b>
                      {learningBasics
                        ? `${run.basics + 1} / 3 words`
                        : `${progressValue + 1} / ${progressTasks.length}`}
                    </b>
                  </span>
                  <div
                    role="progressbar"
                    aria-label={
                      project ? "Project progress" : "Evening progress"
                    }
                    aria-valuenow={progressValue}
                    aria-valuemin={0}
                    aria-valuemax={progressTasks.length}
                  >
                    {progressTasks.map((s, i) => (
                      <i
                        key={s.id}
                        className={
                          i < progressValue
                            ? "done"
                            : i === progressValue
                              ? "current"
                              : ""
                        }
                      />
                    ))}
                  </div>
                </div>
                {learningBasics && basicPhase !== "speak" ? (
                  <div className="fr-basic-lesson" data-testid="first-words">
                    <div
                      className="fr-lesson-phases"
                      aria-label="Learning steps"
                    >
                      {["listen", "meaning", "speak"].map((phase, i) => (
                        <span
                          key={phase}
                          aria-current={
                            basicPhase === phase ? "step" : undefined
                          }
                        >
                          {i + 1}.{" "}
                          {phase === "meaning"
                            ? "Understand"
                            : phase === "listen"
                              ? "Listen"
                              : "Speak"}
                        </span>
                      ))}
                    </div>
                    <span className="fr-kicker">
                      WORD {run.basics + 1} OF 3
                    </span>
                    <h2>{step.title}</h2>
                    <p>
                      {basicPhase === "listen"
                        ? step.narration
                        : `What does “${step.line}” mean?`}
                    </p>
                    {basicPhase === "listen" ? (
                      <>
                        <button
                          className="fr-word-listen"
                          disabled={speech.recording || busy || !audio}
                          onClick={() => {
                            setRole("character");
                            void speech.speak(step.line);
                          }}
                        >
                          <Icon name="sound" size={26} />
                          <strong lang="fr">{step.line}</strong>
                          <span>{step.english}</span>
                        </button>
                        <p className="fr-fineprint">
                          Listen as often as you like. Try saying it along with
                          Lucie.
                        </p>
                        <button
                          className="fr-button fr-button-dark"
                          disabled={locked}
                          onClick={() => {
                            silence();
                            setNotice("");
                            setBasicPhase("meaning");
                          }}
                        >
                          I’m ready <Icon name="arrow" />
                        </button>
                        {!audio && (
                          <p className="fr-fineprint">
                            Sound is muted. Enable narration above to hear
                            Lucie, or continue with text.
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="fr-meaning-options">
                        {orderedCards.map((card) => (
                          <button
                            key={card.id}
                            disabled={locked}
                            onClick={() => {
                              if (card.id === "model") {
                                setBasicPhase("speak");
                                setSelected("model");
                                setNotice(
                                  "That’s it! Now try saying it to Lucie. An approximate first try is welcome.",
                                );
                              } else
                                setNotice(
                                  "Have another look. You can go back and listen again.",
                                );
                            }}
                          >
                            {card.english}
                          </button>
                        ))}
                        <button
                          className="fr-text-button"
                          onClick={() => {
                            setBasicPhase("listen");
                            setNotice("");
                          }}
                        >
                          Listen again
                        </button>
                      </div>
                    )}
                    {notice && (
                      <p className="fr-basic-feedback" role="status">
                        {notice}
                      </p>
                    )}
                  </div>
                ) : !dialogue && !learningBasics ? (
                  <div className="fr-quest-preview">
                    <div className="fr-portrait">
                      <svg viewBox="-35 -65 70 75" aria-hidden="true">
                        <VoxelPerson person={step.person} />
                      </svg>
                    </div>
                    <span className="fr-kicker">
                      {currentPlace.name.toUpperCase()}
                    </span>
                    <h2>{step.title}</h2>
                    <p>{step.narration}</p>
                    {project && (
                      <p className="fr-city-choice-note">
                        Both replies are valid. Your words choose what will
                        appear in the city.
                      </p>
                    )}
                    <div className="fr-goal-line">
                      <Icon name="compass" size={19} />
                      <span>{step.goal}</span>
                    </div>
                    <button
                      className="fr-button fr-button-dark"
                      disabled={locked || path.length > 0}
                      onClick={() => visit(step.place)}
                    >
                      {path.length
                        ? "Finding your way…"
                        : `Meet ${person.name}`}
                      <Icon name="arrow" />
                    </button>
                    <p className="fr-fineprint">
                      Walk there yourself, or follow this lead. Nothing is
                      timed.
                    </p>
                  </div>
                ) : (
                  <div
                    className="fr-conversation"
                    data-testid="france-conversation"
                  >
                    <div className="fr-conversation-content">
                      <div className="fr-speaker">
                        <div className="fr-mini-portrait">
                          <svg viewBox="-24 -58 48 63" aria-hidden="true">
                            <VoxelPerson
                              person={step.person}
                              speaking={speech.speaking && role === "character"}
                            />
                          </svg>
                        </div>
                        <span>
                          <strong>{person.name}</strong>
                          <small>{person.role}</small>
                        </span>
                        <button
                          className="fr-icon-button"
                          aria-label="Listen to the character"
                          disabled={!audio || speech.recording || busy}
                          onClick={() => {
                            narration.current++;
                            setRole("character");
                            void speech.speak(step.line);
                          }}
                        >
                          <Icon name="sound" />
                        </button>
                      </div>
                      <div className="fr-dialogue-line">
                        <p lang="fr">{step.line}</p>
                        {english && (
                          <p className="fr-english">{step.english}</p>
                        )}
                      </div>
                      <div className="fr-goal-line">
                        <Icon name="compass" size={17} />
                        <span>{step.goal}</span>
                      </div>
                      {project && (
                        <p className="fr-city-choice-note">
                          Both ideas are welcome. Listen, choose, then speak.
                          Your choice changes what we build.
                        </p>
                      )}
                      <div className="fr-response-heading">
                        <h3>
                          {project
                            ? "What would you like to make?"
                            : learningBasics
                              ? "Say it to Lucie"
                              : step.phase === "transfer" && !cardsVisible
                                ? "Try it in your own words"
                                : "What would you say?"}
                        </h3>
                        <span>
                          {step.phase === "supported"
                            ? "WITH A LITTLE HELP"
                            : step.phase === "remember"
                              ? "BUILDING CONFIDENCE"
                              : "YOUR TURN TO HELP"}
                        </span>
                      </div>
                      {cardsVisible ? (
                        <div className="fr-replies response-options">
                          {(learningBasics
                            ? cards.filter((card) => card.id === "model")
                            : orderedCards
                          ).map((card) => (
                            <button
                              type="button"
                              key={card.id}
                              data-choice-id={card.id}
                              aria-pressed={selected === card.id}
                              disabled={locked}
                              onClick={() => {
                                setSelected(card.id);
                                setRole("answer");
                                narration.current++;
                                if (audio) void speech.speak(card.text);
                                else setNotice("");
                              }}
                            >
                              <span className="fr-reply-letter">
                                {String.fromCharCode(
                                  65 + orderedCards.indexOf(card),
                                )}
                              </span>
                              <span>
                                <strong lang="fr">{card.text}</strong>
                                {english && <small>{card.english}</small>}
                              </span>
                              <Icon
                                name={selected === card.id ? "check" : "sound"}
                                size={17}
                              />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="fr-retrieval-note">
                          Remember the little blue sign? Short French is enough.
                          Help is always here.
                        </p>
                      )}
                      <div className="fr-help-row">
                        <button
                          className="fr-text-button"
                          disabled={locked}
                          aria-expanded={!!(support & 1)}
                          onClick={() => void act({ kind: "hint" })}
                        >
                          <Icon name="help" size={16} />
                          Give me a hint
                        </button>
                        {!cardsVisible && (
                          <button
                            className="fr-text-button"
                            disabled={locked}
                            onClick={() => void act({ kind: "model" })}
                          >
                            Show reply ideas
                          </button>
                        )}
                        <button
                          className="fr-text-button"
                          onClick={() => setEnglish(!english)}
                          disabled={speech.recording}
                        >
                          {english ? "Hide English" : "Show English"}
                        </button>
                      </div>
                      {!!(support & 1) && (
                        <div className="fr-hint" role="note">
                          <strong>{step.key}</strong>
                          <p>{step.hint}</p>
                        </div>
                      )}
                    </div>
                    <div className="fr-voice-dock">
                      {notice && (
                        <div
                          className={`fr-voice-status live-transcript ${run.result === "retry" ? "fr-retry-notice" : ""}`}
                          role="status"
                        >
                          {speech.recording &&
                          !speech.micStarting &&
                          !speech.micStopping
                            ? "Listening in French. Take your time, then Stop and send."
                            : notice}
                        </div>
                      )}
                      {speech.recording && speech.micLevel !== null && (
                        <div
                          className="fr-meter"
                          role="meter"
                          aria-label="Microphone input level"
                          aria-valuenow={Math.round(speech.micLevel * 100)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <i
                            style={{
                              width: `${Math.max(3, speech.micLevel * 100)}%`,
                            }}
                          />
                        </div>
                      )}
                      {askConsent && (
                        <div className="fr-voice-consent">
                          <strong>Practise with your microphone</strong>
                          <p>
                            {speech.localRecognition
                              ? "Your recording goes to this app’s local speech service, then is discarded after transcription."
                              : "Your browser’s speech service may process audio online. You can choose replies without a microphone."}{" "}
                            Your words send directly; no transcript to edit.
                          </p>
                          <button
                            className="fr-button fr-button-dark"
                            onClick={allowVoice}
                          >
                            Allow voice practice
                          </button>
                          <button
                            className="fr-text-button"
                            onClick={() => setAskConsent(false)}
                          >
                            Use reply choices instead
                          </button>
                        </div>
                      )}
                      <button
                        className={`fr-button fr-voice-button ${speech.recording ? "is-recording" : ""}`}
                        aria-label={
                          speech.recording
                            ? speech.micStarting
                              ? "Cancel microphone connection"
                              : speech.micStopping
                                ? "Understanding your voice"
                                : "Stop and send voice"
                            : "Speak your answer"
                        }
                        disabled={busy || speech.micStopping || !!error}
                        onClick={microphone}
                      >
                        <Icon
                          name={speech.recording ? "pause" : "mic"}
                          size={21}
                        />
                        {speech.recording
                          ? speech.micStarting
                            ? "Connecting…"
                            : speech.micStopping
                              ? "Understanding…"
                              : "Stop & send my voice"
                          : "Speak my reply"}
                        {!speech.recording && <span>FR</span>}
                      </button>
                      {speech.recording && (
                        <button
                          className="fr-text-button fr-cancel-voice"
                          onClick={() => {
                            speech.cancelRecording();
                            setNotice(
                              "Recording cancelled. Your place is saved; try again whenever you are ready.",
                            );
                          }}
                        >
                          Cancel recording
                        </button>
                      )}
                      <p className="fr-mic-hint">
                        {selectedCard
                          ? "Say the reply you chose, or use your own French."
                          : "Speak a short reply. A beginner accent is welcome."}
                      </p>
                      <button
                        className="fr-fallback"
                        disabled={!selected || locked}
                        onClick={() =>
                          void act({ kind: "choice", choiceId: selected! })
                        }
                      >
                        Continue with chosen reply
                        <Icon name="arrow" size={15} />
                      </button>
                      <details className="fr-typed-reply">
                        <summary>Prefer to type?</summary>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void act({ kind: "text", text: typed });
                          }}
                        >
                          <label htmlFor="fr-typed">Your French reply</label>
                          <input
                            id="fr-typed"
                            value={typed}
                            onChange={(e) => setTyped(e.target.value)}
                            maxLength={500}
                            autoComplete="off"
                            disabled={locked}
                          />
                          <button
                            className="fr-button fr-button-light"
                            disabled={locked || !typed.trim()}
                          >
                            Send written reply
                          </button>
                        </form>
                      </details>
                    </div>
                  </div>
                )}
              </>
            )}
          {run?.entered && !project && !dialogue && !moment && notice && (
            <p className="fr-explore-notice" role="status">
              {notice}
            </p>
          )}
          <div className="fr-panel-footer">
            <span className="fr-leaf">✦</span>A little practice. A little more
            belonging.
            <Link href="/#stories" aria-label="Choose another story">
              <Icon name="arrow" size={16} />
            </Link>
          </div>
        </aside>
      </div>
      {!preJourney && (
        <footer className="fr-location-bar">
          <div className="fr-location-label">
            <Icon name="compass" />
            <span>
              YOUR
              <br />
              <b>NEIGHBOURHOOD</b>
            </span>
          </div>
          <nav aria-label="Neighbourhood locations">
            {francePlaces.map((place, i) => {
              const passed =
                !!run &&
                run.step > (i === 0 ? 1 : i === 1 ? 3 : i === 2 ? 4 : 6);
              return (
                <button
                  key={place.id}
                  className={
                    run && !completed && step.place === place.id
                      ? "is-current"
                      : ""
                  }
                  disabled={
                    !run ||
                    locked ||
                    (run.step < [0, 2, 4, 5][i] &&
                      project?.dialogue.place !== place.id)
                  }
                  onClick={() => visit(place.id)}
                  aria-label={`Go to ${place.name}`}
                  aria-current={
                    run && !completed && step.place === place.id
                      ? "location"
                      : undefined
                  }
                >
                  <span className="fr-location-symbol">
                    <Icon name={passed ? "check" : locationIcons[place.id]} />
                  </span>
                  <span>
                    <strong>{place.name}</strong>
                    <small>
                      {run && run.step < [0, 2, 4, 5][i]
                        ? `Unlocks in Level ${[2, 3, 4, 5][i]}`
                        : place.french}
                    </small>
                  </span>
                  {run && step.place === place.id && !completed && <i />}
                </button>
              );
            })}
          </nav>
          <button
            className="fr-explore-button"
            disabled={!run}
            onClick={() => openModal({ kind: "journal" })}
          >
            <Icon name="book" />
            <span>{run?.discoveries.length || 0}/4 discoveries</span>
          </button>
        </footer>
      )}
      <dialog
        ref={dialogRef}
        className="fr-modal"
        onCancel={() => setModal(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setModal(null);
        }}
      >
        <div className="fr-modal-inner">
          <button
            className="fr-modal-close fr-icon-button"
            autoFocus
            aria-label="Close journal or help"
            onClick={() => setModal(null)}
          >
            <Icon name="close" />
          </button>
          {modal?.kind === "city" && run && (
            <>
              <span className="fr-kicker">YOUR CHOICES LEAVE A MARK</span>
              <h2>
                A city to
                <br />
                <em>belong to.</em>
              </h2>
              <p>
                {run.goal === "live"
                  ? "You came here to make a life."
                  : "You arrived as a traveller."}{" "}
                Every neighbour has a small story. Choose whom to help, speak
                with them, then carry their idea into the world.
              </p>
              <div className="fr-city-projects">
                {cityProjects.map((p) => {
                  const progress = run.projects[p.id];
                  const choice = p.choices.find(
                    (c) => c.id === progress?.choiceId,
                  );
                  const unavailable =
                    run.step < p.unlockStep && !run.projects[p.id];
                  return (
                    <article
                      key={p.id}
                      className={progress?.stage === 3 ? "is-built" : ""}
                    >
                      <div className="fr-speaker">
                        <div className="fr-mini-portrait">
                          <svg viewBox="-24 -58 48 63" aria-hidden="true">
                            <VoxelPerson person={p.dialogue.person} />
                          </svg>
                        </div>
                        <span>
                          <strong>
                            {franceCharacters[p.dialogue.person].name}
                          </strong>
                          <small>
                            {progress?.stage === 3
                              ? "Remembers your help"
                              : unavailable
                                ? `Opens in Level ${franceLevel(p.unlockStep) + 1}`
                                : "Has something to ask you"}
                          </small>
                        </span>
                      </div>
                      <h3>{p.title}</h3>
                      <p>
                        {progress?.stage === 3 ? choice?.payoff : p.description}
                      </p>
                      <button
                        className="fr-button fr-button-dark"
                        disabled={locked || unavailable}
                        onClick={() => void selectProject(p.id)}
                      >
                        {progress?.stage === 3
                          ? `Revisit ${choice?.item}`
                          : progress?.stage
                            ? "Continue this project"
                            : `Help ${franceCharacters[p.dialogue.person].name}`}
                        <Icon name="arrow" />
                      </button>
                    </article>
                  );
                })}
              </div>
              <p className="fr-fineprint">
                Your city, materials and character choices are saved. You can
                return to your main story whenever you like.
              </p>
            </>
          )}
          {modal?.kind === "controls" && (
            <>
              <span className="fr-kicker">MAKE YOURSELF AT HOME</span>
              <h2>
                A small world,
                <br />
                at your pace.
              </h2>
              <p>
                Click a path to walk, or use the arrow keys and W A S D. Click a
                place name to walk there and meet someone. The location buttons
                below work with a keyboard, too.
              </p>
              <p>
                Look for the little + markers. They hold words and clues for
                your journal. Buildings and the canal have real boundaries; the
                bridge is your way across.
              </p>
              <div className="fr-modal-settings">
                <label>
                  <input
                    type="checkbox"
                    checked={slow}
                    onChange={(e) => setSlow(e.target.checked)}
                  />
                  Slower French playback
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={english}
                    onChange={(e) => setEnglish(e.target.checked)}
                  />
                  English meanings
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={paused}
                    onChange={(e) => setPaused(e.target.checked)}
                  />
                  Pause background motion
                </label>
              </div>
              <p className="fr-fineprint">
                Arrival scenes are fictional speaking practice. Real entry rules
                depend on your circumstances. This pilot contains one complete
                evening.
              </p>
            </>
          )}
          {modal?.kind === "journal" && (
            <>
              <span className="fr-kicker">YOUR EVENING, IN LITTLE PIECES</span>
              <h2>
                Words worth
                <br />
                <em>keeping.</em>
              </h2>
              <p>
                {run?.goal === "live"
                  ? "The beginning of feeling at home."
                  : "The beginning of finding your own way."}{" "}
                Every conversation is a small step.
              </p>
              {cityBuilt > 0 && (
                <div className="fr-city-journal">
                  <h3>Your mark on the city</h3>
                  {run?.projectOrder.map((id) => {
                    const p = cityProjects.find((item) => item.id === id)!;
                    const choice = p.choices.find(
                      (c) => c.id === run.projects[id]?.choiceId,
                    )!;
                    return (
                      <article key={id}>
                        <strong>{choice.item}</strong>
                        <p>{choice.payoff}</p>
                        <small>
                          {franceCharacters[p.dialogue.person].name} remembers
                          your help.
                        </small>
                      </article>
                    );
                  })}
                </div>
              )}
              {run && Object.keys(run.storyChoices).length > 0 && (
                <div className="fr-story-journal">
                  <h3>The path you chose</h3>
                  {franceDecisions.map((d) => {
                    const choice = d.choices.find(
                      (c) => c.id === run.storyChoices[d.id],
                    );
                    return choice ? <p key={d.id}>{choice.memory}</p> : null;
                  })}
                </div>
              )}
              <div className="fr-journal-items">
                {[
                  ...franceBasics.slice(0, run?.practisedBasics || 0),
                  ...franceSteps.filter((s) =>
                    run?.practisedSteps.includes(s.id),
                  ),
                ].map((s) => (
                  <article key={s.id}>
                    <span>
                      <Icon name="check" size={17} />
                    </span>
                    <div>
                      <h3>{s.item}</h3>
                      <p lang="fr">{s.response}</p>
                      <small>{s.responseEn}</small>
                    </div>
                    <button
                      className="fr-icon-button"
                      aria-label={`Listen: ${s.response}`}
                      onClick={() => {
                        setRole("answer");
                        void speech.speak(s.response);
                      }}
                    >
                      <Icon name="sound" />
                    </button>
                  </article>
                ))}
              </div>
              {!run?.step && (
                <p>
                  Your first page begins with a hello. Find Lucie at arrivals.
                </p>
              )}
              <h3 className="fr-journal-discoveries-title">
                Found around the neighbourhood · {run?.discoveries.length || 0}
                /4
              </h3>
              {franceDiscoveries
                .filter((d) => run?.discoveries.includes(d.id))
                .map((d) => (
                  <article className="fr-journal-discovery" key={d.id}>
                    <strong>{d.title}</strong>
                    <p lang="fr">{d.french}</p>
                    <small>{d.english}</small>
                  </article>
                ))}
            </>
          )}
          {discovery && (
            <>
              <span className="fr-kicker">A NEIGHBOURHOOD DISCOVERY</span>
              <h2>{discovery.title}</h2>
              <p className="fr-discovery-french" lang="fr">
                {discovery.french}
              </p>
              <p>{discovery.english}</p>
              <p>{discovery.story}</p>
              <button
                className="fr-button fr-button-dark"
                onClick={() => {
                  setRole("answer");
                  void speech.speak(discovery.french);
                }}
              >
                <Icon name="sound" />
                Listen in French
              </button>
              <p className="fr-fineprint">Saved in your journal.</p>
            </>
          )}
        </div>
      </dialog>
    </main>
  );
}
