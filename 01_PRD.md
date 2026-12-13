# PlayTalk — Product Requirements Document (PRD)

**Version:** 2.0 | **Status:** Proposed implementation baseline | **Event:** Make it Count Bengaluru, 13 December 2026 | **Track:** Usage-Based

**Version 2.2 scope contract (applies to all documents):** Six original stories, three chapters each, in German (de-DE), Spanish (es-ES), Japanese (ja-JP) and French (fr-FR): 24 language editions, 72 localized chapters, 24 free openings and 48 premium chapters. English narration/support; target-language character speech and bilingual answer cards; tap-to-pronounce, explicit speech submission, accessible fallback, animated people and story-specific painted settings. Demo, reviewed full catalog and production remain separate gates. All authored language is draft until fluent review. `07_ANIMATED_EXPERIENCE.md` supersedes older two-language/reference-only examples below and documents the current executable experience. Visible answer cards count as supported practice; independent review is separate.

## 1. Product definition

**One-liner:** Learn a language by living through a story in it.

PlayTalk is a single-player, mobile-first interactive story game. Instead of memorizing vocabulary in isolation, the learner becomes the protagonist of an episodic adventure, talks to characters, understands clues and makes choices in the target language. Their answers and decisions affect the way the story unfolds. The reward is curiosity, discovery and measurable practice rather than a streak alone.

**Beachhead:** English-speaking adults (18+) learning beginner Spanish or French, including casual language learners, travelers and narrative game fans outside India. Spanish is the primary catalog language; French is a mandatory smaller launch catalog, not just a future filter. The commercial target is international individuals; the event is a test-mode demonstration, not a live launch. No customer research or revenue validation for this exact product has yet been performed.

**Problem:** Beginners often know isolated words but freeze when they need to respond in context. Many learning tools offer lessons, conversational bots or game-like rewards. PlayTalk's proposed wedge is authored, episodic stories across distinct genres with genuine choices, language-dependent clue discovery, forgiving feedback and transparent chapter-based pricing. Story-based competitors exist; we must validate that the narrative and learning design create a better experience rather than assume novelty.

## 2. Product principles and success criteria

1. Story and learning together: each required interaction must advance a plot objective and a communicative skill. Teach before testing, recycle language in new contexts, and let users take a guided route without penalty. Avoid disconnected quizzes and arbitrary score gates.
2. Single-player by design: no dependence on other players, synchronous voice rooms, matchmaking or moderators.
3. Accessible and forgiving: speaking is encouraged but never mandatory; typing and choices are equivalent paths; mistakes never cost money.
4. Honest learning feedback: recognize communicative intent in the supported phrase set; never claim to measure accent, fluency or CEFR proficiency from a few responses.
5. Transparent monetization: charge for first completion of premium chapters under an authorized plan, not failed attempts, speech minutes, hints or replays. Always disclose the cost of the next chapter before play.
6. Zero incremental purchase budget for the demonstration: local app, open-source tooling, original assets, curated story content, browser speech, Stripe sandbox. No paid hosting, voice APIs, model APIs or app-store fees required. Internet is needed for Stripe and possibly speech recognition.

### Goals / non-goals

| Full catalog gate — not Sunday demo scope | P1 — after event | Explicitly out of scope now |
|---|---|---|
| Six complete story arcs, 3 genres, 18 canonical chapters; 72 localized chapters across German, Spanish, Japanese and French; 5–8 meaningful interaction nodes per chapter path; meaningful route and two resolved endings per edition | Additional genres, A2 content, full French catalog and other languages after review | Multiplayer, matchmaking, 3D world, open-ended AI NPCs |
| German, Spanish, Japanese and French dialogue, English support, guided phrase/grammar cards, contextual listening/reading, choices, typed responses, optional speech, free recall and transfer review | Larger accepted phrase banks, offline speech, deeper proficiency assessment | Automated pronunciation score, language certification |
| Guest session, saved progress, library and vocabulary review | Real accounts, sync, PWA, accessibility audit | Native app-store releases |
| Stripe test Checkout, subscription lifecycle, server-generated meter events, spending consent, usage UI | Production billing, standalone purchases, optional real Billing credit grants, Metronome evaluation | Live charges, payouts, tradable credits, loot boxes |
| Responsive original UI, local reproducible build, tests, 3-minute demo | Content editor, editorial workflow, weekly release cadence | Generated art/video dependency or expensive inference |

**MVP exit targets (design goals, not measured results):** first scene reachable within 30 seconds of opening the app; first meaningful response in under 60 seconds; every story-edition opening playable without a microphone or payment; all 72 localized chapter graphs validate and terminate; every chapter teaches and checks its declared can-do goals; practice persists independently of payment; first premium chapter completion creates exactly one ledger event; retry/replay creates zero additional billable units; payment success visibly unlocks content via verified webhook; no user can access locked answer keys or another user's progress. Verify on one desktop Chromium browser and one mobile viewport; real mobile device test if available.

