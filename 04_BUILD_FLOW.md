# PlayTalk — Implementation Flow, Story Seed & Showcase Runbook

**Goal:** deliver a single-player, end-to-end story game and a genuine Stripe sandbox transaction by the 13 December 2026 showcase. This is a proposed sequence and checklist, not a promise that implementation has already been completed. Shorten the plan if necessary; keep a working vertical slice at each stage.

**Version 2.2 scope contract (applies to all documents):** Six original stories, three chapters each, in German (de-DE), Spanish (es-ES), Japanese (ja-JP) and French (fr-FR): 24 language editions, 72 localized chapters, 24 free openings and 48 premium chapters. English narration/support; target-language character speech and bilingual answer cards; tap-to-pronounce, explicit speech submission, accessible fallback, animated people and story-specific painted settings. Demo, reviewed full catalog and production remain separate gates. All authored language is draft until fluent review. `07_ANIMATED_EXPERIENCE.md` supersedes older two-language/reference-only examples below and documents the current executable experience. Visible answer cards count as supported practice; independent review is separate.

## 1. Product flow from the customer's point of view

```mermaid
flowchart TD
  A[Landing: Play first adventure free] --> B[Choose Spanish or French and guided mode]
  B --> CAT[Filter genre and select a published story]
  CAT --> C[Free chapter: goals and guided phrase examples]
  C --> D[Read or listen to character]
  D --> E[Speak, type or select reply]
  E --> F{Supported intent?}
  F -- Not matched --> G[Hint / example / choose reply]
  G --> E
  F -- Yes --> H[Discover clue / choose story route]
  H --> I{Chapter completed?}
  I -- No --> D
  I -- Yes --> J[Recap: actual learning evidence and free recall]
  J --> REV[Review due phrases / real-world transfer]
  J --> K{New premium chapter?}
  K -- No: free or earned replay --> D
  K -- Yes --> L{Paid entitlement?}
  L -- No --> M[Transparent plan / Stripe hosted test Checkout]
  M --> N[Wait for signed payment confirmation]
  N --> O{Included unit or authorized extra?}
  L -- Yes --> O
  O -- No consent / cap exceeded --> P[Stay in library / replay / review]
  O -- Authorized --> Q[Reserve unit, play chapter]
  Q --> R[First terminal completion]
  R --> S[Atomic local usage record + Stripe meter outbox]
  S --> T[Recap and updated usage]
```

A returning player sees Resume, their clue journal and the next episode. The reason to return is narrative continuity, not a mandatory daily streak. Review and earned replays remain free. Every premium first-time chapter is unlocked according to the current subscription and displayed cost; the customer must approve an extra fee before starting that extra chapter.

## 2. Screen-by-screen example (first session)

| Step | What the user sees | What actually happens |
|---|---|---|
| 1 | “Your suitcase is missing. Can you get it back in Spanish?” | Landing CTA creates or resumes guest session; no signup friction |
| 2 | Choose language, genre, then The Missing Suitcase Spanish edition | Load published content graph, create first run |
| 3 | Illustrated airport, Lucía asks “¿En qué puedo ayudarte?” | Teach phrase and meaning first; server delivers current public node, no hidden answer key |
| 4 | Player says or types “Busco mi maleta” | Browser transcript editable; server grades curated intent |
| 5 | Lucía asks the color. Player describes red bag | Accepted transition saves state, vocab and clue |
| 6 | Choose whether to follow the café lead or station lead | Both valid options set different route flag |
| 7 | Chapter ends on cliffhanger | Server verifies completion; no billing event for free chapter |
| 8 | Recap: actual skill evidence, phrases and clues, free transfer practice, continue | Locked chapter preview + price shown |
| 9 | Hosted Stripe test checkout | Real test payment; return screen pending until signed webhook |
| 10 | “Chapter 2 unlocked” | Paid entitlement confirmed; server starts reserved run |
| 11 | Follow selected branch and collect meeting location | Distinct scene path; actual server-side validation |
| 12 | Chapter complete, allowance used 1/1 (demo plan) | One local ledger event and Stripe meter event; status visible |
| 13 | Chapter 3 costs $0.99 extra, only if approved | Explicit consent and cap check; no charge unless completed |
| 14 | Recover suitcase; recap and replay | Second meter event if authorized; pending extra shown; replays unmetered |

## 3. Reference seed content: The Missing Suitcase (Spanish)

