export type VoiceInfo = {
  name: string;
  lang: string;
  voiceURI: string;
  localService: boolean;
  default: boolean;
};
const tag = (s: string) => s.replaceAll("_", "-").toLowerCase();
export function rankedVoices<T extends VoiceInfo>(
  voices: T[],
  locale: string,
): T[] {
  const target = tag(locale),
    language = target.split("-")[0];
  function score(v: T) {
    return (
      (/natural|neural|enhanced|premium|google/i.test(v.name) ? 80 : 0) +
      (/enhanced|premium|siri/i.test(v.voiceURI) ? 80 : 0) -
      (/eloquence/i.test(v.voiceURI) || (v.localService && v.name === "Jacques")
        ? 300
        : 0) -
      (/super-compact/i.test(v.voiceURI) ? 20 : 0) +
      (/mónica|monica|thomas|jacques|paulina|amélie|anna|petra|markus|kyoko|otoya|daniel|samantha|rishi/i.test(
        v.name,
      )
        ? 35
        : 0) +
      (v.default ? 5 : 0) -
      (/^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|albert|bad news|good news|boing|bubbles|bells|cellos|zarvox|whisper)\b/i.test(
        v.name,
      )
        ? 250
        : 0)
    );
  }
  return voices
    .filter((v) => tag(v.lang).split("-")[0] === language)
    .sort(
      (a, b) =>
        Number(tag(b.lang) === target) - Number(tag(a.lang) === target) ||
        score(b) - score(a) ||
        a.name.localeCompare(b.name),
    );
}
export function speechError(code: string) {
  return (
    (
      {
        "not-allowed":
          "Microphone access was denied. Allow it in your browser’s site settings, then try again.",
        "service-not-allowed":
          "This browser’s speech service is unavailable. Try Chrome or use a typed response.",
        "audio-capture":
          "No microphone is available. Check your microphone connection and browser settings.",
        "start-timeout":
          "The microphone did not start. Check browser permission and your input device, then try again. Your typed response is preserved.",
        "end-timeout":
          "The speech service did not finish. Any received transcript is available to edit; try again or type your response.",
        network:
          "The browser’s speech service could not connect. Check your internet connection. If you are using an in-app browser, open this page in Google Chrome and allow microphone access. Your typed response is preserved.",
        "no-speech":
          "No speech was detected. Move closer to the microphone and try again.",
        "language-not-supported":
          "This speech service does not support the story language. Use a typed response.",
        aborted: "Recording stopped. Your response has not been submitted.",
      } as Record<string, string>
    )[code] ||
    "Speech recognition could not finish. Try again or type your response."
  );
}
export type RecognitionResult = {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript: string; confidence: number };
};
export function transcript(results: ArrayLike<RecognitionResult>) {
  return Array.from(results)
    .map((r) => r[0]?.transcript.trim() || "")
    .filter(Boolean)
    .join(" ");
}
export function speechSegments(text: string) {
  return (text.match(/[^.!?。！？]+[.!?。！？]*[”’"')\]）」』】]*/gu) || [])
    .map((sentence) => sentence.trim())
    .filter((sentence) => /[\p{L}\p{N}]/u.test(sentence));
}
