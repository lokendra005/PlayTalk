# PlayTalk — Technical Requirements Document (TRD)

**Version:** 2.0 | **Companion:** `01_PRD.md` | **Budget:** no paid dependencies for demo | **Status:** full-product architecture and acceptance target; current compact implementation exists (see docs/API.md and docs/RELEASE_GATES.md)

**Version 2.2 scope contract (applies to all documents):** Six original stories, three chapters each, in German (de-DE), Spanish (es-ES), Japanese (ja-JP) and French (fr-FR): 24 language editions, 72 localized chapters, 24 free openings and 48 premium chapters. English narration/support; target-language character speech and bilingual answer cards; tap-to-pronounce, explicit speech submission, accessible fallback, animated people and story-specific painted settings. Demo, reviewed full catalog and production remain separate gates. All authored language is draft until fluent review. `07_ANIMATED_EXPERIENCE.md` supersedes older two-language/reference-only examples below and documents the current executable experience. Visible answer cards count as supported practice; independent review is separate.

## 1. Architecture

One local-first deployable application: Next.js App Router + TypeScript in Node runtime, React, CSS/Tailwind (optional), SQLite via a compatible local driver (`better-sqlite3` or supported `node:sqlite` after checking the installed Node version), Zod validation, official Stripe Node SDK, Vitest and Playwright. Use npm or the package manager already in an existing PlayTalk repository, lock versions, target supported Node LTS. No paid services, no external DB, no queues requiring another server, no LLM API in MVP. Stripe CLI forwards test webhooks to localhost. Use browser speech APIs as optional client enhancement.

```mermaid
flowchart TD
    U[Player browser] --> N[Next.js screens and API]
    U --> V[Browser speech APIs: optional]
    N --> A[Opaque session and authorization]
    A --> E[Authoritative story engine]
    E --> C[Versioned story graph + language packs]
    E --> K[Curriculum and skill evidence service]
    K --> D
    E --> D[(SQLite: progress, clues, vocabulary)]
    A --> B[Billing and entitlement service]
    B --> D
    B --> S[Stripe Checkout / Subscriptions]
    E --> L[Atomic completion + meter outbox]
    L --> D
    W[Local outbox worker] --> D
    W --> M[Stripe Billing Meter Events]
    S --> H[Signed webhook via Stripe CLI]
    H --> B
```

All payment secrets, answer keys and authoritative mutations remain server-side. Browser gets only the current public scene, allowed actions, feedback and entitlement summary. A static client demo is acceptable for unit tests only, not proof of paid access or actual Stripe integration.

### Repository layout

```text
playtalk/
  app/
    page.tsx
    onboarding/page.tsx
    stories/page.tsx
    play/[chapterId]/page.tsx
    recap/[chapterId]/page.tsx
    journal/page.tsx
    learn/page.tsx
    learn/[locale]/page.tsx
    pricing/page.tsx
    billing/page.tsx
    billing/return/page.tsx
    settings/page.tsx
    api/session/route.ts
    api/stories/route.ts
    api/play/start/route.ts
    api/play/[playId]/route.ts
    api/play/[playId]/action/route.ts
    api/play/[playId]/hint/route.ts
    api/play/[playId]/abandon/route.ts
    api/learning/route.ts
    api/learning/transfer/route.ts
    api/vocabulary/route.ts
    api/vocabulary/review/route.ts
    api/billing/checkout/route.ts
    api/billing/status/route.ts
    api/billing/portal/route.ts
    api/stripe/webhook/route.ts
  components/{story,learning,billing,ui}/
  content/{catalog,stories,locales,curriculum,vocabulary}/
  public/art/                 # original SVGs, no external asset dependencies
  lib/server/{db,session,story,grading,learning,billing,outbox,security}/
  lib/shared/{schemas,types}/
  scripts/{migrate,seed,validate-content,check-stripe,drain-outbox}.ts
  migrations/
  tests/{unit,integration,e2e}/
  docs/{README,DEMO,CONTENT,SECURITY}.md
  .env.example
  package.json
```

Never read `content/stories` in client components. Mark server modules server-only. Do not include solution keys in hydration payloads or public JSON. Separate content DTOs (private authoring, public scene view). Provide typed APIs and a single shared price configuration server-side; validate against Stripe Price objects.

