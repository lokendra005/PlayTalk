export const localeIds = ["es-ES", "fr-FR", "de-DE", "ja-JP"] as const;
export type Locale = (typeof localeIds)[number];
export const languages: Record<
  Locale,
  {
    name: string;
    nativeName: string;
    voiceKey: "voiceEs" | "voiceFr" | "voiceDe" | "voiceJa";
    preview: string;
    bridge: [string, string];
  }
> = {
  "es-ES": {
    name: "Spanish",
    nativeName: "Español",
    voiceKey: "voiceEs",
    preview: "Hola. Busco mi maleta.",
    bridge: ["Hola", "Gracias"],
  },
  "fr-FR": {
    name: "French",
    nativeName: "Français",
    voiceKey: "voiceFr",
    preview: "Bonjour. Je cherche ma valise.",
    bridge: ["Bonjour", "Merci"],
  },
  "de-DE": {
    name: "German",
    nativeName: "Deutsch",
    voiceKey: "voiceDe",
    preview: "Hallo. Ich suche meinen Koffer.",
    bridge: ["Hallo", "Danke"],
  },
  "ja-JP": {
    name: "Japanese",
    nativeName: "日本語",
    voiceKey: "voiceJa",
    preview: "こんにちは。私のスーツケースを探しています。",
    bridge: ["こんにちは", "ありがとう"],
  },
};
