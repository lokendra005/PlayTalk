import { randomUUID } from "node:crypto";
import {
  franceCards,
  franceBasics,
  franceDiscoveries,
  franceSteps,
} from "../../content/france";
import { cityProjects, type CityProgress } from "../../content/france-city";
import { franceDecisions } from "../../content/france-story";
import { canUseSpokenChoice, matches, matchesSpoken } from "../answers";
import { all, get, now, run, tx } from "./db";
import { fail, once } from "./game";

type Row = {
  user_id: string;
  id: string;
  step: number;
  version: number;
  state: string;
};
type State = {
  goal: "visit" | "live";
  discoveries: string[];
  support: number;
  misses: number;
  basics?: number;
  entered?: boolean;
  projects?: Record<string, CityProgress>;
  projectOrder?: string[];
  activeProject?: string | null;
  storyChoices?: Record<string, string>;
};
export type FranceAction = {
  runId: string;
  requestId: string;
  expectedVersion: number;
  kind:
    | "speech"
    | "text"
    | "choice"
    | "hint"
    | "model"
    | "translation"
    | "enter"
    | "discover"
    | "project"
    | "collect"
    | "build"
    | "decision";
  decisionId?: string;
  text?: string;
  choiceId?: string;
  discoveryId?: string;
  projectId?: string;
};
function enabled() {
  if (process.env.DEMO_CONTENT !== "true")
    fail(
      "DRAFT_CONTENT",
      "The France pilot is awaiting language review. Enable local draft preview to play.",
      403,
    );
}
function row(user: string) {
  return get<Row>("SELECT * FROM france_runs WHERE user_id=?", user);
}
function stateFor(p: Row) {
  const state: State = JSON.parse(p.state);
  // Existing journeys keep their story position without inventing practice evidence.
  return {
    ...state,
    basics: state.basics ?? (p.step > 0 ? franceBasics.length : 0),
    entered: state.entered ?? p.step > 0,
    projects: state.projects ?? {},
    projectOrder: state.projectOrder ?? [],
    activeProject: state.activeProject ?? null,
    storyChoices: state.storyChoices ?? {},
  };
}
function view(p: Row) {
  const state = stateFor(p);
  const evidence = all<{ outcome: string; count: number }>(
    "SELECT outcome,COUNT(*) count FROM attempts WHERE play_id=? GROUP BY outcome",
    p.id,
  );
  return {
    id: p.id,
    step: p.step,
    version: p.version,
    ...state,
    practisedBasics: get<{ count: number }>(
      "SELECT COUNT(DISTINCT task) count FROM attempts WHERE play_id=? AND task LIKE 'france:basics:%' AND outcome!='unmatched'",
      p.id,
    )!.count,
    // Changed story goals must not turn legacy suitcase attempts into new learned phrases.
    practisedSteps: all<{ task: string }>(
      "SELECT DISTINCT task FROM attempts WHERE play_id=? AND outcome!='unmatched'",
      p.id,
    ).flatMap(({ task }) =>
      franceSteps.filter((s) => task === `france:${s.id}`).map((s) => s.id),
    ),
    completed: p.step === franceSteps.length,
    evidence,
  };
}
export function readFrance(user: string) {
  enabled();
  const p = row(user);
  return p ? view(p) : null;
}
export function startFrance(
  user: string,
  input: { requestId: string; goal: "visit" | "live"; restart?: boolean },
) {
  enabled();
  return tx(() =>
    once(user, input.requestId, { france: "start", ...input }, () => {
      const p = row(user);
      if (p && !input.restart) return view(p);
      if (p && p.step < franceSteps.length)
        fail(
          "ACTIVE_JOURNEY",
          "Your evening is still in progress. Resume it before starting again.",
          409,
        );
      const state: State = {
        goal: input.goal,
        discoveries: [],
        support: 0,
        misses: 0,
        basics: 0,
        entered: false,
      };
      run(
        "INSERT INTO france_runs(user_id,id,step,version,state,updated) VALUES(?,?,0,0,?,?) ON CONFLICT(user_id) DO UPDATE SET id=excluded.id,step=0,version=0,state=excluded.state,updated=excluded.updated",
        user,
        randomUUID(),
        JSON.stringify(state),
        now(),
      );
      return view(row(user)!);
    }),
  );
}
export function actFrance(user: string, input: FranceAction) {
  enabled();
  return tx(() =>
    once(user, input.requestId, { france: "action", ...input }, () => {
      const p =
        row(user) || fail("NOT_FOUND", "Start your France journey first.", 404);
      if (p.id !== input.runId)
        fail(
          "STALE_RUN",
          "A new evening has started. Reload your saved journey to continue.",
          409,
        );
      if (p.version !== input.expectedVersion)
        fail(
          "STALE_VERSION",
          "Your journey changed in another tab. Reload your saved journey to continue.",
          409,
        );
      const state = stateFor(p);
      let feedback = "";
      let result:
        "matched" | "guided" | "selected" | "written" | "retry" | undefined;
      // shortcut: plot choices stay optional for older clients; enforce after saved-client migration.
      if (input.kind === "decision") {
        const decision = franceDecisions.find((d) => d.id === input.decisionId);
        if (
          !state.entered ||
          !decision ||
          p.step !== decision.step ||
          state.activeProject
        )
          fail(
            "STORY_CHOICE",
            "Choose a path when this story moment arrives.",
            409,
          );
        if (state.storyChoices[decision.id])
          fail(
            "STORY_CHOICE",
            "This part of your story is already saved.",
            409,
          );
        const choice = decision.choices.find((c) => c.id === input.choiceId);
        if (!choice) fail("CHOICE", "Choose one of this moment’s paths.");
        state.storyChoices[decision.id] = choice.id;
        if (choice.project) {
          state.projects[choice.project] ??= {
            stage: 0,
            support: 0,
            misses: 0,
          };
          state.activeProject = choice.project;
        }
        feedback = choice.memory;
      } else if (
        input.kind === "project" ||
        input.kind === "collect" ||
        input.kind === "build" ||
        (state.activeProject &&
          ["speech", "text", "choice", "hint", "model", "translation"].includes(
            input.kind,
          ))
      ) {
        const response = actCity(user, p, state, input);
        feedback = response.feedback;
        result = response.result;
      } else if (input.kind === "enter") {
        if (state.basics < franceBasics.length)
          fail(
            "FIRST_WORDS",
            "Finish your three first words before entering France.",
            409,
          );
        state.entered = true;
      } else if (input.kind === "discover") {
        if (!state.entered)
          fail(
            "FIRST_WORDS",
            "Your neighbourhood opens after your first words.",
            409,
          );
        const discovery = franceDiscoveries.find(
          (d) => d.id === input.discoveryId,
        );
        if (!discovery) fail("DISCOVERY", "That discovery is unavailable.");
        if (!state.discoveries.includes(discovery.id))
          state.discoveries.push(discovery.id);
      } else {
        if (p.step >= franceSteps.length)
          fail(
            "FINISHED",
            "This evening is complete. Your memories are saved.",
            409,
          );
        const learningBasics = state.basics < franceBasics.length;
        if (!learningBasics && !state.entered)
          fail("ENTER_FRANCE", "Choose Enter France to begin your story.", 409);
        const step = learningBasics
          ? franceBasics[state.basics]
          : franceSteps[p.step];
        if (["hint", "model", "translation"].includes(input.kind)) {
          state.support |=
            input.kind === "hint" ? 1 : input.kind === "model" ? 2 : 4;
        } else {
          const cards = franceCards(step);
          const chosen = cards.find((c) => c.id === input.choiceId);
          if (input.choiceId && !chosen)
            fail("CHOICE", "Choose one of the available replies.");
          if (input.kind === "choice" && !chosen)
            fail("CHOICE", "Choose a reply first.");
          if (["speech", "text"].includes(input.kind) && !input.text?.trim())
            fail("ANSWER", "Try a short voice response or choose a reply.");
          const spoken = (input.text || "")
            .replace(/^(?:(?:euh+|heu+|hum+)[\s,.…!?:;—-]+)+/iu, "")
            .trim();
          const speechMatched =
            input.kind === "speech" &&
            matchesSpoken(
              spoken,
              step.accepted,
              "fr-FR",
              step.foils.map(([text]) => text),
              step.skill,
            );
          const isFoil =
            input.kind === "speech" &&
            (step.foils.some(([text]) =>
              matchesSpoken(spoken, [text], "fr-FR"),
            ) ||
              (learningBasics &&
                franceBasics.some(
                  (word) =>
                    word.id !== step.id &&
                    matchesSpoken(spoken, word.accepted, "fr-FR"),
                )));
          const guided =
            input.kind === "speech" &&
            !speechMatched &&
            !isFoil &&
            chosen?.id === "model" &&
            canUseSpokenChoice(spoken, step.response, "fr-FR");
          const correct =
            speechMatched ||
            guided ||
            (input.kind === "text" &&
              matches(input.text!, step.accepted, "fr-FR")) ||
            (input.kind === "choice" && chosen?.id === "model");
          result = !correct
            ? "retry"
            : speechMatched
              ? "matched"
              : guided
                ? "guided"
                : input.kind === "choice"
                  ? "selected"
                  : "written";
          attempt(
            user,
            p,
            `france:${learningBasics ? "basics:" : ""}${step.id}`,
            step.skill,
            input,
            state.support,
            result,
          );
          if (correct) {
            if (learningBasics) state.basics++;
            else p.step++;
            state.misses = 0;
            state.support = 0;
            feedback =
              result === "guided"
                ? "Your chosen reply helped the conversation along. Keep practising at your own pace."
                : result === "selected"
                  ? "You continued with a chosen reply. You can practise saying it again in your journal."
                  : step.payoff;
          } else {
            state.misses++;
            feedback = `Let’s try a shorter reply. ${step.hint}`;
          }
        }
      }
      run(
        "UPDATE france_runs SET step=?,version=version+1,state=?,updated=? WHERE user_id=?",
        p.step,
        JSON.stringify(state),
        now(),
        user,
      );
      return { ...view(row(user)!), feedback, result };
    }),
  );
}
export type FranceRun = NonNullable<ReturnType<typeof readFrance>> & {
  feedback?: string;
  result?: "matched" | "guided" | "selected" | "written" | "retry";
};