## 2. Data model (SQLite)

Enable foreign keys, WAL mode, busy timeout; use transactional writes, migrations and prepared statements. Store integer UTC epoch seconds consistently and money in integer cents. One demo instance and one database file only; horizontal/serverless SQLite deployment out of scope.

| Entity | Key fields / constraints |
|---|---|
| users | id UUID PK; display_name nullable; created_at; interface_locale; selected_target_locale; stripe_customer_id UNIQUE nullable |
| learner_profiles | user_id + target_locale UNIQUE; comfort_level; preferred_mode; created_at; updated_at; no certified CEFR score |
| skill_evidence | id PK; user_id; target_locale; skill_id; source_kind (chapter/review/transfer); source_attempt_id; task_id; phase; modality; outcome (introduced/independent_recall/assisted_recall/recognition/unmatched/not_assessed); support_mask; occurred_at; UNIQUE(source_kind,source_attempt_id,skill_id) |
| sessions | token_hash PK; user_id FK; expires_at; created_at; revoked_at; never store raw cookie token |
| play_sessions | id PK; user_id; chapter_edition_id; content_version; node_id; state JSON; version integer; status (active/completed/abandoned); started_at; updated_at; completed_at; is_replay; partial UNIQUE active first-time run per user/chapter edition; optional single active premium reservation/user |
| action_requests | user_id, play_id, request_id UNIQUE; request_hash; serialized response; created_at; identical retry returns stored result, differing payload with same ID rejected |
| attempts | id; play_id; node_id; response_mode; outcome; hint_count; support_mask (hint/translation/model/options/transcript); matched_intent; created_at; no raw transcript retention by default |
| chapter_completions | user_id + chapter_edition_id UNIQUE; first_play_id; content_version; completed_at; billing_period_id nullable; paid_unit (0 or 1) |
| user_vocab | user_id + target_locale + vocab_id UNIQUE; seen_count; independent_correct_count; assisted_count; last_seen_at; review_due_at; review_stage |
| review_attempts | id PK; user_id; target_locale; item_id; request_id UNIQUE per user; modality; support_mask; outcome; created_at; no raw transcript retention |
| subscriptions | stripe_subscription_id PK; user_id; customer_id; status; paid_through; cancel_at_period_end; synced_at; base_price_id; meter_price_id |
| billing_periods | id; subscription_id; start_at; end_at; included_units; extra_cap_cents; plan_config_version; UNIQUE(subscription_id,start_at,end_at) |
| reservations | id; play_id UNIQUE; user_id; billing_period_id; price_cents; authorization_at; price_config_version; status reserved/consumed/released/expired; explicit_extra_consent boolean; expires_at |
| usage_ledger | completion_id UNIQUE; user_id; period_id; customer_id; value=1; event_identifier UNIQUE; occurred_at; expected_extra_cents; status pending/submitted/needs_review |
| stripe_event_inbox | event_id PK; event_type; object_id; received_at; processed_at; status; sanitized error; retain minimal metadata |
| outbox | id PK; usage_ledger_id UNIQUE; event_identifier; payload JSON (no PII beyond Stripe ID); attempts; next_attempt_at; lease_until; submitted_at; last_error; status |
| checkout_attempts | id PK; user_id; price_config_version; request_key UNIQUE; stripe_session_id UNIQUE; status; expires_at |

Store only opaque user identifiers in Stripe metadata; never send language transcripts, clues or recordings to Stripe. Scope reads and writes to the authenticated user. Guest users receive a high-entropy session token in HttpOnly, SameSite=Lax cookie; Secure on HTTPS, local HTTP localhost exception only. Use same-origin POST checks (Origin/Host), JSON content type and CSRF protection as appropriate. No production auth claim: guest identity is tied to one browser and may be lost if cookie cleared. Do not create real accounts or accept live money until recovery/auth is implemented.

## 3. Story, localization and learning content architecture

