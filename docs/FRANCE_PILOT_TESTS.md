# France pilot verification — December 10, 2026

## Beginner levels and NVIDIA trial — current

See [latest executed results](TEST_RESULTS.md) for the precise broad/retest history. Final release checks passed **8/8**: six viewport/first-word flows and two complete ten-task voice journeys, with **20/20 first-attempt advances** (16 matched, 4 guided). There are three introductory words plus seven existing story goals across six levels. Typed answers remain strict; meaning cards prepare speech but do not submit it.

The final tests feed generated audio only as the microphone source. Actual Web Audio, MediaRecorder, FFmpeg, local Whisper and transactional game actions run normally. They require each original beginner utterance to advance; native model audio is no longer an automatic retry. The hesitant run also verifies silence and wrong basic-word/object/colour rejection. All four locale providers are asserted by real capture baseline tests: Parakeet for German, Whisper for the other three.

The new UI checks cover 1440/1280/1024/768/390/320px; no neighbourhood before the first three words; wrong English choice recovery; bilingual speaking card; visible hint; no duplicate exploration notice; reload/save; three real journal entries; locked later destinations; and no horizontal overflow. Mobile journal buttons have an explicit accessible name even when their visual text is hidden. The complete story/replay/lost-commit/movement/playback checks passed in the broader runs.

Run the final focused suite with local models and generated packs installed:

```sh
PLAYTALK_REAL_SPEECH=true npm run test:e2e -- tests/e2e/first-words.spec.ts tests/e2e/france-real-speech.spec.ts
```

The short French direction alias applies only to a stand-alone phonetic approximation of gauche, French, a location task, and an accepted left direction. Written answers, right/left, negation, quantities and object contrasts retain their guards. Unit regressions cover those boundaries. Successful basic-word journal entries come from canonical attempts, including for legacy saves after a hint or discovery.

Research, NVIDIA model revisions, render repairs and unsupported Japanese runtime details are in [the trial notes](BEGINNER_JOURNEY_RESEARCH.md). All older counts below are historical builds, not the current first-word scope.


## Fresh end-to-end recheck

**Current result: all 15 France browser cases passed, including both complete real-recorder/Whisper journeys, three held-key cases and all four discoveries.** Build, lint, types, 143 unit tests and all 1,829 audio clips also passed fresh checks.

The full run passed 79 of 80 cases in 10.9 minutes. One German hesitant-speech test hit `ECONNRESET` in its extra read-only state polling; the browser snapshot already showed the next scene at 57%. Only those diagnostic GETs now allow two bounded connection-reset retries; HTTP error responses and gameplay POST/retry assertions are unchanged. The isolated German retest passed in 57.5 seconds. All 80 distinct cases therefore have a passing result across the broad run and targeted retest; this is **not described as a single clean 80-case run**. Raw structured receipts and a compact summary are retained under `data/qa/france-pilot/recheck`.

The fresh France profiles produced 14/14 first-submission advances: hesitant French 7 meaning matches; English-voiced approximations 3 meaning matches and 4 explicitly guided advances. No native-model retries or selected-only submissions were needed. These remain generated-input pipeline observations, not human accent accuracy.

The recheck found a real continuous-movement bug: repeated keydown events replaced the walking path before its 85 ms timer could advance. The player remained still while a key was held and moved after release. The handler now lets an active path finish before accepting another repeated event; a fresh direction press can still interrupt a route. Letter lookup also accepts uppercase WASD.

Three regressions observe position **while the key remains held**, covering ArrowRight, lowercase d and uppercase D. All three failed on the old compiled app and passed on the rebuilt fix. The independent monitor reviewed this change and found no remaining must-fix issue.

An additional browser test covers free walking, building/canal collision, all four keyboard discoveries, saved discovery state and returning to the conversation without advancing a lesson. Its initial full-run failure exposed a test startup race: the decorative player existed before the start API completed. It now waits for the actual step-zero journey before sending keys.

Structured receipts for this recheck are under `data/qa/france-pilot/recheck`. Earlier 75-case and 11-case results below remain historical rather than being combined with later revisions.

## Executed build and regression checks

- `npm run lint`, `npm run typecheck`, `npm run build`: passed.
- `npm run test`: **143 passed across ten files**. Nine new France cases cover the complete beginner speech arc, all fourteen conflicting reply cards with the correct model selected, guided/selected evidence separation, exact retry, ownership/stale versions/replay run binding, persisted hints/discoveries, strict typed matching and walkable routes.
- `npm run content:validate`: all **72 existing draft chapters** remain structurally valid; none are claimed linguistically approved. France content/path constraints have separate unit coverage.
- `npm run audio:validate`: **1,829** authored sentence/locale clips verified with real PCM signal, up from 1,755 in the earlier story-only baseline. Missing, empty or near-silent clips fail validation.
- `PLAYTALK_REAL_SPEECH=true npm run test:e2e`: **75 passed, no failures/skips, 11.0 minutes**, with a production-mode Next server, installed Chrome and isolated test SQLite. No user database reset or real payment.

