"use client";
import { languages, type Locale } from "@/lib/locales";
import { useEffect, useRef, useState } from "react";
import { recordLocally } from "@/lib/local-recognition";
import {
  isSpeechRecordings,
  speechAssetId,
  type SpeechRecordings,
} from "@/lib/recorded-speech";
import {
  rankedVoices,
  speechError,
  transcript,
  speechSegments,
  type RecognitionResult,
} from "@/lib/speech";
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
function releaseMedia(audio: HTMLAudioElement | null) {
  if (!audio) return;
  audio.onplaying = null;
  audio.onended = null;
  audio.onerror = null;
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
}
async function readyVoice(
  synth: SpeechSynthesis,
  language: string,
  preferred?: string,
) {
  if (!synth.getVoices().length)
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        synth.removeEventListener("voiceschanged", done);
        resolve();
      };
      synth.addEventListener("voiceschanged", done);
      const timer = setTimeout(done, 1500);
    });
  const voices = rankedVoices(synth.getVoices(), language);
  return voices.find((voice) => voice.voiceURI === preferred) || voices[0];
}
export function useSpeech({
  locale,
  audio,
  slow,
  preferredVoice,
  recordingManifest = "/audio/manifest.json",
  scope,
  onTranscript,
  onNotice,
}: {
  locale: string;
  audio: boolean;
  slow: boolean;
  preferredVoice?: string;
  recordingManifest?: string;
  scope: string;
  onTranscript: (text: string) => void;
  onNotice: (message: string) => void;
}) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]),
    [recordings, setRecordings] = useState<SpeechRecordings | null>(null),
    [localRecognition, setLocalRecognition] = useState(false),
    [micLevel, setMicLevel] = useState<number | null>(null),
    [micHeard, setMicHeard] = useState(false),
    [micPhase, setMicPhase] = useState<
      "idle" | "starting" | "listening" | "processing"
    >("idle"),
    [speaking, setSpeaking] = useState(false),
    [audioLoading, setAudioLoading] = useState(false),
    [caption, setCaption] = useState(""),
    [spokenLocale, setSpokenLocale] = useState(locale);
  const recognition = useRef<Recognition | null>(null),
    localCapture = useRef<ReturnType<typeof recordLocally> | null>(null),
    utterance = useRef<SpeechSynthesisUtterance | null>(null),
    timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const playbackRequest = useRef(0);
  const media = useRef<HTMLAudioElement | null>(null);
  const mediaTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const completion = useRef<((ok: boolean) => void) | null>(null);
  const callbacks = useRef({ onTranscript, onNotice });
  useEffect(() => {
    callbacks.current = { onTranscript, onNotice };
  }, [onTranscript, onNotice]);
  useEffect(() => {
    let alive = true;
    void fetch(recordingManifest, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((value) => {
        if (alive && isSpeechRecordings(value)) setRecordings(value);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [recordingManifest]);
  useEffect(() => {
    let alive = true;
    void fetch("/api/speech/status")
      .then((r) => r.json())
      .then((result) => {
        if (alive)
          setLocalRecognition(
            result.ok &&
              (result.data?.languages?.[locale]?.available ??
                result.data?.available) === true,
          );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [locale]);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const update = () => setVoices(synth.getVoices());
    const initial = setTimeout(update, 0);
    synth.addEventListener("voiceschanged", update);
    return () => {
      clearTimeout(initial);
      synth.removeEventListener("voiceschanged", update);
    };
  }, []);
  function stopAudio() {
    completion.current?.(false);
    completion.current = null;
    playbackRequest.current++;
    utterance.current = null;
    releaseMedia(media.current);
    media.current = null;
    clearTimeout(mediaTimeout.current);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
    setAudioLoading(false);
  }
  function cancelMic() {
    localCapture.current?.cancel();
    localCapture.current = null;
    clearTimeout(timeout.current);
    const r = recognition.current;
    recognition.current = null;
    if (r) {
      r.onstart = null;
      r.onend = null;
      r.onresult = null;
      r.onerror = null;
      r.abort();
    }
    setMicPhase("idle");
  }
  useEffect(
    () => () => {
      localCapture.current?.cancel();
      localCapture.current = null;
      clearTimeout(timeout.current);
      const r = recognition.current;
      recognition.current = null;
      if (r) {
        r.onstart = null;
        r.onend = null;
        r.onresult = null;
        r.onerror = null;
        r.abort();
      }
      playbackRequest.current++;
      completion.current?.(false);
      completion.current = null;
      utterance.current = null;
      releaseMedia(media.current);
      media.current = null;
      clearTimeout(mediaTimeout.current);
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setSpeaking(false);
      setAudioLoading(false);
      setMicPhase("idle");
    },
    [scope],
  );
  useEffect(() => {
    if (!audio) {
      playbackRequest.current++;
      completion.current?.(false);
      completion.current = null;
      utterance.current = null;
      releaseMedia(media.current);
      media.current = null;
      clearTimeout(mediaTimeout.current);
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      const reset = setTimeout(() => {
        setSpeaking(false);
        setAudioLoading(false);
      }, 0);
      return () => clearTimeout(reset);
    }
  }, [audio]);
  async function speak(text: string, language = locale): Promise<boolean> {
    if (!audio) {
      callbacks.current.onNotice(
        "Phrase audio is off. Enable it in Settings to listen.",
      );
      return false;
    }
    cancelMic();
    stopAudio();
    const attempt = playbackRequest.current;
    setAudioLoading(true);
    try {
      const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
      const recordedName =
        (language !== locale || !preferredVoice) &&
        recordings?.voices[language];
      let voice =
        !recordedName && synth
          ? await readyVoice(synth, language, preferredVoice)
          : undefined;
      if (attempt !== playbackRequest.current) return false;
      if (!voice && !recordedName) {
        callbacks.current.onNotice(
          `No ${languages[language as Locale]?.name || "English"} voice is available. Install a voice for this language in your device’s speech settings, then reload.`,
        );
        return false;
      }
      // Sentence-sized playback keeps captions aligned even when voices omit boundary events.
      const sentences = speechSegments(text);
      for (const [index, sentence] of sentences.entries()) {
        if (attempt !== playbackRequest.current) return false;
        if (recordedName && recordings) {
          const id = await speechAssetId(language, sentence);
          if (attempt !== playbackRequest.current) return false;
          if (recordings.clips.includes(id)) {
            const a = new Audio(`/audio/${recordings.pack}/${id}.wav`);
            media.current = a;
            a.playbackRate = slow ? 0.9 : 1;
            const played = await new Promise<boolean>((resolve) => {
              completion.current = resolve;
              const finish = (ok: boolean) => {
                if (media.current !== a) return;
                clearTimeout(mediaTimeout.current);
                media.current = null;
                releaseMedia(a);
                completion.current = null;
                if (!ok || index === sentences.length - 1) setSpeaking(false);
                resolve(ok);
              };
              a.onplaying = () => {
                if (media.current !== a) return;
                clearTimeout(mediaTimeout.current);
                mediaTimeout.current = setTimeout(() => finish(false), 120000);
                setSpokenLocale(language);
                setCaption(sentence);
                setAudioLoading(false);
                setSpeaking(true);
              };
              a.onended = () => finish(true);
              a.onerror = () => finish(false);
              mediaTimeout.current = setTimeout(() => finish(false), 15000);
              void a.play().catch(() => finish(false));
            });
            if (played) continue;
            if (attempt !== playbackRequest.current) return false;
            callbacks.current.onNotice(
              "The recorded voice could not play. Using your device voice; check audio playback permission if this repeats.",
            );
          }
        }
        if (!voice && synth)
          voice = await readyVoice(synth, language, preferredVoice);
        if (attempt !== playbackRequest.current) return false;
        if (!synth || !voice) {
          callbacks.current.onNotice(
            "This recording is unavailable and no matching device voice is installed. The phrase and English meaning remain available.",
          );
          return false;
        }
        const u = new SpeechSynthesisUtterance(sentence);
        utterance.current = u;
        u.voice = voice;
        u.lang = voice.lang;
        u.rate = slow ? 0.9 : 1;
        u.pitch = 1;
        u.volume = 1;
        setSpokenLocale(language);
        const finished = await new Promise<boolean>((resolve) => {
          completion.current = resolve;
          u.onstart = () => {
            if (utterance.current === u) {
              setCaption(sentence);
              setAudioLoading(false);
              setSpeaking(true);
            }
          };
          u.onend = () => {
            if (utterance.current === u) {
              if (index === sentences.length - 1) setSpeaking(false);
              utterance.current = null;
              completion.current = null;
              resolve(true);
            }
          };
          u.onerror = (e) => {
            if (utterance.current !== u) return;
            setSpeaking(false);
            utterance.current = null;
            completion.current = null;
            resolve(false);
            if (!["canceled", "interrupted"].includes(e.error))
              callbacks.current.onNotice(
                "This voice could not play. Try another voice in Voice & playback, or use an installed voice when offline.",
              );
          };
          try {
            synth.speak(u);
          } catch {
            setSpeaking(false);
            utterance.current = null;
            completion.current = null;
            resolve(false);
            callbacks.current.onNotice(
              "This voice could not start. Choose another available voice.",
            );
          }
        });
        if (!finished) return false;
      }
      return attempt === playbackRequest.current;
    } finally {
      if (attempt === playbackRequest.current) setAudioLoading(false);
    }
  }
  function stopMic(r: Recognition) {
    if (recognition.current !== r || micPhase === "processing") return;
    clearTimeout(timeout.current);
    setMicPhase("processing");
    callbacks.current.onNotice("Checking your voice answer…");
    timeout.current = setTimeout(() => {
      if (recognition.current === r) r.onerror?.({ error: "end-timeout" });
    }, 5000);
    try {
      r.stop();
    } catch {
      r.onerror?.({ error: "aborted" });
    }
  }
  function mic() {
    if (localCapture.current) {
      if (micStarting) cancelMic();
      else localCapture.current.stop();
      return;
    }
    if (localRecognition) {
      stopAudio();
      setMicPhase("starting");
      setMicLevel(null);
      setMicHeard(false);
      callbacks.current.onNotice(
        "Connecting to the microphone… Allow access if your browser asks.",
      );
      const capture = recordLocally(locale, {
        onLevel: (level) => {
          if (localCapture.current !== capture) return;
          setMicLevel(level);
          if (level > 0.03) setMicHeard(true);
        },
        onReady: () => {
          if (localCapture.current === capture) {
            setMicPhase("listening");
            callbacks.current.onNotice(
              `Recording in ${languages[locale as Locale]?.name}… Stop to send your voice answer.`,
            );
          }
        },
        onProcessing: () => {
          if (localCapture.current === capture) {
            setMicPhase("processing");
            callbacks.current.onNotice(
              "Understanding your voice answer on this Mac…",
            );
          }
        },
        onResult: (text) => {
          if (localCapture.current === capture) {
            callbacks.current.onTranscript(text);
            callbacks.current.onNotice("Checking your meaning…");
          }
        },
        onError: (message) => {
          if (localCapture.current === capture)
            callbacks.current.onNotice(message);
        },
        onFinish: () => {
          if (localCapture.current === capture) {
            localCapture.current = null;
            setMicPhase("idle");
          }
        },
      });
      localCapture.current = capture;
      return;
    }
    if (recognition.current) {
      if (micStarting) cancelMic();
      else stopMic(recognition.current);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const C = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!C) {
      callbacks.current.onNotice(
        "Speech recognition is unavailable in this browser. Try Chrome, type, or choose a response.",
      );
      return;
    }
    stopAudio();
    const r = new C();
    recognition.current = r;
    r.lang = locale;
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 3;
    let text = "",
      unfinished = false,
      failed = false;
    r.onstart = () => {
      if (recognition.current !== r) return;
      clearTimeout(timeout.current);
      setMicPhase("listening");
      callbacks.current.onNotice(
        `Listening in ${languages[locale as Locale]?.name || "the selected language"}… Speak one response, then stop to send it.`,
      );
      timeout.current = setTimeout(() => {
        if (recognition.current === r) stopMic(r);
      }, 20000);
    };
    r.onresult = (e) => {
      if (recognition.current !== r) return;
      const results = Array.from(e.results);
      unfinished = results.some(
        (result) => !result.isFinal && Boolean(result[0]?.transcript.trim()),
      );
      text = transcript(results.filter((result) => result.isFinal));
    };
    r.onerror = (e) => {
      if (recognition.current !== r) return;
      failed = true;
      clearTimeout(timeout.current);
      recognition.current = null;
      r.onstart = null;
      r.onend = null;
      r.onresult = null;
      r.onerror = null;
      r.abort();
      setMicPhase("idle");
      callbacks.current.onNotice(speechError(e.error));
    };
    r.onend = () => {
      if (recognition.current !== r) return;
      clearTimeout(timeout.current);
      recognition.current = null;
      setMicPhase("idle");
      if (text && !unfinished) {
        callbacks.current.onTranscript(text);
        if (!failed) callbacks.current.onNotice("Checking your meaning…");
      } else if (!failed)
        callbacks.current.onNotice(
          unfinished
            ? "The voice response was incomplete. Please try saying it once more."
            : speechError("no-speech"),
        );
    };
    try {
      setMicPhase("starting");
      callbacks.current.onNotice(
        "Connecting to the microphone… Allow access if your browser asks.",
      );
      timeout.current = setTimeout(() => {
        if (recognition.current === r) r.onerror?.({ error: "start-timeout" });
      }, 30000);
      r.start();
    } catch {
      clearTimeout(timeout.current);
      r.onstart = null;
      r.onend = null;
      r.onresult = null;
      r.onerror = null;
      recognition.current = null;
      setMicPhase("idle");
      callbacks.current.onNotice(
        "The microphone could not start. Check permission and try again, or type your response.",
      );
    }
  }
  const recording = micPhase !== "idle",
    micStarting = micPhase === "starting",
    micStopping = micPhase === "processing",
    options = rankedVoices(voices, locale),
    selected = options.find((v) => v.voiceURI === preferredVoice) || options[0];
  return {
    speak,
    mic,
    stopAudio,
    recording,
    micStarting,
    micStopping,
    speaking,
    audioLoading,
    caption,
    spokenLocale,
    voices: options,
    selected,
    recordedVoice: !preferredVoice ? recordings?.voices[locale] : undefined,
    localRecognition,
    cancelRecording: cancelMic,
    micLevel,
    micHeard,
  };
}
