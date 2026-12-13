import { localeIds, type Locale } from "../lib/locales";
import { localizedChapter, localizedTask } from "./localizations";
export type { Locale } from "../lib/locales";
export type Task = {
  id: string;
  prompt: string;
  model: string;
  accepted: string[];
  skill: string;
  phase: "guided" | "retrieve" | "transfer";
  item: string;
};
export type Chapter = {
  id: string;
  storyId: string;
  locale: Locale;
  number: number;
  title: string;
  opening: string;
  goals: string[];
  grammar: string;
  items: string[];
  recycled: string[];
  tasks: Task[];
  routeLabels: [string, string];
  routeScenes: [string, string];
  endings: [string, string];
  version: 1;
};
export const stories = [
  {
    id: "suitcase",
    title: "The Missing Suitcase",
    genre: "Mystery",
    place: "Barcelona / Lyon",
    hook: "One red suitcase. Two strangers. An evening departure.",
    art: "airport",
    locales: ["es-ES", "fr-FR"],
  },
  {
    id: "letter",
    title: "The Midnight Letter",
    genre: "Mystery",
    place: "Madrid",
    hook: "An invitation without an address. Follow the words to a midnight surprise.",
    art: "street",
    locales: ["es-ES"],
  },
  {
    id: "coast",
    title: "One Ticket to the Coast",
    genre: "Adventure",
    place: "The Mediterranean coast",
    hook: "A missed connection. A seaside festival. Find your own way there.",
    art: "station",
    locales: ["es-ES", "fr-FR"],
  },
  {
    id: "market",
    title: "The Market Treasure",
    genre: "Adventure",
    place: "Seville",
    hook: "A picnic list leads to a gift hidden among the market stalls.",
    art: "market",
    locales: ["es-ES"],
  },
  {
    id: "chef",
    title: "Chef’s Disaster",
    genre: "Everyday life & comedy",
    place: "Granada / Lyon",
    hook: "Lunch is in chaos. A few useful words might save the day.",
    art: "cafe",
    locales: ["es-ES", "fr-FR"],
  },
  {
    id: "firstday",
    title: "The Worst First Day",
    genre: "Everyday life & comedy",
    place: "Madrid",
    hook: "Wrong room. Wrong badge. A very memorable first day.",
    art: "community",
    locales: ["es-ES"],
  },
];
// All authored language is draft until fluent review and beginner playtesting.
const chapters: Chapter[] = [];
const taskSkills: Record<string, string[]> = {
  "letter:1": ["greet", "find", "locate", "locate", "locate", "locate"],
  "letter:2": ["find", "time", "time", "repair", "confirm", "time"],
  "letter:3": [
    "introduce",
    "locate",
    "ask_help",
    "possession",
    "invite",
    "confirm",
  ],
  "coast:1": ["ask_help", "locate", "locate", "locate", "time", "locate"],
  "coast:2": ["order", "numbers", "numbers", "choose", "choose", "order"],
  "coast:3": ["locate", "locate", "locate", "invite", "confirm", "invite"],
  "market:1": ["find", "find", "numbers", "describe", "find", "describe"],
  "market:2": ["numbers", "numbers", "order", "choose", "choose", "order"],
  "market:3": [
    "preference",
    "preference",
    "confirm",
    "invite",
    "possession",
    "preference",
  ],
  "chef:1": ["greet", "order", "order", "preference", "preference", "order"],
  "chef:2": ["locate", "find", "numbers", "sequence", "sequence", "order"],
  "chef:3": ["apologize", "repair", "repair", "confirm", "order", "repair"],
  "firstday:1": [
    "introduce",
    "introduce",
    "greet",
    "possession",
    "confirm",
    "introduce",
  ],
  "firstday:2": ["routine", "routine", "time", "repair", "repair", "time"],
  "firstday:3": [
    "ask_help",
    "sequence",
    "sequence",
    "invite",
    "apologize",
    "invite",
  ],
};
const openings: Record<string, string[]> = {
  suitcase: [
    "At arrivals, your red suitcase has disappeared. It contains your blue notebook. A blue case remains, carrying another traveler’s name tag, a café receipt and a train ticket. Lucía at the information desk offers to help.",
    "The lead from arrivals takes you to a café or the station. Someone saw the other traveler. A receipt and a ticket point to a hotel, but you still need to confirm the meeting time.",
    "You arrive at the hotel at 18:30. Two red suitcases wait beside reception. Your blue notebook is the detail that can prove which one is yours. Decide how to resolve the mix-up.",
  ],
  letter: [
    "An envelope slides under your apartment door. Inside is an invitation to a midnight reading, but half the address is missing. Elena knows two people who might help: a bookseller and a librarian.",
    "Pablo at the bookshop and Inés at the library hold different parts of the invitation. A handwritten time is easy to misunderstand. Ask, repeat and confirm before you set out.",
    "The clues bring you to a courtyard filled with books and lanterns. A host is welcoming guests. Introduce yourself, show your invitation, and choose how you will join the reading.",
  ],
  coast: [
    "Your connection has left without you. The coastal festival starts this evening, and there are two ways to get there: a train or a bus. A worker points you toward the departure board.",
    "At the ticket desk, your new travel companion offers to come along. Compare the fictional fares, request the right number of tickets and choose the route that suits you.",
    "You made it to the coast. Music floats across the plaza, while food stalls are opening down another street. Find the festival and invite your companion to enjoy it with you.",
  ],
  market: [
    "Noa sends a picnic list with one unusual instruction: find a small gift among the market stalls. Rosa sells fruit; Iker makes baskets. Choose where to begin your search.",
    "Two gifts catch your eye, and your fictional picnic budget will only cover one. Find out the prices, ask for the food you need and compare the offers before choosing.",
    "The basket is ready and the picnic is nearly arranged. Think about what Noa likes, confirm the gift and decide whether to add a note or prepare a surprise at the park.",
  ],
  chef: [
    "The café is busy and the orders are mixed up. Leo is waiting for a drink, while chef Carmen tries to make sense of the tickets. Eva asks you to check the menu and help with the first order.",
    "The drink is ready, but the bread has disappeared from the counter. Check the shelves, request the right quantities and put the tray together in the right order.",
    "One last order is still wrong. The customer is patient, but you need to listen carefully, apologize and confirm the replacement. You can explain the mix-up yourself or ask the chef to help.",
  ],
  firstday: [
    "It is your first morning volunteering at the community center. You have the wrong name badge and a map with two rooms circled. Marta at reception asks you to introduce yourself.",
    "The badge is sorted, but the workshop and meeting seem to be at different times. Find the right schedule, explain why you are here and ask for clarification when you need it.",
    "The event room is almost ready. Luis needs help arranging things before the guests arrive. Put the steps in order, invite someone to join, and turn the morning’s mistakes into a warm welcome.",
  ],
};
function add(
  storyId: string,
  locale: Locale,
  number: number,
  title: string,
  goals: string[],
  grammar: string,
  rows: [string, string, string?, string?][],
  routes: [string, string],
  scenes: [string, string],
  endings: [string, string],
) {
  const id = `${storyId}:c${number}:${locale}`;
  chapters.push({
    id,
    storyId,
    locale,
    number,
    title,
    opening: openings[storyId][number - 1],
    goals,
    grammar,
    version: 1,
    items: [...new Set(rows.map((r) => r[1]))],
    recycled: locale === "es-ES" ? ["Hola", "Gracias"] : ["Bonjour", "Merci"],
    routeLabels: routes,
    routeScenes: scenes,
    endings,
    tasks: rows.map((r, i) => ({
      id: `${id}:t${i}`,
      prompt: r[0],
      model: r[1],
      accepted: [r[1], ...(r[2] ? [r[2]] : [])],
      skill: r[3] || taskSkills[`${storyId}:${number}`][i],
      phase: i === 0 ? "guided" : i === 5 ? "transfer" : "retrieve",
      item: `${id}:v${i}`,
    })),
  });
}
const sr: [string, string] = [
  "Follow the café receipt",
  "Follow the station ticket",
];
const ss: [string, string] = [
  "At Café Sol, the waiter recognizes Mateo and brings you his receipt.",
  "At the station kiosk, the clerk recognizes Mateo and checks his train ticket.",
];
const se: [string, string] = [
  "You speak to Mateo. He apologizes, and the red suitcase is yours again.",
  "The receptionist brings both travelers together. A mix-up becomes a friendly introduction.",
];
add(
  "suitcase",
  "es-ES",
  1,
  "The wrong suitcase",
  ["find", "describe", "locate"],
  "Busco + object means “I’m looking for…”. Mi means “my”. Maleta is feminine: roja. Learn teléfono before the final task.",
  [
    [
      "Your red suitcase is missing. Lucía asks: ¿En qué puedo ayudarte?",
      "Busco mi maleta",
      "No encuentro mi maleta",
      "find",
    ],
    [
      "Lucía: ¿De qué color es tu maleta? Describe your red suitcase.",
      "Es roja",
      "Mi maleta es roja",
      "describe",
    ],
    [
      "The blue suitcase has a tag: MATEO. Who does it belong to?",
      "Mateo",
      "Se llama Mateo",
      "find",
    ],
    [
      "Ask where the station is so you can compare the two leads.",
      "¿Dónde está la estación?",
      "¿Dónde queda la estación?",
      "locate",
    ],
    [
      "A sign points to Café Sol. Ask where the café is.",
      "¿Dónde está el café?",
      "¿Dónde queda el café?",
      "locate",
    ],
    [
      "At another desk, your phone is missing. Ask for it without copying the suitcase phrase.",
      "Busco mi teléfono",
      "No encuentro mi teléfono",
      "find",
    ],
  ],
  sr,
  ss,
  [
    "You pocket the café receipt. Mateo’s trail starts at Café Sol.",
    "You keep the train ticket. Mateo’s trail starts at the station.",
  ],
);
add(
  "suitcase",
  "es-ES",
  2,
  "Follow the trail",
  ["order", "time", "locate"],
  "Quisiera… por favor is a polite request. A las introduces a time. Seis y media de la tarde means 18:30.",
  [
    [
      "At the café or station kiosk, politely request a coffee.",
      "Quisiera un café, por favor",
      "Un café, por favor",
      "order",
    ],
    [
      "Ask the worker for Mateo.",
      "Busco a Mateo",
      "Estoy buscando a Mateo",
      "locate",
    ],
    [
      "The note says Hotel Luna, 18:30. Say the meeting time.",
      "A las seis y media de la tarde",
      "18:30",
      "time",
    ],
    [
      "Confirm the hotel named on the receipt or ticket.",
      "Hotel Luna",
      "En el Hotel Luna",
      "locate",
    ],
    [
      "Ask what time the meeting is.",
      "¿A qué hora es la cita?",
      "¿A qué hora?",
      "time",
    ],
    [
      "At a different platform, ask what time the train departs.",
      "¿A qué hora sale el tren?",
      "¿A qué hora sale?",
      "time",
    ],
  ],
  sr,
  ss,
  [
    "The café receipt confirms Hotel Luna at 18:30. Two red bags are waiting.",
    "The station ticket confirms Hotel Luna at 18:30. Two red bags are waiting.",
  ],
);
add(
  "suitcase",
  "es-ES",
  3,
  "The final clue",
  ["possession", "confirm", "apologize"],
  "Mi + noun expresses ownership; es mía means “it’s mine” for a feminine object. Lo siento is an apology.",
  [
    [
      "At Hotel Luna, explain which suitcase you need.",
      "Busco mi maleta roja",
      "Estoy buscando mi maleta roja",
      "possession",
    ],
    [
      "Reception asks: ¿A qué hora tenías la cita? Confirm 18:30.",
      "A las seis y media de la tarde",
      "18:30",
      "confirm",
    ],
    [
      "Your journal says you packed a blue notebook. What is inside your bag?",
      "Un cuaderno azul",
      "Hay un cuaderno azul",
      "confirm",
    ],
    [
      "Mateo points to the red bag with the blue notebook. Confirm ownership.",
      "Sí, es mi maleta",
      "Sí, es mía",
      "possession",
    ],
    ["Apologize politely for the mix-up.", "Lo siento", undefined, "apologize"],
    [
      "In a separate scene, identify your own notebook, rather than the suitcase.",
      "Es mi cuaderno",
      "Sí, es mi cuaderno",
      "possession",
    ],
  ],
  ["Speak directly with Mateo", "Ask reception to coordinate"],
  [
    "Mateo meets you beside the two red bags.",
    "The receptionist checks both tags and calls Mateo.",
  ],
  se,
);
const froutes: [string, string] = [
  "Follow the café receipt",
  "Follow the station ticket",
];
const fscenes: [string, string] = [
  "At Café du Soleil, the waiter finds Mathieu’s receipt.",
  "At the gare kiosk, the clerk finds Mathieu’s ticket.",
];
add(
  "suitcase",
  "fr-FR",
  1,
  "La mauvaise valise",
  ["find", "describe", "locate"],
  "Je cherche means “I’m looking for”. Use ma valise but mon téléphone. Rouge has the same masculine and feminine spelling.",
  [
    [
      "Camille: Je peux vous aider ? Ask for your missing suitcase.",
      "Je cherche ma valise",
      "Je ne trouve pas ma valise",
      "find",
    ],
    [
      "Describe your red suitcase.",
      "Elle est rouge",
      "Ma valise est rouge",
      "describe",
    ],
    [
      "The blue bag’s tag reads MATHIEU. Name the traveler.",
      "Mathieu",
      undefined,
      "find",
    ],
    ["Ask where the station is.", "Où est la gare ?", undefined, "locate"],
    ["Ask where the café is.", "Où est le café ?", undefined, "locate"],
    [
      "At another desk, ask for your missing phone.",
      "Je cherche mon téléphone",
      "Je ne trouve pas mon téléphone",
      "find",
    ],
  ],
  froutes,
  fscenes,
  ["The café receipt gives you a lead.", "The train ticket gives you a lead."],
);
add(
  "suitcase",
  "fr-FR",
  2,
  "Sur la piste",
  ["order", "time", "locate"],
  "Je voudrais… s’il vous plaît is a polite request. Dix-huit heures trente means 18:30.",
  [
    [
      "At the café or station kiosk, politely request a coffee.",
      "Je voudrais un café, s’il vous plaît",
      "Un café, s’il vous plaît",
      "order",
    ],
    ["Ask the worker for Mathieu.", "Je cherche Mathieu", undefined, "locate"],
    [
      "The note says Hôtel Lune, 18h30. Confirm the time.",
      "À dix-huit heures trente",
      "18:30",
      "time",
    ],
    [
      "Confirm the hotel from the note.",
      "Hôtel Lune",
      "À l’Hôtel Lune",
      "locate",
    ],
    [
      "Ask what time the meeting is.",
      "À quelle heure est le rendez-vous ?",
      "À quelle heure ?",
      "time",
    ],
    [
      "At another platform, ask when the train departs.",
      "À quelle heure part le train ?",
      undefined,
      "time",
    ],
  ],
  froutes,
  fscenes,
  [
    "The receipt confirms Hôtel Lune at 18h30.",
    "The ticket confirms Hôtel Lune at 18h30.",
  ],
);
add(
  "suitcase",
  "fr-FR",
  3,
  "Le dernier indice",
  ["possession", "confirm", "apologize"],
  "Ma valise is “my suitcase”; c’est la mienne is “it’s mine”. Mon carnet is “my notebook”.",
  [
    [
      "At Hôtel Lune, ask for your red suitcase.",
      "Je cherche ma valise rouge",
      undefined,
      "possession",
    ],
    [
      "Confirm your 18h30 appointment.",
      "À dix-huit heures trente",
      "18:30",
      "confirm",
    ],
    [
      "Your journal mentions a blue notebook. Describe it.",
      "Un carnet bleu",
      "Il y a un carnet bleu",
      "confirm",
    ],
    [
      "Identify your own suitcase.",
      "C’est ma valise",
      "Oui, c’est la mienne",
      "possession",
    ],
    [
      "Apologize politely for the mix-up.",
      "Je suis désolé",
      "Je suis désolée",
      "apologize",
    ],
    [
      "In another scene, identify your own notebook.",
      "C’est mon carnet",
      undefined,
      "possession",
    ],
  ],
  ["Speak with Mathieu", "Ask reception to coordinate"],
  [
    "Mathieu is waiting beside the red bags.",
    "Reception checks both tags and calls Mathieu.",
  ],
  [
    "Mathieu apologizes and returns your suitcase.",
    "Reception reunites the travelers with their bags.",
  ],
);
// Explicit per-chapter prompts; shared graph structure keeps authoring and replay behavior consistent.
const narrative: Record<
  string,
  { scenes: [string, string]; endings: [string, string] }