## 3. Users and jobs to be done

- **Curious beginner:** wants to have a first useful target-language conversation without fear of judgment. Needs simple explanations and replayable dialogue.
- **Casual gamer:** wants a 5–10 minute entertaining story with a satisfying cliffhanger. Needs choices that actually affect route or outcome.
- **Traveler:** wants context-specific phrases for food, directions, transport and asking for help. Needs a vocabulary review with practical examples.

Do not add separate personas or onboarding flows for the hackathon. One product path serves all three.

## 4. Main gameplay loop

Open app → choose Spanish or French → optionally choose starting comfort level (new learner / some basics; not a formal placement result) → browse genre and published story editions → see chapter goal and previously learned phrases → short in-world guided introduction → hear/read a model phrase with meaning and usage → try in a supported exchange → get corrective feedback → retrieve the phrase in a different context to obtain a clue or progress → solve a meaningful branch → complete chapter → recap demonstrated skills, missed items and vocabulary → review or continue. A newcomer can request translations or switch to guided choices at any time. Optional help is never billed or punished.

Each story can be entered independently from its opening; recommended curriculum order and vocabulary prerequisite cards support learners who jump ahead. Chapters within an edition are sequential unless earned. Switching learning languages preserves separate progress and review queues. All published free openings remain available, with no payment card needed. See `05_LEARNING_CURRICULUM.md` for detailed teach–practice–transfer–recall mechanics and `06_STORY_CATALOG.md` for every chapter goal and story path.

On first premium chapter: show exact price and allowance, enter hosted Checkout, wait for verified webhook, then resume. On future chapters: show included or extra cost; reserve allowance only on start, consume only on verified completion. Learning scores do not affect payment, and using help does not prevent completion.

### Reference story: The Missing Suitcase (Spanish; French adaptation in catalog)

A visitor arrives in Barcelona and discovers their suitcase has disappeared. They must recover it before an evening departure. An address tag points toward a café; the café leads to a station or hotel; the final chapter brings the clues together. Fictional characters, places and timings are clearly story content, not travel advice.

| Chapter | Plot | Learning goals | Access |
|---|---|---|---|
| 1 — The wrong suitcase | Explain the missing bag, describe it, ask for a clue; choose café or station lead | Greetings, object descriptions, polite questions, basic directions | Free, no card |
| 2 — The trail | Question a waiter or station worker; understand a location and time; collect a ticket or address | Ordering, time expressions, asking where something is | Premium |
| 3 — The last clue | Verify which bag is yours, combine clues, identify the correct meeting point; resolve the mystery | Possession, clarification, confirmation, numbers | Premium |

Story branches must be real: one choice leads to a different character and clue sequence. Routes rejoin at a shared objective. Endings can differ in the means of recovery, not in whether the learner paid or spoke perfectly. Full seed writing plan appears in `04_BUILD_FLOW.md`.

### Launch catalog

| Genre | Story | Chapters | Launch editions |
|---|---|---:|---|
| Mystery | The Missing Suitcase | 3 | Spanish, French (The Missing Suitcase, Lyon setting) |
| Mystery | The Midnight Letter | 3 | Spanish |
| Adventure | One Ticket to the Coast | 3 | Spanish, French (localized coastal journey) |
| Adventure | The Market Treasure | 3 | Spanish |
| Everyday life & comedy | Chef’s Disaster | 3 | Spanish, French (localized kitchen setting) |
| Everyday life & comedy | The Worst First Day | 3 | Spanish |

A learner can filter by genre, language, level, and progress. Every launch edition has its own localization, free chapter, meaningful narrative branch, two coherent endings, a chapter-specific learning recap and free review of encountered language. No dummy cards advertised as playable. Future catalog items must be clearly labeled coming later or hidden. A catalog is only first-launch-ready after the acceptance gate for all editions in `06_STORY_CATALOG.md`.

### Interaction types

| Type | Example | Expected behavior |
|---|---|---|
| Narration | An attendant approaches | Continue without grading |
| Guided lesson | *Busco* + object, e.g., *busco mi maleta* | Meaning, audio/text, contextual model, short scaffolded trial before unaided recall |
| Transfer task | Ask for a different object in another scene | Test the same communicative skill in a fresh context; model answer path available |
| Dialogue | ¿Cómo es tu maleta? | Choice/text/voice; known intent required |
| Listening | Character says a time or direction | Replay freely, reveal transcript and translation |
| Meaningful choice | Follow café clue or station clue | Both choices valid, branch and update story flag |
| Clue puzzle | Choose the ticket matching 18:30 | Use acquired clue, retry on incorrect answer |
| Chapter end | Clue found | Server commits completion and recap once |