Use the following as a concrete authoring scaffold. IDs are suggestions; implement as graph data in `content/stories/`. The English text and Spanish phrase banks below are original sample content. They are not exhaustive free-form language evaluation; offer choice fallback and ask a fluent speaker to review before production. Add art for airport, café, station, hotel and street. Expected 5–10 minutes per full chapter, shorter for demo through choices. Give each scene a plot purpose and avoid unrelated drills. Overlay the mandatory instructional sequence and locale-scoped skill evidence in `05_LEARNING_CURRICULUM.md`; for all other stories and French editions use the chapter briefs in `06_STORY_CATALOG.md`. This reference dialogue is an authoring scaffold, not the entire curriculum.

**Version 2 learning overlay:** add a taught missing-phone transfer to chapter 1; chapter 2 station branch must include a polite kiosk request, and both routes add a different departure-time transfer; chapter 3 adds a new-object ownership transfer. Use catalog chapter briefs to add these actions without exceeding 5–8 meaningful interactions per path; merge simple confirmation beats when needed. Introduce each item before testing it and record the actual support level. The table below is the original reference scaffold, not a complete v2 graph.

### Chapter 1 — The wrong suitcase (free)

The player is in Barcelona, Spain, in a fictional airport. A nearly identical suitcase remains on the carousel. A name tag and a receipt suggest the intended owner accidentally took the player's red bag. The flight later in the story is fictional, not a real travel instruction.

| Node | Scene / Spanish dialogue | Example accepted responses or choice | Result / edge |
|---|---|---|---|
| c1_intro | Narration: “Your red suitcase, with your blue notebook inside, is gone. Only a blue one remains.” | Continue | c1_help |
| c1_help | Lucía: ¿En qué puedo ayudarte? (How can I help you?) | Busco mi maleta. / He perdido mi maleta. / No encuentro mi maleta. | c1_color; learn maleta, buscar |
| c1_color | ¿De qué color es tu maleta? (What color is your suitcase?) | Es roja. / Mi maleta es roja. / La maleta es roja. | clue `red_bag`; c1_name |
| c1_name | ¿Qué nombre aparece en la etiqueta azul? (What name is on the blue tag?) | Mateo. / Se llama Mateo. / En la etiqueta pone Mateo. | clue `mateo`; c1_where |
| c1_where | Lucía: Hay un recibo del Café Sol y un billete de tren. ¿Qué quieres investigar primero? | El café. / La estación. (both valid) | set `route=cafe` or `route=station`; c1_choice_cafe or c1_choice_station |
| c1_choice_cafe | ¿Quieres preguntar por la dirección del café? (Want to ask for its address?) | ¿Dónde está el café? / ¿Dónde queda el café? | clue `cafe_address`; c1_end |
| c1_choice_station | ¿Quieres preguntar por la estación? | ¿Dónde está la estación? / ¿Dónde queda la estación? | clue `station_address`; c1_end |
| c1_end | Narration: The receipt and ticket both belong to Mateo. Find him before the evening departure. | Completion | require red_bag, mateo, one route clue; free recap |

Add non-mandatory listen/replay, hint and model-answer paths on every dialogue. The branch is saved across chapters. Recap includes polite useful phrases such as “¿Dónde está…?” with translations, and allows immediate replay.

### Chapter 2 — Follow the trail (premium)

Branch A follows the café receipt; Branch B follows the train ticket. The route selector reads the saved story flag from chapter 1. For initial premium progression, use the canonical completed chapter 1 snapshot; replaying it does not silently rewrite the active story. A later new playthrough may branch differently, free for earned chapters. Both branches lead to Hotel Luna at 18:30; a receipt or ticket supports the clue.

