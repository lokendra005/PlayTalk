import { markCheckpointComplete } from "./missions";
import { matches, matchesSpoken, canUseSpokenChoice } from "../answers";
export { normalized, matches } from "../answers";
import { answerCards, routeCards, noThanks } from "../../content/choices";
import { sceneScript } from "../../content/scene-script";
import {
  meaning,
  languageHint,
  englishInstruction,
} from "../../content/english";
import { createHash, randomUUID } from "node:crypto";
import {
  chapters,
  stories,
  tasksFor,
  findTask,
  type Chapter,
} from "../../content/catalog";
import { all, get, run, tx, now } from "./db";
export class GameError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function fail(code: string, message: string, status = 400): never {
  throw new GameError(code, message, status);
}
export type Play = {
  id: string;
  user_id: string;
  edition: string;
  content_version: number;
  story_run: string;
  node: number;
  version: number;
  state: string;
  support: number;
  misses: number;
  status: string;
  updated: number;
};
export type Subscription = {
  user_id: string;
  subscription_id: string;
  customer: string;
  status: string;
  start_at: number;
  end_at: number;
  synced_at: number;
};
export const plan = {
  version: "sandbox-v1",
  baseCents: 799,
  included: 1,
  extraCents: 99,
  capCents: 99,
  label: "Sandbox demo — 1 included chapter",
};
export function chapter(id: string, version = 1): Chapter {
  const c = chapters.find((c) => c.id === id && c.version === version);
  return (
    c ||
    fail(
      "CONTENT_VERSION",
      "This saved content version is unavailable. Your progress is preserved.",
      409,
    )
  );
}
export function once<T>(
  user: string,
  id: string,
  payload: unknown,
  fn: () => T,
): T {
  const hash = createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
  const old = get<{ hash: string; response: string }>(
    "SELECT hash,response FROM requests WHERE user_id=? AND request_id=?",
    user,
    id,
  );
  if (old) {
    if (old.hash !== hash)
      fail(
        "REQUEST_CONFLICT",
        "Use a new request ID for a changed action.",
        409,
      );
    return JSON.parse(old.response);
  }
  const value = fn();
  run(
    "INSERT INTO requests VALUES(?,?,?,?,?)",
    user,
    id,
    hash,
    JSON.stringify(value),
    now(),
  );
  return value;
}
export function owned(user: string, id: string) {
  const p = get<Play>("SELECT * FROM plays WHERE id=? AND user_id=?", id, user);
  return p || fail("NOT_FOUND", "Saved game not found.", 404);
}
function earned(user: string, id: string) {
  return !!get(
    "SELECT 1 FROM completions WHERE user_id=? AND edition=?",
    user,
    id,
  );
}
function freeStoryAccess(user: string) {
  return (
    !!get(
      "SELECT 1 FROM accounts WHERE user_id=? UNION SELECT 1 FROM goal_profiles WHERE user_id=?",
      user,
      user,
    ) ||
    !!get(
      "SELECT 1 FROM enrollments e JOIN mission_orders o ON o.id=e.order_id WHERE o.status='paid' AND e.status IN ('active','completed') AND e.starts<=? AND (e.user_id=? OR EXISTS(SELECT 1 FROM mission_access a WHERE a.order_id=e.order_id AND a.user_id=?))",
      now(),
      user,
      user,
    )
  );
}
function eligible(user: string, c: Chapter) {
  return freeStoryAccess(user) || c.number === 1 || earned(user, c.id);
}
function sub(user: string) {
  const s = get<Subscription>(
    "SELECT * FROM subscriptions WHERE user_id=?",
    user,
  );
  if (!s || s.status !== "active" || s.end_at <= now() || s.start_at > now())
    fail(
      "PAYMENT_REQUIRED",
      "A verified, active paid sandbox subscription is required.",
      403,
    );
  if (now() - s.synced_at > 300)
    fail(
      "BILLING_SYNC",
      "Refresh billing to verify your subscription before continuing.",
      409,
    );
  return s;
}
function expire(user: string) {
  run(
    "UPDATE reservations SET status='expired' WHERE user_id=? AND status='reserved' AND expires<=?",
    user,
    now(),
  );
}
function reserve(
  user: string,
  p: Play,
  acceptExtra: boolean,
  confirm: boolean,
) {
  const c = chapter(p.edition);
  if (eligible(user, c)) return;
  const s = sub(user);
  expire(user);
  const period = `${s.subscription_id}:${s.start_at}:${s.end_at}`;
  const used = get<{ n: number }>(
    "SELECT COUNT(*) n FROM ledger WHERE user_id=? AND period=?",
    user,
    period,
  )!.n;
  const previous = get<{ period: string; expires: number }>(
    "SELECT period,expires FROM reservations WHERE play_id=? AND status=?",
    p.id,
    "reserved",
  );
  if (previous?.period === period && previous.expires > now()) return;
  if (
    get(
      "SELECT 1 FROM reservations WHERE user_id=? AND status='reserved' AND play_id!=?",
      user,
      p.id,
    )
  )
    fail(
      "ACTIVE_PREMIUM",
      "Finish or abandon your other premium chapter first.",
      409,
    );
  const price = used >= plan.included ? plan.extraCents : 0;
  if (used >= plan.included + plan.capCents / plan.extraCents)
    fail(
      "SPEND_CAP",
      "The sandbox spending cap has been reached. Review and replay remain free.",
      403,
    );
  if (!confirm || (price && !acceptExtra))
    fail(
      "PRICE_CONFIRM_REQUIRED",
      price
        ? "Confirm the $0.99 extra before starting."
        : "Confirm using one included chapter.",
      409,
    );
  run(
    "INSERT INTO reservations(play_id,user_id,period,price,consent,expires) VALUES(?,?,?,?,?,?) ON CONFLICT(play_id) DO UPDATE SET period=excluded.period,price=excluded.price,consent=excluded.consent,expires=excluded.expires,status='reserved'",
    p.id,
    user,
    period,
    price,
    price ? 1 : 0,
    Math.min(s.end_at, now() + 86400),
  );
}
function checkReservation(user: string, p: Play) {
  if (eligible(user, chapter(p.edition))) return;
  const s = sub(user),
    period = `${s.subscription_id}:${s.start_at}:${s.end_at}`;
  const r = get<{ period: string; expires: number }>(
    "SELECT * FROM reservations WHERE play_id=? AND status=?",
    p.id,
    "reserved",
  );
  if (!r || r.period !== period || r.expires <= now())
    fail(
      "REAUTHORIZE",
      "Your authorization expired. Confirm the current price to resume.",
      409,
    );
  run(
    "UPDATE reservations SET expires=? WHERE play_id=?",
    Math.min(s.end_at, now() + 86400),
    p.id,
  );
}
export function view(user: string, p: Play) {
  const c = chapter(p.edition, p.content_version);
  const state = JSON.parse(p.state);
  const branch = p.node === 3;
  const index = p.node > 3 ? p.node - 1 : p.node;
  const tasks = tasksFor(c, state.route || 0);
  const task = tasks[index];
  const show =
    (p.support & 1) !== 0 ||
    p.misses >= 2 ||
    (c.number === 1 && task?.phase === "guided");
  return {
    ...sceneScript(c, p.node, state.route || 0),
    id: p.id,
    edition: c.id,
    storyRun: p.story_run,
    version: p.version,
    status: p.status,
    title: c.title,
    opening: c.opening,
    sceneArt:
      c.storyId === "suitcase"
        ? c.number === 1
          ? "airport"
          : c.number === 2
            ? state.route === 1
              ? "station"
              : "cafe"
            : "hotel"
        : c.storyId === "letter" && c.number === 3
          ? "reading"
          : c.storyId === "coast" && c.number === 3
            ? "festival"
            : c.storyId === "market" && c.number === 3
              ? p.node >= 4
                ? "picnic"
                : "market"
              : stories.find((s) => s.id === c.storyId)!.art,
    number: c.number,
    locale: c.locale,
    storyId: c.storyId,
    goals: c.goals,
    node: p.node,
    progress: Math.max(0, p.node) / 7,
    state: { route: state.route, clues: state.clues || [] },
    guide:
      p.node === -1
        ? {
            grammar: c.grammar,
            items: tasks.map((t) => ({
              phrase: t.model,
              meaning: meaning(t.model),
              situation: t.prompt,
            })),
            recycled: c.recycled,
          }
        : null,
    scene:
      p.status === "completed"
        ? null
        : branch
          ? {
              prompt: "Which lead will you follow?",
              phase: "branch",
              options: routeCards(c),
              model: null,
              hint: null,
              instructionEn: null,
              translationEn: null,
            }
          : task
            ? {
                prompt: task.prompt,
                phase: task.phase,
                model: show ? task.model : null,
                hint:
                  (p.support & 2) !== 0
                    ? languageHint(task.skill, c.locale)
                    : null,
                instructionEn:
                  (p.support & 4) !== 0
                    ? englishInstruction(task.prompt)
                    : null,
                translationEn:
                  (p.support & 4) !== 0 ? meaning(task.model) : null,
                options: answerCards(task, c.locale),
              }
            : null,
    ending: p.status === "completed" ? c.endings[state.route || 0] : null,
    evidence:
      p.status === "completed"
        ? all<{ skill: string; outcome: string; modality: string }>(
            "SELECT skill,outcome,modality FROM attempts WHERE play_id=?",
            p.id,
          )
        : [],
    recap:
      p.status === "completed"
        ? [tasks[1], tasks[4], tasks[5]].map((t, i) => ({
            id: t.id,
            prompt:
              i === 0 ? `Recognize the phrase for: ${t.prompt}` : t.prompt,
            kind: i === 0 ? "recognition" : i === 1 ? "recall" : "transfer",
            options:
              i === 0
                ? [
                    { id: "correct", label: t.model },
                    {
                      id: "distractor",
                      label: noThanks[c.locale],
                    },
                  ]
                : [],
          }))
        : [],
    next: c.number < 3 ? `${c.storyId}:c${c.number + 1}:${c.locale}` : null,
  };
}
export function start(
  user: string,
  input: {
    edition: string;
    requestId: string;
    storyRun?: string;
    restart?: boolean;
    confirm?: boolean;
    acceptExtra?: boolean;
  },
) {
  return tx(() =>
    once(user, input.requestId, input, () => {
      const c = chapter(input.edition);
      if (process.env.DEMO_CONTENT !== "true")
        fail(
          "DRAFT_CONTENT",
          "This edition is awaiting language review. Enable local draft preview to play.",
          403,
        );
      let sr = input.storyRun
        ? get<{ id: string }>(
            "SELECT id FROM story_runs WHERE id=? AND user_id=? AND story=? AND locale=?",
            input.storyRun,
            user,
            c.storyId,
            c.locale,
          )
        : undefined;
      if (input.storyRun && !sr)
        fail("NOT_FOUND", "Story playthrough not found.", 404);
      if (!sr && !input.restart)
        sr = get<{ id: string }>(
          "SELECT id FROM story_runs WHERE user_id=? AND story=? AND locale=? AND canonical=1",
          user,
          c.storyId,
          c.locale,
        );
      if (!sr) {
        if (c.number !== 1) fail("PREREQUISITE", "Start at chapter one.", 403);
        const id = randomUUID();
        const canonical = get(
          "SELECT 1 FROM story_runs WHERE user_id=? AND story=? AND locale=? AND canonical=1",
          user,
          c.storyId,
          c.locale,
        )
          ? 0
          : 1;
        run(
          "INSERT INTO story_runs VALUES(?,?,?,?,?)",
          id,
          user,
          c.storyId,
          c.locale,
          canonical,
        );
        sr = { id };
      }
      const existing = get<Play>(
        "SELECT * FROM plays WHERE user_id=? AND edition=? AND story_run=? AND status='active'",
        user,
        c.id,
        sr.id,
      );
      if (existing) {
        reserve(user, existing, !!input.acceptExtra, !!input.confirm);
        return view(user, existing);
      }
      let state = {
        route: 0,
        clues:
          c.storyId === "suitcase"
            ? ["Your red suitcase contains a blue notebook."]
            : ([] as string[]),
      };
      if (c.number > 1) {
        const canonical = get<{ canonical: number }>(
          "SELECT canonical FROM story_runs WHERE id=?",
          sr.id,
        )!.canonical;
        const prev = canonical
          ? get<Play>(
              "SELECT plays.* FROM completions JOIN plays ON plays.id=completions.play_id WHERE completions.user_id=? AND completions.edition=?",
              user,
              `${c.storyId}:c${c.number - 1}:${c.locale}`,
            )
          : get<Play>(
              "SELECT * FROM plays WHERE user_id=? AND edition=? AND story_run=? AND status='completed' ORDER BY updated DESC LIMIT 1",
              user,
              `${c.storyId}:c${c.number - 1}:${c.locale}`,
              sr.id,
            );
        if (!prev)
          fail(
            "PREREQUISITE",
            "Complete the preceding chapter in this playthrough first.",
            403,
          );
        state = JSON.parse(prev.state);
      }
      const id = randomUUID();
      run(
        "INSERT INTO plays(id,user_id,edition,content_version,story_run,state,updated) VALUES(?,?,?,?,?,?,?)",
        id,
        user,
        c.id,
        c.version,
        sr.id,
        JSON.stringify(state),
        now(),
      );
      const p = owned(user, id);
      reserve(user, p, !!input.acceptExtra, !!input.confirm);
      return view(user, p);
    }),
  );
}
export function action(
  user: string,
  id: string,
  input: {
    requestId: string;
    expectedVersion: number;
    kind: "continue" | "text" | "choice" | "speech";
    text?: string;
    choiceId?: string;
  },
) {
  return tx(() =>
    once(user, input.requestId, { id, ...input }, () => {
      const p = owned(user, id);
      if (p.version !== input.expectedVersion)
        fail(
          "STALE_VERSION",
          "This game changed in another tab. Reload to continue.",
          409,
        );
      if (p.status !== "active")
        fail("FINISHED", "This run is no longer active.", 409);
      checkReservation(user, p);
      const c = chapter(p.edition, p.content_version),
        state = JSON.parse(p.state);
      let guidedChoice = false;
      if (p.node === -1) {
        if (input.kind !== "continue")
          fail("ACTION", "Read the guide before starting.");
        for (const t of tasksFor(c, state.route || 0)) {
          run(
            "INSERT OR IGNORE INTO vocab(user_id,locale,item,phrase,prompt,due) VALUES(?,?,?,?,?,?)",
            user,
            c.locale,
            t.item,
            t.model,
            t.prompt,
            now() + 86400,
          );
          run(
            "INSERT INTO attempts VALUES(?,?,?,?,?,?,?,?,?,?)",
            randomUUID(),
            user,
            id,
            t.id,
            c.locale,
            t.skill,
            "introduced",
            "reading",
            1,
            now(),
          );
        }
      } else if (p.node === 3) {
        const cards = routeCards(c);
        let selected =
          input.kind === "choice"
            ? cards.find((o) => o.id === input.choiceId)
            : ["speech", "text"].includes(input.kind)
              ? cards.find((o) =>
                  input.kind === "speech"
                    ? matchesSpoken(
                        input.text || "",
                        [o.label],
                        c.locale,
                        cards
                          .filter((other) => other.id !== o.id)
                          .map((other) => other.label),
                      )
                    : matches(input.text || "", [o.label], c.locale),
                )
              : undefined;
        if (!selected && input.kind === "speech" && input.choiceId) {
          const chosen = cards.find((o) => o.id === input.choiceId);
          if (
            chosen &&
            canUseSpokenChoice(input.text || "", chosen.label, c.locale)
          ) {
            selected = chosen;
            guidedChoice = true;
          }
        }
        if (!selected) {
          run(
            "UPDATE plays SET misses=misses+1,version=version+1 WHERE id=?",
            id,
          );
          return {
            ...view(user, owned(user, id)),
            feedback:
              "Try saying one of the route choices, or use the selected-choice fallback.",
          };
        }
        state.route = Number(selected.id);
        state.clues.push(c.routeLabels[state.route]);
      } else {
        const t = tasksFor(c, state.route || 0)[
          p.node > 3 ? p.node - 1 : p.node
        ];
        run(
          "INSERT OR IGNORE INTO vocab(user_id,locale,item,phrase,prompt,due) VALUES(?,?,?,?,?,?)",
          user,
          c.locale,
          t.item,
          t.model,
          t.prompt,
          now() + 86400,
        );
        let correct = false;
        if (input.kind === "choice") {
          const option = answerCards(t, c.locale).find(
            (o) => o.id === input.choiceId,
          );
          if (!option) fail("CHOICE", "That response is unavailable.");
          correct = matches(option.label, t.accepted, c.locale);
        } else if (input.kind === "speech")
          correct = matchesSpoken(
            input.text || "",
            t.accepted,
            c.locale,
            answerCards(t, c.locale)
              .filter((o) => o.id !== "model")
              .map((o) => o.label),
            t.skill,
          );
        else if (input.kind === "text")
          correct = matches(input.text || "", t.accepted, c.locale);
        else fail("ACTION", "Submit a response to the character.");
        if (!correct && input.kind === "speech" && input.choiceId) {
          const selected = answerCards(t, c.locale).find(
            (o) => o.id === input.choiceId,
          );
          guidedChoice = Boolean(
            selected &&
            matches(selected.label, t.accepted, c.locale) &&
            canUseSpokenChoice(input.text || "", t.model, c.locale),
          );
          correct = guidedChoice;
        }
        const outcome = !correct
          ? "unmatched"
          : input.kind === "choice" || guidedChoice
            ? "recognition"
            : "assisted_recall";
        run(
          "INSERT INTO attempts VALUES(?,?,?,?,?,?,?,?,?,?)",
          randomUUID(),
          user,
          id,
          t.id,
          c.locale,
          t.skill,
          outcome,
          guidedChoice
            ? "selection"
            : input.kind === "speech"
              ? "speech_transcript"
              : input.kind === "choice"
                ? "selection"
                : "written",
          p.support | 8,
          now(),
        );
        if (!correct) {
          run(
            "UPDATE plays SET misses=misses+1,version=version+1,updated=? WHERE id=?",
            now(),
            id,
          );
          return {
            ...view(user, owned(user, id)),
            feedback:
              input.kind === "speech"
                ? "A little more help? Listen to the reply and try it once more. You can also continue with the reply you chose."
                : "I couldn’t match that response in this version. Try another phrase, or open the phrase guide.",
          };
        }
      }
      const next = p.node + 1;
      run(
        "UPDATE plays SET node=?,version=version+1,state=?,support=0,misses=0,updated=? WHERE id=?",
        next,
        JSON.stringify(state),
        now(),
        id,
      );
      if (next === 7) {
        const first = run(
          "INSERT OR IGNORE INTO completions VALUES(?,?,?,?)",
          user,
          c.id,
          id,
          now(),
        ).changes;
        if (first && c.number > 1 && !freeStoryAccess(user)) {
          const s = sub(user);
          const r = get<{ period: string; price: number; consent: number }>(
            "SELECT * FROM reservations WHERE play_id=? AND status='reserved'",
            id,
          );
          if (!r || (r.price && !r.consent))
            fail("REAUTHORIZE", "Confirm your chapter authorization.", 409);
          const eventId = randomUUID();
          run(
            "INSERT INTO ledger VALUES(?,?,?,?,?,?,?)",
            eventId,
            user,
            c.id,
            r.period,
            s.customer,
            r.price,
            now(),
          );
          run("INSERT INTO outbox(id) VALUES(?)", eventId);
        }
        run(
          "UPDATE reservations SET status='consumed' WHERE play_id=? AND status='reserved'",
          id,
        );
        run("UPDATE plays SET status='completed' WHERE id=?", id);
        markCheckpointComplete(user);
      }
      return {
        ...view(user, owned(user, id)),
        feedback: guidedChoice
          ? "Thanks for practising. I used your chosen reply to keep the story moving."
          : "Your response moved the story forward.",
      };
    }),
  );
}
export function hint(
  user: string,
  id: string,
  input: {
    requestId: string;
    expectedVersion: number;
    kind?: "hint" | "translation" | "model";
  },
) {
  return tx(() =>
    once(user, input.requestId, { id, ...input }, () => {
      const p = owned(user, id);
      if (p.version !== input.expectedVersion || p.status !== "active")
        fail("STALE_VERSION", "Reload this game.", 409);
      checkReservation(user, p);
      const flag =
        input.kind === "hint" ? 2 : input.kind === "translation" ? 4 : 1;
      run(
        "UPDATE plays SET support=support | ?,version=version+1 WHERE id=?",
        flag,
        id,
      );
      return view(user, owned(user, id));
    }),
  );
}
export function abandon(
  user: string,
  id: string,
  input: { requestId: string; expectedVersion: number },
) {
  return tx(() =>
    once(user, input.requestId, { id, ...input }, () => {
      const p = owned(user, id);
      if (p.version !== input.expectedVersion)
        fail("STALE_VERSION", "Reload this game.", 409);
      run("UPDATE reservations SET status='released' WHERE play_id=?", id);
      run(
        "UPDATE plays SET status='abandoned',version=version+1 WHERE id=?",
        id,
      );
      return { abandoned: true };
    }),
  );
}
export function reviewStart(
  user: string,
  input: { requestId: string; taskId: string },
) {
  return tx(() =>
    once(user, input.requestId, input, () => {
      const found = findTask(input.taskId);
      const c = found?.chapter;
      const t = found?.task;
      if (
        !c ||
        !t ||
        !get("SELECT 1 FROM vocab WHERE user_id=? AND item=?", user, t.item)
      )
        fail("NOT_FOUND", "Review item not encountered.", 404);
      const id = randomUUID();
      run(
        "INSERT INTO review_sessions(id,user_id,task) VALUES(?,?,?)",
        id,
        user,
        t.id,
      );
      return { id, prompt: t.prompt };
    }),
  );
}
export function reviewHint(user: string, id: string) {
  const r = get<{ task: string }>(
    "SELECT * FROM review_sessions WHERE id=? AND user_id=?",
    id,
    user,
  );
  if (!r) fail("NOT_FOUND", "Review not found.", 404);
  run("UPDATE review_sessions SET support=1 WHERE id=?", id);
  const task = findTask(r.task)!.task;
  return { model: task.model, translationEn: meaning(task.model) };
}
export function review(
  user: string,
  input: {
    requestId: string;
    reviewId: string;
    answer?: string;
    choiceId?: string;
  },
) {
  return tx(() =>
    once(user, input.requestId, input, () => {
      const r = get<{ task: string; support: number; done: number }>(
        "SELECT * FROM review_sessions WHERE id=? AND user_id=?",
        input.reviewId,
        user,
      );
      if (!r || r.done)
        fail("REVIEW_FINISHED", "Start a new review question.", 409);
      const found = findTask(r.task)!;
      const c = found.chapter;
      const t = found.task;
      const v = get<{ stage: number; due: number }>(
        "SELECT stage,due FROM vocab WHERE user_id=? AND item=?",
        user,
        t.item,
      )!;
      const correct =
        input.choiceId === "correct" ||
        matches(input.answer || "", t.accepted, c.locale);
      const outcome = !correct
        ? "unmatched"
        : input.choiceId
          ? "recognition"
          : r.support
            ? "assisted_recall"
            : "independent_recall";
      run(
        "INSERT INTO attempts VALUES(?,?,?,?,?,?,?,?,?,?)",
        randomUUID(),
        user,
        "review",
        `review:${t.id}`,
        c.locale,
        t.skill,
        outcome,
        input.choiceId ? "selection" : "written",
        r.support,
        now(),
      );
      const stage =
        correct && outcome === "independent_recall" && v.due <= now()
          ? Math.min(3, v.stage + 1)
          : v.stage;
      const days = outcome === "independent_recall" ? [1, 3, 7, 14][stage] : 1;
      const due =
        outcome === "independent_recall" && v.due > now()
          ? v.due
          : now() + days * 86400;
      run(
        "UPDATE vocab SET due=?,stage=? WHERE user_id=? AND item=?",
        due,
        stage,
        user,
        t.item,
      );
      run("UPDATE review_sessions SET done=1 WHERE id=?", input.reviewId);
      return {
        correct,
        outcome,
        model: t.model,
        translationEn: meaning(t.model),
        due,
        stage,
      };
    }),
  );
}
export function readPlay(user: string, id: string) {
  const p = owned(user, id);
  if (p.status === "active") checkReservation(user, p);
  return view(user, p);
}
export function library(user: string) {
  return stories.map((s) => ({
    ...s,
    editions: s.locales.map((locale) => ({
      locale,
      chapters: chapters
        .filter((c) => c.storyId === s.id && c.locale === locale)
        .map((c) => {
          const active = get<{ id: string; story_run: string }>(
            "SELECT id,story_run FROM plays WHERE user_id=? AND edition=? AND status='active' ORDER BY updated DESC LIMIT 1",
            user,
            c.id,
          );
          return {
            id: c.id,
            title: c.title,
            number: c.number,
            goals: c.goals,
            earned: earned(user, c.id),
            active: active?.id,
            activeStoryRun: active?.story_run,
          };
        }),
    })),
  }));
}