Use a reusable graph engine, not a hardcoded Spanish script. Catalog → story → chapter → locale edition → immutable content version. Canonical `storyId`/`chapterId` identify the plot; `editionId = storyId + ':' + chapterId + ':' + targetLocale` identifies the language-specific chapter. Stable across corrections; never include graph revision or interface locale in billing identity. All `chapterId` route/API parameters in this TRD refer to the stable **chapter edition ID**, not the canonical plot ID. Migrate from any pre-v2 prototype with additive migrations and preserve prior Spanish completions/entitlements, mapping old stable IDs exactly once; never re-meter them. User switches target language explicitly; progress, canonical cross-chapter clues and review remain within that story-language edition. Price/allowance shared across languages; French is not a separate subscription.

Catalog schema: `storyId`, `genreId`, `title`, `synopsis`, `artId`, `chapterOrder`, `supportedLocales`, `recommendedSkillIds`, `levelBand`, `publishStatus`. Editions declare `targetLocale` (`es-ES` or `fr-FR`), localized setting, names, chapter graph, curriculum IDs and review state. Canonical plot structure and art reusable; locale packs include dialogue, translations, pronunciation guidance, culturally appropriate examples and accepted intents. Localized settings may override names or locations without changing objective identity. Each edition has sequential chapter requirements, `access`, `startNodeId`, `completionRequirements`, `estimatedMinutes`, `learningObjectives` (2–3 skill IDs), `newVocabIds` (4–6), `recycledVocabIds` (2+), `grammarCardId`, `transferTaskIds`, `recapTaskIds` (3). Do not make unreviewed translations available as playable. A published story requires complete localized graphs and QA flags; no fake sample cards in the live catalog.

Author nodes in JSON: `narration`, `teach`, `dialogue`, `listen`, `choice`, `puzzle`, `transfer`, `end`. Fields: `id`, `type`, `artId`, `narrationEn`, `speaker`, `lineTarget` (not `lineEs`), `translationEn`, `hintEn`, `modelResponse`, `options`, `intents`, `effects`, `next`, `skillIds`, `itemIds`, `phase` (teach/guided/retrieve/transfer), `modality`, `supportAllowed`. Listening is a distinct modality with explicit transcript fallback. `teach` exposes an example and optionally a guided response; it never records independent recall. `options` have stable ID, visible label, valid outcome and next ID (private except visible fields). `intents` include `id`, curated `acceptedPhrases`, explicit locale-specific approved variants, optional narrow required/forbidden patterns, feedback, next/effects. Choice has genuine distinct edges; dialogue/listen/puzzle/transfer retries do not move until matched or model path selected. Effects allowlisted (`addClue`, `setFlag`, `addVocab`, `recordEvidence`); declarative conditions only, never eval. Terminal nodes require story objectives, not an arbitrary language score. Each path includes the instructional objectives and an accessible supported outcome. Cross-chapter state is edition-scoped.

Private authoring example (Spanish; French uses same structure with its own reviewed content):

```json
{
  "id": "airport-desk-help",
  "type": "dialogue",
  "phase": "guided",
  "speaker": "Lucía",
  "lineTarget": "¿En qué puedo ayudarte?",
  "translationEn": "How can I help you?",
  "skillIds": ["find"],
  "itemIds": ["es-ES:buscar", "es-ES:maleta"],
  "hintEn": "Use busco + the thing you are looking for.",
  "modelResponse": "Busco mi maleta.",
  "options": [{"id": "a", "label": "Busco mi maleta.", "intentId": "lost_bag"}],
  "intents": [{"id": "lost_bag", "acceptedPhrases": ["Busco mi maleta", "No encuentro mi maleta"], "next": "describe-color", "effects": {"addVocab": ["es-ES:maleta"]}}]
}
```

Curriculum registry: skill has stable conceptual ID, short can-do, level guidance and locale-specific examples; vocabulary key `(targetLocale, itemId)` with lemma/phrase, meaning, example, usage note and audio locale. Grammar cards have concise explanation, example and common error. All review/transfer answers private. Public DTO excludes next edges, accepted phrases, rubric, hidden clues, future premium scenes and full answer banks. It includes only current instruction, user-requested support, current scene and earned items. Never bundle protected JSON or future solutions client-side.

