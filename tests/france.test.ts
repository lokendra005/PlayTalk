import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  franceCards,
  franceBasics,
  franceDiscoveries,
  francePlaces,
  franceSteps,
} from "../content/france";
import { walkingPath, walkable, project } from "../lib/france-world";
import {
  actFrance,
  readFrance,
  startFrance,
  type FranceAction,
  type FranceRun,
} from "../lib/server/france";
import { createSession } from "../lib/server/security";
import { all, get, run } from "../lib/server/db";
process.env.DATABASE_PATH = ":memory:";
process.env.DEMO_CONTENT = "true";
const fresh = (user: string) =>
  startFrance(user, { requestId: randomUUID(), goal: "visit" });
function begin(user: string): FranceRun {
  let p: FranceRun = fresh(user);
  for (let i = 0; i < franceBasics.length; i++)
    p = action(user, p, { kind: "choice", choiceId: "model" });
  return action(user, p, { kind: "enter" });
}
function action(
  user: string,
  p: FranceRun,
  input: Omit<FranceAction, "requestId" | "expectedVersion" | "runId">,
) {
  return actFrance(user, {
    ...input,
    requestId: randomUUID(),
    runId: p.id,
    expectedVersion: p.version,
  });
}
describe("France first evening", () => {
  it("completes the authored arc using short beginner speech without selecting a model", () => {
    const u = createSession().user;
    let p = begin(u);
    for (const text of [
      "euh… bonjor",
      "euh… le plan",
      "plus lentement",
      "le café",
      "un café",
      "venez",
      "A. Gush?",
    ])
      p = action(u, p, { kind: "speech", text });
    expect(p).toMatchObject({ step: 7, completed: true });
    expect(p.evidence).toContainEqual({ outcome: "speech_matched", count: 7 });
    expect(
      get<{ n: number }>("SELECT COUNT(*) n FROM ledger WHERE user_id=?", u)!.n,
    ).toBe(0);
  });
  it("rejects every authored conflicting reply even when the correct card was selected", () => {
    const u = createSession().user;
    let p = begin(u);
    for (const step of franceSteps) {
      for (const [text] of step.foils) {
        const index = p.step;
        p = action(u, p, { kind: "speech", text, choiceId: "model" });
        expect(p.step, `${step.id}: ${text}`).toBe(index);
        expect(p.result).toBe("retry");
      }
      p = action(u, p, { kind: "speech", text: step.response });
    }
    expect(p.completed).toBe(true);
    expect(p.evidence).toContainEqual({ outcome: "unmatched", count: 14 });
  });
  it("keeps every basic and festival goal in place after unrelated speech with its model selected", () => {
    const u = createSession().user;
    let p = fresh(u);
    for (const word of [...franceBasics, ...franceSteps]) {
      const before = { step: p.step, basics: p.basics };
      for (const text of [
        "The purple dinosaur plays football",
        "Les poissons dansent sur la lune",
        "euh… hum…",
        ...(word.skill === "please" ? [] : ["S’il vous plaît"]),
      ]) {
        p = action(u, p, { kind: "speech", text, choiceId: "model" });
        expect(p, `${word.id}: ${text}`).toMatchObject({
          ...before,
          result: "retry",
        });
      }
      p = action(u, p, { kind: "speech", text: word.response });
      if (p.basics === 3 && !p.entered) p = action(u, p, { kind: "enter" });
    }
    expect(p.completed).toBe(true);
  });
  it("records guided voice and no-microphone continuation separately from meaning matches", () => {
    const u = createSession().user;
    let p = begin(u);
    p = action(u, p, {
      kind: "speech",
      text: "banjoor",
      choiceId: "model",
    });
    expect(p.result).toBe("guided");
    p = action(u, p, { kind: "choice", choiceId: "model" });
    expect(p.evidence).toContainEqual({ outcome: "guided", count: 1 });
    expect(p.evidence).toContainEqual({ outcome: "recognition", count: 4 });
    expect(p.evidence.some((e) => e.outcome === "independent_recall")).toBe(
      false,
    );
  });
  it("retries the same commit exactly once and rejects changed idempotency payloads", () => {
    const u = createSession().user,
      p = begin(u);
    const input: FranceAction = {
      requestId: randomUUID(),
      runId: p.id,
      expectedVersion: p.version,
      kind: "speech",
      text: "Bonjour",
    };
    const a = actFrance(u, input),
      b = actFrance(u, input);
    expect(b).toEqual(a);
    expect(all("SELECT * FROM attempts WHERE play_id=?", p.id)).toHaveLength(4);
    expect(() => actFrance(u, { ...input, text: "Salut" })).toThrow(
      "new request ID",
    );
    expect(() => action(u, p, { kind: "speech", text: "Bonjour" })).toThrow(
      "another tab",
    );
  });
  it("isolates users, preserves active progress and binds actions to the current run", () => {
    const u = createSession().user,
      stranger = createSession().user;
    const old = begin(u);
    expect(readFrance(stranger)).toBeNull();
    expect(() =>
      action(stranger, old, { kind: "speech", text: "Bonjour" }),
    ).toThrow("Start your France");
    expect(() =>
      startFrance(u, { requestId: randomUUID(), goal: "live", restart: true }),
    ).toThrow("in progress");
    let p = old;
    for (let i = 0; i < franceSteps.length; i++)
      p = action(u, p, { kind: "choice", choiceId: "model" });
    const replay = startFrance(u, {
      requestId: randomUUID(),
      goal: "live",
      restart: true,
    });
    expect(replay.id).not.toBe(old.id);
    expect(replay.version).toBe(0);
    expect(() => action(u, old, { kind: "speech", text: "Bonjour" })).toThrow(
      "new evening",
    );
    expect(readFrance(u)).toMatchObject({
      id: replay.id,
      step: 0,
      goal: "live",
    });
  });
  it("persists hints and discoveries without advancing quests or duplicating a discovery", () => {
    const u = createSession().user;
    let p = begin(u);
    p = action(u, p, { kind: "hint" });
    p = action(u, p, { kind: "model" });
    p = action(u, p, { kind: "discover", discoveryId: "postcard" });
    p = action(u, p, { kind: "discover", discoveryId: "postcard" });
    expect(readFrance(u)).toMatchObject({
      step: 0,
      support: 3,
      discoveries: ["postcard"],
    });
    expect(() =>
      action(u, p, { kind: "discover", discoveryId: "invented" }),
    ).toThrow("unavailable");
    expect(() =>
      action(u, p, { kind: "choice", choiceId: "invented" }),
    ).toThrow("available");
    expect(() => action(u, p, { kind: "speech", text: "" })).toThrow(
      "short voice",
    );
  });
  it("preserves old progression without relabelling suitcase evidence as a practised festival goal", () => {
    const u = createSession().user;
    let p = begin(u);
    p = action(u, p, { kind: "choice", choiceId: "model" });
    p = action(u, p, { kind: "choice", choiceId: "model" });
    run(
      "UPDATE attempts SET task='france:suitcase' WHERE play_id=? AND task='france:festival-map'",
      p.id,
    );
    expect(readFrance(u)).toMatchObject({ step: 2, practisedSteps: ["hello"] });
    expect(
      all(
        "SELECT task FROM attempts WHERE play_id=? AND task='france:suitcase'",
        p.id,
      ),
    ).toHaveLength(1);
  });
  it("keeps typed matching strict and blocks draft content outside preview", () => {
    const u = createSession().user,
      p = begin(u);
    expect(action(u, p, { kind: "text", text: "bonjor" }).step).toBe(0);
    process.env.DEMO_CONTENT = "false";
    try {
      expect(() => readFrance(u)).toThrow("language review");
    } finally {
      process.env.DEMO_CONTENT = "true";
    }
  });
});
describe("walkable neighbourhood", () => {
  it("routes between every destination and discovery without crossing buildings or canal water", () => {
    const points = [
      ...francePlaces.map((p) => ({
        x: p.point.x + (p.id === "lodging" ? 1 : 0),
        y: p.point.y + 1,
      })),
      ...franceDiscoveries.map((d) => d.point),
    ];
    for (const from of points)
      for (const to of points) {
        expect(walkable(from.x, from.y)).toBe(true);
        const path = walkingPath(from, to);
        if (from.x === to.x && from.y === to.y) continue;
        expect(path.length).toBeGreaterThan(0);
        expect(path.at(-1)).toEqual(to);
        let previous = from;
        for (const p of path) {
          expect(walkable(p.x, p.y)).toBe(true);
          expect(Math.abs(p.x - previous.x) + Math.abs(p.y - previous.y)).toBe(
            1,
          );
          previous = p;
        }
      }
    expect(walkingPath({ x: 11, y: 9 }, { x: 5, y: 4 })).toEqual([]);
    expect(walkable(7, 12)).toBe(false);
  });
  it("authors every stage with bilingual choices, visible help and a linked payoff", () => {
    expect(franceSteps).toHaveLength(7);
    expect(new Set(franceSteps.map((s) => s.place)).size).toBe(4);
    expect(franceSteps.at(-1)?.phase).toBe("transfer");
    expect(franceSteps.at(-1)?.place).toBe("tram");
    const cafe = francePlaces.find((p) => p.id === "cafe")!.point;
    const tram = francePlaces.find((p) => p.id === "tram")!.point;
    expect(project(cafe.x, cafe.y).x).toBeLessThan(project(tram.x, tram.y).x);
    for (const step of franceSteps) {
      expect(franceCards(step)).toHaveLength(3);
      expect(step.accepted).toContain(step.response);
      expect(step.hint.length).toBeGreaterThan(20);
      expect(step.payoff.length).toBeGreaterThan(30);
    }
  });
});

