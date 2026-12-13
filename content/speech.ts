import { cityProjects, cityMemory } from "./france-city";
import { chapters, tasksFor } from "./catalog";
import { answerCards, routeCards } from "./choices";
import { sceneScript } from "./scene-script";
import { languages, localeIds } from "../lib/locales";
import { speechSegments } from "../lib/speech";
import { createHash } from "node:crypto";
import {
  franceBasics,
  franceCards,
  franceDiscoveries,
  franceEnding,
  franceIntro,
  franceSteps,
} from "./france";

export const recordingVoices: Record<string, string> = {
  "en-GB": "Daniel (Enhanced)",
  "fr-FR": "Audrey (Premium)",
  "de-DE": "Anna (Premium)",
  "es-ES": "Marisol (Premium)",
  "ja-JP": "Kyoko (Enhanced)",
};
export const recordingSettings = {
  rate: 150,
  format: "LEI16@22050",
  revision: 1,
};
export const recordingPack = createHash("sha256")
  .update(JSON.stringify({ voices: recordingVoices, ...recordingSettings }))
  .digest("hex")
  .slice(0, 16);
export function speechContent() {
  const entries = new Map<string, { locale: string; text: string }>();
  const add = (locale: string, text: string) => {
    for (const sentence of speechSegments(text))
      entries.set(`${locale}\n${sentence}`, { locale, text: sentence });
  };
  for (const locale of localeIds) {
    add(locale, languages[locale].preview);
    for (const phrase of languages[locale].bridge) add(locale, phrase);
  }
  for (const entry of franceSpeechContent()) add(entry.locale, entry.text);
  for (const chapter of chapters)
    for (const route of [0, 1]) {
      const tasks = tasksFor(chapter, route);
      for (const task of tasks) {
        add(chapter.locale, task.model);
        for (const card of answerCards(task, chapter.locale))
          add(chapter.locale, card.label);
      }
      for (const card of routeCards(chapter)) add(chapter.locale, card.label);
      for (let node = -1; node <= 7; node++) {
        const script = sceneScript(chapter, node, route);
        add(chapter.locale, script.lineTarget);
        add("en-GB", script.narrationEn);
      }
    }
  return [...entries.values()];
}
export function franceSpeechContent() {
  const entries = new Map<string, { locale: string; text: string }>();
  const add = (locale: string, text: string) => {
    for (const sentence of speechSegments(text))
      entries.set(`${locale}\n${sentence}`, { locale, text: sentence });
  };
  add("en-GB", franceIntro);
  add("en-GB", franceEnding);
  for (const step of [...franceBasics, ...franceSteps]) {
    add("en-GB", step.narration);
    add("en-GB", step.payoff);
    add("fr-FR", step.line);
    for (const card of franceCards(step)) add("fr-FR", card.text);
  }
  for (const discovery of franceDiscoveries) add("fr-FR", discovery.french);
  for (const project of cityProjects) {
    add("en-GB", project.dialogue.narration);
    add("fr-FR", project.dialogue.line);
    const memory = cityMemory("noe", {}, [project.id]);
    if (memory) add("fr-FR", memory.fr);
    for (const choice of project.choices) {
      add("fr-FR", choice.text);
      add("fr-FR", choice.memory.fr);
      add("en-GB", choice.payoff);
    }
  }
  return [...entries.values()];
}

export const franceRecordingVoices = {
  "fr-FR": "NVIDIA Magpie v2607 · Sofia · fr-FR",
  "en-GB": "NVIDIA Magpie v2607 · John · en-US",
};
export const franceRecordingRepairs: Record<string, number> = {
  "Qu’est-ce que je vous sers ?": 7,
  "Je cherche la gare.": 7,
  "Le café est près du pont.": 7,
  "Pour le jardin, une lampe ou un banc ?": 7,
};
export const franceRecordingPack = createHash("sha256")
  .update(
    JSON.stringify({
      engine: "nemo-speech-0.3.1",
      model: "magpie-v2607-f16",
      voices: franceRecordingVoices,
      seed: 42,
      repairs: franceRecordingRepairs,
      revision: 1,
    }),
  )
  .digest("hex")
  .slice(0, 16);
