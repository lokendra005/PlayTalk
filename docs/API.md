# Executable local API (v0.1)

Authenticated routes use cookie ownership and no-store JSON responses. Mutations require exact APP_URL Origin and application/json, except the bounded audio transcription endpoint below. Responses are `{ok:true,data}` or `{ok:false,error:{code,message,retryable?}}`. Invalid/unknown fields are rejected. Text answers are bounded to 500 characters; request bodies to 8 KiB. The raw signed webhook has a separate 1 MiB bound.

This is the current compact implementation; the numbered TRD’s longer route tree describes the full-product target. Do not assume an unlisted endpoint exists.

## Session and settings

- `GET /api/auth/me` returns the signed-in `{id,name,email}`, or null. The app gates its country, level and story screens on this identity.
- `POST /api/auth/signup`: `{name,email,password}` creates an account and rotates its session cookie. Names are 1–40 characters, normalized emails at most 254, passwords 12–128. A valid existing guest save is attached to the new account without changing its game or Stripe identity. Concurrent duplicate email creation returns ACCOUNT_EXISTS.
- `POST /api/auth/login`: `{email,password}` signs back into the same server-side user with a fresh cookie. Invalid credentials return the same generic CREDENTIALS error; login never merges another guest's data.
- `POST /api/auth/logout` with `{}` revokes the current token and expires the cookie. The UI clears the pending chapter pointer and returns to the front door.
- Credential mutations require the normal exact Origin/JSON checks and 8 KiB bounds. Each email has an eight-attempt/minute limit per credential action; a process-wide cap also applies. Email verification, email recovery and federated login are not implemented.
- `POST /api/session` with `{}` remains a compatibility endpoint for legacy saves and isolated tests, creating an opaque guest cookie if absent. GET returns the current owner, locale and saved preferences. Existing-session POST resumes; use settings to change preferences. New UI sessions use signup/login first. Guest sessions cannot open Checkout or Customer Portal.
- `POST /api/settings`: optional `name` (max 40), `locale` (`es-ES`/`fr-FR`/`de-DE`/`ja-JP`), `prefs` (`audio`, `slow`, `largeText`, `comfort: new|basics`, optional `voiceEs`/`voiceFr`/`voiceDe`/`voiceJa` voice URIs). Does not reset any progress or charge for language switching.
- `POST /api/deletion-request` with `{}` records a local operator-reviewed request. Does not cancel billing or immediately erase records.
- `GET /api/stories` returns the labeled draft preview library only with DEMO_CONTENT=true; otherwise no unreviewed editions. The client filters genre/language. Active chapters include the owned `active` play ID and `activeStoryRun` so resuming preserves an alternate journey. No answer banks are returned.

## Gameplay

`POST /api/play/start`:

```json
{ "edition": "suitcase:c1:es-ES", "requestId": "a-new-UUID" }
```

Optional `storyRun` identifies an owned alternate playthrough. `restart:true` starts a separate chapter-one playthrough. `confirm:true` authorizes an included unit; `acceptExtra:true` explicitly authorizes a $0.99 extra if needed. Both are checked against the fixed sandbox plan and current paid period; neither creates entitlement. `PRICE_CONFIRM_REQUIRED`, `PAYMENT_REQUIRED`, `SPEND_CAP`, `ACTIVE_PREMIUM` and `REAUTHORIZE` fail closed. A new authorization attempt needs a new request ID after the user consents.

- `GET /api/play/:playId`: current owned public scene, version, guide or recap; active premium rechecks authorization. The URL/query cannot unlock content.
- `POST /api/play/:playId/action`: `{requestId,expectedVersion,kind,text?,choiceId?}`. Kinds: continue (guide), text/speech (response), choice (visible supported response or route). Route IDs are `0`/`1`; model choice is `model`, for the displayed model, and `foil0`/`foil1` for displayed distractors. Only displayed IDs are accepted. Text/speech requires nonempty text. Each action advances at most the server-selected current node.
- `POST /api/play/:playId/hint`: `{requestId,expectedVersion,kind?}` records support before returning it. `kind` is `hint` (English phrase-structure hint), `translation` (authored English meaning), or `model` (full supported response). Omitted kind preserves legacy model reveal. Hint/translation alone do not expose the target-language model or authorize a hidden choice. No separate client assistance flag is trusted.
- `POST /api/play/:playId/abandon`: `{requestId,expectedVersion}` stops the run and releases its reservation.

Bilingual cards are pronunciation previews in the UI; previewing does not call action. Branch speech/text is matched against the current translated route labels. Speech actions alone allow bounded beginner matching against models/approved variants with competing-choice and meaning guards; text and independent review remain unchanged. The UI sends a complete voice result automatically after Stop/capture completion; the transcription endpoint itself still creates no gameplay attempt. Any chapter answer with visible cards is supported practice, even if the input is speech.