describe("first words progression", () => {
  it("starts at zero, saves each basic word and gates the world without changing story indices", () => {
    const u = createSession().user;
    let p: FranceRun = fresh(u);
    expect(p).toMatchObject({
      basics: 0,
      step: 0,
      entered: false,
      completed: false,
    });
    expect(() => action(u, p, { kind: "enter" })).toThrow("three first words");
    expect(() =>
      action(u, p, { kind: "discover", discoveryId: "postcard" }),
    ).toThrow("neighbourhood opens");
    for (const [i, word] of franceBasics.entries()) {
      const wrong = action(u, p, {
        kind: "speech",
        text: word.foils[0][0],
        choiceId: "model",
      });
      expect(wrong.basics).toBe(i);
      p = action(u, wrong, { kind: "speech", text: word.response });
      expect(readFrance(u)).toMatchObject({
        basics: i + 1,
        step: 0,
        entered: false,
      });
    }
    expect(() => action(u, p, { kind: "speech", text: "Bonjour" })).toThrow(
      "Enter France",
    );
    p = action(u, p, { kind: "enter" });
    expect(p).toMatchObject({ entered: true, step: 0, practisedBasics: 3 });
    p = action(u, p, { kind: "speech", text: "Bonjour" });
    expect(p.step).toBe(1);
    expect(p.evidence).toContainEqual({ outcome: "speech_matched", count: 4 });
  });
  it("preserves existing advanced and completed journeys and gives unstarted journeys the new basics", () => {
    const u = createSession().user;
    const p = fresh(u);
    for (const step of [0, 3, 7]) {
      run(
        "UPDATE france_runs SET step=?,state=? WHERE user_id=?",
        step,
        JSON.stringify({
          goal: "visit",
          discoveries: ["postcard"],
          support: 1,
          misses: 0,
        }),
        u,
      );
      expect(readFrance(u)).toMatchObject({
        id: p.id,
        step,
        basics: step ? 3 : 0,
        entered: !!step,
        completed: step === 7,
        discoveries: ["postcard"],
        evidence: [],
        practisedBasics: 0,
      });
      if (step > 0) {
        const saved = action(u, readFrance(u)!, {
          kind: "discover",
          discoveryId: "postcard",
        });
        expect(saved.practisedBasics).toBe(0);
      }
    }
  });
});

it("does not pass a different learned basic word using the selected speaking scaffold", () => {
  const u = createSession().user;
  let p: FranceRun = fresh(u);
  for (const word of franceBasics) {
    for (const other of franceBasics.filter((item) => item.id !== word.id)) {
      p = action(u, p, {
        kind: "speech",
        choiceId: "model",
        text: other.response,
      });
      expect(p.result).toBe("retry");
    }
    p = action(u, p, { kind: "speech", text: word.response });
  }
  expect(p.basics).toBe(3);
});
