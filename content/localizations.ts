import type { Chapter, Task } from "./catalog";
import { english, meaning, englishInstruction } from "./english";
import { languages, type Locale } from "../lib/locales";
// Authored draft localizations: French, German, Japanese. Fluent reviewer sign-off is pending.
const phrases: Record<string, [string, string, string]> = {
  "Busco mi maleta": [
    "Je cherche ma valise",
    "Ich suche meinen Koffer",
    "私のスーツケースを探しています",
  ],
  "Es roja": ["Elle est rouge", "Er ist rot", "赤いです"],
  Mateo: ["Mathieu", "Mateo", "マテオです"],
  "¿Dónde está el café?": [
    "Où est le café ?",
    "Wo ist das Café?",
    "カフェはどこですか",
  ],
  "¿Dónde está la estación?": [
    "Où est la gare ?",
    "Wo ist der Bahnhof?",
    "駅はどこですか",
  ],
  "Busco mi teléfono": [
    "Je cherche mon téléphone",
    "Ich suche mein Telefon",
    "私の携帯電話を探しています",
  ],
  "Quisiera un café, por favor": [
    "Je voudrais un café, s’il vous plaît",
    "Ich hätte gern einen Kaffee, bitte",
    "コーヒーを一杯お願いします",
  ],
  "Busco a Mateo": [
    "Je cherche Mathieu",
    "Ich suche Mateo",
    "マテオを探しています",
  ],
  "A las seis y media de la tarde": [
    "À dix-huit heures trente",
    "Um halb sieben am Abend",
    "午後六時半です",
  ],
  "Hotel Luna": ["Hôtel Lune", "Hotel Luna", "ホテルルナ"],
  "¿A qué hora es la cita?": [
    "À quelle heure est le rendez-vous ?",
    "Um wie viel Uhr ist der Termin?",
    "約束は何時ですか",
  ],
  "¿A qué hora sale el tren?": [
    "À quelle heure part le train ?",
    "Um wie viel Uhr fährt der Zug ab?",
    "電車は何時に出発しますか",
  ],
  "Quisiera un billete, por favor": [
    "Je voudrais un billet, s’il vous plaît",
    "Ich hätte gern eine Fahrkarte, bitte",
    "切符を一枚お願いします",
  ],
  "Busco mi maleta roja": [
    "Je cherche ma valise rouge",
    "Ich suche meinen roten Koffer",
    "私の赤いスーツケースを探しています",
  ],
  "Un cuaderno azul": ["Un carnet bleu", "Ein blaues Notizbuch", "青いノート"],
  "Sí, es mi maleta": [
    "Oui, c’est ma valise",
    "Ja, das ist mein Koffer",
    "はい、私のスーツケースです",
  ],
  "Lo siento": ["Je suis désolé", "Es tut mir leid", "すみません"],
  "Es mi cuaderno": [
    "C’est mon carnet",
    "Das ist mein Notizbuch",
    "私のノートです",
  ],
  Hola: ["Bonjour", "Hallo", "こんにちは"],
  "Hay una carta": ["Il y a une lettre", "Da ist ein Brief", "手紙があります"],
  "¿Dónde está la librería?": [
    "Où est la librairie ?",
    "Wo ist die Buchhandlung?",
    "本屋はどこですか",
  ],
  "La biblioteca": ["La bibliothèque", "Die Bibliothek", "図書館"],
  "¿Dónde está la puerta?": [
    "Où est la porte ?",
    "Wo ist die Tür?",
    "ドアはどこですか",
  ],
  "Busco la dirección": [
    "Je cherche l’adresse",
    "Ich suche die Adresse",
    "住所を探しています",
  ],
  Hoy: ["Aujourd’hui", "Heute", "今日"],
  Medianoche: ["Minuit", "Mitternacht", "真夜中"],
  "¿Puede repetir, por favor?": [
    "Vous pouvez répéter, s’il vous plaît ?",
    "Können Sie das bitte wiederholen?",
    "もう一度言ってください",
  ],
  "Sí, hoy": ["Oui, aujourd’hui", "Ja, heute", "はい、今日です"],
  Mañana: ["Demain", "Morgen", "明日"],
  "Me llamo Ana": ["Je m’appelle Ana", "Ich heiße Ana", "アナです"],
  "El patio": ["La cour", "Der Innenhof", "中庭"],
  "¿Puedo entrar?": [
    "Je peux entrer ?",
    "Darf ich hereinkommen?",
    "入ってもいいですか",
  ],
  "Tengo una invitación": [
    "J’ai une invitation",
    "Ich habe eine Einladung",
    "招待状を持っています",
  ],
  "Sí, vamos": ["Oui, allons-y", "Ja, gehen wir", "はい、行きましょう"],
  "¿Puedo entrar, por favor?": [
    "Je peux entrer, s’il vous plaît ?",
    "Darf ich bitte hereinkommen?",
    "入ってもいいですか",
  ],
  "¿Puede ayudarme?": [
    "Vous pouvez m’aider ?",
    "Können Sie mir helfen?",
    "手伝っていただけますか",
  ],
  "El tren": ["Le train", "Der Zug", "電車"],
  "¿Dónde está el andén?": [
    "Où est le quai ?",
    "Wo ist der Bahnsteig?",
    "ホームはどこですか",
  ],
  "A la derecha": ["À droite", "Nach rechts", "右です"],
  "¿Dónde está la salida?": [
    "Où est la sortie ?",
    "Wo ist der Ausgang?",
    "出口はどこですか",
  ],
  "Cinco euros": ["Cinq euros", "Fünf Euro", "五ユーロ"],
  "Dos billetes, por favor": [
    "Deux billets, s’il vous plaît",
    "Zwei Fahrkarten, bitte",
    "切符を二枚お願いします",
  ],
  "Es más barato": ["C’est moins cher", "Es ist billiger", "もっと安いです"],
  "Prefiero el autobús": [
    "Je préfère le bus",
    "Ich fahre lieber mit dem Bus",
    "バスのほうがいいです",
  ],
  "Dos bebidas, por favor": [
    "Deux boissons, s’il vous plaît",
    "Zwei Getränke, bitte",
    "飲み物を二つお願いします",
  ],
  "¿Dónde está la plaza?": [
    "Où est la place ?",
    "Wo ist der Platz?",
    "広場はどこですか",
  ],
  "Cerca de la estación": [
    "Près de la gare",
    "In der Nähe des Bahnhofs",
    "駅の近くです",
  ],
  "¿Dónde está la música?": [
    "Où est la musique ?",
    "Wo ist die Musik?",
    "音楽はどこで聞けますか",
  ],
  "¿Vamos a la plaza?": [
    "On va sur la place ?",
    "Gehen wir zum Platz?",
    "広場に行きませんか",
  ],
  "De acuerdo": ["D’accord", "Einverstanden", "わかりました"],
  "¿Vamos al café?": [
    "On va au café ?",
    "Gehen wir ins Café?",
    "カフェに行きませんか",
  ],
  "Busco una manzana": [
    "Je cherche une pomme",
    "Ich suche einen Apfel",
    "りんごを探しています",
  ],
  Pan: ["Du pain", "Brot", "パン"],
  "Un kilo de manzanas, por favor": [
    "Un kilo de pommes, s’il vous plaît",
    "Ein Kilo Äpfel, bitte",
    "りんごを一キロお願いします",
  ],
  "Una cesta pequeña": ["Un petit panier", "Ein kleiner Korb", "小さいかご"],
  "Busco queso": [
    "Je cherche du fromage",
    "Ich suche Käse",
    "チーズを探しています",
  ],
  "Una cesta grande, por favor": [
    "Un grand panier, s’il vous plaît",
    "Einen großen Korb, bitte",
    "大きいかごをお願いします",
  ],
  "¿Cuánto cuesta?": [
    "Ça coûte combien ?",
    "Wie viel kostet das?",
    "いくらですか",
  ],
  "Dos euros": ["Deux euros", "Zwei Euro", "二ユーロ"],
  "Medio kilo de manzanas, por favor": [
    "Un demi-kilo de pommes, s’il vous plaît",
    "Ein halbes Kilo Äpfel, bitte",
    "りんごを半キロお願いします",
  ],
  "Más barato": ["Moins cher", "Billiger", "もっと安い"],
  "Quiero el regalo barato": [
    "Je voudrais le cadeau moins cher",
    "Ich möchte das günstigere Geschenk",
    "安いほうのプレゼントがいいです",
  ],
  "Medio kilo de queso, por favor": [
    "Un demi-kilo de fromage, s’il vous plaît",
    "Ein halbes Kilo Käse, bitte",
    "チーズを半キロお願いします",
  ],
  "Me gusta esta cesta": [
    "J’aime ce panier",
    "Mir gefällt dieser Korb",
    "このかごが好きです",
  ],
  "No me gusta este regalo": [
    "Je n’aime pas ce cadeau",
    "Dieses Geschenk gefällt mir nicht",
    "このプレゼントは好きではありません",
  ],
  "Sí, esta cesta": ["Oui, ce panier", "Ja, dieser Korb", "はい、このかごです"],
  "¿Vamos al parque?": [
    "On va au parc ?",
    "Gehen wir in den Park?",
    "公園に行きませんか",
  ],
  "Tengo el regalo": [
    "J’ai le cadeau",
    "Ich habe das Geschenk",
    "プレゼントを持っています",
  ],
  "Me gusta el queso": [
    "J’aime le fromage",
    "Ich mag Käse",
    "チーズが好きです",
  ],
  Té: ["Du thé", "Tee", "お茶"],
  "Sin azúcar, por favor": [
    "Sans sucre, s’il vous plaît",
    "Ohne Zucker, bitte",
    "砂糖なしでお願いします",
  ],
  "Me gusta el café": [
    "J’aime le café",
    "Ich mag Kaffee",
    "コーヒーが好きです",
  ],
  "Quisiera agua, por favor": [
    "Je voudrais de l’eau, s’il vous plaît",
    "Ich hätte gern Wasser, bitte",
    "水をお願いします",
  ],
  "¿Dónde está el pan?": [
    "Où est le pain ?",
    "Wo ist das Brot?",
    "パンはどこですか",
  ],
  Leche: ["Du lait", "Milch", "牛乳"],
  "Dos tazas, por favor": [
    "Deux tasses, s’il vous plaît",
    "Zwei Tassen, bitte",
    "カップを二つお願いします",
  ],
  "Primero el pan": ["D’abord le pain", "Zuerst das Brot", "まずパンです"],
  "Después el café": ["Puis le café", "Danach der Kaffee", "次にコーヒーです"],
  "Una taza de leche, por favor": [
    "Une tasse de lait, s’il vous plaît",
    "Eine Tasse Milch, bitte",
    "牛乳を一杯お願いします",
  ],
  "No entiendo": ["Je ne comprends pas", "Ich verstehe nicht", "わかりません"],
  "Un té sin azúcar, ¿correcto?": [
    "Un thé sans sucre, c’est bien ça ?",
    "Ein Tee ohne Zucker, richtig?",
    "砂糖なしのお茶ですね",
  ],
  "Aquí tiene": ["Voilà", "Bitte schön", "どうぞ"],
  "Soy de Madrid": [
    "Je viens de Madrid",
    "Ich komme aus Madrid",
    "マドリード出身です",
  ],
  "¿Es mi tarjeta?": [
    "C’est ma carte ?",
    "Ist das meine Karte?",
    "私のカードですか",
  ],
  "Sí, Ana": ["Oui, Ana", "Ja, Ana", "はい、アナです"],
  "Hola, me llamo Ana": [
    "Bonjour, je m’appelle Ana",
    "Hallo, ich heiße Ana",
    "こんにちは、アナです",
  ],
  "Trabajo aquí": [
    "Je travaille ici",
    "Ich arbeite hier",
    "ここで働いています",
  ],
  "La reunión": ["La réunion", "Die Besprechung", "会議"],
  "A las diez": ["À dix heures", "Um zehn Uhr", "十時です"],
  "¿A qué hora es la reunión?": [
    "À quelle heure est la réunion ?",
    "Um wie viel Uhr ist die Besprechung?",
    "会議は何時ですか",
  ],
  "Necesito ayuda": [
    "J’ai besoin d’aide",
    "Ich brauche Hilfe",
    "助けが必要です",
  ],
  "Primero la reunión": [
    "D’abord la réunion",
    "Zuerst die Besprechung",
    "まず会議です",
  ],
  "Después el taller": [
    "Puis l’atelier",
    "Danach der Workshop",
    "次にワークショップです",
  ],
  "¿Vamos al taller?": [
    "On va à l’atelier ?",
    "Gehen wir zum Workshop?",
    "ワークショップに行きませんか",
  ],
};
const aliases: Record<string, string[]> = {
  マテオです: ["マテオ"],
  午後六時半です: ["午後6時半です", "18時30分です", "１８時３０分です"],
  十時です: ["10時です", "１０時です"],
  五ユーロ: ["5ユーロ", "５ユーロ"],
  二ユーロ: ["2ユーロ", "２ユーロ"],
  こんにちは: ["今日は"],
  私のスーツケースを探しています: ["スーツケースを探しています"],
  "Ich hätte gern einen Kaffee, bitte": ["Ich hätte gerne einen Kaffee, bitte"],
  "Ich hätte gern eine Fahrkarte, bitte": [
    "Ich hätte gerne eine Fahrkarte, bitte",
  ],
};
export function translatedModel(model: string, locale: Locale) {
  if (locale === "es-ES") return model;
  const row = phrases[model];
  if (!row) throw new Error(`Missing ${locale} phrase: ${model}`);
  const value = row[locale === "fr-FR" ? 0 : locale === "de-DE" ? 1 : 2];
  english[value] = meaning(model);
  return value;
}
export function localizedTask(
  source: Task,
  sourceId: string,
  editionId: string,
  locale: Locale,
): Task {
  const model = translatedModel(source.model, locale);
  const prompt = englishInstruction(source.prompt)
    .replaceAll("hoy", "today")
    .replaceAll("mañana", "tomorrow")
    .replaceAll("reunión", "meeting")
    .replaceAll("a las doce de la noche", "twelve at night")
    .replace(/\btren\b/g, "train")
    .replace(/\bpatio\b/gi, "courtyard");
  return {
    ...source,
    id: editionId + source.id.slice(sourceId.length),
    item: editionId + source.item.slice(sourceId.length),
    prompt,
    model,
    accepted: [
      model,
      ...(aliases[model] || []),
      ...(locale === "ja-JP"
        ? [
            model.replace(
              /[一二五六十](?=枚|杯|キロ|ユーロ|時|つ|度)/g,
              (n) => ({ 一: "1", 二: "2", 五: "5", 六: "6", 十: "10" })[n]!,
            ),
          ]
        : []),
    ],
  };
}
const grammarNotes: Record<
  "fr-FR" | "de-DE" | "ja-JP",
  Record<string, string>