The broad run preceded the final voice-dock and bubble layout polish. That polish keeps the desktop microphone visible while reply content scrolls, and displays one active reply/character bubble at a time. Its final scoped verification passed all eleven France cases, including both real recorder/Whisper journeys. This is deliberately distinguished from the broad run rather than combining revisions into one purported clean suite.

## Real software voice journeys

Generated speech replaces only the microphone source using a Web Audio stream. Actual MediaRecorder captures/encodes it, the authenticated local Whisper endpoint transcribes it, and the UI directly sends a run/version-bound speech action. No expected-answer recognizer prompt, typed transcript or no-microphone fallback supplies successful results.

| France profile | First-try advances | Meaning matched | Explicitly guided | Native-model retries |
| --- | --- | --- | --- | --- |
| Hesitant French, 110 words/minute | 7/7 | 7 | 0 | 0 |
| English-voiced French approximations, 125 words/minute | 7/7 | 4 | 3 | 0 |

These counts describe the broad 75-case run. The hesitant profile used unselected responses on six tasks; the suitcase model was selected for the wrong-object contrast check. The phonetic profile selected each model but still had to submit real recorded sound. Guided advances remain separate from machine meaning matches and from independent recall.

Examples demonstrate why exact transcription is not required: “E. Bonjour.”, “Jeudi, cherche ma valise.”, “1. Café, s’il vous plaît.” and “A. Gouche.” advanced their intended tasks. The phonetic suitcase input produced “Zashash Marvelies.” and continued explicitly through the selected-reply support path. That result is not evidence of intelligible French. Conversely, “Je cherche mon téléphone” was transcribed successfully but rejected during the suitcase task even with the suitcase model selected. Actual silent capture returned `NO_SPEECH` without story progress. All fourteen authored foils are also rejected in unit checks.

The full suite additionally repeated the existing hesitant and phonetic profiles in German, Spanish, Japanese and French, plus all four real native-audio capture baselines. Those are regression checks on the original scene player, not additional countries in the world pilot.

## Presentation and recovery

The France browser flow covers home entry, saved visiting/living intention, walking to all required locations, a keyboard discovery, visible hints, wrong-choice recovery, reload mid-story, hidden final models with explicit reveal, seven story payoffs, journal entries, ending persistence and replay. A stale previous-run request cannot mutate a new run at version zero.

A dropped response after a committed action retries the identical payload/UUID and advances only once; another tab resumes the confirmed server state. Actual recorded narration/character/answer playback drives captions and speaking poses. Pause/reduced-motion, English toggles, written access and no horizontal overflow pass at 1440,1024,768,390 and320px widths. Simulated device widths are not physical-phone tests.

The first audio test found that sandboxed system speech had produced empty WAV files with valid headers. Those clips were regenerated with macOS speech access. The generator now checks real signal both before reuse and before publishing each clip, and the unit corpus check verifies actual PCM activity. The actual media-playing/caption test then passed; the issue was not hidden by switching to mocked audio.

## Final layout check

**11/11 final France browser cases passed, zero skips, in 2.5 minutes**, after the last visual changes. The added desktop test checks that the microphone remains fully in the viewport while scrolling/selecting reply cards and showing/dismissing first-use consent. The media test verifies the character bubble is absent while the player reply bubble is active. Both complete real recorder/Whisper journeys passed again: 14/14 first-try advances, 11 meaning matches and 3 guided, with no native-model retries. Lint, types and the production build also passed after the layout changes. The full regression receipt is retained separately under `data/qa/france-pilot/baseline-75`; the final scoped receipt, per-turn data and screenshots are under `data/qa/france-pilot/final`.

## Evidence and limits

Baseline synthetic per-turn transcripts, final server evidence, completion screenshots, desktop/mobile views and the Playwright completion receipt are retained in `data/qa/france-pilot/baseline-75` (ignored local QA data). Earlier story-only evidence remains under `data/qa/end-to-end-final` and is not overwritten. No real human voice recording was saved for these tests.

The monitoring agent independently rechecked fourteen conflicting replies, all relevant walking paths, run binding, discovery keyboard access and the final direction. It reported no remaining must-fix issue after the changes; it did not claim native pronunciation review or run the browser/audio suite.

Human beginner intelligibility, the user’s exact microphone/accent, native-speaker approval, real-phone performance, retention, willingness to pay and public-host concurrency remain unverified. The local recognizer permits one inference at a time per process; a scaled deployment still needs capacity/latency/cost measurements. These checks establish a functioning local pilot, not product-market fit or production readiness.

The live in-app walkthrough completed all seven tasks using six selected replies and one short written reply (“À moi”), verified the visible hints, final hidden/revealed models, all four locations and the ending. That walkthrough is separate from the generated-voice checks; it does not claim physical-microphone evidence.
