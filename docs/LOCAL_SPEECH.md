# Local speech setup — December 10, 2026

The configured Mac demo uses local NVIDIA Parakeet v3 for German recognition and Whisper for French/Spanish/Japanese after comparative trials. The France pilot uses pre-generated NVIDIA Magpie narration/dialogue; the existing four-language library retains its premium/enhanced Apple recordings. No hosted API key or per-request fee is required. Runtime gameplay still supports typing/cards when speech is unavailable.

## Enable NVIDIA speech on this Mac

The current trial installed the official [NeMo-Speech.cpp v0.3.1](https://github.com/NVIDIA/NeMo-Speech.cpp/releases/tag/v0.3.1) macOS aarch64 Metal release under `data/tools/nemo/runtime/nemo-speech-0.3.1-macos-aarch64-metal/`. The release archive’s published SHA-256 was verified before extraction. Install the matching official release for another platform; do not copy a Mac binary to Linux. Parakeet weights are at `data/models/parakeet-tdt-0.6b-v3.q8_0.gguf`; [trial notes](BEGINNER_JOURNEY_RESEARCH.md) record the checksum. Keep the Whisper/FFmpeg setup below for French/Spanish/Japanese.

```dotenv
LOCAL_PARAKEET=true
PARAKEET_BIN=./data/tools/nemo/runtime/nemo-speech-0.3.1-macos-aarch64-metal/bin/nemo-speech
PARAKEET_MODEL_PATH=./data/models/parakeet-tdt-0.6b-v3.q8_0.gguf
LOCAL_WHISPER=true
```

For a fresh model install, the native CLI downloads and checks its pinned artifacts. Set `NEMO_SPEECH_MODEL_DIR` to a workspace directory, run `nemo-speech pull parakeet-tdt`, and set `PARAKEET_MODEL_PATH` to the resulting q8 GGUF path printed by the command. `nemo-speech pull magpie` also downloads the matching tokenizer and NanoCodec. The France audio generator sets its cache to `data/models/nemo`.

```sh
NEMO_SPEECH_MODEL_DIR="$PWD/data/models/nemo" data/tools/nemo/runtime/nemo-speech-0.3.1-macos-aarch64-metal/bin/nemo-speech pull magpie
npm run audio:france:generate
npm run audio:france:validate
```

Generation uses v2607/F16, Sofia (`fr-FR`), John (`en-US`) and seed 42 (seed 7 for three explicitly fingerprinted readback repairs), validating actual PCM before atomically publishing `public/audio/france-manifest.json`. It resumes valid clips. The English request locale remains `en-GB` for existing content IDs; the manifest accurately identifies the generated US narrator. The existing catalog manifest remains separate. The downloaded release lacks Japanese Magpie tokenization; Japanese playback stays on Kyoko, and no unsupported Parakeet call is made for Japanese. `/api/speech/status` reports availability/provider per target locale without exposing file paths. Disable `LOCAL_PARAKEET` to return supported locales to the configured Whisper engine, then restart.

## Generate the catalog voice pack on macOS

In System Settings → Accessibility → Read & Speak → System voice information, download these official voices: Audrey (Premium), French France; Anna (Premium), German Germany; Marisol (Premium), Spanish Spain; Kyoko (Enhanced), Japanese Japan; Daniel (Enhanced), English UK. The system's unrelated default voice need not change.

```sh
npm run audio:generate
npm run audio:validate
```

The generator uses macOS say with four bounded workers, reuses valid clips and atomically publishes public/audio/manifest.json. WAVs are keyed by SHA-256 of locale plus sentence inside a pack directory fingerprinted from voice/rate/format settings. The current catalog pack has 1,844 unique clips. The France-specific Magpie pack has 92. A text or journey change requires regeneration and validation. Files are ignored by Git; package the intended assets explicitly for a demo on another machine. Runtime WAV playback is portable; generation requires these Mac voices. This is public demo audio, including paid-story clips; hashes are not access control. Voice-output distribution rights and paid-media authorization require review before public hosting.

## Install local recognition

On this Apple Silicon Mac:

```sh
brew install whisper.cpp ffmpeg
mkdir -p data/models
curl -L --fail https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin -o data/models/ggml-large-v3-turbo-q5_0.bin
shasum data/models/ggml-large-v3-turbo-q5_0.bin
```

Use the multilingual large-v3-turbo q5 model, not small.en. The expected SHA-1 is e050f7970618a659205450ad97eb95a18d69c9ee (about 547 MiB). Verify it against the [official model list](https://github.com/ggml-org/whisper.cpp/tree/master/models) before use. The model is ignored local data.

Add to the existing ignored .env.local without overwriting other settings:

```dotenv
LOCAL_WHISPER=true
WHISPER_BIN=/opt/homebrew/bin/whisper-cli
FFMPEG_BIN=/opt/homebrew/bin/ffmpeg
WHISPER_MODEL_PATH=./data/models/ggml-large-v3-turbo-q5_0.bin
```

Restart the server after changing environment settings. Intel Macs/Linux need their actual binary paths. CPU inference may be slower. The server must have persistent local binaries/model and temporary writable disk; this is not a static or lightweight serverless deployment.

## What the learner sees

Choose Speak your answer, grant the normal browser microphone permission, speak, then Stop and send voice. Stop sends the voice answer directly after local recognition. Raw recognized text is not displayed or inserted into the editor. The server accepts native paraphrases and close supported speech. With a selected correct reply, guided speaking still requires compatible meaning and bounded similarity to the phrase. A selected card cannot make random speech, filler or an unrelated polite phrase pass. Feedback labels guided support separately from a meaning match. Recognizable hesitation plus a valid short noun is allowed; a shorter retry is offered when recognition loses the intended words. Typing keeps the existing exact/approved-variant grading. Connecting, recording and processing are distinct. The optional live input meter shows received signal; a flat meter suggests checking the browser’s input device/permission. It does not measure pronunciation. Web Audio failure never blocks recording. Silence/errors preserve typed work; unmatched submissions preserve the draft. Microphone use cancels narration so the app does not record its own speaker. Capture also ends automatically at 20 seconds and sends a clear result; empty/error/partial browser results do not submit.

Capture is bounded to 20 seconds and 2 MiB. The same-origin endpoint validates session, Origin, locale and audio type; converts up to 22 seconds with FFmpeg and runs the configured recognizer. Whisper is given the selected language; Parakeet v3 detects its supported languages. The converted WAV is forced to mono 16-bit PCM at 16 kHz. A low-signal check requires at least 60 ms of varying audio above a very low floor before invoking the recognizer, preventing silence/DC/spikes from being mistaken for a response. This is a near-silence safeguard, not general voice activity detection. Server conversion/recognition timeouts are 15/60 seconds, with an 80-second client processing timeout. One local inference runs at a time. No expected answer is passed to recognition.

Audio goes to the configured PlayTalk server. In this loopback setup it remains on the Mac. It is held in memory and private temporary files during processing, then input, converted audio and transcript are deleted on success/failure/cancellation. No durable user audio or submitted response text is stored in the learning database. Moving the server elsewhere changes where audio is processed and requires accurate privacy disclosures and HTTPS.

When local recognition is disabled/unavailable, supported browsers can use their own recognition service; that may transmit audio to the browser vendor and is disclosed in Microphone privacy. Browser service availability is not guaranteed. The prior embedded-browser network error is why a local recognizer was added.

See [device evidence](VOICE_DEVICE_CHECK.md), [test results](TEST_RESULTS.md), [security](SECURITY.md) and [release gates](RELEASE_GATES.md). Known synthesized-phrase checks are calibration, not broad human accuracy or fluent pronunciation approval. The user confirmed one correct French human microphone phrase; other human accent coverage remains unverified.

## Reproduce the real software speech pipeline

With the local binaries/model and generated pack installed:

```sh
PLAYTALK_REAL_SPEECH=true npm run test:e2e
```

On the current Mac this enables four authored-audio baseline tests, eight first-chapter beginner stress runs, one real 20-second automatic-send case and two complete ten-task France pilot voice runs. The beginner fixtures use installed macOS voices and FFmpeg to create hesitant/omitted-grammar phrases and English-voiced phonetic approximations. Both sets pass through real Web Audio, MediaRecorder, authenticated local transcription and actual gameplay. The final France regression requires first-attempt advancement of the original probes; it does not replace misses with native model audio. Both routes, silence/wrong-object recovery, hidden transcripts, stable progress and one lost-commit retry are checked. A hesitant opening in each locale runs without a selected card; remaining previews support guided practice. These controlled synthetic tests use isolated test SQLite and no physical microphone or paid API. Ordinary npm run test:e2e skips the 13 opt-in cases. Running just tests/e2e/real-speech.spec.ts needs the generated pack/recognizer but does not generate new system-voice fixtures. Synthetic browser-service tests remain isolated from this local backend.
