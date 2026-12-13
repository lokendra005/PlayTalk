# PlayTalk v2.2 — Animated, speech-first, four-language experience

This is the current scope override for the numbered build pack. The user requested animated people and story-appropriate scenes for every story, a narrator with subtitles, bilingual response cards that pronounce on tap, speech practice, and German/Spanish/Japanese/French.

## Complete content target

Six original story arcs, three genres, three chapters each; all six stories in **es-ES, fr-FR, de-DE and ja-JP**. This is 18 canonical plot chapters, 24 language editions and **72 localized chapters: 24 free openings and 48 premium chapters**. Each language has six free and 12 premium chapters. All 72 are executable **drafts**, not fluent-review-approved course content. English remains the interface, narration and comfortable support language; characters and answer pronunciation use the selected target language.

The three original French adaptation briefs are retained in the catalog as reference writing. The other French editions and all German/Japanese editions are authored in `content/localizations.ts`, using the same canonical plot/skill sequence and separate phrases, accepted variants, item IDs, locale grammar and review. Nothing is an empty locale filter. Published language quality and learning efficacy still require fluent reviewers and actual beginners.

## Player flow

1. Choose one of four languages and any story opening. Read the goals and phrase bridge.
2. See the painted setting with animated people: walking entrances, alternating walk frames, listening/pointing gestures, speaking poses and celebration. The same player and pose system cover every story/language. The current illustrated cast is shared across story roles.
3. Choose **Narrate this scene**. An English storyteller reads the plot with sentence-following subtitles, then the character speaks in the target language with an English subtitle. Replay either, stop audio, pause animation or use reduced-motion mode. There is no forced autoplay or hidden microphone recording.
4. See **three bilingual reply cards** for a language task, or **two bilingual route cards** for a narrative decision. Tap a card to hear it in the selected language. This only previews pronunciation: it does not grade, save an attempt, consume a chapter or advance the story.
5. Use the primary microphone action to practice saying the reply. Stop and send voice processes a complete voice answer and submits it directly. Raw recognition text is hidden; close beginner attempts can pass while protected meaning contrasts remain distinct. Cancel discards the recording, and typing stays available. A selected-card or typed fallback remains available when speech cannot be used. A card tap never silently submits.
6. Get a structure hint, English explanation or model. Errors/retries/help remain free. Complete the chapter, see actual supported practice, then use free review.

## Honest learning evidence

Since the reply cards visibly expose supported answers, chapter speech/text responses are **assisted recall**, and selected-card fallback is **recognition**. Speech-to-text does not establish pronunciation accuracy, accent quality or fluency. Source support bit 8 records visible cards. An independent claim can only come from a separate answer-hidden review challenge; hiding an already seen card does not retroactively make an attempt independent. This supersedes the older chapter-level unaided-transfer labeling in the original curriculum examples.

The curve progresses through useful needs/descriptions/locations, requests/quantities/times and confirmation/planning/resolution. Grammar notes follow the chapter’s actual skill IDs in every language rather than a generic chapter-number card. Japanese accepts specifically authored numeric variants and normalizes speech punctuation/full-width forms while preserving particles, negation and meaning.

## Artwork and animation implementation

`components/story-scene.tsx` renders the animated stage for every chapter. Eight generated painted backgrounds cover airport, town/bookshop/market/coastal plaza, station, café, hotel, community center, park picnic and midnight courtyard. Two transparent 4×2 character atlases provide eight different poses each. Background drift is ambient; the people additionally enter across the scene and change illustrated limb/face poses while walking, talking, listening and celebrating. Character atlas cells stay square, retain real transparency and are checked as populated/distinct. These are interactive 2D sprite scenes, not streamed video, a 3D world or phoneme-accurate lip-sync.

All project artwork is bundled in `public/art/story/`; runtime generation, paid image APIs, model keys and stock-image downloads are not needed. Source prompts/provenance are in `docs/ART_PROMPTS.md`. The previous SVG assets remain in the repository but the player and library use the new artwork.

## Unchanged trust boundaries

Existing Spanish/French edition IDs, content versions, first completions, canonical snapshots and billing remain stable. German/Japanese are new disclosed language editions. Allowance is shared across all four languages, reserved at start and consumed once on first authorized premium completion. The running app has no premium/payment bypass. Stripe sandbox configuration and real remote smoke evidence remain pending if no credentials are configured.

The demo/full-catalog/production gates remain separate. Structural tests and code review cannot confer native language sign-off, empirical learning gains, high-quality hardware speech, real payment verification or production readiness. See `docs/TEST_RESULTS.md` and the independent monitor’s report.

## Current voice and journey implementation

Every story has a three-act character journey with a personal stake, developing relationship, route consequences and an ending growth statement. Each scene's English narration advances that journey. Unmatched typed drafts stay editable. An unmatched voice attempt offers a retry without displaying raw recognition; branch feedback remains visible.

Automatic audio prefers the versioned premium/enhanced recording pack (1,735 current clips). Explicit browser voice preferences remain supported. Local Whisper recognition replaces the failing embedded-browser speech service when configured; audio is temporarily processed by the local server and deleted, with no durable user recording/transcript storage. There is no extra JavaScript consent modal; the inline notice and normal browser permission explain explicit capture. See [setup](docs/LOCAL_SPEECH.md) and [speech behavior](docs/SPEECH_AND_HELP.md).

The public demo audio pack includes all chapter clips; protected paid-media delivery and voice-output distribution rights are additional public-launch gates. This does not bypass server gameplay entitlement or billing.

The current immersive flow keeps every story beat visible, unlocks discoveries through successful responses, provides chapter cliffhangers/final payoffs and contextual NPC dialogue, and offers user-started narration across scene advances. Chapter one opens a phrase walkthrough; later preparation is optional. See docs/IMMERSIVE_STORIES.md for the six complete arcs and current learning loop.