Validate Zod schemas, unique IDs, all graph edges and prerequisites, asset references, locale coverage, published chapter count, accessible fallback, no unbounded loops, all reachable routes terminate, mandatory flags reachable and no required learning goal lost on a branch. Validate 5–8 meaningful interaction nodes on each complete path (teach cards and narration may be additional), 2–3 outcomes, 4–6 new items, 2+ recycled items, at least one taught-to-transfer mapping, 3 recap items, two distinct valid endings per story, locale-specific accepted variants, no answer-key exposure. Validate each edition independently in CI. Maintain a content manifest with per-edition graph counts and review status. Automated validation proves structural consistency, not linguistic quality; a fluent reviewer and beginner QA must check dialogue, translations, alternative answers, listening and transfer prompts. See catalog and curriculum for seed specifications.

## 4. Story engine algorithms

### 4.1 Start or resume

1. Authenticate session; load chapter by stable ID. Check previous chapter requirements and replay state.
2. Return existing active run if it has valid authorization; if expired, offer reconfirm/resume. Do not create another active reservation.
3. For new premium content, verify paid-through and active subscription, period, remaining capacity and selected plan. Compute expected extra using completed + reserved units. Show price first; require explicit confirmation and consent if extra cost.
4. In a short SQLite transaction (`BEGIN IMMEDIATE` or driver equivalent) recheck authorization, reserve a unit and create run. For free/replay no reservation. Save server-side state and version, return public node.
5. Reservation expiry is earlier of period end and 24h inactivity. Releasing one never creates a usage event. Refresh expiry on accepted actions within same paid period. Reauthorize before completing if expired. One active premium reservation per user simplifies cap and ordering; user can abandon to release it.

### 4.2 Submit action / grade

```text
parse(action) -> verify session + ownership -> check request ID/hash
-> check expected version, node and action allowed
-> check entitlement and reservation (premium first-time only)
-> normalize/grade server-side or validate choice ID
-> apply only declared effects on accepted outcome
-> atomically save version + state + attempt (+ completion if terminal)
-> respond with public scene and feedback
```

Normalize Unicode NFC, lowercase using target locale, normalize typographic apostrophes/whitespace and non-semantic punctuation. Do not indiscriminately remove diacritics (e.g. Spanish ñ/n or French accents can distinguish meaning); accept missing accents only through explicitly approved locale variants and context-aware exact matches. Keep original displayed text unchanged. Preserve negation, apostrophe contractions and semantic tokens. Check exact normalized approved phrases first, then narrow token rules if curated (required groups, forbidden negations, ambiguous multiple intent matches rejected). Do not use generic substring or loose edit distance as proof of correct meaning. Bound input length (e.g. 500 chars); empty/malformed input returns 400. For no match show nonjudgmental retry; model-answer option after two misses. Choice input maps to a server-defined intent; invalid node/choice rejected. Model answer and correct selection progress even if the user chose hints; do not represent them as unaided recall. Update vocab only for encountered phrases; record review separately. Return version and feedback. Never accept client-computed correct, completed, price, meter value or next node.

### 4.3 Completion and metering

When a valid transition reaches an end node, check required story flags/clues and entitlement again. In the SAME DB transaction: insert first completion using unique `(user_id,chapter_edition_id)`; mark run completed; if new premium, consume reservation, insert exactly one usage ledger row with value 1 and durable outbox row. Free/replay generates no billable ledger row. If repeated completion is detected return existing completion (or conflict/reload if version differs); do not create new meter event. Publish immediate local usage based on committed ledger; worker dispatch is asynchronous. Save request result before returning. Avoid holding DB transactions across network calls. In case of Stripe failure, show status, retain outbox and retry. On reload fetch current state from server.

### 4.4 Learning evidence, review and transfer

After a valid answer, derive support from server-observed hint, translation/model reveals and whether choices were presented, not client assertions. A typed or confirmed speech transcript on a retrieval/transfer node with no answer-bearing support is independent recall; after support/model it is assisted. A selectable answer is recognition even if correct. Listening with revealed transcript is supported reading, not independent listening. Wrong/unmatched attempts record practice/miss without asserting incompetence. Do not award mastery for narration, branches without language goals or answer copying. Store evidence idempotently per action and skill inside the same transaction as gameplay; no effect on billing. Review questions are server-owned IDs and separately idempotent; no premium authorization or meter calls. Record the exact assessment modality, support flags and time. Repeated attempts on the same task do not inflate mastery: count distinct unassisted retrieval/transfer task IDs per skill and locale. A simple progress label: introduced (teach seen), practiced (valid supported or recognition), retrieved (at least one independent retrieval), applied (independent transfer on a distinct prompt), review due (scheduled time passed). These labels are observations, not proficiency scores. A text-only learner may demonstrate written production; do not label it spoken proficiency.

