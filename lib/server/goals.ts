import { hasMissionAccess, markCheckpointComplete } from "./missions";
import { missionsEnabled } from "../../config/monetization";
import { all, get, run, tx, now } from "./db";
import { fail, once } from "./game";
import { wallet, reconcileCredits } from "./credits";
import { missions, type GoalId, type PackId } from "../goals";
import { matches, matchesSpoken } from "../answers";
import type { Locale } from "../locales";
type Profile = { goal: GoalId; locale: Locale; level: "new" | "basics" };
type Progress = {
  mission: string;
  outcome: string;
  attempts: number;
  support: number;
  completed: number | null;
};
export function goalProfile(user: string) {
  const profile = get<Profile>(
    "SELECT goal,locale,level FROM goal_profiles WHERE user_id=?",
    user,
  );
  return {
    profile: profile || null,
    progress: all<Progress>(
      "SELECT mission,outcome,attempts,support,completed FROM goal_progress WHERE user_id=?",
      user,
    ),
    ownedPacks: wallet(user).ownedPacks,
    missions: missions.map(
      ({ id, title, skill, scene, pack, preview, topic }) => ({
        id,
        title,
        skill,
        scene,
        pack,
        preview: !!preview,
        topic,
      }),
    ),
  };
}
export function saveGoal(user: string, profile: Profile) {
  if (!get("SELECT 1 FROM users WHERE id=?", user))
    fail("SESSION", "Open your journey first.", 401);
  tx(() => {
    run(
      "INSERT INTO goal_profiles VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET goal=excluded.goal,locale=excluded.locale,level=excluded.level,updated=excluded.updated",
      user,
      profile.goal,
      profile.locale,
      profile.level,
      now(),
    );
    run("UPDATE users SET locale=? WHERE id=?", profile.locale, user);
  });
  return goalProfile(user);
}
function allowed(user: string, id: string) {
  const authored =
    missions.find((m) => m.id === id) ||
    fail("NOT_FOUND", "Mission not found.", 404);
  const name =
    get<{ name: string | null }>("SELECT name FROM users WHERE id=?", user)
      ?.name?.trim()
      .split(/\s+/)[0] || "Camille";
  const mission =
    id === "exam-writing"
      ? {
          ...authored,
          prompt: `Write: My name is ${name}.`,
          model: authored.model.replaceAll("Camille", name),
          english: authored.english.replaceAll("Camille", name),
          accepted: authored.accepted.map((a) => a.replaceAll("Camille", name)),
        }
      : authored;
  const profile = get<Profile>(
    "SELECT goal,locale,level FROM goal_profiles WHERE user_id=?",
    user,
  );
  if (!profile || profile.locale !== "fr-FR")
    fail(
      "PILOT_SCOPE",
      "The complete mission pilot is available in French. Your other goals still have AI practice.",
      409,
    );
  const done = get<Progress>(
    "SELECT * FROM goal_progress WHERE user_id=? AND mission=?",
    user,
    id,
  );
  const sequence = missions.filter((m) => m.pack === mission.pack),
    index = sequence.findIndex((m) => m.id === id);
  if (
    sequence
      .slice(0, index)
      .some(
        (m) =>
          !get(
            "SELECT 1 FROM goal_progress WHERE user_id=? AND mission=? AND completed IS NOT NULL",
            user,
            m.id,
          ),
      )
  )
    fail(
      "EARLIER_MISSION",
      "Finish the earlier mission first. Your progress is saved.",
      409,
    );
  if (
    missionsEnabled() &&
    !mission.preview &&
    !hasMissionAccess(
      user,
      mission.pack === "france-travel-v1"
        ? "france-arrival-sprint"
        : "delf-a1-starter",
    )
  )
    fail(
      "MISSION_REQUIRED",
      "Start the free scout, then unlock this journey with a one-time Mission.",
      402,
    );
  return {
    mission,
    done,
    scaffold:
      profile.level === "new" &&
      mission.skill === "Speaking" &&
      !mission.id.startsWith("mock-"),
  };
}
export function readMission(user: string, id: string) {
  const { mission: m, done, scaffold } = allowed(user, id);
  const reveal = !!done?.support || scaffold;
  return {
    id: m.id,
    title: m.title,
    character: m.id.startsWith("travel-")
      ? m.scene === "airport" || m.scene === "hotel"
        ? ("lucie" as const)
        : m.scene === "cafe"
          ? ("ines" as const)
          : ("noe" as const)
      : ("noe" as const),
    speaker:
      (
        {
          "travel-hello": "Lucie",
          "travel-arrival": "Border officer · role-play",
          "travel-customs": "Customs officer · role-play",
          "travel-station": "Noé",
          "travel-hotel": "Receptionist · role-play",
          "travel-cafe": "Inès",
        } as Record<string, string>
      )[m.id] || "Noé",

    skill: m.skill,
    scene: m.scene,
    plot: m.plot,
    material: m.material,
    audio: m.audio,
    prompt: m.prompt,
    choices: m.choices,
    model: reveal ? m.model : undefined,
    english: reveal ? m.english : undefined,
    topic: m.topic,
    pack: m.pack,
    completed: !!done?.completed,
    support: !!done?.support,
  };
}
export async function missionAction(
  user: string,
  id: string,
  input: {
    requestId: string;
    kind: "speech" | "text" | "choice" | "hint";
    text?: string;
    choice?: number;
  },
) {
  if (!get("SELECT 1 FROM users WHERE id=?", user))
    fail("SESSION", "Open your journey first.", 401);
  if (
    get(
      "SELECT 1 FROM credit_purchases WHERE user_id=? AND synced_at<?",
      user,
      now() - 300,
    )
  )
    await reconcileCredits(user);
  return tx(() =>
    once(user, input.requestId, { id, ...input }, () => {
      const { mission: m, done, scaffold } = allowed(user, id);
      if (done?.completed)
        return {
          ...readMission(user, id),
          matched: true,
          feedback:
            "This practice is already saved. Replay and review are free.",
        };
      if (input.kind === "hint") {
        run(
          "INSERT INTO goal_progress(user_id,mission,outcome,support) VALUES(?,?,'introduced',1) ON CONFLICT(user_id,mission) DO UPDATE SET support=1",
          user,
          id,
        );
        return {
          ...readMission(user, id),
          model: m.model,
          english: m.english,
          matched: false,
          feedback: "Support opened · no credit used.",
        };
      }
      if (m.choices && input.kind !== "choice")
        fail(
          "ANSWER_MODE",
          "Choose an answer for this reading or listening question.",
        );
      if (!m.choices && input.kind === "choice")
        fail("ANSWER_MODE", "Speak or type a response for this task.");
      if (
        (input.kind === "text" || input.kind === "speech") &&
        !input.text?.trim()
      )
        fail("ANSWER_REQUIRED", "Speak or type your answer.");
      if (m.choices && input.kind === "choice" && input.choice === undefined)
        fail("ANSWER_REQUIRED", "Choose an answer.");
      const correct = m.choices
        ? input.choice === m.correct
        : input.kind === "speech"
          ? matchesSpoken(input.text || "", m.accepted, "fr-FR")
          : matches(input.text || "", m.accepted, "fr-FR");
      const supported = !!done?.support || scaffold;
      const outcome = correct
        ? input.kind === "choice"
          ? "recognition"
          : input.kind === "speech"
            ? supported
              ? "speech_supported"
              : "speech_matched"
            : supported
              ? "written_supported"
              : "written"
        : "unmatched";
      run(
        "INSERT INTO goal_progress VALUES(?,?,?,1,?,?) ON CONFLICT(user_id,mission) DO UPDATE SET outcome=excluded.outcome,attempts=goal_progress.attempts+1,support=MAX(goal_progress.support,excluded.support),completed=excluded.completed",
        user,
        id,
        outcome,
        supported ? 1 : 0,
        correct ? now() : null,
      );
      if (correct) markCheckpointComplete(user);
      return {
        ...readMission(user, id),
        matched: correct,
        feedback: correct
          ? "Practice saved. Continue when you’re ready."
          : "Not quite yet. Try again or open a free hint; your progress and credits are safe.",
      };
    }),
  );
}
export function hasGoalPack(user: string, pack: PackId) {
  return !!get(
    "SELECT 1 FROM credit_purchases WHERE user_id=? AND pack=? AND credits>0 AND status IN ('paid','partially_refunded')",
    user,
    pack,
  );
}
