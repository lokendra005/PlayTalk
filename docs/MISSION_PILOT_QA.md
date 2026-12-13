> Historical first-pilot record, superseded by [Stripe-first hackathon fixes](hackathon-fixes.md). Current access is permanent, rewards are Stripe promotions and AI uses daily fair-use limits.

# Mission pilot verification — 13 December 2026

## Working demo

Guest entry → choose a practical goal → free scout → one-time Mission → hosted Stripe sandbox Checkout → verified enrollment → existing lessons → completion credit → apply credit to the next Mission. No signup screen, no new monthly subscription, no sale of wallet credit. Existing paid records and saved learning remain intact.

France Arrival Sprint wraps six existing travel checkpoints. DELF A1 Starter Sprint wraps eight existing starter/practice tasks. Both are EUR19,21days. France completion earns EUR5 internal credit once; no official certificate or pass guarantee is offered.

## Executed checks

- `npm run build`: passed on the final source.
- `npm run lint`: passed.
- `npm run test`:293 passed across20 files. Includes payment ownership, delayed/unpaid payment, exact amount checks, duplicate fulfillment,21day duration,14day delayed access, withdrawal/refund retry identity, completion deadline, reward idempotency, wallet reservations, wallet-only access, legacy access and AI practice without spending saved reply credits.
- `npm run test:e2e`:116 passed,17 device checks skipped, one outdated pricing assertion failed. Corrected that expectation and reran `npx playwright test tests/e2e/goals.spec.ts --grep 'pricing is deferred'`:1 passed. Combined117 passing browser checks; no remaining known failure in that suite.
- Hosted Stripe test payment:EUR19 completed, active21day France enrollment confirmed in the UI.
- Existing lesson completion: random speech transcripts rejected; approximate beginner transcripts accepted; retry saved once. Reading task rejected the wrong choice and accepted the correct one. All six checkpoints completed.
- Completion issued EUR5 once despite repeated completion/retry. Actual follow-on Checkout showed EUR19 list price, EUR5 coupon and EUR14 due. Cancelling this unpaid Checkout released the reservation and preserved EUR5.
- Public HTTPS entry, guest cookie, goal save, free scout, speech status, Mission page and receipts checked. Checkout retry reused the owned session; cancellation produced a processed signed webhook. HTTPS cookie is HttpOnly, SameSite=Lax and Secure.
- Original retained sandbox subscription remains active; its renewal was not cancelled. Main local listener restored, public demo uses a separate webhook and database.

## Honest boundaries

The matching checks use supplied speech transcripts. This run does not establish recognition accuracy for a new human beginner accent;17 real-device/recognizer checks were skipped. Browser tests exercise capture, direct submission, rejection/retry, narration, subtitles and actor playback through controlled inputs.

Tax calculation, transactional email and reviewed consumer terms are not configured. Explicit sandbox mode uses test keys only, labels this limitation and stores owned receipts rather than claiming to deliver email. Live keys are rejected. Sponsors, gifts, organizations, extensions, official certificates and guarantees are outside this timeboxed demo. Unmatched curricula are not offered.

Guest identity depends on a30day browser session. Clearing cookies or expiry loses guest access; account recovery is required before selling long-lived access or wallet credit to real customers. Public demo requires this Mac, its model services and ngrok to stay running; see [deployment instructions](DEPLOYMENT.md) for persistent hosting. Local databases, model weights, generated recordings and private payment evidence are excluded from the public repository.
