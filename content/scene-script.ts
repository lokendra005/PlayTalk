import type { Chapter } from "./catalog";
import { storyJourney } from "./journey";
import { contextualDialogue } from "./dialogue";
export function sceneScript(c: Chapter, node: number, route: number) {
  let speaker =
    c.storyId === "suitcase"
      ? c.number === 1
        ? c.locale === "fr-FR"
          ? "Camille"
          : "Lucía"
        : c.number === 2
          ? route
            ? "Ticket clerk"
            : "Café waiter"
          : route
            ? "Receptionist"
            : c.locale === "fr-FR"
              ? "Mathieu"
              : "Mateo"
      : {
          letter: ["Elena", route ? "Inés" : "Pablo", "Reading host"],
          coast: ["Ticket clerk", "Travel companion", "Festival volunteer"],
          market: ["Rosa", "Iker", "Noa"],
          chef: ["Eva", "Chef", "Customer"],
          firstday: ["Marta", "Luis", "Sara"],
        }[c.storyId]![c.number - 1];
  if (node === 6) speaker = "Practice partner";
  else if (c.storyId === "market" && c.number === 1 && node >= 4)
    speaker = route ? "Iker" : "Rosa";
  else if (c.storyId === "market" && c.number === 2)
    speaker = route ? "Iker" : "Rosa";
  else if (c.storyId === "market" && c.number === 3)
    speaker = node < 4 ? "Iker" : "Noa";
  else if (c.storyId === "coast" && c.number === 2)
    speaker = node < 5 ? "Ticket clerk" : "Travel companion";
  else if (c.storyId === "coast" && c.number === 3 && node >= 4)
    speaker = "Travel companion";
  else if (c.storyId === "firstday" && c.number === 3 && node >= 4)
    speaker = "New volunteer";
  else if (c.storyId === "suitcase" && c.number === 3 && node < 3)
    speaker = "Receptionist";
  const character = [
    "Lucía",
    "Camille",
    "Receptionist",
    "Elena",
    "Inés",
    "Rosa",
    "Noa",
    "Eva",
    "Marta",
    "Sara",
  ].includes(speaker)
    ? "lucia"
    : "mateo";
  const line =
    node === 7
      ? {
          lineTarget: {
            "es-ES": "¡Bien hecho!",
            "fr-FR": "Bravo !",
            "de-DE": "Gut gemacht!",
            "ja-JP": "よくできました",
          }[c.locale],
          lineEn: "Well done!",
        }
      : node === 3
        ? {
            lineTarget: {
              "es-ES": "¿Qué camino eliges?",
              "fr-FR": "Quel chemin choisissez-vous ?",
              "de-DE": "Welchen Weg wählen Sie?",
              "ja-JP": "どちらの道を選びますか。",
            }[c.locale],
            lineEn: "Which path will you choose?",
          }
        : contextualDialogue(c, node);
  return { speaker, character, ...line, ...storyJourney(c, node, route) };
}
