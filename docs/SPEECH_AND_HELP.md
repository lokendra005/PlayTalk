# Narration, speaking practice and English help — v2.2

English is the support language. Target editions use German (de-DE), Spanish (es-ES), Japanese (ja-JP) and French (fr-FR). No paid speech or translation API is required. See [setup](LOCAL_SPEECH.md) and [free alternatives](FREE_SPEECH_OPTIONS.md).

## Story and character journey

All six stories have three acts with personal stakes, a relationship and a growth outcome. English plot narration moves the journey forward; target-language character dialogue follows. Route options remain neutral before selection; consequences appear afterward. Transfer tasks are introduced as short practice scenes rather than unexplained changes of location. Earlier choices and canonical progress remain server-owned. The current plot beat is visible below the scene; the mission and accumulated clues are in the expandable journal. Discoveries unlock after successful responses, survive reload and accumulate across acts; unmatched responses reveal nothing new. Chapter endings resolve the local goal and leave a new question or final emotional payoff. See [story design and flow](IMMERSIVE_STORIES.md).

**Start narrated story** opts into narration on subsequent scene advances. Hint requests and transcription renders do not restart it; Stop narration disables this mode. A one-scene replay remains available. Contextual native dialogue covers every task rather than generic skill instructions. The on-screen speaker changes with the actual participant; actors stay in place through a continuous conversation.

Each sentence starts its caption when actual audio playback begins and advances on completion. A dialogue bubble sits above the active speaker, with English meaning for target dialogue. The full transcript remains readable without audio. Stop, card preview, microphone activation and navigation cancel queued playback and invalidate late callbacks.

Illustrated pose atlases provide walking, listening, pointing, talking and celebration. Pause keeps people visible across transitions; reduced motion disables movement. These are interactive 2D scenes, without phoneme-accurate lip-sync or streamed video.

## Voice output

Automatic playback first uses a versioned, locally generated WAV pack: Audrey (Premium) for French, Anna (Premium) for German, Marisol (Premium) for Spanish, Kyoko (Enhanced) for Japanese and Daniel (Enhanced) for English. The current manifest covers 1,755 distinct sentence/locale clips across all 72 chapter drafts, cards and previews. Pack identity includes voice names, generation rate and format; stale configurations cannot be mislabeled as the current pack.

An explicitly saved browser voice overrides target-language recordings. Missing/unplayable recordings fall back to a matching installed voice; playback failures announce the fallback. Browser voice availability is awaited. Exact locale outranks cross-region quality, and legacy French Jacques/Eloquence and character-effect voices are deprioritized. There is no silent unrelated-language substitution. Normal playback is 1.0, slower practice 0.9.

The current Mac has the named enhanced/premium assets installed. A browser's cached voice inventory need not expose them; recordings avoid that dependency. Native speaker review is still required to judge naturalness and every authored pronunciation. Generated audio is public static demo media; hashes are not access control. Distribution rights and paid-media protection are production gates.

## Response cards and help

Language tasks show three native-text/English-meaning cards, and story routes show two. Tapping pronounces and selects a card without submitting or advancing. Choose **Speak your answer**, then **Stop and send voice**. A complete voice result is checked and submitted directly; no recognition transcript is shown. Typing and **Continue without microphone** remain accessible alternatives. An unmatched typed answer stays in the editor with feedback; an unmatched voice attempt offers another try without copying raw recognition into the editor; retrying a committed request uses the same payload and request ID.

**Get a hint** supplies an English structure clue, **Translate to English** explains the question/meaning, and **Show a model answer** reveals the supported response. Hints are live-announced. Chapter one opens phrase preparation; the in-play model block opens only when requested. Later chapters keep preparation collapsed and require an explicit model request while leaving bilingual cards visible. All help is free. Visible cards make chapter speech/text assisted recall; card fallback is recognition. Answer-hidden free review separately measures independent recall. Transcription never scores accent or fluency.

## Microphone and privacy

With LOCAL_WHISPER=true and valid local dependencies, explicit microphone activation uses MediaRecorder. The microphone privacy disclosure explains local processing; only the normal browser microphone permission is needed. States distinguish connecting, recording and processing. Capture stops after 20 seconds; **Stop** ends input and starts transcription. Local Whisper produces an internal final result which submits directly. Raw interim/final recognition text is not shown. Capture ends and sends after 20 seconds if not stopped sooner. Cancel recording discards capture/transcription before submission. An optional Web Audio input meter shows whether the browser is receiving a signal. A flat meter prompts input/permission checks; sound detection is not speech recognition or an accent score. Missing or suspended Web Audio never blocks capture, and its context/timer closes on Stop/cancel.

Audio is uploaded to this PlayTalk server. In the current loopback demo it stays on the Mac. The server uses a private temporary directory, converts at most 22 seconds and invokes multilingual Whisper with the active locale. Input is limited to 2 MiB and permitted audio types. No expected answer is supplied to recognition. Before inference, the converted PCM must contain at least 60 ms of varying audio above a low floor; this prevents silence from producing a hallucinated sentence that could trigger guided progress. It is a near-silence safeguard, not a speech/music/noise classifier. Temporary input, converted audio and transcript files are deleted after processing, failure or cancellation; no durable recording or submitted response text is stored in the learning database. Request cancellation stops processing. One transcription runs at a time.