Review algorithm: new encountered items due next day; independent correct advances from the initial 1-day interval to 3, 7 and 14 days, capped at 14 for MVP; assisted correct or unmatched answer reschedules to next day without advancement. Immediate chapter recap is practice evidence, not long-term retention. Prefer due items and missed goals; include free real-world transfer prompts using different objects, locations or interlocutors; expose only earned content, not locked story clues. No raw audio or raw transcript storage by default. Language switching swaps review queue and keeps evidence separate. For evaluation, offer optional unscored baseline prompts and different post-chapter prompts covering the same can-do; store assistance and modality, report coverage not unsupported mastery claims.

## 5. API contract

The table below is the full-product target. The exact executable v0.1 requests, consolidated routes, review challenge sessions and screen URLs are documented in `docs/API.md`; use that contract when running the current app.

JSON routes return `{ok:true,data:...}` or `{ok:false,error:{code,message,retryable}}`. 400 validation, 401 session absent, 403 forbidden, 404 missing/not owned, 409 stale version/duplicate conflicting request/expired reservation, 429 throttled, 502/503 upstream unavailable. For pending payment use normal status DTO, not falsely report paid. API logs request IDs, never full text/audio/payment secrets.

| Method / route | Request | Successful data / notes |
|---|---|---|
| POST `/api/session` | optional name, language, mode | session cookie, user summary; do not trust user IDs from body |
| GET `/api/stories` | targetLocale?, genre?, level?, progress? | filtered published story editions, locale-specific progress, skills, access and price preview |
| GET `/api/learning` | targetLocale | owned skill evidence summary, earned guide cards and due review counts |
| POST `/api/learning/transfer` | taskId, requestId, responseMode, answer | owned eligible free transfer result; server grades and records evidence idempotently |
| POST `/api/play/start` | chapterId, requestId, priceConfigVersion?, confirm?, acceptExtra? | run, version, public scene; `PRICE_CONFIRM_REQUIRED` returns quote without reservation if needed |
| GET `/api/play/:playId` | none | owned current scene, journal, version, recap if complete |
| POST `/api/play/:playId/action` | requestId, expectedVersion, nodeId, kind, choiceId or text | public scene, feedback, updated version, completion/usage if applicable |
| POST `/api/play/:playId/hint` | requestId, expectedVersion, nodeId, level | current hint/translation/model-answer and updated state; no charge |
| POST `/api/play/:playId/abandon` | requestId, expectedVersion | save/abandon and release reservation; resume rules enforced |
| GET `/api/vocabulary` | targetLocale, optional due filter | encountered words, review status |
| POST `/api/vocabulary/review` | targetLocale, itemId, taskId, responseMode, answer or choiceId, requestId | outcome, due date; server validates eligibility, answer and support |
| POST `/api/billing/checkout` | planKey, requestId | hosted Stripe URL; server price allowlist, no arbitrary redirect URLs |
| GET `/api/billing/status` | none | entitlement, paidThrough, cycle, counts, extra estimate, meter delivery state; reconcile if needed |
| POST `/api/billing/portal` | none | hosted portal URL for owned customer; return URL from config |
| POST `/api/stripe/webhook` | raw Stripe bytes/signature header | 200 only after durable handling or known duplicate; no session cookie requirement |

Example accepted action: `{ "requestId":"uuid", "expectedVersion":3, "nodeId":"c1-desk-01", "kind":"text", "text":"Busco mi maleta." }`. Server returns `outcome: accepted`, `version:4`, `scene` (safe DTO). If network response is lost, repeat same requestId and original payload. Use optimistic version check to stop concurrent-tab moves. Client never creates meter events directly.

## 6. Stripe test integration (P0)

### 6.1 Configuration

