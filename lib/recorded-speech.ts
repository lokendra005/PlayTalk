export type SpeechRecordings = {
  version: 1;
  pack: string;
  voices: Record<string, string>;
  clips: string[];
};
export function isSpeechRecordings(value: unknown): value is SpeechRecordings {
  if (!value || typeof value !== "object") return false;
  const m = value as Partial<SpeechRecordings>;
  return (
    m.version === 1 &&
    typeof m.pack === "string" &&
    /^[a-f0-9]{16}$/.test(m.pack) &&
    !!m.voices &&
    typeof m.voices === "object" &&
    Object.values(m.voices).every((v) => typeof v === "string") &&
    Array.isArray(m.clips) &&
    m.clips.length <= 10000 &&
    m.clips.every((id) => typeof id === "string" && /^[a-f0-9]{64}$/.test(id))
  );
}
export async function speechAssetId(locale: string, text: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${locale}\n${text}`),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
