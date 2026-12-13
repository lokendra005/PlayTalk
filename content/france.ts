export type Place = "airport" | "tram" | "cafe" | "lodging";
export type Point = { x: number; y: number };
export const francePlaces: {
  id: Place;
  name: string;
  french: string;
  point: Point;
  description: string;
}[] = [
  {
    id: "airport",
    name: "Arrivals",
    french: "Les arrivées",
    point: { x: 8, y: 7 },
    description: "Lucie’s welcome desk. A kind first conversation.",
  },
  {
    id: "tram",
    name: "Tram stop",
    french: "Le tram",
    point: { x: 24, y: 7 },
    description: "Meet Noé beside the little green tram.",
  },
  {
    id: "cafe",
    name: "Café des Amis",
    french: "Le café",
    point: { x: 20, y: 15 },
    description: "Inès is turning her café into the festival meeting point.",
  },
  {
    id: "lodging",
    name: "Jeanne’s house",
    french: "Chez Jeanne",
    point: { x: 10, y: 19 },
    description: "The blue door at the end of the lane.",
  },
];
export const franceCharacters = {
  lucie: {
    name: "Lucie",
    role: "Your first ally",
    color: "#4d8490",
    hair: "#432c29",
    skin: "#e7b28b",
  },
  noe: {
    name: "Noé",
    role: "Your festival teammate",
    color: "#b86b3e",
    hair: "#503927",
    skin: "#e5b898",
  },
  ines: {
    name: "Inès",
    role: "Keeper of the café",
    color: "#527752",
    hair: "#332923",
    skin: "#b67b5b",
  },
  jeanne: {
    name: "Jeanne",
    role: "Keeper of the lanterns",
    color: "#a65f69",
    hair: "#c4beb0",
    skin: "#dca885",
  },
};
export type FranceCharacter = keyof typeof franceCharacters;
export type FranceStep = {
  id: string;
  place: Place;
  person: FranceCharacter;
  title: string;
  goal: string;
  phase: "supported" | "remember" | "transfer";
  skill: string;
  narration: string;
  line: string;
  english: string;
  response: string;
  responseEn: string;
  accepted: string[];
  foils: [string, string][];
  hint: string;
  key: string;
  payoff: string;
  item: string;
};
export const franceIntro =
  "You arrive in France with a festival invitation, not a word of French. Every year, this neighbourhood used to fill its streets with lanterns. This year, the welcome sign is broken, the café terrace is empty, and Jeanne has put the lanterns away. Your new friend Noé thinks the festival can return. Begin with hello, get to know the neighbours, and help them find their way back to one another. Nothing is timed. The evening waits for you.";
export const franceEnding =
  "Jeanne opens the garden gate and lights the first lantern. Noé brings the last guests from the tram, and Inès carries coffee across the square. This morning, you were a stranger who could barely say hello. Tonight, you invited someone who thought nobody needed her. The festival has a new volunteer, and you have people to come back to. Look around: the city remembers what you chose to build.";