> = {
  letter: {
    scenes: [
      "Pablo opens a book at the bookshop. A folded note points to the courtyard reading.",
      "Inés finds the same invitation in the library catalog and shows you the courtyard entrance.",
    ],
    endings: [
      "You present the midnight letter to the host and join the reading as a welcome guest.",
      "Inés introduces you. You help present the mysterious letter to a courtyard full of new friends.",
    ],
  },
  coast: {
    scenes: [
      "Alba checks the train board and marks a platform on your festival map.",
      "Dani follows the bus signs with you; a different timetable leads to the seaside plaza.",
    ],
    endings: [
      "You and your new friend reach the plaza as the musicians begin. You join the music together.",
      "You and your new friend find the food stalls. A shared picnic becomes the perfect festival opening.",
    ],
  },
  market: {
    scenes: [
      "Rosa weighs the apples and points out a handmade basket beside her fruit stall.",
      "Iker unfolds a personal note at the craft stall and shows you a different picnic gift.",
    ],
    endings: [
      "Noa finds your handwritten note tucked into the gift. The picnic ends with a happy surprise.",
      "You arrange the surprise basket under a tree. Noa arrives to find the gift and a picnic ready to share.",
    ],
  },
  chef: {
    scenes: [
      "Eva checks the customer’s order at the front counter. Together you prepare the right tray.",
      "The stockroom shelf has the missing ingredients. You carry them to the kitchen by another route.",
    ],
    endings: [
      "You explain the mix-up, serve the corrected lunch and share a relieved laugh with the customer.",
      "The chef helps you apologize. The replacement arrives, and the café cheers your first successful service.",
    ],
  },
  firstday: {
    scenes: [
      "Sara checks the art-room schedule and finds your correct name badge by the workshop door.",
      "Luis helps at the welcome desk; the hall schedule reveals where you are meant to be.",
    ],
    endings: [
      "You host the welcome activity. The wrong badge becomes a funny introduction to your new friends.",
      "You help Sara open the exhibition. A confusing first morning ends with a room full of smiles.",
    ],
  },
};
const esRows: [
  string,
  number,
  string,
  string[],
  string,
  [string, string, string?, string?][],
  [string, string],
][] = [
  [
    "letter",
    1,
    "The letter at your door",
    ["greet", "find", "locate"],
    "Hay means “there is”. Cerca de means “near”.",
    [
      ["Greet your neighbor Elena.", "Hola", "Buenos días"],
      ["A letter is under your door. Say what you see.", "Hay una carta"],
      ["Ask where the bookshop is.", "¿Dónde está la librería?"],
      [
        "The clue says the shop is near the library. Name the nearby place.",
        "La biblioteca",
      ],
      ["Ask where the door is.", "¿Dónde está la puerta?"],
      [
        "In another street, ask where a different shop, the café, is.",
        "¿Dónde está el café?",
      ],
    ],
    ["Go to the bookshop", "Go to the library"],
  ],
  [
    "letter",
    2,
    "Two possible clues",
    ["time", "repair", "confirm"],
    "Hoy = today; mañana = tomorrow. Medianoche = midnight.",
    [
      ["Ask for the address.", "Busco la dirección"],
      ["The note says hoy. Is the reading today or tomorrow?", "Hoy"],
      [
        "It starts a las doce de la noche. Name the time.",
        "Medianoche",
        "A las doce de la noche",
      ],
      [
        "Ask the bookseller or librarian to repeat.",
        "¿Puede repetir, por favor?",
      ],
      ["Confirm that it is today.", "Sí, hoy", "Es hoy"],
      [
        "A different note says mañana. Say when that meeting takes place.",
        "Mañana",
      ],
    ],
    ["Ask the bookseller", "Ask the librarian"],
  ],
  [
    "letter",
    3,
    "The hidden reading",
    ["introduce", "invite", "confirm"],
    "Me llamo… introduces your name. Puedo + infinitive asks permission.",
    [
      ["Introduce yourself as Ana.", "Me llamo Ana"],
      [
        "The invitation says PATIO. Name the meeting place.",
        "El patio",
        "Patio",
      ],
      ["Ask permission to enter.", "¿Puedo entrar?"],
      ["Confirm you have an invitation.", "Tengo una invitación"],
      ["Accept the plan to join the reading.", "Sí, vamos", "Vamos"],
      [
        "At another small gathering, ask permission to enter.",
        "¿Puedo entrar, por favor?",
        "¿Puedo entrar?",
      ],
    ],
    ["Present the letter yourself", "Ask the librarian to introduce you"],
  ],
  [
    "coast",
    1,
    "The wrong platform",
    ["ask_help", "locate", "time"],
    "Dónde asks where; a la izquierda/derecha means left/right.",
    [
      [
        "Ask the station worker for help.",
        "¿Puede ayudarme?",
        "Necesito ayuda",
      ],
      ["The board says tren. Name your transport.", "El tren", "Tren"],
      ["Ask where the platform is.", "¿Dónde está el andén?"],
      ["The worker says a la derecha. Repeat the direction.", "A la derecha"],
      ["Ask when the train leaves.", "¿A qué hora sale el tren?"],
      ["On a new map, ask where the exit is.", "¿Dónde está la salida?"],
    ],
    ["Travel by train", "Travel by bus"],
  ],
  [
    "coast",
    2,
    "The last ticket",
    ["numbers", "order", "choose"],
    "Un billete = one ticket. Quisiera is a polite request; prefiero states a preference.",
    [
      ["Politely request a ticket.", "Quisiera un billete, por favor"],
      ["The fare is cinco euros. Say the price.", "Cinco euros"],
      ["Request two tickets for you and Dani.", "Dos billetes, por favor"],
      ["The bus costs less. Say it is cheaper.", "Es más barato"],
      ["Tell Dani you prefer the bus.", "Prefiero el autobús"],
      ["At a different kiosk, request two drinks.", "Dos bebidas, por favor"],
    ],
    ["Buy at the train desk", "Buy at the bus desk"],
  ],
  [
    "coast",
    3,
    "The seaside festival",
    ["locate", "invite", "confirm"],
    "Vamos a + place suggests a plan. Cerca de is near; lejos de is far.",
    [
      ["Ask where the plaza is.", "¿Dónde está la plaza?"],
      ["The festival is near the station. Say near.", "Cerca de la estación"],
      ["Ask where the music is.", "¿Dónde está la música?"],
      ["Invite Dani to the plaza.", "¿Vamos a la plaza?"],
      ["Agree to the plan.", "De acuerdo", "Sí, vamos"],
      ["In a different town, suggest meeting at the café.", "¿Vamos al café?"],
    ],
    ["Join the music event", "Visit the food stalls"],
  ],
  [
    "market",
    1,
    "The shopping list",
    ["find", "describe", "numbers"],
    "Un/una means one. Grande/pequeño describe size; cesta is feminine: pequeña.",
    [
      ["Ask for an apple from the picnic list.", "Busco una manzana"],
      ["Name the bread on the list.", "Pan", "El pan"],
      ["Request one kilo of apples.", "Un kilo de manzanas, por favor"],
      ["Describe the small basket you need.", "Una cesta pequeña"],
      ["Ask for cheese.", "Busco queso"],
      [
        "At a different stall, request a large basket.",
        "Una cesta grande, por favor",
      ],
    ],
    ["Visit the fruit stall first", "Visit the craft stall first"],
  ],
  [
    "market",
    2,
    "A better deal",
    ["numbers", "order", "choose"],
    "Cuánto cuesta asks the price. Medio kilo is half a kilo; más barato means cheaper.",
    [
      ["Ask the vendor the price.", "¿Cuánto cuesta?"],
      ["Read the fictional price: two euros.", "Dos euros"],
      ["Request half a kilo of apples.", "Medio kilo de manzanas, por favor"],
      [
        "A gift costs less than another. Say cheaper.",
        "Más barato",
        "Es más barato",
      ],
      ["Choose the cheaper gift.", "Quiero el regalo barato"],
      [
        "At another food stall, request half a kilo of cheese.",
        "Medio kilo de queso, por favor",
      ],
    ],
    ["Choose the fruit seller’s gift", "Choose the craft seller’s gift"],
  ],
  [
    "market",
    3,
    "The picnic surprise",
    ["preference", "confirm", "invite"],
    "Me gusta + singular object expresses a like. No me gusta expresses a dislike.",
    [
      ["Say you like this basket.", "Me gusta esta cesta"],
      ["Say you do not like this gift.", "No me gusta este regalo"],
      ["Confirm the selected basket is correct.", "Sí, esta cesta"],
      ["Suggest meeting Noa at the park.", "¿Vamos al parque?"],
      ["Confirm you have the gift.", "Tengo el regalo"],
      [
        "At another picnic, express that you like the cheese.",
        "Me gusta el queso",
      ],
    ],
    ["Attach a personal note", "Arrange the surprise basket"],
  ],
  [
    "chef",
    1,
    "The mixed-up order",
    ["greet", "order", "preference"],
    "Quisiera… por favor is polite. Sin azúcar means without sugar.",
    [
      ["Greet customer Leo.", "Hola", "Buenos días"],
      [
        "Request a coffee politely.",
        "Quisiera un café, por favor",
        "Un café, por favor",
      ],
      ["The customer wants tea. Name the drink.", "Té", "Un té"],
      ["Specify no sugar.", "Sin azúcar, por favor", "Sin azúcar"],
      ["Express that you like coffee.", "Me gusta el café"],
      [
        "In another café, politely order water.",
        "Quisiera agua, por favor",
        "Agua, por favor",
      ],
    ],
    ["Help Eva at the counter", "Check the stockroom"],
  ],
  [
    "chef",
    2,
    "Where is the bread?",
    ["find", "numbers", "sequence"],
    "Primero… después… means first… then… . Una taza is one cup.",
    [
      ["Ask where the bread is.", "¿Dónde está el pan?"],
      ["Read the milk label. Name it.", "Leche", "La leche"],
      ["Request two cups.", "Dos tazas, por favor"],
      ["Say bread comes first.", "Primero el pan"],
      ["Say coffee comes next.", "Después el café"],
      [
        "At another counter, request one cup of milk.",
        "Una taza de leche, por favor",
      ],
    ],
    ["Deliver through the kitchen", "Deliver through the front counter"],
  ],
  [
    "chef",
    3,
    "Lunch is saved",
    ["repair", "confirm", "apologize"],
    "Lo siento is an apology. Puede repetir asks for repetition.",
    [
      ["Apologize for the mixed-up order.", "Lo siento"],
      ["Explain that you do not understand.", "No entiendo"],
      ["Ask the customer to repeat.", "¿Puede repetir, por favor?"],
      ["Confirm the corrected tea order.", "Un té sin azúcar, ¿correcto?"],
      ["Hand over the replacement politely.", "Aquí tiene"],
      [
        "At a different counter, ask someone to repeat a new request.",
        "¿Puede repetir, por favor?",
      ],
    ],
    ["Explain the mix-up yourself", "Ask the chef to help apologize"],
  ],
  [
    "firstday",
    1,
    "The wrong name badge",
    ["introduce", "greet", "confirm"],
    "Me llamo gives your name. Soy de gives your origin; use a fictional profile.",
    [
      ["Introduce yourself as Ana.", "Me llamo Ana"],
      ["Use your fictional profile: you are from Madrid.", "Soy de Madrid"],
      ["Greet coordinator Marta.", "Hola", "Buenos días"],
      ["Ask whether this badge is yours.", "¿Es mi tarjeta?"],
      ["Confirm the badge says Ana.", "Sí, Ana"],
      [
        "Introduce yourself to a different volunteer as Ana.",
        "Hola, me llamo Ana",
        "Me llamo Ana",
      ],
    ],
    ["Join the art workshop", "Help at the welcome desk"],
  ],
  [
    "firstday",
    2,
    "The confusing schedule",
    ["routine", "time", "repair"],
    "Trabajo aquí means I work here. A las diez means at ten.",
    [
      ["Explain that you work here.", "Trabajo aquí"],
      ["The schedule says reunión. Name the event.", "La reunión", "Reunión"],
      ["Confirm the meeting starts at ten.", "A las diez"],
      ["Say you do not understand.", "No entiendo"],
      ["Ask the leader to repeat.", "¿Puede repetir, por favor?"],
      ["Ask when a different meeting starts.", "¿A qué hora es la reunión?"],
    ],
    ["Check the art room schedule", "Check the hall schedule"],
  ],
  [
    "firstday",
    3,
    "The event that almost failed",
    ["invite", "sequence", "apologize"],
    "Primero/después order actions. Vamos suggests a plan; lo siento apologizes.",
    [
      ["Ask for help arranging the room.", "Necesito ayuda"],
      ["Say the meeting comes first.", "Primero la reunión"],
      ["Say the workshop comes next.", "Después el taller"],
      ["Invite someone to the workshop.", "¿Vamos al taller?"],
      ["Apologize for the first-day mix-up.", "Lo siento"],
      ["Suggest going to a different place, the café.", "¿Vamos al café?"],
    ],
    ["Host the welcome activity", "Help with the exhibition"],
  ],
];
for (const [story, n, title, goals, grammar, rows, routes] of esRows)
  add(
    story,
    "es-ES",
    n,
    title,
    goals,
    grammar,
    rows,
    routes,
    [
      `${routes[0]}. ${narrative[story].scenes[0]}`,
      `${routes[1]}. ${narrative[story].scenes[1]}`,
    ],
    [
      n === 3
        ? narrative[story].endings[0]
        : `${routes[0]}. You have the clue you need for the next chapter.`,
      n === 3
        ? narrative[story].endings[1]
        : `${routes[1]}. Another clue brings you closer to the final destination.`,
    ],
  );
