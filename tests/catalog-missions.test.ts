import { expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  missionCatalog,
  missionState,
  hasMissionAccess,
  markCheckpointComplete,
} from "../lib/server/missions";
import { all, get, run, now, tx } from "../lib/server/db";
import { createSession } from "../lib/server/security";
import { start, action, chapter } from "../lib/server/game";
import { tasksFor } from "../content/catalog";
import { saveGoal } from "../lib/server/goals";
process.env.DATABASE_PATH = ":memory:";
process.env.DEMO_CONTENT = "true";
process.env.MISSIONS_PRICING_ENABLED = "true";
function own(user: string, slug: string) {
  const id = randomUUID(),
    m = missionCatalog().find((m) => m.slug === slug)!;
  run(
    "INSERT INTO mission_orders(id,user_id,slug,amount,currency,status,expires,created,paid_at) VALUES(?,?,?,?,?,'paid',?,?,?)",
    id,
    user,
    slug,
    m.amount,
    m.currency,
    now() + 1000,
    now(),
    now(),
  );
  run(
    "INSERT INTO enrollments(id,user_id,slug,order_id,starts,deadline) VALUES(?,?,?,?,?,?)",
    randomUUID(),
    user,
    slug,
    id,
    now() - 1,
    now() - 100,
  );
  run("INSERT INTO mission_access VALUES(?,?)", user, id);
  return id;
}
function finish(user: string, edition: string) {
  let p = start(user, { edition, requestId: randomUUID() });
  while (p.status !== "completed") {
    const model =
      p.node >= 0 && p.node !== 3
        ? tasksFor(chapter(p.edition), p.state.route || 0)[
            p.node > 3 ? p.node - 1 : p.node
          ].model
        : undefined;
    p = action(user, p.id, {
      requestId: randomUUID(),
      expectedVersion: p.version,
      kind: p.node === -1 ? "continue" : p.node === 3 ? "choice" : "text",
      ...(p.node === 3 ? { choiceId: "0" } : {}),
      ...(model ? { text: model } : {}),
    });
  }
  return p;
}
it("offers mapped Sprint and Core plans in all four languages with no duplicate content", () => {
  const catalog = missionCatalog();
  expect(catalog).toHaveLength(9);
  for (const locale of ["fr-FR", "es-ES", "de-DE", "ja-JP"]) {
    expect(
      catalog.some((m) => m.locale === locale && m.tier === "sprint"),
    ).toBe(true);
    const core = catalog.find((m) => m.locale === locale && m.tier === "core")!;
    expect(core.amount).toBe(5900);
    expect(core.days).toBe(56);
    expect(JSON.parse(core.checkpoints)).toHaveLength(18);
    const state = missionState(createSession().user, core.slug);
    expect(state.plan).toHaveLength(18);
    expect(
      state.plan.every((p) => p.href.startsWith("/stories?edition=")),
    ).toBe(true);
    expect(core.summary).toContain("stories themselves remain free");
  }
  expect(catalog.find((m) => m.slug === "japan-in-21-days")?.amount).toBe(2900);
  expect(
    JSON.parse(
      catalog.find((m) => m.slug === "spain-story-sprint")!.checkpoints,
    ),
  ).toHaveLength(3);
});
it("unmapped certificate/job curricula are inactive and cannot be purchased as a made-up course", () => {
  missionCatalog();
  for (const slug of [
    "permiso-vtc-madrid",
    "primeros-30-dias-volante",
    "ielts-band-7",
    "dele-b2",
    "pflege-b2-station-ready",
    "hotel-front-desk-english",
    "extension-30",
  ]) {
    expect(
      get<{ active: number }>(
        "SELECT active FROM mission_offers WHERE slug=?",
        slug,
      )?.active,
    ).toBe(0);
    expect(() => missionState(createSession().user, slug)).toThrow(
      /not found/i,
    );
  }
});
for (const [locale, slug] of [
  ["es-ES", "spain-story-sprint"],
  ["de-DE", "germany-story-sprint"],
  ["ja-JP", "japan-in-21-days"],
] as const)
  it(`${locale} actual story completion automatically advances its Mission and creates one reward`, () => {
    const user = createSession().user;
    const orderId = own(user, slug);
    expect(hasMissionAccess(user, slug)).toBe(true);
    const state = missionState(user, slug);
    for (const task of state.plan) {
      expect(task.completed).toBe(false);
      finish(user, task.id.slice(6));
    }
    const after = missionState(user, slug);
    expect(after.completedCheckpoints).toBe(3);
    expect(after.enrollment?.status).toBe("completed");
    expect(
      all(
        "SELECT * FROM mission_rewards WHERE enrollment_id=?",
        after.enrollment!.id,
      ),
    ).toHaveLength(1);
    tx(() => markCheckpointComplete(user));
    expect(
      all(
        "SELECT * FROM mission_rewards WHERE enrollment_id=?",
        after.enrollment!.id,
      ),
    ).toHaveLength(1);
    expect(
      all("SELECT * FROM mission_wallet_entries WHERE user_id=?", user),
    ).toHaveLength(0);
    expect(all("SELECT * FROM ledger WHERE user_id=?", user)).toHaveLength(0);
    expect(
      get("SELECT 1 FROM mission_orders WHERE id=? AND status='paid'", orderId),
    ).toBeTruthy();
    expect(locale).toBe(missionState(user, slug).mission.locale);
  });
it("French Core reuses real completion events and free stories stay free without buying a Mission", () => {
  const user = createSession().user;
  saveGoal(user, { goal: "travel", locale: "fr-FR", level: "new" });
  finish(user, "suitcase:c1:fr-FR");
  finish(user, "suitcase:c2:fr-FR");
  expect(all("SELECT * FROM ledger WHERE user_id=?", user)).toHaveLength(0);
  expect(
    all("SELECT * FROM mission_orders WHERE user_id=?", user),
  ).toHaveLength(0);
  own(user, "france-story-core");
  const state = missionState(user, "france-story-core");
  expect(state.completedCheckpoints).toBe(2);
  expect(state.enrollment?.status).toBe("active");
  for (const item of state.plan.filter((p) => !p.completed))
    finish(user, item.id.slice(6));
  expect(missionState(user, "france-story-core").enrollment?.status).toBe(
    "completed",
  );
  expect(
    all("SELECT * FROM mission_rewards WHERE user_id=?", user),
  ).toHaveLength(1);
});
it("restored device progress reads original completion rows instead of copying private plays", () => {
  const original = createSession().user,
    other = createSession().user,
    id = own(original, "spain-story-sprint");
  run("INSERT INTO mission_access VALUES(?,?)", other, id);
  const tasks = missionState(original, "spain-story-sprint").plan;
  finish(original, tasks[0].id.slice(6));
  finish(other, tasks[1].id.slice(6));
  finish(other, tasks[2].id.slice(6));
  expect(
    missionState(original, "spain-story-sprint").completedCheckpoints,
  ).toBe(3);
  expect(missionState(other, "spain-story-sprint").enrollment?.status).toBe(
    "completed",
  );
  expect(all("SELECT * FROM plays WHERE user_id=?", other)).toHaveLength(2);
});