Use the organizer's isolated test account and Stripe CLI; if unavailable, an eligible existing sandbox is an alternative, subject to organizer approval. Refuse live secret keys in demo mode. Create a USD monthly flat price $7.99 and a monthly graduated metered price attached to a sum meter named `playtalk_premium_chapter_completed`. Standard tiers: first 8 units $0, remaining $0.99/unit. For Sunday's separate sandbox-only plan use first 1 unit $0, remaining $0.99; max one extra. Both recurring prices belong on the same monthly subscription. Checkout mode `subscription`, quantity 1 on flat price and omit quantity on metered price; confirm the account and installed Stripe SDK accept the configuration. Display actual configured demo allowance before purchase, clearly marked test. Use cards only per event rules. Price and meter IDs are sandbox-specific. Read back configuration before accepting checkout; fail closed on mismatch. If two-price/tier feature unavailable, use an organizer-approved sandbox metered alternative, update UI and docs honestly; do not fake Stripe metering. Metronome is Stripe's current recommendation for new usage deployments, but the event explicitly offers Billing Meters; choose basic Billing Meters for this small demo, evaluate Metronome before production.

Environment example (placeholder values only):

```dotenv
APP_URL=http://localhost:3000
DATABASE_PATH=./data/playtalk.sqlite
STRIPE_MODE=test
STRIPE_SECRET_KEY=sk_test_REPLACE
STRIPE_WEBHOOK_SECRET=whsec_REPLACE
STRIPE_BASE_PRICE_ID=price_REPLACE
STRIPE_METER_PRICE_ID=price_REPLACE
STRIPE_METER_EVENT_NAME=playtalk_premium_chapter_completed
PLAN_VARIANT=sandbox_demo
ALLOWANCE_INCLUDED=1
EXTRA_UNIT_CENTS=99
EXTRA_CAP_CENTS=99
```

Do not commit `.env.local`, keys, DB or generated logs. Store real values locally, not in prompts or screenshots. `.env.example` contains only placeholders. Pin Stripe SDK/API compatibility and record tested API version; use SDK's actual types for subscription period fields and invoice relationships, not assumptions from obsolete samples. No production tax/FX promises. For initial local demo, `stripe listen --forward-to localhost:3000/api/stripe/webhook` in a separate terminal; use the listener's signing secret. Set up CLI auth against the same sandbox. App's return URL and webhook must match. See official links below.

### 6.2 Checkout and entitlement lifecycle

- Require guest session; lookup/create Stripe customer idempotently, persist ownership. Serialize checkout creation per user and reuse an open session when safe; do not allow overlapping subscriptions (check Stripe current state). Create hosted session with two server-allowlisted prices, customer, client_reference_id, subscription metadata user ID, configured success/cancel URLs. Set stable idempotency key for each attempt; no client-supplied amount.
- On cancel, return to story with no entitlement change. On success redirect, poll `billing/status`; never use a URL query, client flag or unverified callback to unlock.
- Verify `Stripe-Signature` using raw body (Next.js `await request.text()` before parsing) and CLI/endpoint signing secret. Reject bad signature, wrong mode or unknown customer/price mapping. Event types: `checkout.session.completed` (link records, not by itself grant), `invoice.paid` (verify subscription mapping, active paid coverage), `invoice.payment_failed` (block new paid access, preserve earned progress), `customer.subscription.updated`, `.deleted` (resync status and cancel date), optionally `checkout.session.expired` and meter error notifications. Use current Stripe state/retrieved subscription and paid invoice period evidence, not event arrival order. Events can duplicate or arrive out of order.
- Persist inbox and idempotent effects; serialize reconciliation for a given customer; if processing fails, leave retryable state and return non-2xx. Duplicate processed event returns 200. Treat Stripe current authoritative status and valid paid-through as conditions for new access; a paid invoice alone for unrelated price never grants access. For renewal create period using Stripe's meter subscription item period boundaries, do not infer calendar month. Do not reset counts on duplicate webhooks. During pending or past_due, no new premium access; cancellation at period end remains valid only until paid-through and active status.
- Use hosted Customer Portal if configured for cancellation and payment updates; if not, mark unavailable, show how to cancel through support/test dashboard during demo; implement and test production cancellation before live launch. Refunds/disputes require reconciliation/revocation policy before production; for demo manual admin reconciliation only, no false claim that refunds revoke automatically.