When local recognition is unavailable, the app feature-detects browser SpeechRecognition and discloses that the browser vendor may process audio remotely. This fallback processes results internally, submits final results only, and uses a 30-second startup timeout, 20-second capture and five-second finalization timeout. Local upload/processing has an 80-second client timeout, with server conversion/recognition limits of 15/60 seconds. Permission, service, silence and cancellation failures preserve typed work.

Known-file calibration and real device observations are separated from human accuracy in [device checks](VOICE_DEVICE_CHECK.md). Browser mocks establish control flow, not acoustic quality.

## Implementation

content/journey.ts authors story arcs; content/scene-script.ts assigns participants; content/dialogue.ts supplies the 108 contextual task exchanges in all four target languages. content/speech.ts and scripts/generate-audio.ts collect/generate the pack; lib/recorded-speech.ts validates manifests and hashes text. components/use-speech.ts coordinates media, captions and capture; lib/local-recognition.ts records; lib/server/transcription.ts validates/transcribes/cleans up. components/story-scene.tsx renders actors and bubbles. content/english.ts and content/choices.ts provide authored help/cards.

Support masks: 1 model/legacy assistance, 2 hint, 4 English meaning, 8 visible cards. Saved edition IDs, versions, first completions and billing identity remain stable.

## Beginner speech acceptance

The player is speech-first: scene/bubble and plot on the left, the current question, free hints, bilingual replies and a prominent microphone on the right. On phones the microphone stays in the bottom bar. Typing, the full transcript, playback settings and the clue journal expand on request.

Speech matching uses the task goal as well as bounded spelling differences. Native location paraphrases, polite requests, short colours/names, equivalent numeric forms and common introduction wording work in all four languages. Known quantities, owners, destinations, polarity and other critical contrasts remain protected. The primary answer's explicit owner cannot be bypassed by an owner-free alternative.

Selecting a reply also enables **guided speaking**. If a voice attempt is not matched, the server can use the selected correct reply only when the recognized phrase has bounded spelling similarity as well as compatible meaning. Polite endings are excluded from that comparison when the model has substantive content. Random sentences, filler alone and a polite phrase without the required content retry the same task. It resolves the choice against the current server-authored options; empty/punctuation-only speech, a wrong or stale option, or an explicit conflicting destination/quantity/owner do not gain this fallback. Route choices use the same bounded selected-reply check. Recognizable hesitation plus a valid short lesson noun is supported in all four languages. Feedback explicitly says the chosen reply was used; evidence records recognition/selection, rather than spoken recall. This keeps beginner story practice moving without claiming pronunciation mastery. The selection is frozen while recording or retrying a pending request.

Speech-only matching accepts small pronunciation/recognition differences, spacing/Latin diacritics, some omitted letters and common Japanese kana/kanji renderings. It compares the supported model and approved alternatives, rejects a result at least as close to an offered distractor, and protects known number/quantity, colour, direction, object/location, ownership, preference polarity and negation/without contrasts. Written answers and independent review keep their prior grading. This is a bounded lesson matcher, not general semantic understanding or a pronunciation score. The recognizer is not prompted with the expected answer.

A voice completion supplies its text directly to one versioned gameplay request, avoiding stale editor state. Capture errors and interim-only browser results do not submit. A lost response retains the same request ID/payload for retry, so it cannot advance or bill twice. The microphone is disabled while submission is busy or a saved request is unresolved; scene/navigation cancellation ignores late results.

Actual Japanese audio also exposed an ASR artifact: an initial えーと hesitation became a leading 8 before a suitcase request and a short colour answer. Speech-only matching now accommodates that exact quantity-free seeking pattern and known short colour/location values when the remainder satisfies the task goal. Full-width punctuation is normalized too. Spaces, counters, particles, other digits, time/quantity lessons, conflicting values/owners and typed responses retain their checks. This context-bound accommodation does not establish Japanese number understanding.


## December 10 local routing and first words

The France pilot now starts with three first-word lessons before the neighbourhood unlocks, using a separate NVIDIA Magpie French/English pack. German recognition uses Parakeet v3 after its controlled beginner journeys passed. French/Spanish/Japanese use Whisper: French and Spanish Parakeet probes introduced conflicting words; Japanese is outside Parakeet v3’s language coverage. These choices preserve meaning guards and explicit guided-practice evidence. See [trial details](BEGINNER_JOURNEY_RESEARCH.md) and [setup](LOCAL_SPEECH.md).

Japanese name practice uses マテオです to give recognition a short contextual sentence; the correctly recognized bare name remains accepted. The unrelated transcript 待てよ is not accepted. France garden practice suggests Le banc as a short bench reply after ambiguity; Ah bon stays a retry. These are calibrated content/recovery changes, not expected-answer prompts for recognition.
