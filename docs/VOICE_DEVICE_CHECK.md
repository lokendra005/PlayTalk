# Speech evidence — December 9, 2026

The local speech pipeline works with generated audio in all four languages. The user confirmed one correct human French microphone phrase. Broader human accent accuracy and native pronunciation quality remain unverified.

## Current voice output

Official downloaded voices are Audrey (Premium), fr-FR; Anna (Premium), de-DE; Marisol (Premium), es-ES; Kyoko (Enhanced), ja-JP; Daniel (Enhanced), en-GB. A versioned pack covers 1,755 sentence/locale clips across all narration, contextual NPC lines, cards and previews. Real WAV playback drives sentence captions and the speaking actor. This avoids the cached browser inventory that previously selected legacy French Jacques/Eloquence. Native review is still needed to judge every pronunciation.

## Real recognizer comparison

The actual multilingual small model and official large-v3-turbo q5 model were compared on the same twelve authored WAVs: greeting, suitcase response and suitcase-colour question in each language. No expected answer was passed as a prompt.

| Model             | Exact after case/spacing/punctuation normalization | Observed difference                                                   |
| ----------------- | -------------------------------------------------- | --------------------------------------------------------------------- |
| Small             | 10/12                                              | One Spanish accent omitted; German Koffer became Korfe in a question. |
| Large-v3-turbo q5 | 12/12                                              | All matched; roughly 1.6–2.5 seconds per sample.                      |

The local demo now uses the turbo model. Its SHA-1 matched the [official model list](https://github.com/ggml-org/whisper.cpp/tree/master/models): e050f7970618a659205450ad97eb95a18d69c9ee. These are generated-input checks, not a human accuracy score.

## Actual microphone evidence

The Mac has a built-in mono 48 kHz input. Earlier FFmpeg level probes confirmed signal without keeping raw audio. Browser SpeechRecognition failed with an embedded-browser network error, which motivated local Whisper. An embedded-browser MediaRecorder permission attempt also timed out. Native Chrome reached local recording and transcription, but speaker-to-microphone probes returned punctuation; the server now rejects those as no clear speech.

The user then reported that the Chrome input meter moved and Je cherche ma valise produced the correct French text. That is a passed human French check for that phrase/setup. Japanese was reported as mismatched or unfinished without an exact result; the user asked the agent to continue checking rather than request more human samples. No broad human Japanese, German or Spanish accuracy pass is claimed.

## Complete software path

The opt-in real-speech browser tests feed authored audio into a real Web Audio stream, record it with the browser's real MediaRecorder codec, call the authenticated local Whisper endpoint and submit the voice result to the real game API. Spanish, French, German and Japanese each advanced exactly one scene. Recognized text was not displayed in the editor. These tests exercise the software pipeline and its actual model without using a physical microphone or a paid/cloud provider.

The direct voice flow and tolerance were explicitly requested by the user after the earlier editable-transcript flow. Stop/capture completion now submits complete speech automatically. Small lesson-scoped differences can pass; protected words/numbers/ownership/negation and competing choices prevent tested meaning reversals. Interim-only, unfinished or failed browser recognition does not submit. Cancel discards capture/transcription, and lost commits retry with one stable payload.

See [current test results](TEST_RESULTS.md), [local reproduction](LOCAL_SPEECH.md), [speech behavior](SPEECH_AND_HELP.md) and [independent monitoring](MONITOR_REVIEW.md). Real phones, native pronunciation, varied human accents and beginner learning/engagement remain evidence requirements.

The later French retry reached gameplay but was rejected by matching; no raw transcript was retained or displayed. The updated player now accepts native paraphrases and supports an explicit selected-reply guided fallback. Four browser fixtures verify this fallback and its feedback/evidence, including lost-response retry; they do not establish a new human microphone accuracy result. See TEST_RESULTS.md for the final build and checks.

## Near-silence regression and fix

A new real-codec stress test found that a one-second silent capture could make Whisper invent a nonempty stock sentence (French: Sous-titrage Société Radio-Canada). The selected-reply fallback could then advance without a spoken attempt. This was reproduced in all four locale runs. The server now forces mono PCM16LE at 16 kHz after conversion and checks AC energy before inference: at least three 20 ms frames above a low 0.0005 RMS floor. Silence, low floor noise, DC and an isolated spike are rejected; unit checks retain a quiet 60 ms signal and RIFF metadata/padding support. This is a near-silence safeguard rather than general speech detection. Temporary-file cleanup and recognizer release also cover this rejection path.

## Controlled beginner-pronunciation completion

Two generated profiles in each language completed all seven first-chapter actions: hesitant native-voice speech with grammar omissions, and English-voiced phonetic approximations. All 56 voice-driven advances passed in the final 65-case clean browser run; 39 matched the lesson goal and 17 used the explicitly labelled selected-reply fallback. Each language also passed a hesitant opening without a selected card. Both routes, previously stuck station questions, real silence/wrong-object recovery, immutable retry and long-pause 20-second auto-send were exercised. See the matrix and precise run history in TEST_RESULTS.md. These virtual-input/real-codec/real-model checks do not measure a physical microphone or representative human accent accuracy.

The final Japanese accommodation covers observed initial えーと→8 artifacts in a quantity-free suitcase request and known short colour/location values. Full task intent and critical checks still apply; explicit counters, times, wrong values/owners, spacing boundaries and typed grading remain strict. This is a bounded ASR accommodation rather than general numeric understanding. Synthetic-only receipts are retained in the ignored data/qa/end-to-end-final directory.