### 6.3 Usage and outbox delivery

Worker runs as separate local command (`npm run worker`), uses leased outbox rows and per-customer serialized calls. A request-triggered drain may speed demo but durable worker is authoritative. Retry transient errors with exponential backoff and jitter, bounded attempts. Use same event identifier and HTTP idempotency key and original timestamp for retry. Stop automatic retries before deduplication window becomes uncertain; reconcile with Stripe request logs/aggregates before resubmitting ambiguous old events. Never regenerate identifier or change event timestamp to force a later invoice. Monitor pending events ahead of period end; if rejected or late for finalized invoice flag for human review, never silently bill twice. Local ledger counts committed units immediately; Stripe aggregation is asynchronous, so display “submitted” distinct from “reflected on invoice”.

Node SDK shape (illustrative; compile against installed types):

```ts
await stripe.billing.meterEvents.create({
  event_name: 'playtalk_premium_chapter_completed',
  identifier: ledger.eventIdentifier,
  timestamp: ledger.occurredAt, // integer UTC seconds
  payload: { stripe_customer_id: ledger.customerId, value: '1' },
}, { idempotencyKey: `playtalk-meter-${ledger.eventIdentifier}` });
```

Meter name must match configured meter; one first completion of a premium chapter edition generates one stable identifier. The initial $7.99 test charge and later usage invoice are separate parts of the same subscription, not two payments for the same chapter. No charge on hitting a hint or playing an already completed chapter. Usage estimate = max(0, committed units − included units) × 99 cents, with reservation capacity checked atomically before start. Validate cap and exact authorized price on completion. At renewal, use same cap defaults; unused allowances don't roll over. Optional future credit grants apply to eligible metered invoice lines, not a freely transferable balance; use a distinct implementation and never combine prepaid entitlements with duplicate postpaid charges. See PRD.

## 7. Speech and privacy

Client `SpeechSynthesisUtterance.lang` comes from the active validated edition (`es-ES` or `fr-FR`); choose installed matching-language voice if present, offer playback speed 0.8/1.0; if absent display text and disable unavailable control. Cancel previous playback on scene change and before listening. Detect `SpeechRecognition` or prefixed constructor only in browser, set language to the active edition locale, single utterance, non-continuous, final result; start only on explicit mic click. Show recording indicator and Stop, timeout/abort on navigation. Feature unavailable/denied/no speech/network error -> clear message and typed fallback, no billing effect. Transcript is editable and submitted only on confirmation. Browser may send audio to its recognition provider; disclose this before enabling, never record in background, no raw audio stored or uploaded to PlayTalk. No speaker biometrics, no scoring accent. If optional on-device mode available later, verify installed language support and never promise universal offline recognition.

## 8. Security and reliability

- Validate and bound all body/query parameters, authenticate each API route, guard ownership and state transitions. Rate limit actions, checkout and status requests per session; use prepared SQL, React text rendering, restrictive CSP compatible with Stripe redirects, no unsafe HTML or eval. No secrets on client or in logs. Origin check for state-changing browser calls, webhook signature check separately.
- Use server time for billing, timestamps and period; validate Stripe account mode; fail closed when data is inconsistent. Do not serve paid scene/answer content before authorization. No raw audio, minimal analytics, short-lived attempt/request data, account deletion plan before launch. Do not delete billing records needed for reconciliation; document retention policy.
- Local DB backup before migration; migrations additive/idempotent; no destructive commands against other repositories. Dev reset only isolated demo fixture DB, explicit flag, never clear actual Stripe history.
- Provide clear loading, error, offline and empty states. Avoid double-clicks but assume malicious/concurrent requests still arrive. Persist progress after accepted moves. Startup checks content, migrations, Stripe keys (if configured), prices and port. All free opening chapters work without Stripe config; premium checkout disabled with explanation. No hidden bypass in demo mode. Use fake adapter only in isolated automated tests clearly marked; real demo uses real sandbox.
- Performance goals on local demo laptop: page usable <2s after warm start, local text/choice action <500ms excluding network and speech, original illustrations compressed, no massive JS assets. These are targets, not measured benchmarks. Capture test results with real timings if possible.

