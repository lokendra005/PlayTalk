# Independent implementation review — December 9, 2026

## First words and NVIDIA follow-up — December 10

The requested monitoring agent reviewed the final progression, language routing, speech lifecycle, render fingerprint, backward compatibility and practice evidence. It caught a legacy-save evidence bug: materializing a skipped introductory index could invent practised words. Practice counts now come from distinct successful basics attempts, with regression coverage after a legacy discovery action.

The final read-only review found no concrete blocker. It confirmed German-only Parakeet routing, Whisper for the other three locales, the narrow spoken-left alias with meaning guards, strict written grading, one model card in basic speaking after three English meaning choices, explicit mobile journal names and first-attempt-only real voice tests. Root executed browser/model tests. The monitor did not independently test a physical microphone, perceived pronunciation or representative human accents. See [executed results](TEST_RESULTS.md).


The user requested a separate monitoring agent. `implementation_monitor` reviewed source and exercised an isolated local review instance on port 41794 with its own SQLite database. Engine playthroughs used in-memory SQLite. No user progress, real payment or live Stripe resource was changed.

## Verdict

**Passed for a presentable local prototype. No blocking execution issue remained in the reviewed build.** Language content remains draft and external launch checks remain open.

## Independently checked

- Six stories in four languages: 24 editions, 72 chapters, three bilingual reply cards per language task and translated route choices.
- 48 complete playthroughs covering both endings in every story/language combination: 144 chapter completions including replays. Each fixture user produced exactly two premium ledger units; replays added none.
- Visible-card spoken/text answers are marked assisted. No false independent-recall evidence was recorded for chapter practice.
- All 24 free story/language openings rendered in Chrome without page errors. Card taps played target-language audio without changing node/version. The earlier player kept speech editable and advanced on confirmation; the current user-requested direct voice flow is reviewed below.
- English narration followed by target-language dialogue, subtitle language tags, cancellation and suppression of late completion callbacks after stopping or navigating away.
- Eight distinct poses in each atlas, clean transparency, observable frame changes, pause/reduced-motion behavior and two different people on stage.
- Community-center, picnic and courtyard settings, plus desktop/mobile player presentation.

## Findings fixed during review

The monitor identified opaque Lucía artwork, stretched sprite proportions, premature branch narration, grammar unrelated to chapter goals, stale selected answers, duplicate actors and incorrect subtitle language tagging. These were corrected.

The final blocking finding was that advancing a paused scene could freeze newly mounted characters outside the stage. Paused actors now render at their destination with no entrance transform. The monitor independently repeated pause → first response → next response at **1440px and 390px**, confirming both actors remained visible. It also verified that stale narration callbacks cannot enqueue a character line after Stop or navigation.

Monitor screenshots are copied into `test-results/monitor-paused-fixed-1440.png` and `test-results/monitor-paused-fixed-390.png` (ignored local evidence, regenerated test runs may clear this directory). The automated browser suite separately covers this regression; see [executed checks](TEST_RESULTS.md).

## Review limits

No native-language sign-off, real microphone accuracy test, acoustic voice-quality assessment, real-phone QA or actual Stripe payment was performed. Animation is shared multi-pose 2D sprite animation, not generated video or phoneme-level lip-sync. This verdict does not establish production or course-release readiness.

## Speech follow-up review

The monitor re-reviewed sentence-based playback, stable captions between sentences, above-speaker bubbles, voice locale labels, answer-preview animation, hint wiring and microphone lifecycle. Seven independent synthetic lifecycle checks and 11 speech unit tests passed. No blocking lifecycle bug remained. The review explicitly does not establish real recognition or perceived pronunciation quality; see [device evidence](VOICE_DEVICE_CHECK.md).

Final voice delta: the monitor verified Thomas beats local Jacques with shortened browser IDs, exact French region beats enhanced Canadian French, and other languages remain excluded. Compact/reduced preferences depend on metadata availability. No blocking source issue remained; no acoustic pass was claimed.

## Local speech and character journey follow-up

The monitor independently reviewed local transcription validation, Origin/session checks, bounded streamed input, argument-based child processes, cancellation and temporary-file cleanup. It passed 13 synthetic media/capture lifecycle checks, including recorded audio playback, fallback and capture transitions. It also checked that both submit and saved-request retry share the response handler, retain unmatched drafts and display route feedback.

For character journeys it inspected 1,296 server scene views, 360 paired pre-choice views, 144 explicit transfer-practice views and 40 inherited suitcase chapter-two views. Branches remained neutral before choice, transfer scenes were introduced, inherited continuity held and French names stayed localized. It verified all 1,147 active manifest clips exist as nonempty PCM WAV files with complete authored coverage. No blocking source issue remained. These counts are independent structural checks, not human story-engagement or native-voice approval.

Final server validation review: the monitor passed all five transcription tests and confirmed punctuation-only output returns NO_SPEECH. It found no blockers in the retained-response handling, six character journeys, current pack or documentation limits.

## Immersive flow and direct beginner voice review

