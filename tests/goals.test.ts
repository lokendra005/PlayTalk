import { expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createSession } from "../lib/server/security";
import {
  saveGoal,
  goalProfile,
  readMission,
  missionAction,
} from "../lib/server/goals";
import { wallet } from "../lib/server/credits";
import { get, run, now } from "../lib/server/db";
import { start, library } from "../lib/server/game";
import { missions } from "../lib/goals";
process.env.DATABASE_PATH = ":memory:";
process.env.MISSIONS_PRICING_ENABLED = "false";
process.env.DEMO_CONTENT = "true";
function learner() {
  const user = createSession().user;
  run(
    "INSERT INTO accounts VALUES(?,?,?,?,?)",
    user,
    `${user}@example.com`,
    "s",
    "d",
    now(),
  );
  saveGoal(user, { goal: "travel", locale: "fr-FR", level: "new" });
  return user;
}
function own(user: string, pack: string) {
  run(
    "INSERT INTO credit_purchases(id,user_id,expires,status,credits,synced_at,created,pack) VALUES(?,?,?,'paid',50,?,?,?)",
    randomUUID(),
    user,
    now() + 3600,
    now(),
    now(),
    pack,
  );
}
const answer = (
  kind: "text" | "speech" | "choice" | "hint",
  text?: string,
  choice?: number,
) => ({ requestId: randomUUID(), kind, text, choice });
it("saves a personal goal and preserves it without spending starter credits", () => {
  const u = learner();
  expect(goalProfile(u).profile).toEqual({
    goal: "travel",
    locale: "fr-FR",
    level: "new",
  });
  saveGoal(u, { goal: "driver", locale: "de-DE", level: "basics" });
  expect(goalProfile(u).profile?.goal).toBe("driver");
  expect(wallet(u).remaining).toBe(10);
});
it("pilot previews are free and later missions stay behind their prerequisites", () => {
  const u = learner();
  expect(readMission(u, "travel-hello").model).toBe("Bonjour");
  expect(() => readMission(u, "travel-arrival")).toThrow(/earlier mission/);
  expect(wallet(u).remaining).toBe(10);
});
it("random speech cannot complete a mission; a beginner near match can", async () => {
  const u = learner();
  const bad = await missionAction(
    u,
    "travel-hello",
    answer("speech", "purple flying elephants"),
  );
  expect(bad.matched).toBe(false);
  expect(goalProfile(u).progress[0].completed).toBeNull();
  const good = await missionAction(
    u,
    "travel-hello",
    answer("speech", "bon jour"),
  );
  expect(good.matched).toBe(true);
  expect(wallet(u).remaining).toBe(10);
});
it("mission order is enforced even with a paid pack", () => {
  const u = learner();
  own(u, "france-travel-v1");
  expect(() => readMission(u, "travel-hotel")).toThrow(/earlier mission/);
});
it("the entire arrival journey completes with separate practice evidence and zero AI debits", async () => {
  const u = learner();
  own(u, "france-travel-v1");
  for (const m of missions.filter((x) => x.pack === "france-travel-v1")) {
    const r = await missionAction(
      u,
      m.id,
      m.choices
        ? answer("choice", undefined, m.correct)
        : answer("speech", m.model),
    );
    expect(r.matched, m.id).toBe(true);
  }
  expect(goalProfile(u).progress.filter((p) => p.completed)).toHaveLength(6);
  expect(wallet(u).remaining).toBe(10);
});
it("DELF practice covers four skill workshops and a supported, unscored four-task checkpoint", async () => {
  const u = learner();
  own(u, "delf-a1-v1");
  for (const m of missions.filter((x) => x.pack === "delf-a1-v1")) {
    if (m.id === "mock-listening") await missionAction(u, m.id, answer("hint"));
    const r = await missionAction(
      u,
      m.id,
      m.choices
        ? answer("choice", undefined, m.correct)
        : answer(m.skill === "Writing" ? "text" : "speech", m.model),
    );
    expect(r.matched, m.id).toBe(true);
  }
  const p = goalProfile(u).progress;
  expect(p.filter((x) => x.completed)).toHaveLength(8);
  expect(p.find((x) => x.mission === "mock-listening")?.support).toBe(1);
  expect(wallet(u).remaining).toBe(10);
});
it("same-request retries do not duplicate attempts, and changed payloads are rejected", async () => {
  const u = learner(),
    b = answer("speech", "Bonjour");
  await missionAction(u, "travel-hello", b);
  await missionAction(u, "travel-hello", b);
  expect(goalProfile(u).progress[0].attempts).toBe(1);
  await expect(
    missionAction(u, "travel-hello", { ...b, text: "something else" }),
  ).rejects.toThrow(/new request ID/);
});
it("pricing deferral preserves completed practice and keeps the authored pilot free", async () => {
  const u = learner();
  own(u, "france-travel-v1");
  await missionAction(u, "travel-hello", answer("speech", "Bonjour"));
  await missionAction(
    u,
    "travel-arrival",
    answer("speech", "Je suis en vacances"),
  );
  run(
    "UPDATE credit_purchases SET status='refunded',credits=0 WHERE user_id=?",
    u,
  );
  expect(readMission(u, "travel-arrival").completed).toBe(true);
  expect(readMission(u, "travel-customs").completed).toBe(false);
});
it("another learner’s purchase cannot complete my prerequisites", () => {
  const u = learner(),
    other = learner();
  own(other, "france-travel-v1");
  expect(() => readMission(u, "travel-arrival")).toThrow(/earlier mission/);
});
it("other countries keep their personal goal without selling a French mission as ready", () => {
  const u = learner();
  saveGoal(u, { goal: "study", locale: "ja-JP", level: "new" });
  expect(() => readMission(u, "travel-hello")).toThrow(/available in French/);
});
it("registered learners can open later story chapters without a subscription or billing reservation", () => {
  const u = learner();
  const first = start(u, {
    edition: "coast:c1:fr-FR",
    requestId: randomUUID(),
  });
  expect(first.id).toBeTruthy();
  expect(library(u).length).toBeGreaterThan(0);
  expect(get("SELECT 1 FROM reservations WHERE user_id=?", u)).toBeUndefined();
});
it("a learner who knows basics can practise without the beginner model being revealed", async () => {
  const u = learner();
  saveGoal(u, { goal: "travel", locale: "fr-FR", level: "basics" });
  expect(readMission(u, "travel-hello").model).toBeUndefined();
  await missionAction(u, "travel-hello", answer("speech", "bon jour"));
  expect(goalProfile(u).progress[0].outcome).toBe("speech_matched");
  expect(goalProfile(u).progress[0].support).toBe(0);
});
it("the writing workshop uses the learner’s own first name", async () => {
  const u = learner();
  run("UPDATE users SET name=? WHERE id=?", "Ari Learner", u);
  for (const id of ["exam-reading", "exam-listening"])
    await missionAction(u, id, answer("choice", undefined, 0));
  expect(readMission(u, "exam-writing").prompt).toBe("Write: My name is Ari.");
  expect(
    (await missionAction(u, "exam-writing", answer("text", "Je m’appelle Ari")))
      .matched,
  ).toBe(true);
});