| Node | Route / Spanish dialogue | Example valid response | Result / edge |
|---|---|---|---|
| c2_entry | Narration: Follow the lead you chose. | Continue | route-specific start |
| c2_cafe_order | Café waiter: ¿Qué te gustaría tomar? | Quisiera un café, por favor. / Un café, por favor. | c2_cafe_ask |
| c2_cafe_ask | ¿Buscas a alguien? (Are you looking for someone?) | Busco a Mateo. / Estoy buscando a Mateo. | c2_cafe_time |
| c2_cafe_time | Mateo está en el Hotel Luna a las seis y media de la tarde. ¿A qué hora? | A las seis y media. / A las seis y media de la tarde. / 18:30. | clues `hotel_luna`, `time_1830`, `receipt`; c2_location |
| c2_station_help | Station employee: ¿Necesitas ayuda? | Sí, busco a Mateo. / Estoy buscando a Mateo. | c2_station_ask |
| c2_station_ask | ¿Qué tienes en la mano? (What do you have in your hand?) | Un billete de tren. / Tengo un billete de tren. | c2_station_time |
| c2_station_time | Mateo va al Hotel Luna a las dieciocho treinta. ¿A qué hora? | A las dieciocho treinta. / A las seis y media de la tarde. / 18:30. | clues `hotel_luna`, `time_1830`, `ticket`; c2_location |
| c2_location | ¿En qué hotel está Mateo? (Which hotel is Mateo at?) | En el Hotel Luna. / Está en el Hotel Luna. / Hotel Luna. | c2_confirm |
| c2_confirm | Show three fictional destinations/times. Choose matching clue. | Hotel Luna — 18:30 | c2_end, other options retry |
| c2_end | Narration: The meeting point is clear. But two red bags wait at the hotel. | Complete | require hotel_luna, time_1830, receipt or ticket; meter once if first premium completion |

### Chapter 3 — The final clue (premium)

The player encounters a hotel receptionist and Mateo. The two bags differ in a detail. The ending depends on whether the player chooses to speak directly with Mateo or ask the receptionist for help; both are safe fictional options.

| Node | Spanish dialogue / action | Example valid response | Result / edge |
|---|---|---|---|
| c3_intro | Narration: You reach Hotel Luna at 18:30. Two red bags sit by reception. | Continue | c3_desk |
| c3_desk | Recepcionista: Buenas tardes. ¿Qué buscas? | Busco mi maleta roja. / Estoy buscando mi maleta roja. | c3_time |
| c3_time | ¿A qué hora tenías la cita? | A las seis y media. / A las dieciocho treinta. / 18:30. | c3_detail |
| c3_detail | ¿Qué hay en tu maleta? (What is in your bag?) Narration: Remember the notebook you packed in the opening recap; ensure the intro explicitly tells the player this. | Un cuaderno azul. / Hay un cuaderno azul. / Tengo un cuaderno azul. | clue `blue_notebook`; c3_choose |
| c3_choose | ¿Quieres hablar con Mateo o pedir ayuda a recepción? | Hablar con Mateo. / Pedir ayuda a recepción. | c3_mateo or c3_reception |
| c3_mateo | Mateo: ¿Es esta tu maleta? La que tiene el cuaderno azul. | Sí, es mi maleta. / Sí, esa es mi maleta. | ending direct; c3_end_direct |
| c3_reception | Recepcionista: Aquí está la maleta con el cuaderno azul. ¿Es tuya? | Sí, es mía. / Sí, es mi maleta. | ending assisted; c3_end_assisted |
| c3_end_direct | Mateo apologizes and returns the suitcase; they exchange thanks. | Complete | require time, blue_notebook, recovered flag; meter once if new premium |
| c3_end_assisted | Reception reunites the two travelers with their bags. | Complete | same required clues; alternate ending; meter once |

**Continuity requirements:** add the blue notebook to chapter 1's opening narration and clue journal before it is needed. Ensure all end transitions add the recovered flag; require the time clue from chapter 2. Show the route and ending actually achieved. Preserve canonical cross-chapter story state in server records; replay routes are isolated unless the user deliberately starts an alternate playthrough after completion. Avoid re-metering stable chapter IDs. Normalize number variants and offer correct choices if typed phrase is outside curated set.

## 4. Implementation work sequence (critical path)

These are proposed work gates, not time guarantees. The event is December 13. Multiple stories and languages are mandatory for the full catalog gate; the demo gate requires the complete Spanish reference arc. Reuse the same art/engine and author content in parallel if a teammate is available. No paid service or runtime AI requirement.

