# PlayTalk

A local, single-player language adventure built with Next.js, React, TypeScript and SQLite. Choose a country, browse numbered stories by genre, and learn through speaking and consequential choices. The unified interface includes the France city adventure and six three-chapter stories across German, Spanish, Japanese and French. All chapter players now use animated block-style settings and characters; France additionally has the explorable neighbourhood and construction quests.

**Implemented:** the France city adventure with six levels, three city projects and two plot choices, plus six three-chapter story concepts across three genres; 24 draft language editions; 72 structurally tested chapter sequences (24 free openings, 48 premium), teaching, seven meaningful actions/path, three recap tasks/chapter, phrase review, settings and billing screens. Actual Stripe test Checkout, collected metered renewal, failed-payment recovery, refunds, disputes, cancellation, authenticated resubscription and durable webhook recovery were verified on 12 December; see [demo scope](docs/monetization-decisions.md). **Not a reviewed launch:** fluent-language review, broad beginner validation and production operations are pending. There is no paid-content bypass when keys are absent.

## Run locally

Open **http://127.0.0.1:3000** for the updated country-first entry. Choose **Visit France** to open **http://127.0.0.1:3000/france**; returning players resume their saved journey. Choose a country and **Stories & genres**, then pick an adventure. The French hub features **Story 01: The Lantern Promise**, followed by the six three-chapter stories. Mystery, Adventure and Everyday life & comedy filters are available. Other countries have six story adventures; France is the current explorable city campaign. *The Lantern Promise* is one complete first-evening adventure: an explorable isometric block world, four locations, recurring characters, six sequential levels (three first words followed by seven story speaking goals), NVIDIA Magpie narration/dialogue, English hints and a saved journal. Three optional neighbour quests let you choose an upgrade through French dialogue, collect materials and place it in the city. Your choices and the order you help people persist, and characters remember your help. The map opens after Level 1. See [pilot scope and controls](docs/FRANCE_PILOT.md). Chapter selection, phrase review, settings and saved stories stay inside the same updated interface. The retired landing and onboarding screens are removed; old `view=home`, `view=onboard` and unknown view links resolve to the current story selector. Saved play IDs continue to open the current block-style player.

Requires Node **24.7+** (uses built-in `node:sqlite`, experimental in the tested runtime), npm and a desktop browser. No paid API, account or hosting is required for free gameplay.

```sh
npm ci
cp .env.example .env.local
npm run db:migrate
npm run content:validate
npm run dev
```

Open http://127.0.0.1:3000 and start as a guest—no signup page. Choose France and your goal, try the free scout, then unlock a one-time Mission through hosted Stripe sandbox Checkout. Complete existing guided lessons before the deadline to earn eligible internal wallet credit. The example enables labeled local draft previews with `DEMO_CONTENT=true`; set false to hide unreviewed editions. Do not overwrite an existing `.env.local` when upgrading. Accounts, progress and payment identity persist in `data/playtalk.sqlite` unless DATABASE_PATH is set. Guest progress is linked to this browser cookie; clearing cookies loses guest access. Existing registered accounts remain compatible.

Production-mode local run: `npm run build`, then `npm start`. This is a build mode, not a claim of production readiness.

### Fresh voice-practice session

The current clean rehearsal is open at **http://localhost:3001/france**, before **Start Level 1**. It uses a separate local database and origin, so the saves at `127.0.0.1:3000` stay intact. Start Level 1, listen, choose the meaning, then use **Speak my reply**. The browser asks for microphone access on first use. All France story levels and three city projects can be completed in this session.

To run that rehearsal after building:

```sh
APP_URL=http://localhost:3001 DATABASE_PATH=./data/fresh-lantern-20261211.sqlite ./node_modules/.bin/next start --hostname localhost --port 3001
```

Use a new database filename for a later completely fresh rehearsal; do not delete a learner’s existing save. This is the same application and audio setup, not a separate product.

