import { localeIds } from "../lib/locales";
import { beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { chapters, tasksFor } from "../content/catalog";
import { validateContent } from "../lib/server/validate";
import {
  action,
  chapter,
  hint,
  abandon,
  owned,
  start,
  view,
  matches,
  readPlay,
  review,
  reviewStart,
  reviewHint,
} from "../lib/server/game";
import { all, get, run, now, tx } from "../lib/server/db";
import { createSession, session, hashToken } from "../lib/server/security";
process.env.DATABASE_PATH = ":memory:";
process.env.DEMO_CONTENT = "true";
function user() {
  return createSession().user;
}
function paid(u: string) {
  run(
    "INSERT OR REPLACE INTO subscriptions VALUES(?,?,?,?,?,?,?)",
    u,
    `sub_${u}`,
    `cus_${u}`,
    "active",
    now() - 100,
    now() + 86400,
    now(),
  );
}
function begin(u: string, id: string, extra: Record<string, unknown> = {}) {
  return start(u, { edition: id, requestId: randomUUID(), ...extra });
}
function move(
  u: string,
  p: ReturnType<typeof start>,
  kind: "continue" | "text" | "choice" = "text",
  text?: string,
  choiceId?: string,
) {
  return action(u, p.id, {
    requestId: randomUUID(),
    expectedVersion: p.version,
    kind,
    ...(text ? { text } : {}),
    ...(choiceId ? { choiceId } : {}),
  });
}
function finish(u: string, p: ReturnType<typeof start>, route = 0) {
  while (p.status !== "completed") {
    if (p.node === -1) p = move(u, p, "continue");
    else if (p.node === 3) p = move(u, p, "choice", undefined, String(route));
    else {
      const c = chapter(p.edition),
        t = tasksFor(c, p.state.route || 0)[p.node > 3 ? p.node - 1 : p.node];
      p = move(u, p, "text", t.model);
    }
  }
  return p;
}
beforeAll(() => validateContent());
describe("authored catalog", () => {
  it("validates 24 complete draft editions and 216 recap tasks", () =>
    expect(validateContent()).toMatchObject({
      chapters: 72,
      editions: 24,
      recapTasks: 216,
      publishedEditions: 0,
    }));
  for (const c of chapters.filter((c) => c.number === 1))
    it(`${c.id}: free with no payment, hints and text`, () => {
      const u = user();
      const p = finish(u, begin(u, c.id));
      expect(p.status).toBe("completed");
      expect(p.recap).toHaveLength(3);
      expect(
        get<{ n: number }>("SELECT COUNT(*) n FROM ledger WHERE user_id=?", u)!
          .n,
      ).toBe(0);
    });
  for (const story of [
    "suitcase",
    "letter",
    "coast",
    "market",
    "chef",
    "firstday",
  ])
    it(`${story}: every Spanish chapter and both endings terminate`, () => {
      const u = user();
      paid(u);
      let first = finish(u, begin(u, `${story}:c1:es-ES`));
      let second = finish(
        u,
        begin(u, `${story}:c2:es-ES`, {
          confirm: true,
          storyRun: first.storyRun,
        }),
      );
      let third = finish(
        u,
        begin(u, `${story}:c3:es-ES`, {
          confirm: true,
          acceptExtra: true,
          storyRun: second.storyRun,
        }),
      );
      expect(third.status).toBe("completed");
      const ending = third.ending;
      first = finish(u, begin(u, `${story}:c1:es-ES`, { restart: true }), 1);
      second = finish(
        u,
        begin(u, `${story}:c2:es-ES`, { storyRun: first.storyRun }),
        1,
      );
      third = finish(
        u,
        begin(u, `${story}:c3:es-ES`, { storyRun: second.storyRun }),
        1,
      );
      expect(third.ending).not.toBe(ending);
      expect(
        get<{ n: number }>("SELECT COUNT(*) n FROM ledger WHERE user_id=?", u)!
          .n,
      ).toBe(2);
    });
  for (const locale of localeIds.filter((id) => id !== "es-ES"))
    for (const story of [
      "suitcase",
      "letter",
      "coast",
      "market",
      "chef",
      "firstday",
    ])
      it(`${story}: ${locale} paid arc works and locale evidence stays isolated`, () => {
        const u = user();
        paid(u);
        let p = finish(u, begin(u, `${story}:c1:${locale}`), 1);
        p = finish(
          u,
          begin(u, `${story}:c2:${locale}`, {
            confirm: true,
            storyRun: p.storyRun,
          }),
          1,
        );
        p = finish(
          u,
          begin(u, `${story}:c3:${locale}`, {
            confirm: true,
            acceptExtra: true,
            storyRun: p.storyRun,
          }),
          1,
        );
        expect(p.status).toBe("completed");
        let replay = finish(
          u,
          begin(u, `${story}:c1:${locale}`, { restart: true }),
          0,
        );
        replay = finish(
          u,
          begin(u, `${story}:c2:${locale}`, { storyRun: replay.storyRun }),
          0,
        );
        replay = finish(
          u,
          begin(u, `${story}:c3:${locale}`, { storyRun: replay.storyRun }),
          0,
        );
        expect(replay.ending).not.toBe(p.ending);
        expect(
          get<{ n: number }>(
            "SELECT COUNT(*) n FROM ledger WHERE user_id=?",
            u,
          )!.n,
        ).toBe(2);
        expect(
          get("SELECT 1 FROM vocab WHERE user_id=? AND locale=?", u, "es-ES"),
        ).toBeUndefined();
      });
});
describe("security and progress", () => {
  it("hashes the cookie token; a stranger cannot read a run", () => {
    const a = createSession();
    expect(session(a.token)?.id).toBe(a.user);
    expect(get("SELECT 1 FROM sessions WHERE hash=?", a.token)).toBeUndefined();
    expect(
      get("SELECT 1 FROM sessions WHERE hash=?", hashToken(a.token)),
    ).toBeDefined();
    const p = begin(a.user, chapters[0].id);
    expect(() => owned(user(), p.id)).toThrow("not found");
  });
  it("does not disclose the next scene or accepted phrase bank", () => {
    const u = user();
    let p = begin(u, chapters[0].id);
    p = move(u, p, "continue");
    p = move(u, p, "text", "Busco mi maleta");
    const json = JSON.stringify(p);
    expect(json).not.toContain("accepted");
    expect(p.scene?.model).toBeNull();
    expect(p.scene?.options).toHaveLength(3);
  });
  it("resume preserves node/version; stale moves cannot overwrite it", () => {
    const u = user();
    const p = begin(u, chapters[0].id);
    const next = move(u, p, "continue");
    expect(next).toMatchObject(view(u, owned(u, p.id)));
    expect(() => move(u, p, "continue")).toThrow("another tab");
  });
  it("same request replays stored response; changed payload conflicts", () => {
    const u = user(),
      p = begin(u, chapters[0].id);
    const input = {
      requestId: randomUUID(),
      expectedVersion: p.version,
      kind: "continue" as const,
    };
    const first = action(u, p.id, input);
    expect(action(u, p.id, input)).toEqual(first);
    expect(() =>
      action(u, p.id, { ...input, kind: "text", text: "Hola" }),
    ).toThrow("changed action");
  });
  it("same start request does not duplicate the run", () => {
    const u = user(),
      input = { edition: chapters[0].id, requestId: randomUUID() };
    expect(start(u, input)).toEqual(start(u, input));
  });
  it("after two nonmatches, supported choice progresses but is not independent", () => {
    const u = user();
    let p = move(u, begin(u, chapters[0].id), "continue");
    p = move(u, p, "text", "Wrong");
    p = move(u, p, "text", "Wrong");
    expect(p.scene?.options.length).toBe(3);
    p = move(u, p, "choice", undefined, "model");
    expect(
      all<{ outcome: string }>(
        "SELECT outcome FROM attempts WHERE play_id=? AND outcome=?",
        p.id,
        "recognition",
      ),
    ).toHaveLength(1);
  });
  it("keeps semantic accents and negation; accepts apostrophe punctuation variants", () => {
    expect(matches("No busco mi maleta", ["Busco mi maleta"], "es-ES")).toBe(
      false,
    );
    expect(matches("ano", ["año"], "es-ES")).toBe(false);
    expect(matches("C'est ma valise!", ["C’est ma valise"], "fr-FR")).toBe(
      true,
    );
  });
  it("canonical chapter state uses the first completion after a different replay", () => {
    const u = user();
    paid(u);
    const first = finish(u, begin(u, chapters[0].id), 0);
    finish(u, begin(u, chapters[0].id), 1);
    const second = begin(u, "suitcase:c2:es-ES", {
      confirm: true,
      storyRun: first.storyRun,
    });
    expect(second.state.route).toBe(0);
  });
  it("rejects unavailable content revisions without deleting progress", () => {
    const u = user(),
      p = begin(u, chapters[0].id);
    run("UPDATE plays SET content_version=99 WHERE id=?", p.id);
    expect(() => readPlay(u, p.id)).toThrow("version");
    expect(owned(u, p.id).id).toBe(p.id);
  });
});
describe("billing invariants", () => {
  it("locks premium without payment and preserves the completed free story", () => {
    const u = user();
    finish(u, begin(u, chapters[0].id));
    expect(() => begin(u, "suitcase:c2:es-ES", { confirm: true })).toThrow(
      "subscription",
    );
    expect(get("SELECT 1 FROM completions WHERE user_id=?", u)).toBeDefined();
  });
  it("enforces sequence and price consent, including the extra", () => {
    const u = user();
    paid(u);
    expect(() => begin(u, "suitcase:c3:es-ES", { confirm: true })).toThrow();
    finish(u, begin(u, chapters[0].id));
    expect(() => begin(u, "suitcase:c2:es-ES")).toThrow("Confirm");
    finish(u, begin(u, "suitcase:c2:es-ES", { confirm: true }));
    expect(() => begin(u, "suitcase:c3:es-ES", { confirm: true })).toThrow(
      "$0.99",
    );
    finish(
      u,
      begin(u, "suitcase:c3:es-ES", { confirm: true, acceptExtra: true }),
    );
    expect(
      all<{ price: number }>(
        "SELECT price FROM ledger WHERE user_id=? ORDER BY price",
        u,
      ).map((r) => r.price),
    ).toEqual([0, 99]);
  });
  it("atomically deduplicates a terminal retry and stores one durable outbox", () => {
    const u = user();
    paid(u);
    finish(u, begin(u, chapters[0].id));
    let p = begin(u, "suitcase:c2:es-ES", { confirm: true });
    while (p.node < 6) {
      p =
        p.node === -1
          ? move(u, p, "continue")
          : p.node === 3
            ? move(u, p, "choice", undefined, "0")
            : move(
                u,
                p,
                "text",
                tasksFor(chapter(p.edition), p.state.route || 0)[
                  p.node > 3 ? p.node - 1 : p.node
                ].model,
              );
    }
    const input = {
      requestId: randomUUID(),
      expectedVersion: p.version,
      kind: "text" as const,
      text: chapter(p.edition).tasks[5].model,
    };
    const done = action(u, p.id, input);
    expect(action(u, p.id, input)).toEqual(done);
    expect(() =>
      action(u, p.id, { ...input, requestId: randomUUID() }),
    ).toThrow("another tab");
    expect(
      get<{ n: number }>(
        "SELECT COUNT(*) n FROM outbox JOIN ledger USING(id) WHERE user_id=?",
        u,
      )!.n,
    ).toBe(1);
  });
  it("cancellation blocks new premium but preserves earned replay and review", () => {
    const u = user();
    paid(u);
    finish(u, begin(u, chapters[0].id));
    finish(u, begin(u, "suitcase:c2:es-ES", { confirm: true }));
    run("UPDATE subscriptions SET status='past_due' WHERE user_id=?", u);
    expect(() =>
      begin(u, "suitcase:c3:es-ES", { confirm: true, acceptExtra: true }),
    ).toThrow("subscription");
    expect(finish(u, begin(u, "suitcase:c2:es-ES")).status).toBe("completed");
    expect(
      reviewStart(u, {
        requestId: randomUUID(),
        taskId: chapters[0].tasks[0].id,
      }),
    ).toHaveProperty("id");
  });
  it("expiry and period rollover require renewed consent", () => {
    const u = user();
    paid(u);
    finish(u, begin(u, chapters[0].id));
    const p = begin(u, "suitcase:c2:es-ES", { confirm: true });
    run("UPDATE reservations SET expires=? WHERE play_id=?", now() - 1, p.id);
    expect(() => move(u, p, "continue")).toThrow("expired");
    const resumed = begin(u, p.edition, { confirm: true });
    expect(resumed.id).toBe(p.id);
    run("UPDATE subscriptions SET start_at=start_at+1 WHERE user_id=?", u);
    expect(() => move(u, resumed, "continue")).toThrow("expired");
  });
  it("one active reservation and shared cross-language spending cap", () => {
    const u = user();
    paid(u);
    finish(u, begin(u, "suitcase:c1:es-ES"));
    finish(u, begin(u, "suitcase:c1:fr-FR"));
    const p = begin(u, "suitcase:c2:es-ES", { confirm: true });
    expect(() => begin(u, "suitcase:c2:fr-FR", { confirm: true })).toThrow(
      "other premium",
    );
    finish(u, p);
    finish(
      u,
      begin(u, "suitcase:c2:fr-FR", { confirm: true, acceptExtra: true }),
    );
    expect(() =>
      begin(u, "suitcase:c3:es-ES", { confirm: true, acceptExtra: true }),
    ).toThrow("cap");
  });
  it("abandoning releases a reservation and produces zero usage", () => {
    const u = user();
    paid(u);
    finish(u, begin(u, chapters[0].id));
    const p = begin(u, "suitcase:c2:es-ES", { confirm: true });
    abandon(u, p.id, { requestId: randomUUID(), expectedVersion: p.version });
    expect(get("SELECT 1 FROM ledger WHERE user_id=?", u)).toBeUndefined();
    expect(begin(u, "suitcase:c2:es-ES", { confirm: true }).id).not.toBe(p.id);
  });
  it("rolls back all writes when a transaction fails", () => {
    const u = user();
    expect(() =>
      tx(() => {
        run("UPDATE users SET name=? WHERE id=?", "Bad", u);
        throw new Error("rollback");
      }),
    ).toThrow();
    expect(
      get<{ name: null }>("SELECT name FROM users WHERE id=?", u)!.name,
    ).toBeNull();
  });
});
describe("review evidence", () => {
  it("advances due independent review 1 → 3 → 7 → 14 days, capped", () => {
    const u = user();
    move(u, begin(u, chapters[0].id), "continue");
    const t = chapters[0].tasks[0];
    for (const stage of [1, 2, 3, 3]) {
      run(
        "UPDATE vocab SET due=? WHERE user_id=? AND item=?",
        now() - 1,
        u,
        t.item,
      );
      const r = reviewStart(u, { requestId: randomUUID(), taskId: t.id });
      const res = review(u, {
        requestId: randomUUID(),
        reviewId: r.id,
        answer: t.model,
      });
      expect(res.stage).toBe(stage);
      expect(res.outcome).toBe("independent_recall");
      expect(res.due - now()).toBe([1, 3, 7, 14][stage] * 86400);
    }
  });
  it("server-observed help and options cannot inflate independent recall", () => {
    const u = user();
    move(u, begin(u, chapters[0].id), "continue");
    const t = chapters[0].tasks[0],
      r = reviewStart(u, { requestId: randomUUID(), taskId: t.id });
    reviewHint(u, r.id);
    const input = { requestId: randomUUID(), reviewId: r.id, answer: t.model };
    expect(review(u, input).outcome).toBe("assisted_recall");
    expect(review(u, input).stage).toBe(0);
    expect(() =>
      review(user(), { ...input, requestId: randomUUID() }),
    ).toThrow();
  });
  it("review cannot expose an unencountered premium answer", () => {
    const u = user();
    expect(() =>
      reviewStart(u, {
        requestId: randomUUID(),
        taskId: chapter("suitcase:c2:es-ES").tasks[0].id,
      }),
    ).toThrow("not encountered");
  });
});
describe("storytelling and increasing support challenge", () => {
  it("a café route changes the location task; station keeps its own correct answer", () => {
    for (const route of [0, 1]) {
      const u = user();
      let p = move(u, begin(u, "suitcase:c1:es-ES"), "continue");
      for (let n = 0; n < 3; n++)
        p = move(u, p, "text", tasksFor(chapter(p.edition), route)[n].model);
      p = move(u, p, "choice", undefined, String(route));
      expect(p.scene?.prompt).toContain(route === 0 ? "café" : "station");
      const wrong =
        route === 0 ? "¿Dónde está la estación?" : "¿Dónde está el café?";
      const missed = move(u, p, "text", wrong);
      expect(missed.node).toBe(4);
      p = move(u, missed, "text", tasksFor(chapter(p.edition), route)[3].model);
      expect(p.node).toBe(5);
    }
  });
  it("the station chapter teaches a ticket request instead of a café order", () => {
    const u = user();
    paid(u);
    const p = finish(u, begin(u, "suitcase:c1:es-ES"), 1);
    const next = begin(u, "suitcase:c2:es-ES", {
      confirm: true,
      storyRun: p.storyRun,
    });
    expect(next.sceneArt).toBe("station");
    expect(next.guide?.items[0].phrase).toContain("billete");
  });
  it("the guide precedes assessment; visible response cards remain supported practice through transfer", () => {
    const u = user();
    let p = begin(u, "suitcase:c1:es-ES");
    expect(p.opening).toContain("blue notebook");
    expect(p.guide?.items.length).toBe(6);
    p = move(u, p, "continue");
    expect(p.scene?.model).not.toBeNull();
    p = move(u, p, "choice", undefined, "model");
    expect(p.scene?.model).toBeNull();
    while (p.node < 6) {
      p =
        p.node === 3
          ? move(u, p, "choice", undefined, "0")
          : move(
              u,
              p,
              "text",
              tasksFor(chapter(p.edition), p.state.route || 0)[
                p.node > 3 ? p.node - 1 : p.node
              ].model,
            );
    }
    expect(p.scene?.phase).toBe("transfer");
    expect(p.scene?.model).toBeNull();
    p = move(u, p, "text", "Busco mi teléfono");
    expect(
      p.evidence.some(
        (e) => e.outcome === "assisted_recall" && e.skill === "find",
      ),
    ).toBe(true);
    expect(p.evidence.some((e) => e.outcome === "recognition")).toBe(true);
  });
});

describe("English help without unintended answer reveals", () => {
  it("offers separate hint, translation and model; help is assisted and unmetered", () => {
    const u = user();
    let p: ReturnType<typeof start> = move(
      u,
      begin(u, "suitcase:c1:es-ES"),
      "continue",
    );
    p = move(u, p, "choice", undefined, "model");
    expect(p.scene?.model).toBeNull();
    p = hint(u, p.id, {
      requestId: randomUUID(),
      expectedVersion: p.version,
      kind: "hint",
    });
    expect(p.scene?.hint).toContain("Es");
    expect(p.scene?.model).toBeNull();
    expect(p.scene?.options).toHaveLength(3);

    p = hint(u, p.id, {
      requestId: randomUUID(),
      expectedVersion: p.version,
      kind: "translation",
    });
    expect(p.scene?.translationEn).toBe("It is red.");
    expect(p.scene?.model).toBeNull();
    const state = owned(u, p.id);
    expect(state.support).toBe(6);
    p = move(u, p, "text", "Es roja");
    expect(
      get<{ outcome: string; support: number }>(
        "SELECT outcome,support FROM attempts WHERE play_id=? AND task=? ORDER BY created DESC,rowid DESC LIMIT 1",
        p.id,
        chapter(p.edition).tasks[1].id,
      ),
    ).toMatchObject({ outcome: "assisted_recall", support: 14 });
    expect(get("SELECT 1 FROM ledger WHERE user_id=?", u)).toBeUndefined();
    expect(p.scene?.hint).toBeNull();
    expect(p.scene?.translationEn).toBeNull();
  });
  it("translates guide models into English, not the task instructions", () => {
    const u = user(),
      p = begin(u, "suitcase:c1:fr-FR");
    expect(p.guide?.items[0]).toMatchObject({
      phrase: "Je cherche ma valise",
      meaning: "I’m looking for my suitcase.",
    });
  });
});

describe("Japanese and four-language guided speech", () => {
  it("accepts punctuation and approved full-width counters without erasing negation", () => {
    expect(
      matches(
        "私のスーツケースを探しています。",
        ["私のスーツケースを探しています"],
        "ja-JP",
      ),
    ).toBe(true);
    expect(matches("１８時３０分です。", ["18時30分です"], "ja-JP")).toBe(true);
    expect(matches("好きではありません", ["好きです"], "ja-JP")).toBe(false);
  });
  it("keeps locale-specific grammar tied to objectives", () => {
    expect(chapter("chef:c2:de-DE").grammar).toContain("Zuerst");
    expect(chapter("chef:c2:ja-JP").grammar).toContain("まず");
    expect(chapter("firstday:c1:de-DE").grammar).toContain("heiße");
  });
  it("always offers three current bilingual cards without a correctness flag", () => {
    for (const c of chapters) {
      const u = user();
      if (c.number !== 1) continue;
      const p = move(u, begin(u, c.id), "continue");
      expect(p.scene?.options).toHaveLength(3);
      for (const o of p.scene!.options) {
        expect(o.label).toBeTruthy();
        expect(o.translationEn).toBeTruthy();
        expect(o).not.toHaveProperty("correct");
      }
    }
  });
  it("a branch is not narrated as already visited before selection", () => {
    const u = user();
    let p = move(u, begin(u, "suitcase:c1:es-ES"), "continue");
    for (let i = 0; i < 3; i++)
      p = move(u, p, "text", chapter(p.edition).tasks[i].model);
    expect(p.narrationEn).not.toContain("waiter recognizes");
    expect(p.narrationEn).toContain("Two paths");
  });
});

describe("immersive story progress", () => {
  it("unmatched responses cannot reveal a discovery; earned discoveries survive reload and the next act", () => {
    const u = user();
    paid(u);
    let p: ReturnType<typeof start> = move(
      u,
      begin(u, "suitcase:c1:es-ES"),
      "continue",
    );
    expect(p.episode.discoveries).toHaveLength(0);
    p = move(u, p, "text", "An unrelated response");
    expect(p.episode.discoveries).toHaveLength(0);
    p = move(u, p, "text", "Busco mi maleta");
    expect(p.episode.discoveries).toHaveLength(1);
    expect(readPlay(u, p.id).episode.discoveries).toEqual(
      p.episode.discoveries,
    );
    p = finish(u, p, 1);
    expect(p.episode.cliffhanger).toContain("Two scraps");
    p = begin(u, "suitcase:c2:es-ES", { confirm: true, storyRun: p.storyRun });
    expect(p.narrationEn).toContain("station");
    expect(p.episode.discoveries).toHaveLength(3);
    p = move(u, p, "continue");
    expect(p.scene?.model).toBeNull();
    expect(p.scene?.options).toHaveLength(3);
    p = hint(u, p.id, {
      requestId: randomUUID(),
      expectedVersion: p.version,
      kind: "model",
    });
    expect(p.scene?.model).toContain("billete");
  });
});

it("applies beginner tolerance to voice only and still refuses a conflicting colour", () => {
  const u = user();
  let p: ReturnType<typeof start> = move(
    u,
    begin(u, "suitcase:c1:fr-FR"),
    "continue",
  );
  p = move(u, p, "text", "Je cherche ma balise");
  expect(p.node).toBe(0);
  p = action(u, p.id, {
    requestId: randomUUID(),
    expectedVersion: p.version,
    kind: "speech",
    text: "Je cherche ma balise",
  });
  expect(p.node).toBe(1);
  p = action(u, p.id, {
    requestId: randomUUID(),
    expectedVersion: p.version,
    kind: "speech",
    text: "Elle est rose",
  });
  expect(p.node).toBe(1);
  p = action(u, p.id, {
    requestId: randomUUID(),
    expectedVersion: p.version,
    kind: "speech",
    text: "Elle est rouj",
  });
  expect(p.node).toBe(2);
});

for (const [locale, wording] of [
  ["fr-FR", "Où se trouve le café, s’il vous plaît"],
  ["de-DE", "Wo finde ich das Café"],
  ["es-ES", "Dónde se encuentra el café"],
  ["ja-JP", "カフェの場所を教えてください"],
])
  it(`${locale}: goal-based spoken wording advances the owned story while typed recall stays strict`, () => {
    const u = user();
    let p = move(u, begin(u, `suitcase:c1:${locale}`), "continue");
    for (let i = 0; i < 3; i++) p = move(u, p, "choice", undefined, "model");
    p = move(u, p, "choice", undefined, "0");
    expect(p.node).toBe(4);
    p = move(u, p, "text", wording);
    expect(p.node).toBe(4);
    p = action(u, p.id, {
      requestId: randomUUID(),
      expectedVersion: p.version,
      kind: "speech",
      text: wording,
    });
    expect(p.node).toBe(5);
  });

for (const [locale, rough, conflict] of [
  ["fr-FR", "Où est la gar", "Où est le café"],
  ["de-DE", "Wo ist der Banhoff", "Wo ist das Café"],
  ["es-ES", "Dónde está la estasión", "Dónde está el café"],
  ["ja-JP", "駅はどこでずか", "カフェはどこですか"],
])
  it(`${locale}: selected cards reject unrelated speech while close beginner wording advances`, () => {
    const u = user();
    let p = move(u, begin(u, `suitcase:c1:${locale}`), "continue");
    for (let i = 0; i < 3; i++) p = move(u, p, "choice", undefined, "model");
    const speak = (text: string, choiceId = "model") =>
      action(u, p.id, {
        requestId: randomUUID(),
        expectedVersion: p.version,
        kind: "speech",
        text,
        choiceId,
      });
    for (const text of ["...", "euh", "random words about purple dinosaurs"]) {
      p = speak(text, "0");
      expect(p.node).toBe(3);
    }
    p = speak(p.scene!.options.find((o) => o.id === "0")!.label, "0");
    expect(p.node).toBe(4);
    expect(p.state.route).toBe(0);
    p = move(u, p, "choice", undefined, "model");
    for (const text of [
      conflict,
      "",
      "...",
      "random words about purple dinosaurs",
    ]) {
      p = speak(text);
      expect(p.node).toBe(5);
    }
    p = speak(rough);
    expect(p.node).toBe(6);
  });