const french: [
  string,
  number,
  string,
  string[],
  string,
  [string, string, string?, string?][],
  [string, string],
][] = [
  [
    "coast",
    1,
    "Le mauvais quai",
    ["ask_help", "locate", "time"],
    "Où est asks where. À gauche / à droite means left / right.",
    [
      [
        "Ask the station worker for help.",
        "Vous pouvez m’aider ?",
        "J’ai besoin d’aide",
      ],
      ["Name the train on the board.", "Le train"],
      ["Ask where the platform is.", "Où est le quai ?"],
      ["The worker says right. Repeat the direction.", "À droite"],
      ["Ask when the train leaves.", "À quelle heure part le train ?"],
      ["On another map, ask where the exit is.", "Où est la sortie ?"],
    ],
    ["Take the train", "Take the bus"],
  ],
  [
    "coast",
    2,
    "Le dernier billet",
    ["numbers", "order", "choose"],
    "Je voudrais is a polite request; deux means two; moins cher means cheaper.",
    [
      ["Politely request a ticket.", "Je voudrais un billet, s’il vous plaît"],
      ["Say the fictional five-euro fare.", "Cinq euros"],
      [
        "Request two tickets for you and Rémi.",
        "Deux billets, s’il vous plaît",
      ],
      ["Say the bus is cheaper.", "Le bus est moins cher"],
      ["Express a preference for the bus.", "Je préfère le bus"],
      [
        "At a different kiosk, request two drinks.",
        "Deux boissons, s’il vous plaît",
      ],
    ],
    ["Buy at the train desk", "Buy at the bus desk"],
  ],
  [
    "coast",
    3,
    "La fête au bord de la mer",
    ["locate", "invite", "confirm"],
    "On va au / à la suggests a plan. Près de is near; loin de is far.",
    [
      ["Ask where the square is.", "Où est la place ?"],
      ["Say the festival is near the station.", "Près de la gare"],
      ["Ask where the music is.", "Où est la musique ?"],
      ["Invite Rémi to the festival.", "On va au festival ?"],
      ["Agree to the plan.", "D’accord"],
      ["In a different town, suggest the café.", "On va au café ?"],
    ],
    ["Join the music event", "Visit the food stalls"],
  ],
  [
    "chef",
    1,
    "La commande mélangée",
    ["greet", "order", "preference"],
    "Je voudrais… s’il vous plaît is polite. Sans sucre means without sugar.",
    [
      ["Greet customer Léo.", "Bonjour"],
      [
        "Politely request a coffee.",
        "Je voudrais un café, s’il vous plaît",
        "Un café, s’il vous plaît",
      ],
      ["Name the tea on the menu.", "Un thé", "Thé"],
      ["Specify no sugar.", "Sans sucre, s’il vous plaît", "Sans sucre"],
      ["Say you like coffee.", "J’aime le café"],
      [
        "In another café, politely order water.",
        "Je voudrais de l’eau, s’il vous plaît",
      ],
    ],
    ["Help Éva at the counter", "Check the stockroom"],
  ],
  [
    "chef",
    2,
    "Où est le pain ?",
    ["find", "numbers", "sequence"],
    "D’abord… puis… means first… then… . Une tasse is one cup.",
    [
      ["Ask where the bread is.", "Où est le pain ?"],
      ["Name the milk on the label.", "Le lait", "Lait"],
      ["Request two cups.", "Deux tasses, s’il vous plaît"],
      ["Say bread comes first.", "D’abord le pain"],
      ["Say coffee comes next.", "Puis le café"],
      [
        "At a different counter, request one cup of milk.",
        "Une tasse de lait, s’il vous plaît",
      ],
    ],
    ["Deliver through the kitchen", "Deliver through the front counter"],
  ],
  [
    "chef",
    3,
    "Le déjeuner est sauvé",
    ["repair", "confirm", "apologize"],
    "Je suis désolé(e) apologizes. Vous pouvez répéter asks for repetition.",
    [
      ["Apologize for the order.", "Je suis désolé", "Je suis désolée"],
      ["Say you do not understand.", "Je ne comprends pas"],
      ["Ask the customer to repeat.", "Vous pouvez répéter, s’il vous plaît ?"],
      ["Confirm the corrected order.", "Un thé sans sucre, c’est bien ça ?"],
      ["Hand over the replacement.", "Voilà"],
      [
        "At another counter, ask someone to repeat a new request.",
        "Vous pouvez répéter, s’il vous plaît ?",
      ],
    ],
    ["Explain the mix-up yourself", "Ask the chef to help apologize"],
  ],
];
for (const [story, n, title, goals, grammar, rows, routes] of french)
  add(
    story,
    "fr-FR",
    n,
    title,
    goals,
    grammar,
    rows,
    routes,
    [
      `${routes[0]}. ${narrative[story].scenes[0]}`,
      `${routes[1]}. ${narrative[story].scenes[1]}`,
    ],
    [
      n === 3
        ? narrative[story].endings[0]
        : `${routes[0]}. You have found the next lead.`,
      n === 3
        ? narrative[story].endings[1]
        : `${routes[1]}. The alternate lead takes you to the next chapter.`,
    ],
  );
