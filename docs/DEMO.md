# Local demonstration

## Judge-facing sequence (2–3 minutes)

Rehearse full gameplay and payments beforehand; a 3-minute showcase cannot honestly contain every lesson and chapter. Use two clearly identified browser sessions: a fresh learner and an operator-prepared, legitimately completed story save. Do not fabricate progress or entitlement.

- **0:00–0:20 — problem and hook:** “A beginner needs confidence to speak. In PlayTalk, a first French conversation helps bring a neighbourhood festival back.” Open the country entry and The Lantern Promise.
- **0:20–1:05 — originality and AI:** demonstrate listen → meaning → voice with Bonjour. Show a near-correct response advancing, an unrelated response staying put, then a prepared city quest and its visible upgrade. Describe the speech recognition and narration actually running; say that matching is supported practice, not an accent score.
- **1:05–2:20 — Stripe depth:** open the adventure pass in the same UI. In a separately prepared chapter session, show premium denial, hosted test Checkout, the return to Billing and verified access. Show a completed included chapter, a consented extra completion and its meter event. Replay and verify no additional usage. Prepare checkpoints for lengthy steps and identify them as such.
- **2:20–2:45 — real-world use:** explain that mistakes, hints and retries are free. Show the journal and English support. State what remains before public launch.

Capture real IDs/timestamps for the test Checkout session, paid invoice, subscription, signed webhook delivery, both completion ledger entries and matching Stripe meter events. Redact secrets, customer details and recordings. Meter aggregation is asynchronous; do not call a submitted event a settled charge. See [Stripe usage recording](https://docs.stripe.com/billing/subscriptions/usage-based/recording-usage).

The four judging criteria have no published weights in the supplied rules. [The one-page submission draft](HACKATHON.md) maps the product to each criterion. Before submission: supply a public repository URL, verify a clean install from that repository, complete the actual payment smoke run, and submit the write-up plus prototype through the organizer's portal. The video is optional under those rules.

## Default country journey

1. Run setup from README and open `http://127.0.0.1:3000/`. Create a free account with name, email and a password of at least 12 characters, or sign in. The country selector follows signup/login. Show the animated world preview and choose **Visit France**, then **Story 01: The Lantern Promise**. Show the Mystery/Adventure/Everyday filters and numbered adventures in the same interface. Only France has a free-roam city journey in this pilot.
2. A new learner sees Noé’s festival invitation. Choose visiting or settling in, then **Start Level 1**. Demonstrate listen → meaning → voice for Bonjour, Merci and S’il vous plaît. The playable map opens only after those first words. Returning accounts resume their saved France progress; use a new synthetic test account for a fresh-opening demonstration rather than deleting learning data.
3. Enter France and follow the arrivals, tram, café, blue-door and helping-Noé levels. Show the hint, English meanings, tap-to-listen card and direct voice submission. There is no transcript editor or timer penalty.
4. Open **City quests** as neighbours become available. Speak a choice, collect materials and place the upgrade. Show the owner remembering it, reload to demonstrate persistence, and return to the main story without losing its place.
5. Light the festival lanterns and review the saved phrases and constructions. Home/country controls return to the country selector. Other stories use the same block-style player and their existing chapter structure.

## More story chapters and payment demonstration

1. Choose **One Ticket to the Coast** in French through **Stories & genres**, or open `/stories?view=stories`. This is a separate three-chapter adventure; the free Lantern Promise campaign does not itself consume paid units. Choose Start narrated story. Show the contextual NPC dialogue, phrase teaching, a spoken supported answer, an earned discovery and chapter recap. Reload to demonstrate persistence. All 24 free openings work without Stripe or microphone.
2. To demonstrate payment, configure real sandbox resources as below. Starting chapter two first returns the verified-payment requirement. Billing uses hosted Checkout, then verified server state. A success query alone never grants access.
3. The verified Checkout return keeps the selected chapter. Approve **Use my included chapter · $0 extra**, then continue it. Complete chapter two: exactly one included unit appears locally. Run the worker to send it to Stripe.
4. Start chapter three only after explicitly authorizing the $0.99 extra. Complete it and show the clear completed-chapter and extra-cost summary (delivery details stay in operator records). Submitted events are not proof of a finalized invoice or collected overage.
5. Sign out, sign back in and resume the same saved adventure. Replay an earned chapter or create an alternate playthrough. There must be no extra ledger row. Phrase review remains free after cancellation. Show French draft selection only as a language preview, not a certified course.

If no keys or internet are available, demonstrate free gameplay and show automated-test results as tests. State that actual payment/unlock/meter evidence is missing. Do not pretend a mocked SDK response is an actual transaction.

## Real Stripe sandbox setup (operator action)

The Stripe CLI is not installed by this project. Install it using [Stripe's CLI instructions](https://docs.stripe.com/stripe-cli) and sign in to the organizer-approved sandbox. Put the existing test secret key in the ignored `.env.local` as `STRIPE_SECRET_KEY`; never send it in chat. Run:

```sh
npm run stripe:setup
```

This refuses live keys, creates or reuses the raw sum meter and the two monthly test prices below, validates the contract, then saves only their IDs/event name to `.env.local`. It preserves other settings. Reused mismatched prices fail validation; no automatic deletion or price changes occur. A failed network attempt can leave newly created sandbox resources; rerun to reuse them.

The contract is two USD recurring monthly prices: flat $7.99 and metered graduated tiers (first 1 unit at $0, remaining units at $0.99, no tier flat amounts). Both belong to the same subscription. Checkout requests the card filter; the smoke run used Stripe's dummy card. Eligible Stripe-managed wallet/Link options may also appear and were not tested. The meter event is `playtalk_premium_chapter_completed`, customer key `stripe_customer_id`, value key `value`. Next run:

```sh
stripe listen --events checkout.session.completed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.paid,invoice.payment_failed,invoice.payment_action_required,charge.refunded,charge.dispute.created,charge.dispute.closed,refund.created,refund.updated,refund.failed --forward-to 127.0.0.1:3000/api/stripe/webhook
```

Put the listener’s signing secret in `.env.local`, restart the app, run `npm run stripe:check`, then `npm run worker` in another terminal. If using `localhost` instead of `127.0.0.1`, change APP_URL and browser URL together; the Origin check is exact.

For the current `localhost:3001` rehearsal, forward to `http://localhost:3001/api/stripe/webhook`, set `APP_URL=http://localhost:3001`, and point the app and worker at the same rehearsal `DATABASE_PATH`. Keep the listener and worker running through the payment demonstration. Enable a test Customer Portal configuration in Stripe before demonstrating subscription management; the setup command does not alter account-wide portal settings.

The 12 December rehearsal installed the checksum-verified official Stripe CLI 1.56.3 locally at `data/tools/stripe/stripe` (ignored by Git). Use that path in place of `stripe` on this laptop. Current CLI versions require an explicit event filter when forwarding. Keys stay in `.env.local`; when launching the CLI programmatically, pass the test key through `STRIPE_API_KEY` in the child environment, never a command-line argument or shared log. The account name is now PlayTalk. Stripe requires an account/business name before hosted Checkout can open.

Checkout expires one hour after a fresh attempt; an uncreated attempt with less than 31 minutes remaining is refreshed before retry. Existing open sessions are reused. Currency conversion is disabled for new sessions so hosted prices stay consistent with the fixed USD demo allowance and spending cap.

After the credentialed smoke run, the active listener forwards to `localhost:3001` and its worker uses `data/fresh-lantern-20261211.sqlite`. The separate proof app at `127.0.0.1:3002` retains the completed payment story and meter evidence in `data/stripe-smoke-20261212.sqlite`. Do not point a worker at the other app's database. To run another payment demonstration on port 3002, move the listener and worker together to that port/database first. Detached processes are local rehearsal helpers, not an installed launch service; after reboot, restart the app, listener and worker.

This existing implementation uses **Stripe Billing Meters**. Current [Stripe guidance recommends Metronome for most new usage-based integrations](https://docs.stripe.com/billing/subscriptions/usage-based/recording-usage). Do not label this a Metronome integration; assess that migration separately rather than replacing the working billing engine immediately before the showcase.

Use test card 4242 4242 4242 4242 in hosted sandbox Checkout. Verify the actual invoice/customer/subscription in the sandbox dashboard. Use Customer Portal if configured; otherwise cancel through the sandbox dashboard. Record sanitized event IDs/timestamps and actual meter delivery evidence in TEST_RESULTS.md. Renewal, collected overage, failed-payment recovery and portal behavior now have sandbox evidence in the lifecycle follow-up below. Never use live keys or real card data.

For a fresh rehearsal, use a separate new database path and synthetic account. Keep the previous DB/Stripe history intact. Free interaction is independent of Stripe configuration.

## Repeat the isolated payment lifecycle checks

Build first. The dedicated test app uses `http://127.0.0.1:3003`, with `APP_URL` matching that origin and `DATABASE_PATH=./data/qa/account-journey-20261213/billing.sqlite`. Its worker must use that same database. Forward the signed Stripe listener to this app's `/api/stripe/webhook` with these event types:

```text
checkout.session.completed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.paid,invoice.payment_failed,invoice.payment_action_required,charge.refunded,charge.dispute.created,charge.dispute.closed,refund.created,refund.updated,refund.failed
```

With those isolated services running:

```sh
STRIPE_TEST_DIR=data/qa/account-journey-20261213 npm run stripe:test -- --run
```

The script creates each synthetic account through `/api/auth/signup` and asserts that it exists in the isolated database before issuing payment operations. It uses fresh synthetic customers, test payment-method fixtures, idempotency keys and Stripe test clocks. Paid status is established by the real webhook worker; the suite does not write entitlement fixtures. Game completions use the real owned HTTP API. Test-clock cases verify future billing reconciliation; they do not change the deployed application's wall clock. The scheduled automatic invoice-finalization time is read from Stripe before advancing through any grace period. See [Stripe test clocks](https://docs.stripe.com/billing/testing/test-clocks/api-advanced-usage) and [test payment/refund fixtures](https://docs.stripe.com/testing?testing-method=payment-methods).

Reports retain IDs and assertions under the ignored test directory. Previous reports are archived by run ID. Delayed refunds can take several minutes; the suite allows 15 minutes for their actual provider outcome. If interrupted specifically during the delayed-failure refund, run `npm run stripe:test -- --run --resume-refund`: it observes the same existing refund, verifies worker recovery, and preserves the earlier timeout. It creates no second charge or refund. Retain reports and test objects for review; do not reset a learner database to rerun the suite.

The browser-specific proof in `ui-proof.json` covers hosted decline/correction, a successful full refund, a canceled first test plan, interrupted 3D Secure with unpaid Checkout, and a successfully authenticated second plan. These UI operations affect a fresh synthetic test customer; the owner's original demonstration subscription is explicitly checked as active and unmodified.

After verification, the retained proof app on port 3003 remains available for inspection, but the listener and worker return to the main port 3001/database. Move both services back to the isolated setup before rerunning the lifecycle suite or creating further payment activity there. `final-health.json` records the final service targets, queue status and preserved-save checks.

## Repeat payment fault and concurrency checks

`npm test` includes separate-process SQLite races, atomic rollback, stale-worker ownership, webhook storms and payment-evidence validation. To add actual sandbox provider evidence, run `npm run stripe:test:races -- --run`. This command reads `.env.local`, requires the configured test prices/meter and creates its own private database under `data/qa/fintech-hardening-20261212`. It calls the billing engine directly and needs no separate app/listener/worker. Eight real processes contend for one Checkout. A separate provider session deliberately loses its local receipt near expiry; recovery must find that session. Two externally created open sessions must prevent a third. A synthetic, unbilled usage event is redelivered with its original identifier; Stripe must aggregate one unit. The command verifies zero subscriptions and expires its unpaid sessions. Generated per-run reports retain IDs, not keys or Checkout URLs. This is fault injection against actual Stripe, separate from the real paid lifecycle/hosted-UI evidence above.
