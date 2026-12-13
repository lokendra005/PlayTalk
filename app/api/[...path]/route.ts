import {
  missionCatalog,
  missionState,
  syncMissionOrders,
  checkoutMission,
  pricingPreview,
  restorePurchase,
  redeemGift,
  missionReceipts,
  withdrawMission,
  cancelMissionCheckout,
} from "@/lib/server/missions";
import { localeIds } from "@/lib/locales";
import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  action,
  abandon,
  chapter,
  GameError,
  hint,
  library,
  owned,
  review,
  reviewStart,
  reviewHint,
  readPlay,
  start,
} from "@/lib/server/game";
import { all, get, run, now } from "@/lib/server/db";
import { actFrance, readFrance, startFrance } from "@/lib/server/france";
import {
  configured,
  portal,
  reconcile,
  status,
  webhook,
} from "@/lib/server/billing";
import { createSession, origin, rate, session } from "@/lib/server/security";
import {
  account,
  signup,
  login,
  logout,
  requireAccount,
} from "@/lib/server/auth";
import {
  localSpeechStatus,
  readAudio,
  transcribeAudio,
} from "@/lib/server/transcription";
import { wallet } from "@/lib/server/credits";
import {
  conversationStatus,
  conversationList,
  startConversation,
  readConversation,
  sendTurn,
} from "@/lib/server/conversations";
import { goalIds, packIds, topicIds } from "@/lib/goals";
import {
  goalProfile,
  saveGoal,
  readMission,
  missionAction,
} from "@/lib/server/goals";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const uuid = z.string().uuid();
const version = z.number().int().nonnegative();
const schemas = {
  start: z
    .object({
      edition: z.string().max(100),
      requestId: uuid,
      storyRun: uuid.optional(),
      restart: z.boolean().optional(),
      confirm: z.boolean().optional(),
      acceptExtra: z.boolean().optional(),
    })
    .strict(),
  action: z
    .object({
      requestId: uuid,
      expectedVersion: version,
      kind: z.enum(["continue", "text", "choice", "speech"]),
      text: z.string().trim().min(1).max(500).optional(),
      choiceId: z.string().max(32).optional(),
    })
    .strict()
    .refine((b) => !["text", "speech"].includes(b.kind) || !!b.text, {
      message: "Text response required",
    }),
  support: z
    .object({
      requestId: uuid,
      expectedVersion: version,
      kind: z.enum(["hint", "translation", "model"]).optional(),
    })
    .strict(),
  simple: z.object({ requestId: uuid, expectedVersion: version }).strict(),
  review: z
    .object({
      requestId: uuid,
      reviewId: uuid,
      answer: z.string().trim().min(1).max(500).optional(),
      choiceId: z.enum(["correct", "distractor"]).optional(),
    })
    .strict(),
  settings: z
    .object({
      name: z.string().trim().max(40).optional(),
      locale: z.enum(localeIds).optional(),
      prefs: z
        .object({
          audio: z.boolean(),
          slow: z.boolean(),
          largeText: z.boolean(),
          comfort: z.enum(["new", "basics"]),
          voiceEs: z.string().max(300).optional(),
          voiceFr: z.string().max(300).optional(),
          voiceDe: z.string().max(300).optional(),
          voiceJa: z.string().max(300).optional(),
        })
        .optional(),
    })
    .strict(),
};
const ok = (data: unknown) =>
  NextResponse.json(
    { ok: true, data },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
async function handle(req: NextRequest) {
  try {
    const path = req.nextUrl.pathname.replace("/api/", "");
    if (path === "stripe/webhook" && req.method === "POST") {
      const raw = await req.text();
      if (raw.length > 1000000)
        return NextResponse.json({ ok: false }, { status: 413 });
      return ok(await webhook(raw, req.headers.get("stripe-signature") || ""));
    }
    if (path === "speech/status" && req.method === "GET")
      return ok(localSpeechStatus());
    if (req.method === "POST") origin(req, path === "speech/transcribe");
    if (path === "pricing/preview" && req.method === "GET")
      return ok(
        pricingPreview(
          z
            .string()
            .regex(/^[A-Z]{2}$/)
            .parse(
              (req.nextUrl.searchParams.get("country") || "FR").toUpperCase(),
            ),
        ),
      );
    const rawCookie = req.cookies.get("playtalk")?.value;
    let u = session(rawCookie);
    if (path === "auth/me" && req.method === "GET")
      return ok(u ? account(u.id) || null : null);
    if (path.startsWith("auth/") && req.method === "POST") {
      if (Number(req.headers.get("content-length") || 0) > 8192)
        throw new GameError("BODY_LIMIT", "Request is too large.", 413);
      const raw = await req.text();
      if (raw.length > 8192)
        throw new GameError("BODY_LIMIT", "Request is too large.", 413);
      const body = raw ? JSON.parse(raw) : {};
      if (path === "auth/logout") {
        z.object({}).strict().parse(body);
        logout(rawCookie);
        const response = ok({ signedOut: true });
        response.cookies.set("playtalk", "", {
          httpOnly: true,
          sameSite: "lax",
          secure: new URL(req.url).protocol === "https:",
          path: "/",
          maxAge: 0,
        });
        return response;
      }
      if (path === "auth/signup" || path === "auth/login") {
        const result = await (path === "auth/signup"
          ? signup(body, rawCookie)
          : login(body, rawCookie));
        const response = ok(result.account);
        response.cookies.set("playtalk", result.token, {
          httpOnly: true,
          sameSite: "lax",
          secure: new URL(req.url).protocol === "https:",
          path: "/",
          maxAge: 30 * 86400,
        });
        return response;
      }
      throw new GameError("NOT_FOUND", "Route not found.", 404);
    }
    if (path === "session" && req.method === "POST" && !u) {
      rate("guest-session", "session");
      const created = createSession();
      const response = ok({ id: created.user });
      response.cookies.set("playtalk", created.token, {
        httpOnly: true,
        sameSite: "lax",
        secure: new URL(req.url).protocol === "https:",
        path: "/",
        maxAge: 30 * 86400,
      });
      return response;
    }
    if (!u)
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "SESSION",
            message: "Start a guest session to continue.",
          },
        },
        { status: 401 },
      );
    rate(u.id, path.startsWith("play/") ? "play" : path);
    if (path === "speech/transcribe" && req.method === "POST") {
      const locale = z
        .enum(localeIds)
        .parse(req.nextUrl.searchParams.get("locale"));
      return ok(
        await transcribeAudio(
          locale,
          req.headers.get("content-type") || "",
          await readAudio(req),
          req.signal,
        ),
      );
    }
    if (path.startsWith("play/") && process.env.DEMO_CONTENT !== "true")
      throw new GameError(
        "DRAFT_CONTENT",
        "This edition is awaiting language review.",
        403,
      );
    let body: unknown = {};
    if (req.method === "POST") {
      if (Number(req.headers.get("content-length") || 0) > 8192)
        throw new GameError("BODY_LIMIT", "Request is too large.", 413);
      const raw = await req.text();
      if (raw.length > 8192)
        throw new GameError("BODY_LIMIT", "Request is too large.", 413);
      body = raw ? JSON.parse(raw) : {};
    }
    if (path === "missions" && req.method === "GET")
      return ok(missionCatalog());
    const offerPath = path.match(/^missions\/([a-z0-9-]+)$/);
    if (offerPath && req.method === "GET") {
      await syncMissionOrders(u.id);
      return ok(missionState(u.id, offerPath[1]));
    }
    if (path === "checkout/mission" && req.method === "POST")
      return ok(
        await checkoutMission(
          u.id,
          z
            .object({
              missionSlug: z.string().max(80),
              useWalletCredit: z.boolean().optional(),
              recipientEmail: z.email().max(254).optional(),
              message: z.string().trim().max(500).optional(),
              waiverAccepted: z.boolean(),
              waiverTextVersion: z.string().max(60),
            })
            .strict()
            .parse(body),
        ),
      );
    if (path === "checkout/mission/cancel" && req.method === "POST")
      return ok(
        await cancelMissionCheckout(
          u.id,
          z.object({ orderId: uuid }).strict().parse(body).orderId,
        ),
      );
    if (path === "purchases/restore" && req.method === "POST") {
      rate("restore-global", "restore", 20);
      rate(u.id, "restore", 5);
      return ok(
        await restorePurchase(
          u.id,
          z
            .object({
              email: z.email().max(254),
              reference: z.string().trim().length(8),
            })
            .strict()
            .parse(body),
        ),
      );
    }
    if (path === "gifts/redeem" && req.method === "POST") {
      rate("redeem-global", "redeem", 40);
      rate(u.id, "redeem", 10);
      return ok(
        await redeemGift(
          u.id,
          z
            .object({
              code: z.string().trim().min(10).max(80),
              waiverAccepted: z.boolean(),
              waiverTextVersion: z.string().max(60),
            })
            .strict()
            .parse(body),
        ),
      );
    }
    if (path === "account/withdraw" && req.method === "GET") {
      await syncMissionOrders(u.id);
      return ok(missionReceipts(u.id));
    }
    if (path === "account/withdraw" && req.method === "POST")
      return ok(
        await withdrawMission(
          u.id,
          z.object({ orderId: uuid }).strict().parse(body).orderId,
        ),
      );
    if (path === "session")
      return ok({
        id: u.id,
        name: u.name,
        locale: u.locale,
        prefs: JSON.parse(u.prefs),
        deletionRequested: !!u.deletion_requested,
      });
    if (path === "goals" && req.method === "GET") {
      return ok(goalProfile(u.id));
    }
    if (path === "goals" && req.method === "POST") {
      return ok(
        saveGoal(
          u.id,
          z
            .object({
              goal: z.enum(goalIds),
              locale: z.enum(localeIds),
              level: z.enum(["new", "basics"]),
            })
            .strict()
            .parse(body),
        ),
      );
    }
    const mission = path.match(/^goals\/([a-z0-9-]+)(?:\/(action))?$/);
    if (mission) {
      if (req.method === "GET" && !mission[2])
        return ok(readMission(u.id, mission[1]));
      if (req.method === "POST" && mission[2])
        return ok(
          await missionAction(
            u.id,
            mission[1],
            z
              .object({
                requestId: uuid,
                kind: z.enum(["speech", "text", "choice", "hint"]),
                text: z.string().trim().min(1).max(500).optional(),
                choice: z.number().int().min(0).max(2).optional(),
              })
              .strict()
              .parse(body),
          ),
        );
    }
    if (path === "conversations/allowance" && req.method === "GET")
      return ok({
        ...wallet(
          u.id,
          z
            .enum(localeIds)
            .parse(req.nextUrl.searchParams.get("locale") || u.locale),
          z
            .enum(topicIds)
            .parse(req.nextUrl.searchParams.get("topic") || "cafe"),
        ),
        ai: await conversationStatus(),
      });
    if (path.startsWith("credits") || path.startsWith("conversations")) {
      if (path === "credits" && req.method === "GET") {
        return ok({
          ...wallet(
            u.id,
            z
              .enum(localeIds)
              .parse(req.nextUrl.searchParams.get("locale") || u.locale),
            z
              .enum(topicIds)
              .parse(req.nextUrl.searchParams.get("topic") || "cafe"),
          ),
          ai: await conversationStatus(),
        });
      }
      if (path === "credits/checkout" && req.method === "POST") {
        z.object({ requestId: uuid, pack: z.enum(packIds) })
          .strict()
          .parse(body);
        throw new GameError(
          "PRICING_PENDING",
          "Reply credit purchases are retired. AI practice has a daily fair-use allowance.",
          410,
        );
      }
      if (path === "conversations" && req.method === "GET")
        return ok(conversationList(u.id));
      if (path === "conversations/start" && req.method === "POST")
        return ok(
          startConversation(
            u.id,
            z
              .object({
                requestId: uuid,
                locale: z.enum(localeIds),
                topic: z.enum(topicIds),
              })
              .strict()
              .parse(body),
          ),
        );
      if (path === "conversations/reply" && req.method === "POST")
        return ok(
          await sendTurn(
            u.id,
            z
              .object({
                requestId: uuid,
                conversationId: uuid,
                text: z.string().trim().min(1).max(500),
                modality: z.enum(["text", "speech"]),
              })
              .strict()
              .parse(body),
            req.signal,
          ),
        );
      const conversation = path.match(/^conversations\/([a-f0-9-]+)$/);
      if (conversation && req.method === "GET")
        return ok(readConversation(u.id, conversation[1]));
    }
    if (path === "stories" && req.method === "GET")
      return ok({
        draftPreview: process.env.DEMO_CONTENT === "true",
        stories: process.env.DEMO_CONTENT === "true" ? library(u.id) : [],
      });
    if (path === "settings" && req.method === "POST") {
      const b = schemas.settings.parse(body);
      run(
        "UPDATE users SET name=?,locale=?,prefs=? WHERE id=?",
        b.name ?? u.name,
        b.locale ?? u.locale,
        b.prefs ? JSON.stringify(b.prefs) : u.prefs,
        u.id,
      );
      u = session(rawCookie)!;
      return ok({ locale: u.locale, prefs: JSON.parse(u.prefs) });
    }
    if (path === "france" && req.method === "GET") return ok(readFrance(u.id));
    if (path === "france/start" && req.method === "POST")
      return ok(
        startFrance(
          u.id,
          z
            .object({
              requestId: uuid,
              goal: z.enum(["visit", "live"]),
              restart: z.boolean().optional(),
            })
            .strict()
            .parse(body),
        ),
      );
    if (path === "france/action" && req.method === "POST")
      return ok(
        actFrance(
          u.id,
          z
            .object({
              requestId: uuid,
              runId: uuid,
              expectedVersion: version,
              kind: z.enum([
                "speech",
                "text",
                "choice",
                "hint",
                "model",
                "translation",
                "enter",
                "discover",
                "project",
                "collect",
                "build",
                "decision",
              ]),
              text: z.string().trim().min(1).max(500).optional(),
              choiceId: z.string().max(32).optional(),
              discoveryId: z.string().max(32).optional(),
              projectId: z.string().min(1).max(32).optional(),
              decisionId: z.string().min(1).max(32).optional(),
            })
            .strict()
            .parse(body),
        ),
      );
    if (path === "deletion-request" && req.method === "POST") {
      run("UPDATE users SET deletion_requested=? WHERE id=?", now(), u.id);
      return ok({
        requested: true,
        message:
          "Request saved locally. The operator must reconcile billing, then erase learning records. It does not cancel your subscription.",
      });
    }
    if (path === "play/start" && req.method === "POST")
      return ok(start(u.id, schemas.start.parse(body)));
    const p = path.match(/^play\/([a-f0-9-]+)(?:\/(action|hint|abandon))?$/);
    if (p) {
      if (req.method === "GET" && !p[2]) {
        const play = owned(u.id, p[1]);
        chapter(play.edition, play.content_version);
        return ok(readPlay(u.id, play.id));
      }
      if (req.method === "POST") {
        if (p[2] === "action")
          return ok(action(u.id, p[1], schemas.action.parse(body)));
        if (p[2] === "hint")
          return ok(hint(u.id, p[1], schemas.support.parse(body)));
        if (p[2] === "abandon")
          return ok(abandon(u.id, p[1], schemas.simple.parse(body)));
      }
    }
    if (path === "review/start" && req.method === "POST")
      return ok(
        reviewStart(
          u.id,
          z
            .object({ requestId: uuid, taskId: z.string().max(160) })
            .strict()
            .parse(body),
        ),
      );
    if (path === "review/hint" && req.method === "POST")
      return ok(
        reviewHint(
          u.id,
          z.object({ reviewId: uuid }).strict().parse(body).reviewId,
        ),
      );
    if (path === "vocabulary/review" && req.method === "POST")
      return ok(review(u.id, schemas.review.parse(body)));
    if (path === "learning" && req.method === "GET") {
      const locale = z
        .enum(localeIds)
        .parse(req.nextUrl.searchParams.get("locale") || u.locale);
      return ok({
        serverTime: now(),
        items: all(
          "SELECT item,phrase,prompt,due,stage FROM vocab WHERE user_id=? AND locale=?",
          u.id,
          locale,
        ),
        evidence: all(
          "SELECT skill,outcome,modality,COUNT(DISTINCT task) count FROM attempts WHERE user_id=? AND locale=? GROUP BY skill,outcome,modality",
          u.id,
          locale,
        ),
      });
    }
    if (path === "billing/status" && req.method === "GET") {
      if (
        configured() &&
        get("SELECT 1 FROM users WHERE id=? AND customer IS NOT NULL", u.id)
      )
        await reconcile(u.id);
      return ok(status(u.id));
    }
    if (path === "billing/checkout" && req.method === "POST") {
      requireAccount(u.id);
      throw new GameError(
        "SUBSCRIPTIONS_RETIRED",
        "Monthly subscriptions have been replaced by one-time practice packs and optional credit top-ups.",
        410,
      );
    }
    if (path === "billing/portal" && req.method === "POST") {
      requireAccount(u.id);
      return ok(await portal(u.id));
    }
    return NextResponse.json(
      { ok: false, error: { code: "NOT_FOUND", message: "Route not found." } },
      { status: 404 },
    );
  } catch (e) {
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION",
            message: "Check the request fields and try again.",
          },
        },
        { status: 400 },
      );
    if (e instanceof GameError)
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: e.code,
            message: e.message,
            retryable: e.status >= 500 || e.status === 409,
          },
        },
        { status: e.status },
      );
    console.error(
      "PlayTalk request failed",
      e instanceof Error ? e.name : "UnknownError",
    );
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "SERVER_ERROR",
          message:
            "The request could not be completed. Your last confirmed progress is saved.",
          retryable: true,
        },
      },
      { status: 503 },
    );
  }
}
export const GET = handle;
export const POST = handle;
