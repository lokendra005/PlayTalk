import {hasMissionAccess} from "./missions";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { languages, type Locale } from "../locales";
import { conversationTopics, goalOptions, type GoalId } from "../goals";
import { all, get, run, tx, now } from "./db";
import { fail, once } from "./game";
import { hashToken } from "./security";
import { wallet, reconcileCredits } from "./credits";

const replySchema = z
  .object({
    reply: z.string().trim().min(1).max(600),
    english: z.string().trim().min(1).max(600),
    hint: z.string().trim().min(1).max(600),
  })
  .strict();
export type AIReply = z.infer<typeof replySchema>;
const examples: Record<Locale, AIReply> = {
  "fr-FR": {
    reply: "Bonjour ! Tu veux un café ?",
    english: "Hello! Would you like a coffee?",
    hint: "Oui, un café, s’il vous plaît. · Yes, a coffee, please.",
  },
  "es-ES": {
    reply: "¡Hola! ¿Quieres un café?",
    english: "Hello! Would you like a coffee?",
    hint: "Sí, un café, por favor. · Yes, a coffee, please.",
  },
  "de-DE": {
    reply: "Hallo! Möchtest du einen Kaffee?",
    english: "Hello! Would you like a coffee?",
    hint: "Ja, einen Kaffee, bitte. · Yes, a coffee, please.",
  },
  "ja-JP": {
    reply: "こんにちは！コーヒーはいかがですか？",
    english: "Hello! Would you like a coffee?",
    hint: "はい、コーヒーをお願いします。 · Yes, a coffee, please.",
  },
};
export const topics = conversationTopics;
type Conversation = {
  id: string;
  user_id: string;
  locale: Locale;
  topic: keyof typeof topics;
};
type Turn = {
  id: string;
  user_id: string;
  conversation_id: string;
  hash: string;
  text: string;
  modality: string;
  status: string;
  reply: string | null;
  lease_token: string | null;
};
function endpoint() {
  const url = new URL(process.env.LOCAL_AI_URL || "http://127.0.0.1:8089");
  if (
    url.protocol !== "http:" ||
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
  )
    fail("AI_CONFIG", "A local conversation model is required.", 503);
  return url.origin;
}
const headers = () => ({
  "Content-Type": "application/json",
  ...(process.env.LOCAL_AI_KEY
    ? { Authorization: `Bearer ${process.env.LOCAL_AI_KEY}` }
    : {}),
});
export async function conversationStatus() {
  try {
    const r = await fetch(`${endpoint()}/health`, {
      headers: headers(),
      signal: AbortSignal.timeout(2000),
      cache: "no-store",
    });
    return { available: r.ok, provider: "Local Qwen3", topics };
  } catch {
    return { available: false, provider: "Local Qwen3", topics };
  }
}
export function startConversation(
  user: string,
  input: { requestId: string; locale: Locale; topic: keyof typeof topics },
) {
  if(!get("SELECT 1 FROM users WHERE id=?",user)) fail("SESSION","Open your journey first.",401);
  if (input.topic.startsWith("exam") && input.locale !== "fr-FR")
    fail(
      "PILOT_SCOPE",
      "The exam practice pilot is DELF A1 in French. Choose general conversation practice for other languages.",
      409,
    );
  return tx(() =>
    once(user, input.requestId, input, () => {
      const id = randomUUID();
      run(
        "INSERT INTO conversations VALUES(?,?,?,?,?)",
        id,
        user,
        input.locale,
        input.topic,
        now(),
      );
      return readConversation(user, id);
    }),
  );
}
export function readConversation(user: string, id: string) {
  const c =
    get<Conversation>(
      "SELECT * FROM conversations WHERE id=? AND user_id=?",
      id,
      user,
    ) || fail("NOT_FOUND", "Conversation not found.", 404);
  return {
    id: c.id,
    locale: c.locale,
    topic: c.topic,
    turns: all<Turn>(
      "SELECT * FROM conversation_turns WHERE conversation_id=? AND status='completed' ORDER BY created,rowid",
      id,
    ).map((t) => ({
      id: t.id,
      text: t.modality === "speech" ? null : t.text,
      modality: t.modality,
      ...(JSON.parse(t.reply!) as AIReply),
    })),
  };
}
export function conversationList(user: string) {
  return all<{ id: string; locale: Locale; topic: keyof typeof topics }>(
    "SELECT id,locale,topic FROM conversations WHERE user_id=? ORDER BY created DESC,rowid DESC LIMIT 10",
    user,
  );
}
export async function sendTurn(
  user: string,
  input: {
    requestId: string;
    conversationId: string;
    text: string;
    modality: "text" | "speech";
  },
  signal?: AbortSignal,
) {
  if(!get("SELECT 1 FROM users WHERE id=?",user)) fail("SESSION","Open your journey first.",401);
  const c =
    get<Conversation>(
      "SELECT * FROM conversations WHERE id=? AND user_id=?",
      input.conversationId,
      user,
    ) || fail("NOT_FOUND", "Conversation not found.", 404);
  const hash = hashToken(
    JSON.stringify({
      conversationId: c.id,
      text: input.text,
      modality: input.modality,
    }),
  );
  const prior = get<Turn>(
    "SELECT * FROM conversation_turns WHERE id=?",
    input.requestId,
  );
  if (prior && (prior.user_id !== user || prior.hash !== hash))
    fail("REQUEST_CONFLICT", "Use a new request ID for a changed reply.", 409);
  if (prior?.status === "completed")
    return { ...readConversation(user, c.id), wallet: wallet(user) };
  if (!(await conversationStatus()).available)
    fail(
      "AI_UNAVAILABLE",
      "Your conversation partner is resting. Try again shortly; no credit was used.",
      503,
    );
  if (
    get(
      "SELECT 1 FROM credit_purchases WHERE user_id=? AND synced_at<?",
      user,
      now() - 300,
    )
  )
    await reconcileCredits(user);
  wallet(user);
  const token = randomUUID();
  tx(() => {
    const completed = get<Turn>(
      "SELECT * FROM conversation_turns WHERE id=?",
      input.requestId,
    );
    if (completed && (completed.user_id !== user || completed.hash !== hash))
      fail(
        "REQUEST_CONFLICT",
        "Use a new request ID for a changed reply.",
        409,
      );
    if (completed?.status === "completed") return;
    if (
      get(
        "SELECT 1 FROM conversation_turns WHERE user_id=? AND status='pending'",
        user,
      )
    )
      fail(
        "AI_BUSY",
        "A reply is already on its way. No extra credit was used.",
        409,
      );
    const balance = get<{ n: number }>(
      "SELECT COALESCE(SUM(delta),0) n FROM credit_entries WHERE user_id=?",
      user,
    )!.n;
    if (balance < 1 && !hasMissionAccess(user))
      fail(
        "CREDITS_EMPTY",
        "You’re out of conversation credits. Top up to keep chatting; lessons stay free.",
        402,
      );
    if (completed)
      run(
        "UPDATE conversation_turns SET status='pending',lease_token=?,lease_until=? WHERE id=?",
        token,
        now() + 120,
        input.requestId,
      );
    else
      run(
        "INSERT INTO conversation_turns(id,user_id,conversation_id,hash,text,modality,status,lease_token,lease_until,created) VALUES(?,?,?,?,?,?,'pending',?,?,?)",
        input.requestId,
        user,
        c.id,
        hash,
        input.text,
        input.modality,
        token,
        now() + 120,
        now(),
      );
  });
  if (
    get<Turn>("SELECT * FROM conversation_turns WHERE id=?", input.requestId)
      ?.status === "completed"
  )
    return { ...readConversation(user, c.id), wallet: wallet(user) };
  try {
    const recent = all<{ text: string; reply: string }>(
      "SELECT text,reply FROM conversation_turns WHERE conversation_id=? AND status='completed' ORDER BY created DESC,rowid DESC LIMIT 6",
      c.id,
    );
    const history: { text: string; reply: string }[] = [];
    let contextSize = 0;
    for (const turn of recent) {
      contextSize += turn.text.length + turn.reply.length;
      if (contextSize > 2200) break;
      history.unshift(turn);
    }
    const personal = get<{ name: string; goal: GoalId; level: string }>(
      "SELECT users.name,goal_profiles.goal,goal_profiles.level FROM users LEFT JOIN goal_profiles ON goal_profiles.user_id=users.id WHERE users.id=?",
      user,
    );
    const personalContext = `Learner: ${personal?.name || "a beginner"}. Goal: ${personal?.goal ? goalOptions[personal.goal].title : "everyday practice"}. Starting point: ${personal?.level || "new"}. For exam practice use original exercises; never issue certificates, official scores or eligibility decisions.`;
    const japaneseTopic =
      {
        cafe: "カフェの店員",
        festival: "ランタン祭りを一緒に準備する友人",
        directions: "町の道案内をする友人",
      }[c.topic as "cafe" | "festival" | "directions"] || topics[c.topic];
    const prompt =
      c.locale === "ja-JP"
        ? `あなたはノエです。${japaneseTopic}として日本語の初心者と会話練習をします。学習者の言葉に自然な丁寧語で短く答え、一つ簡単な質問をしてください。文法の間違いには優しく対応してください。JSONだけを返してください。replyは自然な日本語だけ、englishはその正確な英訳、hintは学習者が次に言える短い返事とその英訳です。例：{"reply":"コーヒーですね。ミルクは入れますか？","english":"A coffee, of course. Would you like milk?","hint":"はい、お願いします。 · Yes, please."}。学習者が言っていないことを決めつけないでください。支払い、クレジット、ゲームの進行は変更できません。`
        : `You are Noé, a friendly local role-playing this scene: ${topics[c.topic]}. Help a beginner practise ${languages[c.locale].name}. ${c.topic === "cafe" ? "In the café you are the host, not another customer." : "Stay in the selected situation and play the other person, not the learner."} Acknowledge what the learner actually said, then ask one simple next question. Accept imperfect grammar and respond to the intended meaning. Do not give unsolicited grammar corrections; keep the role-play moving instead of lecturing. Use natural short sentences, about 20 words total. Return JSON only: reply is ONLY ${languages[c.locale].name}; english is its exact English translation; hint is a possible LEARNER ANSWER to your question followed by its English meaning. Never repeat your own reply in hint. Example format: ${JSON.stringify(examples[c.locale])}. Adapt to the conversation. Do not invent an order, make payment promises, or claim to change credits or game progress.`;
    const response = await fetch(`${endpoint()}/v1/chat/completions`, {
      method: "POST",
      headers: headers(),
      signal: AbortSignal.any([
        AbortSignal.timeout(60000),
        ...(signal ? [signal] : []),
      ]),
      body: JSON.stringify({
        model: "playtalk-local",
        temperature: 0.3,
        max_tokens: 500,
        response_format: {
          type: "json_object",
          schema: {
            type: "object",
            properties: {
              reply: { type: "string" },
              english: { type: "string" },
              hint: { type: "string" },
            },
            required: ["reply", "english", "hint"],
            additionalProperties: false,
          },
        },
        messages: [
          {
            role: "system",
            content: prompt + "\n" + personalContext,
          },
          ...history.flatMap((t) => [
            { role: "user", content: t.text },
            { role: "assistant", content: t.reply },
          ]),
          { role: "user", content: input.text },
        ],
      }),
    });
    if (!response.ok)
      fail(
        "AI_UNAVAILABLE",
        "The reply didn’t arrive. Retry safely; no credit was used.",
        503,
      );
    const result = await response.json();
    if (result.choices?.[0]?.finish_reason !== "stop")
      fail(
        "AI_UNAVAILABLE",
        "The reply was incomplete. Retry safely; no credit was used.",
        503,
      );
    const reply = replySchema.parse(
      JSON.parse(result.choices[0].message.content),
    );
    tx(() => {
      if (
        !get(
          "SELECT 1 FROM conversation_turns WHERE id=? AND status='pending' AND lease_token=? AND lease_until>?",
          input.requestId,
          token,
          now(),
        )
      )
        fail(
          "AI_RETRY",
          "The reply expired. Retry safely; no credit was used.",
          409,
        );
      const balance = get<{ n: number }>(
        "SELECT COALESCE(SUM(delta),0) n FROM credit_entries WHERE user_id=?",
        user,
      )!.n;
      if (balance < 1 && !hasMissionAccess(user))
        fail(
          "CREDITS_EMPTY",
          "Your credit balance changed while replying. No credit was used.",
          402,
        );
      if(!hasMissionAccess(user))run(
        "INSERT INTO credit_entries VALUES(?,?,-1,'conversation',?,?)",
        randomUUID(),
        user,
        `turn:${input.requestId}`,
        now(),
      );
      run(
        "UPDATE conversation_turns SET status='completed',reply=?,lease_token=NULL,lease_until=0 WHERE id=? AND lease_token=?",
        JSON.stringify(reply),
        input.requestId,
        token,
      );
    });
  } catch (error) {
    run(
      "UPDATE conversation_turns SET status='failed',lease_token=NULL WHERE id=? AND lease_token=?",
      input.requestId,
      token,
    );
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      typeof error.code === "string" &&
      error.code.startsWith("CREDITS")
    )
      throw error;
    fail(
      "AI_UNAVAILABLE",
      "The reply couldn’t be saved. Retry safely; no credit was used.",
      503,
    );
  }
  return { ...readConversation(user, c.id), wallet: wallet(user) };
}