## 9. Tests and definition of done

| ID | Acceptance test |
|---|---|
| T01 | New guest can play each of the 24 free opening chapters without Stripe keys, mic or payment |
| T02 | All 72 localized chapter graphs validate; each edition has a real branch and two coherent endings; all paths cover required instruction and terminate |
| T03 | German/Spanish/Japanese/French curated variants match; semantic accents, negation and ambiguity not falsely accepted; unknown phrase gives supported path |
| T04 | Hints, translation, playback and retries do not consume or meter; typed fallback works when voice denied |
| T05 | Reload resumes correct scene, journal, and vocabulary; another session cannot read run; answer keys absent from browser payload |
| T06 | Direct request to premium scene/start before payment denied; query string `success=true` doesn't grant access |
| T07 | Real Stripe test Checkout initial charge succeeds; signed webhook activates entitlement; cancel/failed payment do not activate |
| T08 | First premium completion creates one ledger/outbox; repeat request, concurrent request, replay produce zero extra units; worker submits exact ID/value |
| T09 | Included cap and overage consent enforced atomically; no overage if disabled; demo second premium completion only after $0.99 explicit consent |
| T10 | Invalid webhook signature rejected; duplicate and out-of-order webhook reconciliation does not duplicate/extend access incorrectly |
| T11 | Worker network failure retries same identifier, status visible; ledger remains consistent, old ambiguous events flagged |
| T12 | Period rollover reauthorizes unfinished run, past_due blocks new premium; cancellation preserves earned replays; no counter reset on duplicates |
| T13 | Mobile 390px screen no horizontal overflow; keyboard flow, captions and focus; loading/empty/error states accessible |
| T15 | Catalog has six stories across three genres, Spanish six and French three editions; only validated, complete editions published; filters and locale switches work |
| T16 | Each chapter teaches declared items, contains genuine retrieval/transfer, and recap/review reflect actual attempts; no incorrect mastery from hints, options or transcript reveal |
| T17 | Locale-specific vocabulary, skill evidence and story progress isolated; shared billing allowance; edition replay/version fix never re-metered, new locale edition disclosed and authorized before charge |
| T18 | Learning accessibility: guide available for skipped stories, choice/text fallback across all editions, review after cancellation remains free, no answer leakage or payment for failed practice |
| T14 | Successful `lint`, typecheck, unit and integration tests, production build and Playwright e2e with recorded commands; separate real sandbox smoke run |

For Sunday demonstrate T01–T10 and T13 plus learning/locale checks on the actually implemented subset; first launch requires all T01–T18 and content review, not merely the stage demo. Explicitly report gaps. Do not mark failed/unrun tests passed. Definition of done: repository builds from README, all six original stories, 72 localized playable chapters, curriculum and review, no broken paths, genuine test-mode payment plus signed unlock plus accepted usage event, visible ledger, no forced paid dependency, safe defaults. Stripe invoice aggregation may lag; use actual dashboard or API evidence when available and label estimated totals honestly. Optionally test a renewal/final invoice with Stripe's supported test tools after core demo works; not required if unavailable, do not claim verified overage charge without evidence.

## 10. Official implementation references (checked for this spec)

- Stripe recurring pricing models: https://docs.stripe.com/products-prices/pricing-models
- Stripe Checkout subscriptions: https://docs.stripe.com/payments/checkout/build-subscriptions
- Billing meter setup: https://docs.stripe.com/billing/subscriptions/usage-based/meters/configure
- Record meter events, async processing, idempotency and timing: https://docs.stripe.com/billing/subscriptions/usage-based/recording-usage-api
- Subscription webhooks: https://docs.stripe.com/billing/subscriptions/webhooks
- Webhook signatures and local CLI: https://docs.stripe.com/webhooks
- Billing credits (future): https://docs.stripe.com/billing/subscriptions/usage-based/billing-credits
- Web Speech API and compatibility: https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API
- SpeechRecognition limited support: https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition

These references establish supported capabilities, not actual availability in the organizer's account or a test run. Verify SDK, sandbox and browser behavior during implementation.
