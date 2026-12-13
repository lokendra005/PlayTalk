import {
  franceCharacters,
  type FranceCharacter,
  type FranceStep,
  type Point,
} from "./france";

export type CityDialogue = Pick<
  FranceStep,
  | "id"
  | "place"
  | "person"
  | "title"
  | "goal"
  | "phase"
  | "skill"
  | "narration"
  | "line"
  | "english"
  | "hint"
  | "key"
>;
export type CityChoice = {
  id: string;
  text: string;
  english: string;
  accepted: string[];
  color: string;
  structure: "sign" | "table" | "flowers" | "lamp" | "bench";
  item: string;
  memory: { fr: string; en: string };
  payoff: string;
};
export type CityProject = {
  id: string;
  title: string;
  unlockStep: number;
  description: string;
  dialogue: CityDialogue;
  collect: Point;
  build: Point;
  choices: CityChoice[];
};
export type CityProgress = {
  stage: number;
  choiceId?: string;
  support: number;
  misses: number;
};
export const cityProjects: CityProject[] = [
  {
    id: "welcome",
    title: "A welcome for everyone",
    unlockStep: 0,
    description:
      "Help Lucie make a welcome sign. Choose its colour and carry it to the square.",
    collect: { x: 9, y: 8 },
    build: { x: 14, y: 10 },
    dialogue: {
      id: "city-welcome",
      place: "airport",
      person: "lucie",
      title: "A little colour, a first friend",
      goal: "Choose the colour of the neighbourhood’s welcome sign.",
      phase: "supported",
      skill: "describe",
      narration:
        "Festival volunteers are walking past Lucie’s faded sign. Choose a new colour, carry the materials to the square and give them a welcome they can see.",
      line: "Pour le panneau, bleu ou vert ?",
      english: "For the sign, blue or green?",
      hint: "Both choices are welcome. Try “le bleu” for blue or “le vert” for green. A little phrase can be easier to hear than a single word.",
      key: "Bleu = blue · Vert = green",
    },
    choices: [
      {
        id: "blue",
        text: "Le bleu, s’il vous plaît.",
        english: "Blue, please.",
        accepted: [
          "Bleu",
          "Bleu s’il vous plaît",
          "Le bleu",
          "Le bleu s’il vous plaît",
        ],
        color: "#537d9e",
        structure: "sign",
        item: "Blue welcome sign",
        memory: {
          fr: "Merci pour le panneau bleu !",
          en: "Thank you for the blue sign!",
        },
        payoff:
          "Your blue welcome sign gives the square a new landmark. Lucie will remember the traveller who made strangers feel welcome.",
      },
      {
        id: "green",
        text: "Vert, s’il vous plaît.",
        english: "Green, please.",
        accepted: ["Vert", "Vert s’il vous plaît", "Le vert"],
        color: "#5b8052",
        structure: "sign",
        item: "Green welcome sign",
        memory: {
          fr: "Merci pour le panneau vert !",
          en: "Thank you for the green sign!",
        },
        payoff:
          "Your green welcome sign gives the square a new landmark. Lucie will remember the traveller who made strangers feel welcome.",
      },
    ],
  },
  {
    id: "terrace",
    title: "A café worth staying for",
    unlockStep: 2,
    description:
      "Inès wants to bring her terrace back to life. Make a place to gather or a corner full of flowers.",
    collect: { x: 24, y: 15 },
    build: { x: 22, y: 18 },
    dialogue: {
      id: "city-terrace",
      place: "cafe",
      person: "ines",
      title: "What would make this place yours?",
      goal: "Tell Inès what you would like to add to the terrace.",
      phase: "supported",
      skill: "order",
      narration:
        "The terrace has an empty corner. Inès dreams of neighbours stopping to talk again. You can make a place for friends to sit, or fill it with flowers. She leaves the choice to you.",
      line: "Pour la terrasse, une table ou des fleurs ?",
      english: "For the terrace, a table or flowers?",
      hint: "Choose what you want to build. Une table means a table; des fleurs means flowers. Short French is welcome.",
      key: "Une table = a table · Des fleurs = flowers",
    },
    choices: [
      {
        id: "table",
        text: "Une table, s’il vous plaît.",
        english: "A table, please.",
        accepted: ["Une table", "La table", "Une table s’il vous plaît"],
        color: "#c49b66",
        structure: "table",
        item: "Neighbours’ table",
        memory: {
          fr: "Merci pour la nouvelle table !",
          en: "Thank you for the new table!",
        },
        payoff:
          "You unfold a table on the terrace. There is room for another conversation now. Inès saves a chair for you whenever you return.",
      },
      {
        id: "flowers",
        text: "Des fleurs, s’il vous plaît.",
        english: "Flowers, please.",
        accepted: [
          "Des fleurs",
          "Les fleurs",
          "Fleurs",
          "Des fleurs s’il vous plaît",
        ],
        color: "#b56e8a",
        structure: "flowers",
        item: "Flower corner",
        memory: {
          fr: "Les fleurs sont belles. Merci !",
          en: "The flowers are beautiful. Thank you!",
        },
        payoff:
          "Flowers fill the empty corner of the terrace. Inès opens the shutters and smiles. This little part of town carries your choice.",
      },
    ],
  },
  {
    id: "garden",
    title: "An evening to belong to",
    unlockStep: 6,
    description:
      "Jeanne’s garden needs one finishing touch. Give it a warm light or a place to rest.",
    collect: { x: 11, y: 20 },
    build: { x: 8, y: 23 },
    dialogue: {
      id: "city-garden",
      place: "lodging",
      person: "jeanne",
      title: "You can make yourself at home",
      goal: "Choose something for Jeanne’s shared garden.",
      phase: "remember",
      skill: "order",
      narration:
        "Jeanne has opened the garden for the festival. Give the lantern keeper a warm light for the evening, or a bench where neighbours can share stories tomorrow.",
      line: "Pour le jardin, une lampe ou un banc ?",
      english: "For the garden, a lamp or a bench?",
      hint: "Une lampe means a lamp. Le banc means the bench; try “le banc” as a short reply. You are choosing how this garden grows.",
      key: "Une lampe = a lamp · Le banc = the bench",
    },
    choices: [
      {
        id: "lamp",
        text: "Une lampe, merci.",
        english: "A lamp, thank you.",
        accepted: ["Une lampe", "La lampe", "Une lampe merci"],
        color: "#e7bb67",
        structure: "lamp",
        item: "Evening lantern",
        memory: {
          fr: "Grâce à vous, notre jardin brille.",
          en: "Thanks to you, our garden shines.",
        },
        payoff:
          "Your lantern warms the garden as evening arrives. Jeanne leaves it lit for the next person finding their way here. You have become part of the welcome.",
      },
      {
        id: "bench",
        text: "Le banc, s’il vous plaît.",
        english: "The bench, please.",
        accepted: [
          "Le banc",
          "Le banc, s’il vous plaît.",
          "Un banc",
          "Un banc merci",
          "Un banc s’il vous plaît",
        ],
        color: "#8d704e",
        structure: "bench",
        item: "Garden bench",
        memory: {
          fr: "Notre nouveau banc vous attend.",
          en: "Our new bench is waiting for you.",
        },
        payoff:
          "You set a bench at the garden’s edge. Jeanne imagines the stories people will share there. This festival can leave a place for people to return to tomorrow.",
      },
    ],
  },
];
// shortcut: reactions are authored state branches; add bounded AI dialogue after this pilot is validated.
export function cityMemory(
  person: FranceCharacter,
  projects: Record<string, CityProgress>,
  order: string[],
) {
  const own = cityProjects.find(
    (p) => p.dialogue.person === person && projects[p.id]?.stage === 3,
  );
  if (own)
    return own.choices.find((c) => c.id === projects[own.id].choiceId)?.memory;
  if (person === "noe" && order.length) {
    const first = cityProjects.find((p) => p.id === order[0]);
    if (first) {
      const name = franceCharacters[first.dialogue.person].name;
      return {
        fr: `${name} m’a parlé de votre aide.`,
        en: `${name} told me about your help.`,
      };
    }
  }
}