### Response policy

Use curated accepted phrases, locale-aware text matching with explicitly approved accent variants and explicit required/forbidden terms for supported responses. Offer more than one correct phrase. If uncertain, say “I couldn't match that response in this version; try this phrase or choose an option.” Do not call a valid unfamiliar answer wrong. After one retry offer a hint; after two offer a model answer or a selectable correct path. Never block a user due to accent, microphone failure or disability. No points deducted and no charge for errors. Correcting the transcript before submit is always allowed.

## 5. Screens and interaction requirements

| ID | Screen | Required content and actions |
|---|---|---|
| S01 | Landing | Clear headline, original illustrated scene, “Play free chapter”, sample dialogue, price summary, no card needed |
| S02 | Onboarding | English UI; German/Spanish/Japanese/French selection, new learner/some basics preference, optional name, voice/text preference; skip defaults to Spanish guided mode |
| S03 | Story library | Six original stories, nine localized editions; language/genre filters, recommended next story and skills, resume, chapter cards with free/locked/completed labels, time and price; no fake playable stories |
| S04 | Gameplay | Scene illustration, small chapter progress, speaker and target-language line, listen/replay, hint/translation, response choices, input and mic toggle, feedback, clue journal, exit/save |
| S05 | Journal | Clues collected, locale-specific vocabulary, grammar/phrase guide, optional translations; open without losing game state |
| S06 | Chapter recap | Story outcome, can-do goals with evidence, assisted vs independent attempts, phrases and grammar, 3 free retrieval/transfer tasks, replay and continue |
| S07 | Paywall | Plan features, billing interval, first invoice price, included allowance, optional extra price, cancellation and replay policy, Stripe test label |
| S08 | Payment pending/result | Pending until verified, cancel returns to story, success state reads server entitlement; no card details in app |
| S09 | Usage and billing | Paid period, completed new chapters, included allowance, estimated extras, spend limit, local meter status (queued/submitted/failed), portal link if configured |
| S11 | Learn / review | Per-language skill map, due vocabulary/phrase review, grammar guide, listen/replay, contextual transfer challenges; no paywall on learned items |
| S10 | Settings | Audio toggle, slow playback, text size, privacy notice, local progress/account deletion request, billing management |

**Mobile UI:** use a single scene panel and bottom dialogue actions; do not require horizontal scrolling. Portrait viewport 360–430 px. Desktop can present the clue journal beside the story. Keyboard navigation, visible focus, reduced-motion support, readable contrast, descriptive button labels, subtitles and adjustable voice speed are mandatory. No autoplay or forced microphone access. Save and resume after each accepted move. If network fails, keep last confirmed state and retry without duplicating attempts.

**Visual direction:** warm illustrated mystery, terracotta/cream/deep navy, readable humanist typography with licensed system fonts, original simple SVG scenes, cinematic but restrained transitions, large primary actions. No template SaaS dashboard as the primary gameplay experience. Avoid copyrighted franchise characters, music and game assets. No runtime image-generation API required.

## 6. Monetization and entitlement rules

**Proposed commercial plan (to validate):** free opening chapter in each localized edition; Plus at USD $7.99/month includes 8 new premium chapters per paid billing period; additional first-time premium chapters $0.99 each, explicitly authorized in-app. Extra spend disabled by default, no automatic uncapped overage. Plan requires enough fresh content to sustain eight chapter allowances; the launch catalog contains 18 premium localized chapters (12 Spanish and 6 French). A Spanish-only learner has 12 premium chapters and a French-only learner has 6, so the French catalog is too small for an eight-chapter monthly allowance. Before any live launch expand the French catalog or offer a transparently revised language-specific price/allowance; ensure sustainable new releases for all offered languages. See catalog §7. The Sunday prototype is a labeled sandbox demonstration, not the full commercial offering. Individual chapter packs, further languages and remaining French editions are later additions.

**One billable unit:** first successful completion of a unique premium localized chapter edition by a user while an active, paid entitlement and authorization for that billing period are valid. A replay, retries, hint usage, voice attempts, abandonments and free chapters do not bill. The allowance is shared across both languages. A different target-language edition of a chapter is a new learning experience and may count as a new unit; this is disclosed before starting. UI language changes, content fixes and replays of an earned edition never create a new unit. Free and previously completed chapters remain replayable after cancellation while the service is available. Unused included allowances expire at renewal, no cash value. Cancellation at period end stops new premium access after paid-through date; past_due or revoked subscription blocks new premium content, preserves progress and earned replays. A period rollover during play requires renewed authorization before completing; do not silently move a charge.