## Speech and help

The default France journey starts with listen → meaning → speak lessons, then opens the block-style neighbourhood. Character bubbles and bilingual subtitles accompany narration. Tap a reply to hear it; use **Speak my reply** then **Stop & send my voice** to answer directly. **Give me a hint**, English meanings and an explicit no-microphone continuation remain available. Main-story levels and optional city projects share these controls. See [the complete entry and learning flow](docs/FRANCE_PILOT.md#from-opening-the-app-to-playing).

### More story chapters

The six multi-chapter adventures use the same visual system with block-world scenes, speaking characters, bilingual captions and direct voice submission. Choose **Narrate this scene** for plot narration followed by target-language character speech, with sentence captions in a bubble above the active speaker. Tap a bilingual card to hear it, then practice with the microphone; tapping does not advance the story. **Continue without microphone** is an accessible fallback.

Each story has a three-act character journey with a visible plot beat, current mission, earned discoveries and a chapter payoff/cliffhanger. Choose **Start narrated story** once to hear each new scene automatically, followed by contextual character dialogue. Your spoken responses unlock story progress; earlier route choices appear in the next act. Chapter one guides you; later phrase preparation is optional while bilingual cards and free help stay available. Unmatched responses keep your draft and selected practice card. See [the immersive learning flow](docs/IMMERSIVE_STORIES.md).

Use **Get a hint**, **Translate to English**, or **Show a model answer** during play. English meanings are authored for all lesson phrases. Automatic playback prefers the generated premium/enhanced voice pack; **Voice & playback** also lets you preview/save an installed browser voice and choose normal/slower playback. The configured local demo records explicitly, uses local Parakeet for German, Whisper for French/Spanish/Japanese, and sends the voice answer directly after Stop, without showing raw recognized text. Native paraphrases and close beginner speech are accepted within the lesson. Select a reply for guided speaking: the spoken phrase must still resemble the intended reply and preserve its meaning. Unrelated speech, filler and polite words alone do not pass; close supported attempts receive explicit feedback and recognition evidence; wrong numbers, negation and other protected contrasts remain distinct. No cloud speech key is required. Refresh an existing tab after updates. See [speech behavior](docs/SPEECH_AND_HELP.md), [local setup](docs/LOCAL_SPEECH.md), [free provider options](docs/FREE_SPEECH_OPTIONS.md) and [device evidence](docs/VOICE_DEVICE_CHECK.md).

See [beginner journey research and NVIDIA trial](docs/BEGINNER_JOURNEY_RESEARCH.md) for references, measured limitations and what was tried hands-on.

## Verify

```sh
npm run lint
npm run typecheck
npm run test
npm run content:validate
npm run build
npm run test:e2e
```

Browser tests use installed Google Chrome, loopback port 41793 and an isolated `test-results/e2e.sqlite`. For another platform without Chrome, install Chrome or change the Playwright channel to an installed Chromium. Screenshots/traces are in `test-results/`. Unit billing tests mock Stripe only inside Vitest; no real charges occur. See [demo scope](docs/monetization-decisions.md).

`npm run stripe:setup` creates or reuses test prices/meter and saves their validated IDs locally; it requires an existing Stripe test secret key. `npm run stripe:check` validates configured sandbox prices/meter; `npm run worker` delivers durable usage events. The signed webhook listener requires separate configuration; see [demo and Stripe instructions](docs/DEMO.md). `npm run db:prune` removes expired sessions and seven-day request snapshots while preserving learning/billing records.

`npm run worker` also recovers queued webhook jobs automatically. `npm run stripe:test -- --run` exercises 36 real sandbox lifecycle cases against the isolated test setup in DEMO.md; it creates fresh synthetic customers and never changes the original demonstration subscription. A delayed refund can be continued with `--run --resume-refund` without creating another payment or refund.

`npm run stripe:test:races -- --run` independently tests real concurrent Checkout processes, lost-response recovery and idempotent usage redelivery with fresh synthetic customers. It uses a new isolated database, creates no subscription/payment, and expires its unpaid Checkouts afterward. Unit tests also race eight separate processes through paid completion and schema migration; see the financial-failure matrix in TEST_RESULTS.md.

[Showcase submission draft](docs/HACKATHON.md) maps the prototype to originality, Stripe depth, a working demo and real-world applicability. The selected track is Usage-Based. Actual sandbox payment evidence is recorded; public repository publication remains pending.

## Scope and source documents

[Release gates and implementation decisions](docs/RELEASE_GATES.md) define the December 13 demo, complete reviewed catalog and production launch separately. The supported card-payment lifecycle now has actual sandbox evidence, including renewal and collected overage. Live settlement, bank/wallet payment flows and production operations remain outside this verification. [Executable API contract](docs/API.md) describes current requests. [Security and data retention](docs/SECURITY.md) explains account/session identity, deletion requests and remaining production work.

- [PRD](01_PRD.md): product, screens and proposed commercial offer.
- [TRD](02_TRD.md): target architecture, trust boundaries and acceptance criteria.
- [Build prompt](03_BUILD_PROMPT.md): implementation instructions aligned with release gates.
- [Build flow](04_BUILD_FLOW.md): reference story and showcase sequence.
- [Curriculum](05_LEARNING_CURRICULUM.md): instructional design and evidence.
- [Catalog](06_STORY_CATALOG.md): full story/locale authoring targets.
- [Animated experience](07_ANIMATED_EXPERIENCE.md): current four-language scope, motion, narration and speech-first flow.

The numbered files describe the complete target. RELEASE_GATES.md records deliberate compact-engine choices and remaining gaps. No completed coding task substitutes for linguistic sign-off, learner validation, actual payment evidence or production readiness.

## Payments — hackathon Mission pilot

Guest → choose goal → free scout → Mission offer → hosted Stripe test Checkout → verified enrollment → lessons → internal completion credit. France Arrival Sprint and DELF A1 Starter Sprint each cost EUR19 once for21days. The six France travel checkpoints earn EUR5 towards another Mission. A1 is starter practice, not an official certificate. Existing subscriptions and paid AI-reply credits are preserved; new monthly purchases and direct credit sales are closed.

Set `MISSIONS_PRICING_ENABLED=true`, `MISSION_DEMO_MODE=true`, `DEMO_CONTENT=true`, `STRIPE_SECRET_KEY` (test only), `STRIPE_WEBHOOK_SECRET`, and `APP_URL`. `npm run db:migrate`, `npm run build`, `npm start`, and `npm run worker`. Forward signed events with `stripe listen --forward-to localhost:3000/api/stripe/webhook`. Test cards:4242424242424242 succeeds;4000000000009995 declines;4000000000003220 requests3DS. Use future expiry and any3digit CVC. No access is granted from the return URL alone.

Mission pricing defaults off in production; the sandbox build requires explicit enablement. Stripe Tax currently lacks the merchant head-office address, and confirmation-email delivery is not configured. Demo mode disables tax calculation and stores owned confirmations locally. Configure Stripe Tax, reviewed terms and transactional email before real launch; live keys are currently refused. Enable relevant dynamic methods in Stripe Dashboard (Cards, wallets, Link, SEPA, Klarna, PayPal; Bizum/UPI depend on account eligibility). Do not invent merchant details.

The unchecked immediate-access waiver is stored exactly with its version. Without it, access starts14days after payment and the wallet/receipts page offers withdrawal during that window. Completion credit cannot be sold, transferred or cashed out and expires after12months. Sponsors, organizations, guarantees and unmatched seed curricula are deferred. Deployment: [persistent hosting and live demo](docs/DEPLOYMENT.md).

Current Mission pilot results and boundaries: [verification record](docs/MISSION_PILOT_QA.md).