export const franceBasics: FranceStep[] = [
  {
    id: "first-hello",
    place: "airport",
    person: "lucie",
    title: "One word opens a door",
    goal: "Say hello to your first ally.",
    phase: "supported",
    skill: "greet",
    narration:
      "Before your adventure, Lucie has three little words for you. Start with hello. You do not need to know any French yet.",
    line: "Bonjour !",
    english: "Hello!",
    response: "Bonjour !",
    responseEn: "Hello!",
    accepted: ["Bonjour", "Bonsoir", "Salut"],
    foils: [
      ["Au revoir !", "Goodbye!"],
      ["Merci !", "Thank you!"],
    ],
    hint: "Listen to the two parts: bon · jour. An approximate first try is welcome.",
    key: "Bonjour = hello",
    payoff: "Lucie waves back. You have made your first connection.",
    item: "Your first hello",
  },
  {
    id: "first-thanks",
    place: "airport",
    person: "lucie",
    title: "A little kindness",
    goal: "Thank Lucie for helping you.",
    phase: "supported",
    skill: "thanks",
    narration:
      "Lucie hands you your volunteer invitation. A small kindness deserves a small word.",
    line: "Merci !",
    english: "Thank you!",
    response: "Merci !",
    responseEn: "Thank you!",
    accepted: ["Merci", "Merci beaucoup"],
    foils: [
      ["Bonjour !", "Hello!"],
      ["Au revoir !", "Goodbye!"],
    ],
    hint: "Two gentle parts: mer · ci. Listen again, then try your own voice.",
    key: "Merci = thank you",
    payoff:
      "Lucie smiles. The invitation is from Noé. He thinks one new voice can help bring the festival back.",
    item: "A word of kindness",
  },
  {
    id: "first-please",
    place: "airport",
    person: "lucie",
    title: "Ask with confidence",
    goal: "Add a polite please.",
    phase: "supported",
    skill: "please",
    narration:
      "You point towards the arrivals desk. Lucie teaches you a little phrase that will help wherever you go.",
    line: "S’il vous plaît.",
    english: "Please.",
    response: "S’il vous plaît.",
    responseEn: "Please.",
    accepted: ["S’il vous plaît", "S’il te plaît"],
    foils: [
      ["Merci !", "Thank you!"],
      ["Au revoir !", "Goodbye!"],
    ],
    hint: "Take it slowly: s’il · vous · plaît. There is no timer, and you can listen as often as you like.",
    key: "S’il vous plaît = please",
    payoff:
      "Three small words, and a new beginning. You are ready to meet Lucie at arrivals.",
    item: "Ready for France",
  },
];
export const franceLevels = [
  {
    title: "Your first words",
    description: "Hello · thank you · please",
    from: -1,
  },
  {
    title: "A festival without a welcome",
    description: "Meet Lucie and find the festival map",
    from: 0,
  },
  {
    title: "Find your festival teammate",
    description: "Ask Noé for help at the tram",
    from: 2,
  },
  {
    title: "Gather at the café",
    description: "Meet Inès and bring the square to life",
    from: 4,
  },
  {
    title: "The blue door",
    description: "Invite the keeper of the lanterns",
    from: 5,
  },
  {
    title: "Someone needs you",
    description: "Use what you learned to help Noé",
    from: 6,
  },
];
export function franceLevel(step: number) {
  return franceLevels.findLastIndex((level) => step >= level.from);
}
export const franceSteps: FranceStep[] = [
  {
    id: "hello",
    place: "airport",
    person: "lucie",
    title: "A friendly first word",
    goal: "Say hello to Lucie.",
    phase: "supported",
    skill: "greet",
    narration:
      "At the welcome desk, Lucie notices your festival invitation. Noé has been asking for volunteers, but the square is still empty. Start with one word. She is in no hurry.",
    line: "Bonjour ! Bienvenue en France.",
    english: "Hello! Welcome to France.",
    response: "Bonjour !",
    responseEn: "Hello!",
    accepted: ["Bonjour !", "Bonjour", "Bonsoir", "Salut"],
    foils: [
      ["Au revoir !", "Goodbye!"],
      ["Non, merci.", "No, thank you."],
    ],
    hint: "A friendly greeting is enough. You don’t need a perfect accent.",
    key: "Bonjour = hello",
    payoff:
      "Lucie smiles and comes around the desk. Your first word has found you an ally.",
    item: "A friendly welcome",
  },
  {
    id: "festival-map",
    place: "airport",
    person: "lucie",
    title: "Where does a festival begin?",
    goal: "Ask Lucie for the festival map.",
    phase: "supported",
    skill: "find",
    narration:
      "The invitation has no directions. Lucie unfolds an old festival map: a café, a blue door and a garden marked with a lantern. Noé is waiting by the tram. First, ask for the map. One short phrase can turn a strange city into somewhere you can explore.",
    line: "Qu’est-ce que vous cherchez ?",
    english: "What are you looking for?",
    response: "Je cherche le plan.",
    responseEn: "I’m looking for the map.",
    accepted: [
      "Je cherche le plan.",
      "Je cherche un plan",
      "Le plan",
      "Un plan",
      "Je cherche la carte",
      "La carte",
    ],
    foils: [
      ["Je cherche mon téléphone.", "I’m looking for my phone."],
      ["Je cherche la gare.", "I’m looking for the station."],
    ],
    hint: "Le plan means the map. You can simply say “le plan”.",
    key: "Je cherche… = I’m looking for… · Le plan = the map",
    payoff:
      "Lucie circles the tram stop on your map. Noé is your first teammate. Before you go, you notice her fallen welcome sign. The next volunteer might need it too.",
    item: "Your festival map",
  },
  {
    id: "slower",
    place: "tram",
    person: "noe",
    title: "It is okay to ask again",
    goal: "Ask Noé to speak more slowly.",
    phase: "supported",
    skill: "repair",
    narration:
      "Noé launches into his plan: invite Inès, find Jeanne, bring back the lanterns. His words tumble out too quickly. You do not have to pretend to understand. Asking him to slow down is your first act as a team.",
    line: "Le café est près du pont. Vous connaissez le quartier ?",
    english: "The café is near the bridge. Do you know the neighbourhood?",
    response: "Plus lentement, s’il vous plaît.",
    responseEn: "More slowly, please.",
    accepted: [
      "Plus lentement, s’il vous plaît.",
      "Plus lentement",
      "Lentement s’il vous plaît",
      "Répétez s’il vous plaît",
      "Pouvez-vous répéter",
      "Encore une fois",
      "Je ne comprends pas",
    ],
    foils: [
      ["Au revoir !", "Goodbye!"],
      ["Deux cafés, s’il vous plaît.", "Two coffees, please."],
    ],
    hint: "You can ask for slower speech, a repeat, or say you don’t understand.",
    key: "Plus lentement = more slowly",
    payoff:
      "Noé slows down and points towards the café. You have made the conversation work for you.",
    item: "Permission to ask again",
  },
  {
    id: "directions",
    place: "tram",
    person: "noe",
    title: "Follow the little blue sign",
    goal: "Ask where the café is.",
    phase: "remember",
    skill: "locate",
    narration:
      "Noé repeats the clue more slowly: the café is near the bridge. He admits he has never organised anything before. Inès might help, but he is nervous about asking. Find the café first; you will start the conversation together.",
    line: "Le café est près du pont.",
    english: "The café is near the bridge.",
    response: "Où est le café ?",
    responseEn: "Where is the café?",
    accepted: [
      "Où est le café ?",
      "Où se trouve le café",
      "Le café où",
      "Le café",
    ],
    foils: [
      ["Où est la gare ?", "Where is the station?"],
      ["Où est le parc ?", "Where is the park?"],
    ],
    hint: "Use “où” to ask where. This time you need the café, not the station.",
    key: "Où est… ? = Where is…?",
    payoff:
      "Across the square, Inès waves from beneath a striped awning. Follow the smell of coffee.",
    item: "The café address",
  },
  {
    id: "coffee",
    place: "cafe",
    person: "ines",
    title: "A café with room for everyone",
    goal: "Ask Inès for one coffee.",
    phase: "remember",
    skill: "order",
    narration:
      "Inès has kept the café open, but the festival used to bring the whole street together. She offers to make coffee if you can persuade Jeanne to come. Jeanne used to light the first lantern every year. Lately, she thinks the neighbourhood has forgotten her. Begin with a small order; then take the invitation to the blue door.",
    line: "Bonjour ! Qu’est-ce que je vous sers ?",
    english: "Hello! What can I get you?",
    response: "Un café, s’il vous plaît.",
    responseEn: "One coffee, please.",
    accepted: [
      "Un café, s’il vous plaît.",
      "Un café",
      "Je voudrais un café",
      "Je veux un café",
      "Café s’il vous plaît",
    ],
    foils: [
      ["Un thé, s’il vous plaît.", "One tea, please."],
      ["Deux cafés, s’il vous plaît.", "Two coffees, please."],
    ],
    hint: "“Un” is one. Add “s’il vous plaît” when you feel ready.",
    key: "Un café = one coffee",
    payoff:
      "Inès draws a blue door on your map. “Chez Jeanne.” She puts an extra cup aside. For the first time today, somebody believes the festival might happen.",
    item: "An invitation for Jeanne",
  },
  {
    id: "invite-jeanne",
    place: "lodging",
    person: "jeanne",
    title: "The person behind the blue door",
    goal: "Invite Jeanne to come with you.",
    phase: "remember",
    skill: "invite",
    narration:
      "Jeanne opens the blue door only a little. Behind her, a box of paper lanterns sits in the dark. She thought nobody wanted the old festival anymore. You cannot tell her everything in French yet. You can offer something simpler: come with us. This is the invitation that changes the evening.",
    line: "Vous m’invitez ?",
    english: "Are you inviting me?",
    response: "Venez avec nous.",
    responseEn: "Come with us.",
    accepted: [
      "Venez avec nous.",
      "Venez",
      "Venez s’il vous plaît",
      "Viens avec nous",
      "Venez au festival",
    ],
    foils: [
      ["Au revoir !", "Goodbye!"],
      ["Non, merci.", "No, thank you."],
    ],
    hint: "Venez means come. One word is enough to invite her; “avec nous” means with us.",
    key: "Venez = come · Avec nous = with us",
    payoff:
      "Jeanne opens the door wide. She lifts the box of lanterns and puts one into your hands. Before the others arrive, you can help her prepare the garden or go back to guide the guests. She is coming because you asked.",
    item: "Jeanne’s first lantern",
  },
  {
    id: "help",
    place: "tram",
    person: "noe",
    title: "Now you are someone’s guide",
    goal: "Tell Noé the café is on the left.",
    phase: "transfer",
    skill: "locate",
    narration:
      "One more guest is waiting at the tram stop. Noé asks you to show them the way. The little blue sign points left. Earlier you needed directions. This time you can give them.",
    line: "Excusez-moi, où est le café ?",
    english: "Excuse me, where is the café?",
    response: "Le café est à gauche.",
    responseEn: "The café is on the left.",
    accepted: [
      "Le café est à gauche.",
      "À gauche",
      "Le café à gauche",
      "C’est à gauche",
    ],
    foils: [
      ["Le café est à droite.", "The café is on the right."],
      ["La gare est à gauche.", "The station is on the left."],
    ],
    hint: "The blue sign points left. You may use just the direction. Open a model if you need it.",
    key: "À gauche = on the left",
    payoff:
      "Noé waves the last guests towards the square. Jeanne raises the first lantern. The street that felt empty when you arrived is full of voices, including yours. You helped bring the festival back.",
    item: "A light in the neighbourhood",
  },
];
export const franceDiscoveries = [
  {
    id: "postcard",
    place: "airport" as Place,
    title: "A handwritten invitation",
    french: "Une place vous attend.",
    english: "A place is waiting for you.",
    story:
      "Noé has written “One new voice could change everything” beside a little lantern. Keep the blue-door sketch for later.",
    point: { x: 10, y: 8 },
  },
  {
    id: "sign",
    place: "tram" as Place,
    title: "The neighbourhood sign",
    french: "Le café est à gauche.",
    english: "The café is on the left.",
    story:
      "A little blue sign shows the way. You may need these words for someone else later.",
    point: { x: 19, y: 9 },
  },
  {
    id: "menu",
    place: "cafe" as Place,
    title: "Today’s little menu",
    french: "Un café, s’il vous plaît.",
    english: "One coffee, please.",
    story:
      "Inès keeps the menu short. A small order can start a much bigger conversation.",
    point: { x: 18, y: 15 },
  },
  {
    id: "table",
    place: "lodging" as Place,
    title: "One extra chair",
    french: "Bienvenue chez nous !",
    english: "Welcome to our home!",
    story:
      "Jeanne has left a chair beneath the unlit lanterns. When you invite her, the whole garden can wake up again.",
    point: { x: 12, y: 20 },
  },
];
export function franceCards(step: FranceStep) {
  return [
    { id: "model", text: step.response, english: step.responseEn },
    ...step.foils.map(([text, english], i) => ({
      id: `foil-${i + 1}`,
      text,
      english,
    })),
  ];
}