**Stripe integration:** Stripe hosted Checkout for the monthly fee, recurring subscription, metered recurring price with graduated tiers (first eight units $0; subsequent units $0.99) and Stripe invoices/webhooks. Local ledger is authoritative for immediate consumption and reservations; Stripe is authoritative for payments and invoice totals. No double charging through Checkout and meter for the same chapter. Billing credits, prepaid packs and individual purchases are P1, not simulated as real Stripe features. Verify account features and configured prices before enabling checkout. Demo can use a clearly marked separate sandbox price with one included chapter so the two premium chapters exercise an overage; never confuse it with production pricing. For demo-only plans cap extras at one ($0.99). Commercial plan cap is configurable (e.g., five extras/$4.95 per cycle) with explicit consent for each.

### Example customer bill (excluding tax)

| New paid chapters in month | Included | Extra | Total |
|---:|---:|---:|---:|
| 0 | 0 | 0 | $7.99 |
| 5 | 5 | 0 | $7.99 |
| 8 | 8 | 0 | $7.99 |
| 10 | 8 | 2 × $0.99 | $9.97 |

Not a forecast. Production prices, taxes, country availability, terms and consumer protections must be verified before live launch.

## 7. Learning and retention design

The problem we solve is the gap between memorized vocabulary and using language in context. Entertainment is the delivery method, not a substitute for instruction. The detailed curriculum, skill IDs, sequencing, scoring and examples are mandatory in `05_LEARNING_CURRICULUM.md`. A single chapter must have 2–3 explicit can-do outcomes, 4–6 new high-utility phrase/word items, at least 2 recycled items from prior lessons or opening bridge cards, one tiny grammar/pragmatics explanation, 5–8 meaningful plot interactions per path, a distinct retrieval/transfer task and a 3-item free recap. First encounters are taught before assessed; choices and model answers support absolute beginners. Every story has an accessible guided track; no prerequisite across unrelated stories. Teach new words with audio where available, clear text, English meaning, example and optional explanation; gradually hide scaffolding but let the learner restore it.

Track reading/listening and production separately; mark assisted, independent recall, recognition and not assessed accurately. Speech-to-text only checks a submitted transcript against curated phrases, never accent or fluency. Record skill evidence only when a real eligible interaction occurs. Review items are locale-scoped and remain free after cancellation; spaced review uses an explicitly described 1/3/7/14-day heuristic. Avoid fabricated fluency, CEFR completion or guaranteed outcomes. Use CEFR Pre-A1/A1 as design guidance, not formal alignment certification (Council of Europe descriptors: https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors-search).

**Retention:** create a season roadmap of weekly short chapters or biweekly 3-chapter mini-arcs only when the editorial pipeline can sustain it; rotate genres and reuse useful phrases in new settings. Free openings and review make the library useful even before subscription. No artificial streak penalties or paid mistakes. Prioritize narrative payoff, understandable feedback and practical transfer.

**Validation targets (hypotheses, not achieved metrics):** observe at least five adult beginners per launch language if feasible; log free chapter completion, ability to produce a taught phrase in a new scenario without options, recall after 1 and 7 days, help usage, return, conversion and satisfaction. Compare supported baseline and post-chapter transfer tasks (not identical questions); report assistance and missing observations separately. Do not require voice to pass. Track minimal events, no raw transcripts in analytics. Verify actual learner comprehension with fluent reviewers and learners before commercial launch.

## 8. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Story novelty wears off | Author satisfying episodic stories and sustainable release calendar; validate learning and enjoyment with adult learners |
| Speech recognition unavailable/noisy | Typed and selectable alternatives; live transcript editable; avoid pronunciation score claims |
| False grading | Curated answers, conservative matching, model answer path, review by fluent speaker before launch |
| Content too expensive to make | Reusable scene engine, shared assets, authored graph; no paid AI dependency |
| Customer surprised by billing | Explicit price before authorization; default no overage; clear cap, replay free, idempotent billing |
| Stripe sandbox/Internet blocked | Keep free story working offline from app assets where possible; local test harness clearly labeled simulated; cannot claim payment was verified unless actual Stripe test passes |
| Guest identity loss | Cookie-backed local demo; disclose that cross-device recovery is not implemented; real sign-in before production |
| Privacy | Mic opt-in only; browser may use vendor service; no raw audio retention; no third-party conversation capture |

## 9. Launch validation / go-no-go

First-launch readiness requires all catalog editions and learning QA; production additionally requires recovery/auth, cancellation/refunds, sustainable content releases, privacy and live payment readiness. Before production: obtain consent from at least five adult target learners to test the first story, observe where they stop and whether they can apply taught phrases in a new situation, ask whether they would pay for the next chapter (actual paid pilot only once legally and operationally ready), test story comprehension without translation, review German, Spanish, Japanese and French content with fluent speakers, compare 2–3 direct competitors and confirm the content release cost. Proceed only when learners voluntarily finish and want the next episode. For Sunday, submit honest prototype scope, test-mode payment evidence and documented remaining limitations. Do not market a demo as a finished product.