On network loss repeat the **same request ID and exact original payload**. A different payload with the same ID is a conflict. Expected-version conflicts require reloading the owned run. The next accepted response always uses the newly returned version. Requests are owner-scoped and transactional. Scene DTOs omit hidden next edges, full accepted-answer banks and future paid scenes. The episode DTO includes the current question/mission and only discoveries earned by current progress or completed prior acts; payoff/cliffhanger are null until chapter completion. The obsolete routeScene field is no longer returned; current narration describes route consequences.

The player handles `BILLING_SYNC` with one authoritative billing refresh and retries the identical request. `BILLING_BUSY` retries at 0.5, 1 and 2 seconds with the same payload/ID. Exhaustion remains visible. Expired premium reservations lead to a fresh, clearly priced approval; resuming never silently authorizes an extra.

## France world pilot

These routes require an owned session and `DEMO_CONTENT=true`. They do not change catalog/paid story runs or billing.

- `GET /api/france`: owned current evening, or `null` before starting. Returns run `id`, `step`, `version`, journey `goal`, discovery IDs, support/misses, `basics` (0–3), `entered`, `practisedBasics`, `practisedSteps`, `projects`, `projectOrder`, `activeProject`, `storyChoices`, completion and attempt outcome counts.
- `POST /api/france/start`: `{requestId,goal:"visit"|"live",restart?}`. Resumes the current evening. `restart:true` creates a fresh run only after completion; active runs cannot be overwritten.
- `POST /api/france/action`: `{requestId,runId,expectedVersion,kind,text?,choiceId?,discoveryId?,projectId?,decisionId?}`. Kinds: `speech`, `text`, `choice`, `hint`, `model`, `translation`, `discover`, `enter`, `project`, `collect`, `build`, `decision`. Before the world opens, answer actions target the current introductory word; `enter` requires all three. Discoveries require an entered world. The seven story `step` indices are unchanged. Reply IDs: `model`, `foil-1`, `foil-2`. Discovery IDs: `postcard`, `sign`, `menu`, `table`. Unknown IDs fail; speech/text requires a nonempty bounded response.

`decision` requires an entered world, no active project, and the matching main-story step. Decision `first-lead` at step 2 accepts `follow` or `welcome`; `homecoming` at step 6 accepts `guide` or `garden`. It saves `storyChoices` once and opens the authored project when chosen. No speaking attempt, billing unit or main-step advance is created. Existing version/UUID/idempotency checks apply; unknown, repeated or out-of-context decisions fail. These choices remain optional to older clients continuing core speech.

City project IDs are `welcome`, `terrace`, `garden`. `project` with an ID selects/resumes it; without an ID returns to the main story. Projects unlock at entered story steps 0, 2 and 6. The garden follows Jeanne’s invitation. Previously started older projects remain resumable. While a project is active, speech/text/choice/hint/model/translation target its dialogue. Choice IDs are `blue`/`green`, `table`/`flowers`, or `lamp`/`bench`. A valid answer sets stage 1; `collect` requires stage 1 and sets stage 2; `build` requires stage 2 and sets stage 3, recording its choice/order once. City actions do not advance main-story steps. Project actions remain available after the main ending; replay resets them. Old saves normalize missing city state to empty without creating practice evidence.

Actions reuse transactional idempotency and require both run UUID and expected version. Retry the exact original request UUID/payload after a dropped response. `STALE_RUN`/`STALE_VERSION` requires authoritative reload; completed lesson submissions return `FINISHED`. Hints/discoveries change the version without advancing the quest. Outcomes `speech_matched`, `guided`, `recognition`, `written` and `unmatched` stay distinct. Response `result`/`feedback` are transient, not stored transcripts. `practisedSteps` lists current story task IDs with successful attempts; journal phrases use this evidence rather than inferring practice from the step index. Older suitcase attempts are retained without being re-labelled as festival map/invitation practice. See [pilot scope](FRANCE_PILOT.md).

## Speech

- GET /api/speech/status is public and returns local provider availability without model/binary paths. It does not create a session.
- POST /api/speech/transcribe?locale=fr-FR requires an owned session and exact Origin. Send raw audio/webm, audio/mp4, audio/ogg, audio/wav or audio/x-wav (codec parameters permitted), bounded to 2 MiB. Locale must be de-DE, es-ES, ja-JP or fr-FR. Success data is `{text,provider:"Local Whisper"}`. It creates no attempt, progress or billing record; the UI automatically submits the internal finalized result in a separate versioned gameplay action, without showing a transcript.
- Errors include LANGUAGE, AUDIO_TYPE (415), AUDIO_LIMIT (413), NO_SPEECH (422), SPEECH_BUSY (429), SPEECH_UNAVAILABLE and TRANSCRIPTION (503). Converted mono PCM must pass the near-silence signal check before inference. Temporary audio/text is deleted after processing; cancellation aborts child processes. See [privacy and setup](LOCAL_SPEECH.md).