for (const source of [...chapters].filter((c) => c.locale === "es-ES"))
  for (const locale of localeIds) {
    if (
      !chapters.some(
        (c) =>
          c.storyId === source.storyId &&
          c.number === source.number &&
          c.locale === locale,
      )
    )
      chapters.push(localizedChapter(source, locale));
  }
for (const story of stories) story.locales = [...localeIds];
export { chapters };

export function tasksFor(c: Chapter, route: number): Task[] {
  if (c.locale === "de-DE" || c.locale === "ja-JP") {
    const source = chapters.find(
      (s) =>
        s.storyId === c.storyId &&
        s.number === c.number &&
        s.locale === "es-ES",
    )!;
    return tasksFor(source, route).map((t) =>
      localizedTask(t, source.id, c.id, c.locale),
    );
  }
  const tasks = c.tasks.map((t) => ({ ...t }));
  const replace = (
    index: number,
    prompt: string,
    model: string,
    accepted: string[],
  ) => {
    tasks[index] = {
      ...tasks[index],
      id: `${tasks[index].id}:route${route}`,
      item: `${tasks[index].item}:route${route}`,
      prompt,
      model,
      accepted: [model, ...accepted],
    };
  };
  if (c.storyId === "suitcase" && c.number === 1 && route === 0) {
    if (c.locale === "es-ES") {
      replace(
        3,
        "You follow the café receipt. Ask Lucía where the café is.",
        "¿Dónde está el café?",
        ["¿Dónde queda el café?"],
      );
      replace(
        4,
        "The receipt also mentions a station. Ask where that station is.",
        "¿Dónde está la estación?",
        ["¿Dónde queda la estación?"],
      );
    } else {
      replace(
        3,
        "You follow the café receipt. Ask Camille where the café is.",
        "Où est le café ?",
        [],
      );
      replace(
        4,
        "The receipt also mentions a station. Ask where that station is.",
        "Où est la gare ?",
        [],
      );
    }
  }
  if (c.storyId === "suitcase" && c.number === 2 && route === 1) {
    if (c.locale === "es-ES")
      replace(
        0,
        "At the station kiosk, politely request a train ticket.",
        "Quisiera un billete, por favor",
        ["Un billete, por favor"],
      );
    else
      replace(
        0,
        "At the station kiosk, politely request a train ticket.",
        "Je voudrais un billet, s’il vous plaît",
        ["Un billet, s’il vous plaît"],
      );
  }
  return tasks;
}
export function findTask(id: string) {
  for (const c of chapters) {
    const task = [...tasksFor(c, 0), ...tasksFor(c, 1)].find(
      (t) => t.id === id,
    );
    if (task) return { chapter: c, task };
  }
}
