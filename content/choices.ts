import { createHash } from "node:crypto";
import type { Chapter, Task } from "./catalog";
import { meaning } from "./english";
import type { Locale } from "../lib/locales";
export type AnswerCard = { id: string; label: string; translationEn: string };
const foils: Record<Locale, [string, string][]> = {
  "es-ES": [
    ["No, gracias", "No, thank you."],
    ["Es azul", "It is blue."],
    ["Es verde", "It is green."],
    ["A las dos", "At two o’clock."],
    ["A las nueve", "At nine o’clock."],
    ["Busco mi teléfono", "I’m looking for my phone."],
    ["Busco mi maleta", "I’m looking for my suitcase."],
    ["Una manzana", "An apple."],
    ["Hasta luego", "See you later."],
  ],
  "fr-FR": [
    ["Non, merci", "No, thank you."],
    ["Elle est bleue", "It is blue."],
    ["Elle est verte", "It is green."],
    ["À deux heures", "At two o’clock."],
    ["À neuf heures", "At nine o’clock."],
    ["Je cherche mon téléphone", "I’m looking for my phone."],
    ["Je cherche ma valise", "I’m looking for my suitcase."],
    ["Une pomme", "An apple."],
    ["Au revoir", "Goodbye."],
  ],
  "de-DE": [
    ["Nein, danke", "No, thank you."],
    ["Er ist blau", "It is blue."],
    ["Er ist grün", "It is green."],
    ["Um zwei Uhr", "At two o’clock."],
    ["Um neun Uhr", "At nine o’clock."],
    ["Ich suche mein Telefon", "I’m looking for my phone."],
    ["Ich suche meinen Koffer", "I’m looking for my suitcase."],
    ["Ein Apfel", "An apple."],
    ["Auf Wiedersehen", "Goodbye."],
  ],
  "ja-JP": [
    ["いいえ、結構です", "No, thank you."],
    ["青いです", "It is blue."],
    ["緑です", "It is green."],
    ["二時です", "It is two o’clock."],
    ["九時です", "It is nine o’clock."],
    ["私の携帯電話を探しています", "I’m looking for my phone."],
    ["私のスーツケースを探しています", "I’m looking for my suitcase."],
    ["りんご", "An apple."],
    ["さようなら", "Goodbye."],
  ],
};
export function answerCards(t: Task, locale: Locale): AnswerCard[] {
  const preferred =
    t.skill === "describe"
      ? [1, 2]
      : t.skill === "time" || t.skill === "numbers"
        ? [3, 4]
        : t.skill === "find"
          ? [5, 6]
          : [0, 8];
  const candidates = [
    ...preferred.map((i) => foils[locale][i]),
    ...foils[locale],
  ]
    .filter(
      ([text], i, a) =>
        !t.accepted.includes(text) && a.findIndex((v) => v[0] === text) === i,
    )
    .slice(0, 2);
  const cards: AnswerCard[] = [
    { id: "model", label: t.model, translationEn: meaning(t.model) },
    ...candidates.map(([label, translationEn], i) => ({
      id: `foil${i}`,
      label,
      translationEn,
    })),
  ];
  const offset = createHash("sha256").update(t.id).digest()[0] % 3;
  return [...cards.slice(offset), ...cards.slice(0, offset)];
}
const routes: Record<string, [string, string, string, string]> = {
  "Follow the café receipt": [
    "El café",
    "Le café",
    "Das Café",
    "カフェに行きます",
  ],
  "Follow the station ticket": [
    "La estación",
    "La gare",
    "Der Bahnhof",
    "駅に行きます",
  ],
  "Speak directly with Mateo": [
    "Hablar con Mateo",
    "Parler à Mathieu",
    "Mit Mateo sprechen",
    "マテオと話します",
  ],
  "Speak with Mathieu": [
    "Hablar con Mateo",
    "Parler à Mathieu",
    "Mit Mateo sprechen",
    "マテオと話します",
  ],
  "Ask reception to coordinate": [
    "Pedir ayuda a recepción",
    "Demander de l’aide à la réception",
    "An der Rezeption um Hilfe bitten",
    "受付に手伝ってもらいます",
  ],
  "Go to the bookshop": [
    "Ir a la librería",
    "Aller à la librairie",
    "Zur Buchhandlung gehen",
    "本屋に行きます",
  ],
  "Go to the library": [
    "Ir a la biblioteca",
    "Aller à la bibliothèque",
    "Zur Bibliothek gehen",
    "図書館に行きます",
  ],
  "Ask the bookseller": [
    "Preguntar al librero",
    "Demander au libraire",
    "Den Buchhändler fragen",
    "本屋の人に聞きます",
  ],
  "Ask the librarian": [
    "Preguntar a la bibliotecaria",
    "Demander à la bibliothécaire",
    "Die Bibliothekarin fragen",
    "図書館の人に聞きます",
  ],
  "Present the letter yourself": [
    "Presentar la carta",
    "Présenter la lettre",
    "Den Brief vorzeigen",
    "手紙を見せます",
  ],
  "Ask the librarian to introduce you": [
    "Pedir una presentación",
    "Demander une présentation",
    "Um eine Vorstellung bitten",
    "紹介してもらいます",
  ],
  "Travel by train": [
    "Viajar en tren",
    "Prendre le train",
    "Mit dem Zug fahren",
    "電車で行きます",
  ],
  "Travel by bus": [
    "Viajar en autobús",
    "Prendre le bus",
    "Mit dem Bus fahren",
    "バスで行きます",
  ],
  "Take the train": [
    "Viajar en tren",
    "Prendre le train",
    "Mit dem Zug fahren",
    "電車で行きます",
  ],
  "Take the bus": [
    "Viajar en autobús",
    "Prendre le bus",
    "Mit dem Bus fahren",
    "バスで行きます",
  ],
  "Buy at the train desk": [
    "Comprar el billete de tren",
    "Acheter le billet de train",
    "Die Zugfahrkarte kaufen",
    "電車の切符を買います",
  ],
  "Buy at the bus desk": [
    "Comprar el billete de autobús",
    "Acheter le billet de bus",
    "Die Busfahrkarte kaufen",
    "バスの切符を買います",
  ],
  "Join the music event": [
    "Escuchar la música",
    "Écouter la musique",
    "Die Musik hören",
    "音楽を聞きます",
  ],
  "Visit the food stalls": [
    "Visitar los puestos de comida",
    "Visiter les stands de nourriture",
    "Die Essensstände besuchen",
    "屋台に行きます",
  ],
  "Visit the fruit stall first": [
    "Primero la fruta",
    "Les fruits d’abord",
    "Zuerst zum Obststand",
    "まず果物の店に行きます",
  ],
  "Visit the craft stall first": [
    "Primero la artesanía",
    "L’artisanat d’abord",
    "Zuerst zum Kunsthandwerk",
    "まず工芸品の店に行きます",
  ],
  "Choose the fruit seller’s gift": [
    "El regalo de Rosa",
    "Le cadeau de Rosa",
    "Rosas Geschenk",
    "ロサのプレゼントにします",
  ],
  "Choose the craft seller’s gift": [
    "El regalo de Iker",
    "Le cadeau d’Iker",
    "Ikers Geschenk",
    "イケルのプレゼントにします",
  ],
  "Attach a personal note": [
    "Añadir una nota",
    "Ajouter un mot",
    "Eine Nachricht beilegen",
    "メッセージを添えます",
  ],
  "Arrange the surprise basket": [
    "Preparar la cesta",
    "Préparer le panier",
    "Den Korb vorbereiten",
    "かごを用意します",
  ],
  "Help Eva at the counter": [
    "Ayudar a Eva",
    "Aider Éva",
    "Eva helfen",
    "エバを手伝います",
  ],
  "Help Éva at the counter": [
    "Ayudar a Eva",
    "Aider Éva",
    "Eva helfen",
    "エバを手伝います",
  ],
  "Check the stockroom": [
    "Revisar el almacén",
    "Vérifier la réserve",
    "Im Lager nachsehen",
    "倉庫を確認します",
  ],
  "Deliver through the kitchen": [
    "Por la cocina",
    "Par la cuisine",
    "Durch die Küche",
    "キッチンを通ります",
  ],
  "Deliver through the front counter": [
    "Por el mostrador",
    "Par le comptoir",
    "Über die Theke",
    "カウンターを通ります",
  ],
  "Explain the mix-up yourself": [
    "Explicar el error",
    "Expliquer l’erreur",
    "Den Fehler erklären",
    "間違いを説明します",
  ],
  "Ask the chef to help apologize": [
    "Pedir ayuda al chef",
    "Demander de l’aide au chef",
    "Den Koch um Hilfe bitten",
    "シェフに手伝ってもらいます",
  ],
  "Join the art workshop": [
    "Ir al taller de arte",
    "Aller à l’atelier d’art",
    "Zum Kunstworkshop gehen",
    "美術のワークショップに行きます",
  ],
  "Help at the welcome desk": [
    "Ayudar en recepción",
    "Aider à l’accueil",
    "Am Empfang helfen",
    "受付を手伝います",
  ],
  "Check the art room schedule": [
    "El horario de arte",
    "Le programme d’art",
    "Den Kunstplan prüfen",
    "美術室の予定を確認します",
  ],
  "Check the hall schedule": [
    "El horario del salón",
    "Le programme de la salle",
    "Den Saalplan prüfen",
    "ホールの予定を確認します",
  ],
  "Host the welcome activity": [
    "Dar la bienvenida",
    "Accueillir les invités",
    "Die Gäste begrüßen",
    "お客さんを迎えます",
  ],
  "Help with the exhibition": [
    "Ayudar en la exposición",
    "Aider à l’exposition",
    "Bei der Ausstellung helfen",
    "展示を手伝います",
  ],
};
export function routeCards(c: Chapter): AnswerCard[] {
  return c.routeLabels.map((label, i) => {
    const row = routes[label];
    if (!row) throw new Error(`Missing route translation: ${label}`);
    const index =
      c.locale === "es-ES"
        ? 0
        : c.locale === "fr-FR"
          ? 1
          : c.locale === "de-DE"
            ? 2
            : 3;
    return { id: String(i), label: row[index], translationEn: label };
  });
}
export const noThanks: Record<Locale, string> = {
  "es-ES": "No, gracias",
  "fr-FR": "Non, merci",
  "de-DE": "Nein, danke",
  "ja-JP": "いいえ、結構です",
};
