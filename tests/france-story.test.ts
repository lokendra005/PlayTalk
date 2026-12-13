import { expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  actFrance,
  startFrance,
  readFrance,
  type FranceRun,
  type FranceAction,
} from "../lib/server/france";
import { createSession } from "../lib/server/security";
import { all } from "../lib/server/db";
process.env.DATABASE_PATH = ":memory:";
process.env.DEMO_CONTENT = "true";
function act(
  u: string,
  p: FranceRun,
  a: Omit<FranceAction, "requestId" | "runId" | "expectedVersion">,
) {
  return actFrance(u, {
    ...a,
    requestId: randomUUID(),
    runId: p.id,
    expectedVersion: p.version,
  });
}
function begin(u: string, target = 2) {
  let p = startFrance(u, { requestId: randomUUID(), goal: "visit" });
  for (let i = 0; i < 3; i++)
    p = act(u, p, { kind: "choice", choiceId: "model" });
  p = act(u, p, { kind: "enter" });
  while (p.step < target) p = act(u, p, { kind: "choice", choiceId: "model" });
  return p;
}
it("validates each story moment, choice and owned version before saving a route", () => {
  const u = createSession().user;
  let p = begin(u, 0);
  expect(() =>
    act(u, p, {
      kind: "decision",
      decisionId: "first-lead",
      choiceId: "welcome",
    }),
  ).toThrow("story moment");
  while (p.step < 2) p = act(u, p, { kind: "choice", choiceId: "model" });
  expect(() =>
    act(u, p, {
      kind: "decision",
      decisionId: "invented",
      choiceId: "welcome",
    }),
  ).toThrow("story moment");
  expect(() =>
    act(u, p, {
      kind: "decision",
      decisionId: "first-lead",
      choiceId: "invented",
    }),
  ).toThrow("paths");
  const body: FranceAction = {
    kind: "decision",
    decisionId: "first-lead",
    choiceId: "follow",
    runId: p.id,
    expectedVersion: p.version,
    requestId: randomUUID(),
  };
  const saved = actFrance(u, body);
  expect(actFrance(u, body)).toEqual(saved);
  expect(saved).toMatchObject({
    step: 2,
    storyChoices: { "first-lead": "follow" },
    activeProject: null,
  });
  expect(() =>
    act(u, saved, {
      kind: "decision",
      decisionId: "first-lead",
      choiceId: "welcome",
    }),
  ).toThrow("already saved");
  expect(() => actFrance(u, { ...body, requestId: randomUUID() })).toThrow(
    "another tab",
  );
  const other = createSession().user;
  begin(other);
  expect(() => actFrance(other, body)).toThrow("new evening");
});
it("helping first opens a real city quest without awarding a language attempt or advancing the main story", () => {
  const u = createSession().user;
  let p = begin(u);
  const before = all("SELECT * FROM attempts WHERE play_id=?", p.id).length;
  p = act(u, p, {
    kind: "decision",
    decisionId: "first-lead",
    choiceId: "welcome",
  });
  expect(all("SELECT * FROM attempts WHERE play_id=?", p.id)).toHaveLength(
    before,
  );
  expect(p).toMatchObject({
    step: 2,
    activeProject: "welcome",
    projects: { welcome: { stage: 0 } },
  });
  p = act(u, p, { kind: "speech", text: "Bleu" });
  p = act(u, p, { kind: "collect" });
  p = act(u, p, { kind: "build" });
  expect(readFrance(u)?.projects.welcome.stage).toBe(3);
  p = act(u, p, { kind: "project" });
  expect(p.step).toBe(2);
  expect(p.storyChoices["first-lead"]).toBe("welcome");
});
it("the garden route persists through the ending, and replay clears decisions without changing old-save defaults", () => {
  const u = createSession().user;
  let p = begin(u, 6);
  expect(p.storyChoices).toEqual({});
  p = act(u, p, {
    kind: "decision",
    decisionId: "homecoming",
    choiceId: "garden",
  });
  expect(p.activeProject).toBe("garden");
  p = act(u, p, { kind: "speech", text: "Une lampe" });
  p = act(u, p, { kind: "collect" });
  p = act(u, p, { kind: "build" });
  p = act(u, p, { kind: "project" });
  p = act(u, p, { kind: "choice", choiceId: "model" });
  expect(p.completed).toBe(true);
  expect(p.storyChoices.homecoming).toBe("garden");
  const next = startFrance(u, {
    requestId: randomUUID(),
    goal: "visit",
    restart: true,
  });
  expect(next.storyChoices).toEqual({});
  expect(next.projects).toEqual({});
});