| Stage | Target | Work | Exit gate |
|---|---|---|---|
| 0 — Setup | Dec 9 | Isolated repo, migrations, schema, locale registry, story catalog, env example | App opens locally; no paid dependency |
| 1 — Learning vertical slice | Dec 9 | Missing Suitcase opening: teach phrase, guided dialogue, transfer, recap, server state, save/resume | One useful free chapter; text-only path and evidence tested |
| 2 — Real game and curriculum | Dec 10 | All three reference chapters, branches, learning guide, locale-specific review, graph and evidence tests | Full story with two endings and real learning feedback |
| 3 — Billing | Dec 10–11 | Real sandbox Checkout, two prices, verified webhooks, entitlement, reservations, outbox | Real initial charge and submitted meter; replay unbilled |
| 4 — Launch catalog | Dec 10–12, parallel after schema freeze | Author remaining five Spanish stories and three French editions from catalog; validate each chapter, reuse illustrations, review language | Six stories / 72 localized chapters structurally and linguistically checked, or clearly report unready subset |
| 5 — Voice + polish | Dec 11–12 | Locale speech, mobile, accessible controls, genre filters, guide and review | Each tested edition playable text-only, no fake content cards |
| 6 — QA | Dec 12 | Full graph/learning/locale/payment regression, actual demo rehearsal | Recorded test results, actual catalog count, sandbox smoke |
| 7 — Showcase | Dec 13 | Show story, teaching, transfer, catalog choices and genuine Stripe transaction | Honest live demo, no slides replacing app |

### Content production loop

For each edition: choose its chapter brief and can-do goals → author a small set of new phrases and recycling bridge cards → write a plot situation that needs each phrase → draft guided and independent interactions → write accepted intent variants and correction feedback → create distinct story branches with the same required skills → attach 3 recap tasks plus free delayed review/transfer → run graph and locale validators → manually play all routes → have fluent reviewer and beginner check → publish only when passed. Run the catalog report every time. See `05_LEARNING_CURRICULUM.md` and `06_STORY_CATALOG.md`.

### Priority if only a few hours remain

1. Complete one real free chapter that teaches, saves state, has a meaningful choice and checks a new-context application.
2. Complete the reference story plus real premium gating, verified Checkout and a genuine meter event.
3. Publish additional complete Spanish stories in each genre using the same engine, then reviewed French editions; prioritize variety across genres before decorative polish. Do not mark unfinished chapters or locales playable.
4. Show real recap and free review, accurate allowance, replay behavior, mobile/text fallback; add voice if supported.
5. If launch scope remains incomplete, state actual story/locale/chapter counts and finish the missing content before public launch. No fake catalog, PWA, native apps, multiplayer, runtime AI, paid hosting or forced credit grants. Skip optional features before cutting learning or correctness.

## 5. Development runbook (commands to implement)

Once the agent has created the project and scripts, expected workflow:

