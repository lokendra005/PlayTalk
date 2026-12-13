export const goalIds = [
  "travel",
  "driver",
  "cooking",
  "study",
  "exam",
] as const;
export type GoalId = (typeof goalIds)[number];
export const goalOptions = {
  travel: {
    title: "Travel with confidence",
    detail: "Airports, transport, hotels and everyday conversations",
    topic: "airport",
  },
  driver: {
    title: "Speak with passengers",
    detail: "Pick-ups, destinations, comfort and payment questions",
    topic: "driver",
  },
  cooking: {
    title: "Learn through cooking",
    detail: "Ingredients, recipes and working together in the kitchen",
    topic: "kitchen",
  },
  study: {
    title: "Study and make friends",
    detail: "Campus life, classmates, housing and asking for help",
    topic: "campus",
  },
  exam: {
    title: "Prepare for a language exam",
    detail: "A named exam, a clear level and practice across its skills",
    topic: "exam",
  },
} as const;
export const practicePacks = {
  "conversation-50": {
    id: "conversation-50",
    title: "Keep talking",
    credits: 50,
    cents: 299,
    currency: "usd",
    repeatable: true,
    detail:
      "50 saved AI replies across your chosen situations. No course purchase needed.",
  },
  "france-travel-v1": {
    id: "france-travel-v1",
    title: "France arrival rehearsal",
    credits: 50,
    cents: 499,
    currency: "usd",
    repeatable: false,
    detail:
      "6 practical missions, saved progress and 50 AI replies. Replay the authored missions free after completion.",
  },
  "delf-a1-v1": {
    id: "delf-a1-v1",
    title: "DELF A1 starter preparation",
    credits: 100,
    cents: 799,
    currency: "usd",
    repeatable: false,
    detail:
      "4 skill workshops, a 4-task practice checkpoint and 100 AI replies. Exam fees and official certification are not included.",
  },
} as const;
export type PackId = keyof typeof practicePacks;
export const packIds = [
  "conversation-50",
  "france-travel-v1",
  "delf-a1-v1",
] as const;
export type Mission = {
  id: string;
  title: string;
  skill: string;
  scene: string;
  plot: string;
  material?: string;
  audio?: string;
  prompt: string;
  model: string;
  english: string;
  accepted: string[];
  choices?: [string, string, string];
  correct?: number;
  pack: PackId;
  preview?: boolean;
  topic: string;
};
export const missions: Mission[] = [
  {
    id: "travel-hello",
    title: "01 · Your first hello",
    skill: "Speaking",
    scene: "airport",
    plot: "You have just landed. Lucie welcomes you; one friendly greeting opens the journey.",
    prompt: "Greet Lucie in French.",
    model: "Bonjour",
    english: "Hello",
    accepted: ["Bonjour", "Bonjour madame", "Salut"],
    pack: "france-travel-v1",
    preview: true,
    topic: "airport",
  },
  {
    id: "travel-arrival",
    title: "02 · Explain your visit",
    skill: "Speaking",
    scene: "airport",
    plot: "At passport control, the officer asks why you are visiting. You have come for a holiday, not to work.",
    prompt: "Say that you are here on holiday.",
    model: "Je suis ici pour les vacances",
    english: "I am here on holiday",
    accepted: [
      "Je suis ici pour les vacances",
      "Je viens pour les vacances",
      "Je suis en vacances",
    ],
    pack: "france-travel-v1",
    topic: "airport",
  },
  {
    id: "travel-customs",
    title: "03 · Ask at customs",
    skill: "Speaking",
    scene: "airport",
    plot: "You have food in your bag and are unsure about the rules. Practise asking an official rather than guessing what is allowed.",
    prompt: "Ask whether you need to declare this.",
    model: "Est-ce que je dois déclarer ceci ?",
    english: "Do I need to declare this?",
    accepted: [
      "Est-ce que je dois déclarer ceci",
      "Dois-je déclarer ceci",
      "Je dois déclarer ceci",
    ],
    pack: "france-travel-v1",
    topic: "customs",
  },
  {
    id: "travel-station",
    title: "04 · Find your train",
    skill: "Reading",
    scene: "station",
    plot: "Noé is waiting in town. You need the correct departure time before buying your ticket.",
    material: "Paris-centre · Départ : 14 h 30 · Voie 4",
    prompt: "When does the train leave?",
    model: "À quatorze heures trente",
    english: "At 2:30 pm",
    accepted: [],
    choices: ["14:30", "14:00", "16:30"],
    correct: 0,
    pack: "france-travel-v1",
    topic: "directions",
  },
  {
    id: "travel-hotel",
    title: "05 · Check in",
    skill: "Speaking",
    scene: "hotel",
    plot: "Your room is booked under your name. Tell the receptionist you have a reservation, then practise a follow-up with Noé.",
    prompt: "Say that you have a reservation.",
    model: "J’ai une réservation",
    english: "I have a reservation",
    accepted: [
      "J’ai une réservation",
      "J'ai réservé une chambre",
      "Bonjour j’ai une réservation",
    ],
    pack: "france-travel-v1",
    topic: "hotel",
  },
  {
    id: "travel-cafe",
    title: "06 · Your first local conversation",
    skill: "Speaking",
    scene: "cafe",
    plot: "You made it into town. Noé invites you to the café, where you can finally order something and relax.",
    prompt: "Order a coffee politely.",
    model: "Un café, s’il vous plaît",
    english: "A coffee, please",
    accepted: [
      "Un café s’il vous plaît",
      "Je voudrais un café s’il vous plaît",
      "Un café merci",
    ],
    pack: "france-travel-v1",
    topic: "cafe",
  },
  {
    id: "exam-reading",
    title: "01 · Reading a short notice",
    skill: "Reading",
    scene: "reading",
    plot: "Your DELF A1 practice starts with a short everyday notice. Identify the useful detail; this is an original exercise, not an official paper.",
    material:
      "Bibliothèque · Ouvert du lundi au vendredi, de 9 h à 18 h. Fermé le dimanche.",
    prompt: "On which day is the library closed?",
    model: "Le dimanche",
    english: "On Sunday",
    accepted: [],
    choices: ["Sunday", "Monday", "Friday"],
    correct: 0,
    pack: "delf-a1-v1",
    preview: true,
    topic: "exam-reading",
  },
  {
    id: "exam-listening",
    title: "02 · Listening for a detail",
    skill: "Listening",
    scene: "station",
    plot: "Listen to a short travel announcement. Replay is free. Opening the transcript changes this to supported reading practice.",
    audio: "Le train pour Lyon part à huit heures.",
    prompt: "What time does the train to Lyon leave?",
    model: "À huit heures",
    english: "At eight o’clock",
    accepted: [],
    choices: ["8:00", "9:00", "18:00"],
    correct: 0,
    pack: "delf-a1-v1",
    topic: "exam-listening",
  },
  {
    id: "exam-writing",
    title: "03 · A short written introduction",
    skill: "Writing",
    scene: "reading",
    plot: "A classmate asks you to introduce yourself. Begin with a simple sentence. This short workshop is a foundation; the official writing task is longer.",
    prompt: "Write: My name is Camille.",
    model: "Je m’appelle Camille",
    english: "My name is Camille",
    accepted: [
      "Je m’appelle Camille",
      "Moi c’est Camille",
      "Mon nom est Camille",
    ],
    pack: "delf-a1-v1",
    topic: "exam-writing",
  },
  {
    id: "exam-speaking",
    title: "04 · A simple spoken exchange",
    skill: "Speaking",
    scene: "cafe",
    plot: "Practise the kind of everyday request used in a simulated dialogue. Beginner pronunciation is welcome; a supported answer stays marked as supported.",
    prompt: "Ask how much this costs.",
    model: "Combien ça coûte ?",
    english: "How much does this cost?",
    accepted: ["Combien ça coûte", "Ça coûte combien", "Quel est le prix"],
    pack: "delf-a1-v1",
    topic: "exam-speaking",
  },
  {
    id: "mock-reading",
    title: "Checkpoint · Reading",
    skill: "Reading",
    scene: "reading",
    plot: "A short original practice checkpoint. These results describe these four tasks, not an official DELF score or proof of eligibility.",
    material:
      "Bonjour ! Rendez-vous devant la gare samedi à dix heures. À bientôt ! — Léa",
    prompt: "Where are you meeting Léa?",
    model: "Devant la gare",
    english: "In front of the station",
    accepted: [],
    choices: [
      "In front of the station",
      "At the airport",
      "Inside the library",
    ],
    correct: 0,
    pack: "delf-a1-v1",
    topic: "exam-reading",
  },
  {
    id: "mock-listening",
    title: "Checkpoint · Listening",
    skill: "Listening",
    scene: "cafe",
    plot: "Listen for the price. You can repeat the audio free; transcript help is recorded.",
    audio: "Le café coûte deux euros.",
    prompt: "How much does the coffee cost?",
    model: "Deux euros",
    english: "Two euros",
    accepted: [],
    choices: ["€2", "€12", "€3"],
    correct: 0,
    pack: "delf-a1-v1",
    topic: "exam-listening",
  },
  {
    id: "mock-writing",
    title: "Checkpoint · Writing",
    skill: "Writing",
    scene: "reading",
    plot: "Write a simple sentence for a friend. This checks one sentence pattern; it does not assess the full official written-production task.",
    prompt: "Write: I am in Paris.",
    model: "Je suis à Paris",
    english: "I am in Paris",
    accepted: ["Je suis à Paris", "En ce moment je suis à Paris"],
    pack: "delf-a1-v1",
    topic: "exam-writing",
  },
  {
    id: "mock-speaking",
    title: "Checkpoint · Speaking",
    skill: "Speaking",
    scene: "cafe",
    plot: "Finish with a polite everyday request. Your journal separates actual speech input from chosen or typed answers.",
    prompt: "Ask for a glass of water politely.",
    model: "Un verre d’eau, s’il vous plaît",
    english: "A glass of water, please",
    accepted: [
      "Un verre d’eau s’il vous plaît",
      "Je voudrais un verre d’eau s’il vous plaît",
      "De l’eau s’il vous plaît",
    ],
    pack: "delf-a1-v1",
    topic: "exam-speaking",
  },
];
export const examSources = {
  "fr-FR": {
    name: "DELF A1",
    url: "https://www.france-education-international.fr/diplome/delf-tout-public/niveau-a1?langue=en",
    note: "A1 is a foundation level. University, employer and visa requirements vary; verify the exact accepted exam and level with the receiving organisation.",
  },
  "de-DE": {
    name: "Goethe-Zertifikat",
    url: "https://www.goethe.de/en/spr/prf.html",
    note: "Exam preparation beyond the France pilot is not sold yet. Check the exact accepted certificate and level with your institution.",
  },
  "es-ES": {
    name: "DELE",
    url: "https://cervantes.org/es/examenes/dele",
    note: "Exam preparation beyond the France pilot is not sold yet. Check the exact accepted certificate and level with your institution.",
  },
  "ja-JP": {
    name: "JLPT",
    url: "https://www.jlpt.jp/e/guideline/testsections.html",
    note: "The JLPT does not directly test speaking or writing. Our conversation practice is separate; a full JLPT prep course is not offered yet.",
  },
};
export const conversationTopics = {
  cafe: "At the neighbourhood café",
  festival: "Help plan the lantern festival",
  directions: "Find your way around town",
  airport: "Arriving at passport control as a holiday visitor",
  customs:
    "Ask a customs officer what needs to be declared; do not invent legal rules",
  hotel: "Check in at a hotel and ask for help",
  driver:
    "A passenger enters your car: confirm their name, destination and comfort",
  kitchen: "Follow a simple recipe with a patient cooking partner",
  campus: "Meet classmates and find your way around campus",
  exam: "DELF A1 introductory interview practice; coaching only, no official score",
  "exam-reading":
    "DELF A1 practice: offer an original short French notice and ask one comprehension question",
  "exam-listening":
    "DELF A1 vocabulary for listening situations; this text chat does not assess listening comprehension",
  "exam-writing":
    "DELF A1 writing practice: coach the learner’s short message with one gentle correction",
  "exam-speaking":
    "DELF A1 simulated everyday spoken exchange; coach language, do not score pronunciation from a transcript",
};
export type ConversationTopic = keyof typeof conversationTopics;
export const topicIds = Object.keys(conversationTopics) as [
  ConversationTopic,
  ...ConversationTopic[],
];
export const topicLabels: Record<ConversationTopic, string> = {
  cafe: "At the café",
  festival: "The lantern festival",
  directions: "Around the neighbourhood",
  airport: "Passport control & arrivals",
  customs: "At customs",
  hotel: "Hotel check-in",
  driver: "Passenger conversations",
  kitchen: "Cooking together",
  campus: "Campus & new friends",
  exam: "DELF A1 · Introduction",
  "exam-reading": "DELF A1 · Reading",
  "exam-listening": "DELF A1 · Listening vocabulary",
  "exam-writing": "DELF A1 · Writing",
  "exam-speaking": "DELF A1 · Speaking",
};