The monitor independently rechecked 1,296 scene views, 288 paired pre-choice narratives, 144 explicit practice scenes and 40 inherited suitcase settings. It verified 6,614 actual NPC/narration segments map to the 1,735-clip collector, with no punctuation-only segment. The visible plot beat, mission, earned discoveries, route recap, contextual speakers, character continuity, letter-sender reveal and neighbour gift payoff addressed the engagement gaps it identified. This is a structural/editorial assessment, not measured human engagement.

Four optional-meter lifecycle checks passed with absent/suspended/failing Web Audio and late callbacks. Independent engine tests confirmed near variants advance only as speech in all four languages, with typed grading unchanged. Its bounded authored-contrast audit passed 230 mutations with zero observed false passes after fixes to nouns, ownership, colours, transport, direction, quantities, preferences and negation.

The direct-submit audit verified the spoken string is supplied directly, duplicates issue one request, a lost response retains its original payload/request ID, new commits cannot overwrite it, and retry releases locks after success. Raw speech is not assigned to the editor. A final mixed final/interim-tail case was identified and fixed: a completed prefix cannot submit while an unfinished tail remains. Broader human accent accuracy and fluent-language sign-off remain open.

Final main-agent verification: the frozen build passed all 47 browser cases, including four actual MediaRecorder→Whisper→automatic-gameplay paths, with no skips. The monitor's final bounded review reported no remaining concrete blocker; it did not claim human Japanese accuracy.

## Beginner matching and player revision

The monitor identified natural paraphrase rejections, six additional introduction/order/location aliases, a Japanese owner-free alias that erased canonical ownership, and prompt/task mismatches. The fixes were independently rechecked: **44/44** natural variants accepted, **274/274** meaning-changing contrasts rejected with actual skills/options, and **270/270** known critical mutations rejected by the guided-choice conflict check. Sixteen contextual prompt rows were aligned in all four target languages and English; task IDs/models/routes stayed stable. The current corpus was regenerated and validated at **1,755** clips.

The guided French flow rejected absent/wrong choices, conflicting café speech and punctuation-only input. A correct selected reply plus a non-conflicting rough attempt advanced once, explicitly recorded recognition/selection, and replayed idempotently. It does not claim a pronunciation match or independent recall. The monitor found the revised scene, compact journey, prominent/fixed microphone, secondary typing and nearby feedback clearer in desktop/mobile screenshots. No remaining blocker was found in this bounded audit; human accent and fluent review remain open.

## Real beginner-audio follow-up

The monitor independently reviewed the actual generated-input artifacts and the two production fixes discovered by the real pipeline: hallucinated text from silence, and Japanese hesitation rendered as a leading 8. It checked the PCM energy gate with extra odd-metadata/DC/quiet/transient cases, then tested the Japanese artifact forms and explicit-counter/value/ownership boundaries. The authored audit still rejected 274 matcher contrasts and 270 guided critical mutations. These are bounded structural/behavioural checks; real-human accent accuracy remains open. See TEST_RESULTS.md for final chapter receipts, matched-versus-guided counts and exact run boundaries.

## Clean final-build end-to-end rerun

The main agent then ran the complete final build without partial-run aggregation: 65/65 browser tests passed with no skips in 8.8 minutes, alongside 134 unit tests. This includes all eight generated beginner chapter profiles, four unselected real-speech openings, 20-second automatic sending, actual WAV caption/actor playback, retry/version guards and the new failed-bootstrap recovery test. The current speech matrix has 56 advances: 39 goal-matched and 17 explicitly guided. These are main-agent execution results; the earlier independent reviews above describe their own bounded snapshots. Final artifacts are preserved in data/qa/end-to-end-final. No new human microphone accuracy result is claimed.
# France pilot review — December 10, 2026

The user-requested independent monitoring agent reviewed the new France world, narrative, server actions and speech flow. Its initial review found a replay/version collision, known wrong greetings admitted by guided fallback, a final direction inconsistent with the map, pointer-only discoveries and a stale cancellation notice. All were fixed. Its read-only recheck reported no remaining must-fix findings: all 14 authored foils reject even with the correct model selected; all nine spawn/destination/discovery points are mutually reachable; the final café-left direction agrees with the tram location; action requests require the current run UUID and version; discoveries are named and keyboard-operable; cancellation feedback clears; joining the table walks back to lodging.

The main-agent playback test additionally exposed empty newly generated WAV files. Generation now requires a nontrivial PCM signal before reuse/publication; the corpus check verifies actual signals rather than headers alone. The agent inspected these checks, but did not claim to run the full browser suite or listen as a native human reviewer. See [France verification](FRANCE_PILOT_TESTS.md) for executed evidence. Earlier reviews below remain historical.


## Held-key recheck — December 10, 2026

The monitor narrowly reviewed the key-repeat fix and new ArrowRight/d/D regressions. It confirmed active steps can finish while a key remains pressed, fresh direction presses can interrupt, and uppercase letter lookup preserves arrow keys. Tests assert movement before releasing the key and release it in finally. The reviewer reported no remaining must-fix issue; browser execution results are the main agent’s separately recorded evidence.