```bash
npm ci
cp .env.example .env.local
npm run db:migrate
npm run content:validate
npm run dev
# another terminal
npm run worker
# separate verification commands
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

If the project uses a different package manager, use its documented equivalents. These commands are targets for the agent to implement, not commands verified to exist today. Avoid installing or starting anything in unrelated directories. Start the app without Stripe secrets to validate free gameplay first.

### Stripe setup checklist

- Use event-provided test account, or allowed sandbox. Confirm Billing Meters, subscription pricing and cards available. Do not enable live payments.
- In sandbox, create `playtalk_premium_chapter_completed` sum meter. Use raw ingestion, customer payload `stripe_customer_id`, value payload `value`.
- Create product and $7.99/month recurring base price; create same-currency recurring graduated metered price. Standard eight included; separate demo variant one included. Confirm actual tier boundaries in Stripe. Set readback config to match actual variant. Do not use volume pricing (it could charge retroactively for included units).
- Place test secret, IDs and webhook secret into local ignored env file. Run configuration check. Use Stripe CLI with same sandbox; `stripe listen --forward-to localhost:3000/api/stripe/webhook`; use listener's signing secret and restart app after configuration.
- Test hosted Checkout with Stripe's standard successful test card `4242 4242 4242 4242` (future test expiry, arbitrary valid-format CVC), only inside sandbox. Use documented failing test cards for negative cases if time. Confirm actual test-mode customer, paid invoice and subscription state; UI unlock must happen through verified server processing. No real card data.
- Play one premium chapter. Inspect local ledger and Stripe API response/event evidence. Stripe usage aggregation may lag. Repeat terminal request and replay; confirm no second meter event. If using demo overage plan, consent to $0.99 second premium chapter and complete it; show pending overage. Only claim the extra has been charged if actual finalized test invoice proves it. Optionally use Stripe-supported test-clock lifecycle testing where compatible; do not risk the main demo to force renewal.

## 6. Live demo script (about 3 minutes, flexible)

| Moment | Action on screen | What to say |
|---|---|---|
| 0:00–0:20 | Landing, start free game | “People learn words but struggle to use them. What if understanding Spanish is how you solve a mystery?” |
| 0:20–0:55 | Open airport scene; speak or select “Busco mi maleta”; show hint and branch | “The language is part of the story. You can speak, type, or choose a response. There is no multiplayer or expensive AI requirement.” |
| 0:55–1:15 | Finish short free chapter, recap, next chapter locked | “We give the opening chapter away. New adventures keep people coming back.” |
| 1:15–1:50 | Show actual sandbox price/allowance; complete hosted test Checkout; verified unlock | “Stripe charges the membership and confirms access through a verified webhook. A redirect alone can't unlock anything.” |
| 1:50–2:25 | Complete premium chapter through story choices; show actual usage event and updated allowance | “Each first completed premium chapter creates one meter event. Hints, failed attempts and replays are free.” |
| 2:25–2:50 | Show billing status, next premium cost and consent gate; show no duplicate on replay if time | “Additional chapters are transparent, capped and explicitly authorized. The local ledger updates immediately; Stripe aggregates asynchronously.” |
| 2:50–3:00 | Show genre/language library and real learning recap; close | “PlayTalk makes language practice something you want to return to. The same engine powers multiple genres and languages. We teach phrases in context, then help learners use them independently.” |

Do not pre-record a fake payment. Prewarm local app, worker, Stripe CLI and browser; pre-check internet and Spanish speech support. Create a separate verified demo session before going on stage so you have a backup playable run if networking fails, but identify any prerecorded evidence as prior testing, not a new live transaction. If the network fails, continue free story, show honest previously verified evidence if available and explain inability to complete new payment. No unmarked simulated billing. Judges should see real customer value, not a technical dashboard only.

## 7. Final readiness checklist

- [ ] First-launch gate: six original stories, three genres, Spanish six + French three complete editions (72 localized chapters); every edition opening free, route and two endings, all graph tests pass. If incomplete, report actual counts and treat as demo only.
- [ ] Each chapter teaches 2–3 can-do objectives, 4–6 new items, 2+ recycled items, grammar/pragmatics, guided practice, transfer and 3 recap tasks; accurate evidence and free locale-specific due review.
- [ ] German/Spanish/Japanese/French dialogue, translations and phrase banks reviewed; learner comprehension checks documented or marked pending.
- [ ] Language/genre filters, separate progress and shared allowance tested; UI locale changes/replays/version fixes unbilled.
- [ ] First chapter works with no Stripe keys and no microphone permission.
- [ ] Voice support tested on the actual demo browser; typed path reliable.
- [ ] Mobile view, keyboard focus and captions checked; no clipped UI.
- [ ] Premium scene not accessible until real verified entitlement.
- [ ] Successful Stripe sandbox payment, event and actual visible unlock verified.
- [ ] First premium completion produces exactly one meter event; repeat/replay no extra.
- [ ] Price shown matches actual sandbox config; consent and cap verified.
- [ ] Webhook duplicates/invalid signatures, failed payment and canceled Checkout tested.
- [ ] Outbox status and worker retry verified; no claiming invoice finalization without evidence.
- [ ] Lint, typecheck, tests and build run; failures/unrun items noted.
- [ ] No secrets in repository or screenshots; unrelated projects untouched.
- [ ] Demo rehearsal and fallback prepared; original assets and content attribution checked.

## 8. Post-event roadmap (not part of zero-budget MVP)

- **Weeks 1–2:** observe real adult learners, fix language/story pacing, improve onboarding, test willingness to pay, add account recovery and better accessibility; pilot only after production readiness.
- **Weeks 3–4:** expand the already-required launch catalog with new seasons, remaining French editions and A2 material; refine the existing spaced review using real user data; test offline/on-device speech availability and PWA; implement reliable cancellation and refund support.
- **Later:** evaluate Metronome and real Stripe billing credits, standalone chapter packs, language expansion, optional low-cost structured AI dialogue with safety/grounding, native apps only if demand justifies fees. Build an editorial content tool, story QA and translations reviewed by fluent speakers. Keep the deterministic engine and budget caps; do not generate an unbounded interactive world on every request.

**Key business validation:** Do people enjoy the story enough to voluntarily return and purchase another chapter? Measure that before spending money on infrastructure, model inference or additional language catalogs.