> = {
  "fr-FR": {
    greet: "Bonjour greets; merci thanks someone.",
    find: "Je cherche + object says what you are looking for.",
    describe: "Put a describing word after est; match gender where needed.",
    locate: "Où est… ? asks where something is.",
    order: "Je voudrais… s’il vous plaît is a polite request.",
    time: "À quelle heure… ? asks the time; à introduces the answer.",
    numbers: "Deux means two; quantities go before the item.",
    possession: "Mon/ma express my; c’est identifies an object.",
    confirm: "C’est bien ça ? checks a detail.",
    apologize: "Je suis désolé(e) apologizes politely.",
    repair: "Vous pouvez répéter ? asks for repetition.",
    introduce: "Je m’appelle… gives your name; je viens de… your origin.",
    preference: "J’aime expresses a like; je n’aime pas a dislike.",
    choose: "Je préfère states a preference; moins cher means cheaper.",
    invite: "On va… ? suggests a plan.",
    routine: "Je travaille ici means I work here.",
    sequence: "D’abord marks first; puis marks the next step.",
    ask_help: "Vous pouvez m’aider ? asks for help.",
  },
  "de-DE": {
    greet: "Hallo greets; danke thanks someone.",
    find: "Ich suche + object says what you are looking for. Nouns begin with a capital.",
    describe: "Er ist… describes the masculine Koffer; rot means red.",
    locate: "Wo ist…? asks where something is.",
    order: "Ich hätte gern… bitte is a polite request.",
    time: "Um wie viel Uhr…? asks the time. Halb sieben means 6:30, halfway to seven.",
    numbers:
      "Zwei means two and fünf means five; put the quantity before the item.",
    possession: "Mein/meine express my; match the noun. Das ist… means it is.",
    confirm: "Ja confirms; richtig? checks a detail.",
    apologize: "Es tut mir leid apologizes politely.",
    repair: "Können Sie das bitte wiederholen? asks for repetition.",
    introduce: "Ich heiße… gives your name; ich komme aus… your origin.",
    preference: "Ich mag expresses a like; nicht makes a statement negative.",
    choose: "Lieber states a preference; billiger means cheaper.",
    invite: "Gehen wir…? suggests going somewhere together.",
    routine: "Ich arbeite hier means I work here.",
    sequence: "Zuerst marks the first step; danach marks the next.",
    ask_help: "Können Sie mir helfen? politely asks for help.",
  },
  "ja-JP": {
    greet: "こんにちは greets; ありがとう thanks someone.",
    find: "Place the object before を探しています to say what you are looking for.",
    describe: "赤い means red; 小さい means small. Finish politely with です.",
    locate: "Use place + はどこですか to ask where something is.",
    order: "Use item + をお願いします for a polite request.",
    time: "何時 asks what time. 午後 means afternoon; 半 means half past.",
    numbers:
      "Counters follow numbers: 一枚 for a ticket, 一杯 for a cup, 二つ for two items.",
    possession: "私の means my. Name the object and finish with です.",
    confirm: "はい means yes. Repeat the detail and finish politely with です.",
    apologize: "すみません apologizes politely.",
    repair:
      "もう一度言ってください asks for repetition; わかりません means I do not understand.",
    introduce: "Name + です introduces you. 出身です gives where you are from.",
    preference:
      "〜が好きです expresses a like; 好きではありません expresses a dislike.",
    choose: "〜のほうがいいです states a preference; 安い means inexpensive.",
    invite: "Place + に行きませんか makes a polite invitation.",
    routine: "ここで働いています means I work here.",
    sequence: "まず marks the first step; 次に marks the next.",
    ask_help: "手伝っていただけますか politely asks for help.",
  },
};
export function localizedChapter(source: Chapter, locale: Locale): Chapter {
  const id = `${source.storyId}:c${source.number}:${locale}`;
  if (locale === "es-ES") return source;
  const grammar = source.goals
    .map((skill) => grammarNotes[locale][skill])
    .join(" ");
  return {
    ...source,
    id,
    locale,
    grammar,
    recycled: languages[locale].bridge,
    tasks: source.tasks.map((t) => localizedTask(t, source.id, id, locale)),
    items: source.items.map((t) => translatedModel(t, locale)),
  };
}
