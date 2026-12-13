import { describe, it, expect } from "vitest";
import {
  rankedVoices,
  speechError,
  transcript,
  speechSegments,
  type VoiceInfo,
} from "../lib/speech";
import { meaning, languageHint, englishInstruction } from "../content/english";
import { chapters, tasksFor } from "../content/catalog";
const voice = (name: string, lang: string): VoiceInfo => ({
  name,
  lang,
  voiceURI: name,
  localService: true,
  default: false,
});
describe("speech language and voice selection", () => {
  it("does not choose the legacy French Eloquence voice ahead of Thomas", () => {
    for (const uri of ["com.apple.eloquence.fr-FR.Jacques", "Jacques"])
      expect(
        rankedVoices(
          [
            {
              ...voice("Jacques", "fr-FR"),
              voiceURI: uri,
            },
            {
              ...voice("Thomas", "fr-FR"),
              voiceURI: "com.apple.voice.super-compact.fr-FR.Thomas",
            },
          ],
          "fr-FR",
        )[0].name,
      ).toBe("Thomas");
  });
  it("keeps the story accent ahead of higher quality voices from another region", () => {
    expect(
      rankedVoices(
        [
          {
            ...voice("Amélie enhanced", "fr-CA"),
            voiceURI: "com.apple.voice.enhanced.fr-CA.Amelie",
          },
          {
            ...voice("Thomas", "fr-FR"),
            voiceURI: "com.apple.voice.super-compact.fr-FR.Thomas",
          },
        ],
        "fr-FR",
      )[0].lang,
    ).toBe("fr-FR");
  });
  it("prefers the full installed voice asset to its smaller variant", () => {
    for (const [name, locale] of [
      ["Anna", "de-DE"],
      ["Mónica", "es-ES"],
      ["Kyoko", "ja-JP"],
      ["Daniel", "en-GB"],
    ]) {
      const full = `com.apple.voice.compact.${locale}.${name}`;
      expect(
        rankedVoices(
          [
            {
              ...voice(name, locale),
              voiceURI: `com.apple.voice.super-compact.${locale}.${name}`,
            },
            { ...voice(name, locale), voiceURI: full },
          ],
          locale,
        )[0].voiceURI,
      ).toBe(full);
    }
  });
  it("segments all four languages and English narration without dropping punctuation", () => {
    for (const text of [
      "Hallo! Ich suche meinen Koffer.",
      "¡Hola! Busco mi maleta.",
      "Bonjour ! Je cherche ma valise.",
      "こんにちは。私のスーツケースを探しています。",
      "Your bag is missing. Follow the clue!",
    ]) {
      const parts = speechSegments(text);
      expect(parts).toHaveLength(2);
      expect(parts.join("").replaceAll(/\s/gu, "")).toBe(
        text.replaceAll(/\s/gu, ""),
      );
    }
    expect(speechSegments("  ")).toEqual([]);
    expect(
      speechSegments("“Together?” she asks. “For the next neighbour.”"),
    ).toEqual(["“Together?”", "she asks.", "“For the next neighbour.”"]);
    expect(speechSegments("「こんにちは。」また会いましょう。")).toEqual([
      "「こんにちは。」",
      "また会いましょう。",
    ]);
    expect(speechSegments("... ”！？")).toEqual([]);
  });
  it("prefers standard and enhanced voices over first-listed character voices", () => {
    expect(
      rankedVoices(
        [
          voice("Eddy (Spanish)", "es-ES"),
          voice("Mónica", "es_ES"),
          voice("Google español", "es-ES"),
        ],
        "es-ES",
      ).map((v) => v.name),
    ).toEqual(["Google español", "Mónica", "Eddy (Spanish)"]);
  });
  it("prefers the story dialect and does not use English to pronounce Spanish", () => {
    expect(
      rankedVoices(
        [
          voice("Google US English", "en-US"),
          voice("Amélie", "fr-CA"),
          voice("Thomas", "fr-FR"),
        ],
        "fr-FR",
      ).map((v) => v.name),
    ).toEqual(["Thomas", "Amélie"]);
    expect(rankedVoices([voice("Samantha", "en-US")], "es-ES")).toEqual([]);
  });
  it("combines final and interim recognition results without dropping earlier words", () => {
    expect(
      transcript([
        {
          isFinal: true,
          length: 1,
          0: { transcript: " Busco mi ", confidence: 0.9 },
        },
        {
          isFinal: false,
          length: 1,
          0: { transcript: "maleta ", confidence: 0.5 },
        },
      ]),
    ).toBe("Busco mi maleta");
  });
  it("provides specific actionable speech failures", () => {
    expect(speechError("not-allowed")).toContain("site settings");
    expect(speechError("network")).toContain("preserved");
    expect(speechError("audio-capture")).toContain("microphone");
    expect(speechError("unknown")).toContain("type");
  });
});
describe("authored English support coverage", () => {
  it("translates the character’s question as well as the response", () => {
    expect(englishInstruction("Lucía: ¿De qué color es tu maleta?")).toBe(
      "Lucía: What color is your suitcase?",
    );
  });
  it("has an actual meaning and a skill hint for every chapter and route", () => {
    for (const c of chapters)
      for (const t of [...tasksFor(c, 0), ...tasksFor(c, 1)]) {
        expect(meaning(t.model).length).toBeGreaterThan(2);
        expect(languageHint(t.skill, c.locale).length).toBeGreaterThan(15);
      }
  });
  it("preserves negation in English meanings", () => {
    expect(meaning("No me gusta este regalo")).toContain("don’t");
    expect(meaning("Je ne comprends pas")).toContain("don’t");
  });
});
