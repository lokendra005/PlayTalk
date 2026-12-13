import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import { cityProjects, cityMemory } from "../content/france-city";
import { franceBasics, franceSteps } from "../content/france";
import {
  actFrance,
  readFrance,
  startFrance,
  type FranceAction,
  type FranceRun,
} from "../lib/server/france";
import { createSession } from "../lib/server/security";
import { all, run } from "../lib/server/db";
import { walkable, walkingPath } from "../lib/france-world";
process.env.DATABASE_PATH = ":memory:";
process.env.DEMO_CONTENT = "true";
function action(
  u: string,
  p: FranceRun,
  input: Omit<FranceAction, "runId" | "requestId" | "expectedVersion">,
) {
  return actFrance(u, {
    ...input,
    runId: p.id,
    requestId: randomUUID(),
    expectedVersion: p.version,
  });
}
function begin(u: string) {
  let p = startFrance(u, { requestId: randomUUID(), goal: "live" });
  for (let i = 0; i < franceBasics.length; i++)
    p = action(u, p, { kind: "choice", choiceId: "model" });
  return action(u, p, { kind: "enter" });
}
function storyTo(u: string, p: FranceRun, step: number) {
  if (p.activeProject) p = action(u, p, { kind: "project" });
  while (p.step < step) p = action(u, p, { kind: "choice", choiceId: "model" });
  return p;
}
describe("a city that remembers the player", () => {
  it("rejects an unrelated one-word ASR hallucination and offers a phrase that permits a close vowel", () => {
    const u = createSession().user;
    let p = action(u, begin(u), { kind: "project", projectId: "welcome" });
    p = action(u, p, {
      kind: "speech",
      choiceId: "blue",
      text: "Réalisé par Neo035",
    });
    expect(p.projects.welcome.stage).toBe(0);
    expect(p.feedback).toContain("le bleu");
    p = action(u, p, { kind: "speech", choiceId: "blue", text: "Le blé" });
    expect(p.projects.welcome).toMatchObject({ stage: 1, choiceId: "blue" });
    expect(p.step).toBe(0);
  });
  it("rejects the garden ASR hallucination and accepts the suggested short bench retry", () => {
    const u = createSession().user;
    let p = action(u, storyTo(u, begin(u), 6), {
      kind: "project",
      projectId: "garden",
    });
    p = action(u, p, { kind: "speech", choiceId: "bench", text: "Ah bon." });
    expect(p.projects.garden.stage).toBe(0);
    expect(p.feedback).toContain("le banc");
    p = action(u, p, { kind: "speech", choiceId: "bench", text: "Le banc" });
    expect(p.projects.garden).toMatchObject({ stage: 1, choiceId: "bench" });
    expect(p.step).toBe(6);
  });
  it("opens the festival garden after Jeanne’s invitation while preserving an already started older project", () => {
    const u = createSession().user;
    let p = storyTo(u, begin(u), 5);
    expect(() =>
      action(u, p, { kind: "project", projectId: "garden" }),
    ).toThrow("Meet this neighbour");
    run(
      "UPDATE france_runs SET state=? WHERE user_id=?",
      JSON.stringify({
        ...JSON.parse(
          all<{ state: string }>(
            "SELECT state FROM france_runs WHERE user_id=?",
            u,
          )[0].state,
        ),
        activeProject: "garden",
        projects: {
          garden: { stage: 2, choiceId: "lamp", support: 0, misses: 0 },
        },
      }),
      u,
    );
    p = readFrance(u)!;
    p = action(u, p, { kind: "build" });
    expect(p.projects.garden.stage).toBe(3);
    expect(p.step).toBe(5);
  });
  it("gates projects by first words and story milestones without skipping language lessons", () => {
    const u = createSession().user;
    const fresh = startFrance(u, { requestId: randomUUID(), goal: "visit" });
    expect(() =>
      action(u, fresh, { kind: "project", projectId: "welcome" }),
    ).toThrow("first words");
    let p = begin(u);
    expect(() =>
      action(u, p, { kind: "project", projectId: "terrace" }),
    ).toThrow("Meet this neighbour");
    expect(() =>
      action(u, p, { kind: "project", projectId: "invented" }),
    ).toThrow("Choose one");
    expect(() => action(u, p, { kind: "build" })).toThrow("Choose one");
    p = action(u, p, { kind: "project", projectId: "welcome" });
    expect(() => action(u, p, { kind: "collect" })).toThrow("Speak with");
    expect(() => action(u, p, { kind: "build" })).toThrow("Collect");
    expect(p.step).toBe(0);
  });
  it("lets speech choose a different valid branch than the preview, and rejects actual conflicts", () => {
    const u = createSession().user;
    let p = action(u, begin(u), { kind: "project", projectId: "welcome" });
    for (const text of [
      "Rouge",
      "Non, bleu",
      "Deux panneaux",
      "Je cherche ma valise",
      "The purple dinosaur plays football",
      "S’il vous plaît",
    ]) {
      p = action(u, p, { kind: "speech", choiceId: "blue", text });
      expect(p.result, text).toBe("retry");
      expect(p.projects.welcome.stage).toBe(0);
    }
    p = action(u, p, {
      kind: "speech",
      choiceId: "blue",
      text: "Vert, s’il vous plaît",
    });
    expect(p).toMatchObject({
      step: 0,
      result: "matched",
      projects: { welcome: { stage: 1, choiceId: "green" } },
    });
    p = action(u, p, { kind: "collect" });
    p = action(u, p, { kind: "build" });
    expect(cityMemory("lucie", p.projects, p.projectOrder)?.fr).toContain(
      "vert",
    );
    expect(p.practisedBasics).toBe(3);
  });
  it("saves talk, materials, buildings and the first person helped across reloads and retries", () => {
    const u = createSession().user;
    let p = storyTo(u, begin(u), 2);
    p = action(u, p, { kind: "project", projectId: "terrace" });
    p = action(u, p, { kind: "hint" });
    expect(p.support).toBe(0);
    expect(p.projects.terrace.support).toBe(1);
    p = action(u, p, { kind: "choice", choiceId: "flowers" });
    expect(readFrance(u)?.projects.terrace).toMatchObject({
      stage: 1,
      choiceId: "flowers",
    });
    p = action(u, p, { kind: "collect" });
    expect(readFrance(u)?.projects.terrace.stage).toBe(2);
    const body: FranceAction = {
      kind: "build",
      runId: p.id,
      requestId: randomUUID(),
      expectedVersion: p.version,
    };
    const built = actFrance(u, body);
    expect(actFrance(u, body)).toEqual(built);
    expect(built.projectOrder).toEqual(["terrace"]);
    expect(() => action(u, built, { kind: "build" })).toThrow("Collect");
    expect(cityMemory("noe", built.projects, built.projectOrder)?.fr).toContain(
      "Inès",
    );
    expect(
      all(
        "SELECT * FROM attempts WHERE play_id=? AND task LIKE 'france:city:%'",
        p.id,
      ),
    ).toHaveLength(1);
    expect(built.step).toBe(2);
  });
  it("keeps every authored city branch reachable and distinguishes nouns and quantities", () => {
    for (const project of cityProjects)
      for (const choice of project.choices) {
        const u = createSession().user;
        let p = storyTo(u, begin(u), project.unlockStep);
        p = action(u, p, { kind: "project", projectId: project.id });
        for (const other of project.choices.filter((c) => c.id !== choice.id)) {
          const check = action(u, p, {
            kind: "text",
            text: "nonsense",
            choiceId: other.id,
          });
          expect(check.result).toBe("retry");
          p = check;
        }
        p = action(u, p, { kind: "speech", text: choice.text });
        expect(p.projects[project.id]).toMatchObject({
          stage: 1,
          choiceId: choice.id,
        });
        p = action(u, p, { kind: "collect" });
        p = action(u, p, { kind: "build" });
        expect(p.projects[project.id].stage).toBe(3);
        expect(
          cityMemory(project.dialogue.person, p.projects, p.projectOrder),
        ).toEqual(choice.memory);
      }
    const u = createSession().user;
    let p = storyTo(u, begin(u), 2);
    p = action(u, p, { kind: "project", projectId: "terrace" });
    p = action(u, p, {
      kind: "speech",
      text: "Deux tables",
      choiceId: "table",
    });
    expect(p.result).toBe("retry");
    p = action(u, p, { kind: "speech", text: "Des fleurs", choiceId: "table" });
    expect(p.projects.terrace.choiceId).toBe("flowers");
  });
  it("allows finishing the city after the main ending, and clears it only on an explicit replay", () => {
    const u = createSession().user;
    let p = storyTo(u, begin(u), franceSteps.length);
    for (const project of [...cityProjects].reverse()) {
      p = action(u, p, { kind: "project", projectId: project.id });
      p = action(u, p, { kind: "choice", choiceId: project.choices[0].id });
      p = action(u, p, { kind: "collect" });
      p = action(u, p, { kind: "build" });
    }
    expect(p.completed).toBe(true);
    expect(p.projectOrder).toEqual(["garden", "terrace", "welcome"]);
    const next = startFrance(u, {
      requestId: randomUUID(),
      goal: "visit",
      restart: true,
    });
    expect(next.projects).toEqual({});
    expect(next.projectOrder).toEqual([]);
    expect(next.activeProject).toBeNull();
    expect(() => action(u, p, { kind: "build" })).toThrow("new evening");
  });
  it("preserves old saves and never fabricates practice or city growth", () => {
    const u = createSession().user;
    const p = begin(u);
    run("DELETE FROM attempts WHERE play_id=?", p.id);
    run(
      "UPDATE france_runs SET step=3,state=? WHERE user_id=?",
      JSON.stringify({ goal: "visit", discoveries: [], support: 0, misses: 0 }),
      u,
    );
    const saved = readFrance(u)!;
    expect(saved).toMatchObject({
      step: 3,
      projects: {},
      projectOrder: [],
      activeProject: null,
      practisedBasics: 0,
    });
    const opened = action(u, saved, { kind: "project", projectId: "terrace" });
    expect(opened.practisedBasics).toBe(0);
  });
  it("binds physical actions to the owned run and rejects stale tabs", () => {
    const u = createSession().user,
      other = createSession().user;
    const p = action(u, begin(u), { kind: "project", projectId: "welcome" });
    expect(() => action(other, p, { kind: "collect" })).toThrow(
      "Start your France",
    );
    const spoken = action(u, p, { kind: "choice", choiceId: "blue" });
    expect(() => action(u, p, { kind: "collect" })).toThrow("another tab");
    expect(() =>
      action(u, spoken, { kind: "choice", choiceId: "green" }),
    ).toThrow("choice is saved");
  });
  it("places every material and building marker on reachable terrain", () => {
    for (const p of cityProjects) {
      expect(walkable(p.collect.x, p.collect.y)).toBe(true);
      expect(walkable(p.build.x, p.build.y)).toBe(true);
      expect(walkable(p.build.x + 2, p.build.y)).toBe(true);
      expect(walkingPath(p.collect, p.build).length).toBeGreaterThan(0);
    }
  });
});