## Learning

- `GET /api/learning?locale=es-ES`: encountered items, review due dates/stages, server time and distinct-task evidence summaries. Each language is separate.
- `POST /api/review/start`: `{requestId,taskId}` creates an owned challenge only for an encountered item, returns review ID/prompt. Task IDs can include a route suffix; never synthesize an unearned task ID to access future answers.
- `POST /api/review/hint`: `{reviewId}` reveals its model with its English meaning and records assistance.
- `POST /api/vocabulary/review`: `{requestId,reviewId,answer? ,choiceId?}`. Choice IDs are correct/distractor for offered recognition recap tasks; selections never count as independent recall. Submitted result closes the challenge; same-request retries reuse the stored result. Due independent text recall advances 1/3/7/14 days, capped at 14; assistance, recognition and unmatched answers return to one day without stage advancement. Immediate recap does not claim delayed retention. Repeated identical tasks cannot inflate distinct-skill counts.

## Sandbox billing

- `POST /api/billing/checkout` with `{}`: hosted USD subscription Checkout URL, after config readback and subscription-duplication checks. A per-user lease, fenced local commits and stable idempotency key protect retries. Recovers a remote open Checkout even when its local response/ID was lost; ambiguous multiple or foreign open sessions require review. Expired sessions and completed sessions tied to verified canceled subscriptions can create a fresh attempt.

Checkout and Portal require a registered account. Its email prefills the Stripe customer; passwords are never sent to Stripe. Customer creation keeps immutable idempotency parameters, with email applied separately. The saved chapter pointer survives hosted Checkout. A pending return triggers bounded status verification; the query itself grants nothing. Included and $0.99-extra chapter approvals are distinct, bound to the selected chapter and current quote. An included approval cannot silently authorize an extra when usage changes. Billing hides stale prices while refreshing. Operator event IDs and delivery internals are not shown in the learner UI.
- `GET /api/billing/status`: reconciles with configured Stripe state when a customer exists; returns fixed demo plan, paid coverage, local usage and outbox states. Redirect parameters are ignored. When Stripe is absent, reports disabled checkout and preserves free access.
- `POST /api/billing/portal` with `{}`: owned hosted Customer Portal URL if the sandbox is configured for it.
- `POST /api/stripe/webhook`: raw signed Stripe event, no cookie/Origin requirement. Invalid signatures and live events are refused. A valid test event is durably saved with its customer/charge reference and acknowledged `{received:true,queued:true}` before remote reconciliation. Completed duplicates acknowledge `{duplicate:true}`. The worker reconciles current Stripe state rather than trusting the event's historical status.

`npm run worker` drains both webhook jobs and meter outbox rows from the same DB. Webhook jobs use token-protected leases, bounded retry delays and crash recovery; 16 unsuccessful attempts flag `needs_review`. Old pending v1 receipts are backfilled and their payload references recovered through Stripe's authenticated Events API. Raw event payloads are not retained. Meter delivery keeps stable identifiers and its existing review window.

Schema v3 also gives meter outbox claims ownership tokens. A late worker cannot clear a replacement lease, reset a submitted result or mark a replacement's pending delivery as submitted. Claims increment before the remote call, including interrupted attempts; eight claims or a 23-hour-old event require review. Invoice allocations must be positive safe integer USD amounts, linked to the same invoice/customer and sufficient captured test charges; duplicate charge references count once. Partial goodwill-refund policy remains unchanged. This is a single SQLite-hosted billing engine with five-minute entitlement freshness, not a distributed money ledger.

Entitlement requires the exact subscription prices, current paid base-invoice coverage and a successful test charge. Partial goodwill refunds retain access. A full pending refund blocks new premium use as `refund_pending`; a successful full refund records `refunded`; failed refunds restore paid coverage after reconciliation. An open/lost dispute blocks access; a won dispute can restore it. Ambiguous duplicate subscriptions or oversized billing histories invalidate cached access as `billing_review`. Earned replay/review remains free. Refund/cancellation money operations are operator actions in Stripe, never guest-callable app endpoints.

There is no public grant-entitlement, fake-checkout or meter-event endpoint. Unit/browser fixtures remain isolated; `npm run stripe:test -- --run` exercises actual test resources on a separate local database.