type AnswerResult = "matched" | "guided" | "selected" | "written" | "retry";
function attempt(
  user: string,
  p: Row,
  task: string,
  skill: string,
  input: FranceAction,
  support: number,
  result: AnswerResult,
) {
  run(
    "INSERT INTO attempts VALUES(?,?,?,?,?,?,?,?,?,?)",
    randomUUID(),
    user,
    p.id,
    task,
    "fr-FR",
    skill,
    result === "matched"
      ? "speech_matched"
      : result === "guided"
        ? "guided"
        : result === "selected"
          ? "recognition"
          : result === "written"
            ? "written"
            : "unmatched",
    input.kind === "speech"
      ? "speech_transcript"
      : input.kind === "choice"
        ? "selection"
        : "written",
    support | (input.choiceId ? 8 : 0),
    now(),
  );
}
function actCity(
  user: string,
  p: Row,
  state: ReturnType<typeof stateFor>,
  input: FranceAction,
): { feedback: string; result?: AnswerResult } {
  if (!state.entered)
    fail("FIRST_WORDS", "Your city opens after your first words.", 409);
  if (input.kind === "project" && !input.projectId) {
    state.activeProject = null;
    return { feedback: "Your place in the story is saved." };
  }
  const project = cityProjects.find(
    (item) =>
      item.id ===
      (input.kind === "project" ? input.projectId : state.activeProject),
  );
  if (!project) fail("PROJECT", "Choose one of the city’s projects.");
  if (p.step < project.unlockStep && !state.projects[project.id])
    fail(
      "PROJECT_LOCKED",
      "Meet this neighbour in your story before starting their project.",
      409,
    );
  const progress = (state.projects[project.id] ??= {
    stage: 0,
    support: 0,
    misses: 0,
  });
  if (input.kind === "project") {
    state.activeProject = project.id;
    return { feedback: "" };
  }
  if (input.kind === "collect") {
    if (progress.stage !== 1)
      fail(
        "PROJECT_STAGE",
        "Speak with your neighbour before collecting the materials.",
        409,
      );
    progress.stage = 2;
    return {
      feedback:
        "You are carrying the materials. Follow the marked place to build.",
    };
  }
  if (input.kind === "build") {
    if (progress.stage !== 2)
      fail(
        "PROJECT_STAGE",
        "Collect the materials before placing your city upgrade.",
        409,
      );
    const choice = project.choices.find(
      (item) => item.id === progress.choiceId,
    )!;
    progress.stage = 3;
    state.projectOrder.push(project.id);
    return { feedback: choice.payoff };
  }
  if (progress.stage !== 0)
    fail(
      "PROJECT_STAGE",
      "Your choice is saved. Follow the next project action.",
      409,
    );
  if (["hint", "model", "translation"].includes(input.kind)) {
    progress.support |=
      input.kind === "hint" ? 1 : input.kind === "model" ? 2 : 4;
    return { feedback: "" };
  }
  const chosen = project.choices.find((choice) => choice.id === input.choiceId);
  if (input.choiceId && !chosen)
    fail("CHOICE", "Choose one of this project’s replies.");
  if (input.kind === "choice" && !chosen)
    fail("CHOICE", "Choose a reply first.");
  if (["speech", "text"].includes(input.kind) && !input.text?.trim())
    fail("ANSWER", "Try a short spoken reply or choose what you mean.");
  const spoken = (input.text || "")
    .replace(/^(?:(?:euh+|heu+|hum+)[\s,.…!?:;—-]+)+/iu, "")
    .trim();
  const matched =
    input.kind === "speech"
      ? project.choices.find((choice) =>
          matchesSpoken(
            spoken,
            choice.accepted,
            "fr-FR",
            project.choices
              .filter((other) => other.id !== choice.id)
              .map((other) => other.text),
            project.dialogue.skill,
          ),
        )
      : undefined;
  const guided =
    input.kind === "speech" &&
    !matched &&
    chosen &&
    canUseSpokenChoice(spoken, chosen.text, "fr-FR")
      ? chosen
      : undefined;
  const written =
    input.kind === "text"
      ? project.choices.find((choice) =>
          matches(input.text!, choice.accepted, "fr-FR"),
        )
      : undefined;
  const selected = input.kind === "choice" ? chosen : undefined;
  const choice = matched || guided || written || selected;
  const result: AnswerResult = matched
    ? "matched"
    : guided
      ? "guided"
      : written
        ? "written"
        : selected
          ? "selected"
          : "retry";
  attempt(
    user,
    p,
    `france:city:${project.id}`,
    project.dialogue.skill,
    input,
    progress.support,
    result,
  );
  if (!choice) {
    progress.misses++;
    return {
      result,
      feedback: `Try a short reply. ${project.dialogue.hint}`,
    };
  }
  progress.stage = 1;
  progress.choiceId = choice.id;
  progress.support = 0;
  progress.misses = 0;
  return {
    result,
    feedback:
      result === "guided"
        ? "Your chosen idea helped us understand you. Your materials are ready to collect."
        : `You chose ${choice.item.toLowerCase()}. Pick up the materials to make it real.`,
  };
}
