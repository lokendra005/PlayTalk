export function normalized(s: string, locale: string) {
  return s
    .normalize(locale === "ja-JP" ? "NFKC" : "NFC")
    .toLocaleLowerCase(locale)
    .replace(/[’‘]/g, "'")
    .replace(/[¿?¡!.,;:。、！？]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
export function matches(answer: string, accepted: string[], locale: string) {
  return accepted.some(
    (a) => normalized(a, locale) === normalized(answer, locale),
  );
}
const slots: Record<string, RegExp[]> = {
  "es-ES": [
    /\broj[oa]s?\b/u,
    /\bazul(?:es)?\b/u,
    /\bverde[ s]*\b/u,
    /\b(?:izquierda|izquierdo)\b/u,
    /\b(?:derecha|derecho)\b/u,
    /\b(?:maleta|equipaje)\b/u,
    /\b(?:tel[eé]fono|m[oó]vil)\b/u,
    /\bcaf[eé]\b/u,
    /\bestaci[oó]n\b/u,
    /\brosa(?:s)?\b/u,
    /\bnegr[oa]s?\b/u,
    /\bblanc[oa]s?\b/u,
    /\bamarill[oa]s?\b/u,
  ],
  "fr-FR": [
    /\brouges?\b/u,
    /\bbleu(?:e|s|es)?\b/u,
    /\bvert(?:e|s|es)?\b/u,
    /\bgauche\b/u,
    /\bdroite\b/u,
    /\b(?:valise|bagage)\b/u,
    /\b(?:t[eé]l[eé]phone|portable)\b/u,
    /\bcaf[eé]\b/u,
    /\bgare\b/u,
    /\broses?\b/u,
    /\bnoir(?:e|s|es)?\b/u,
    /\bblanc(?:he|s|hes)?\b/u,
    /\bjaunes?\b/u,
  ],
  "de-DE": [
    /\brot(?:e|en|er|es)?\b/u,
    /\bblau(?:e|en|er|es)?\b/u,
    /\bgr[uü]n(?:e|en|er|es)?\b/u,
    /\blinks\b/u,
    /\brechts\b/u,
    /\b(?:koffer|gep[aä]ck)\b/u,
    /\b(?:telefon|handy)\b/u,
    /\bcaf[eé]\b/u,
    /\bbahnhof\b/u,
    /\brosa\b/u,
    /\bschwarz(?:e|en|er|es)?\b/u,
    /\bwei(?:ß|ss)(?:e|en|er|es)?\b/u,
    /\bgelb(?:e|en|er|es)?\b/u,
  ],
  "ja-JP": [
    /赤|あか/u,
    /青|あお/u,
    /緑|みどり/u,
    /左|ひだり/u,
    /右|みぎ/u,
    /スーツケース|すーつけーす|鞄|かばん/u,
    /電話|でんわ/u,
    /カフェ|かふぇ/u,
    /駅|えき/u,
    /ピンク|ぴんく/u,
    /黒|くろ/u,
    /白|しろ/u,
    /黄色|きいろ/u,
  ],
};
const numberWords: Record<string, string[]> = {
  "es-ES": [
    "un|uno|una",
    "dos",
    "tres",
    "cuatro",
    "cinco",
    "seis",
    "siete",
    "ocho",
    "nueve",
    "diez",
    "media|medio",
  ],
  "fr-FR": [
    "un|une",
    "deux",
    "trois",
    "quatre",
    "cinq",
    "six",
    "sept",
    "huit",
    "neuf",
    "dix",
    "demi|demie",
  ],
  "de-DE": [
    "ein|eine|einen|eins",
    "zwei",
    "drei",
    "vier",
    "f[uü]nf",
    "sechs",
    "sieben",
    "acht",
    "neun",
    "zehn",
    "halb",
  ],
};
function numberSlots(text: string, locale: string) {
  const found: string[] = [];
  text = text.toLocaleLowerCase(locale).normalize("NFKC");
  text = text.replace(/(\d{1,2})\s*(?::|h|時)\s*(\d{2}|半)/gu, (all, h, m) => {
    const hour = Number(h),
      minute = m === "半" ? 30 : Number(m);
    if (hour > 23 || minute > 59) return all;
    found.push(`${hour % 12}:${minute}`);
    return " ";
  });
  text = text.replace(/\b0[.,]5\b/gu, () => {
    found.push("half");
    return " ";
  });
  text = normalized(text, locale)
    .normalize(locale === "ja-JP" ? "NFC" : "NFD")
    .replace(locale === "ja-JP" ? /$^/gu : /\p{M}/gu, "");
  const halfTime: Record<string, RegExp> = {
    "es-ES": /seis y media(?: de la tarde)?/u,
    "fr-FR":
      /(?:dix[ -]huit heures? trente|six heures?(?: et)? demie(?: du soir)?)/u,
    "de-DE": /halb sieben(?: abends)?/u,
    "ja-JP": /(?:午後|午前)?(?:六|6)時半/u,
  };
  text = text.replace(halfTime[locale] || /$^/u, () => {
    found.push("6:30");
    return " ";
  });
  for (const digits of text.match(/\d+/g) || []) {
    const h = Number(digits.slice(0, -2)),
      m = Number(digits.slice(-2));
    if (digits.length >= 3 && digits.length <= 4 && h <= 23 && m <= 59)
      found.push(`${h % 12}:${m}`);
    else if (Number(digits) !== 1) found.push(String(Number(digits)));
  }
  for (const [i, words] of (numberWords[locale] || []).entries())
    if (i > 0 && new RegExp(`\\b(?:${words})\\b`, "u").test(text))
      found.push(i === 10 ? "half" : String(i + 1));
  if (locale === "ja-JP") {
    const values: Record<string, number> = {
      一: 1,
      二: 2,
      三: 3,
      四: 4,
      五: 5,
      六: 6,
      七: 7,
      八: 8,
      九: 9,
      十: 10,
    };
    for (const match of text.matchAll(
      /([一二三四五六七八九十半]+)(?=時|枚|つ|杯|人|キロ|ユーロ|\s|$)/gu,
    )) {
      const number = match[1];
      if (number === "一") continue;
      if (number === "半") {
        found.push("half");
        continue;
      }
      const [tens, ones] = number.split("十");
      found.push(
        String(
          number.includes("十")
            ? (tens ? values[tens] : 1) * 10 + (ones ? values[ones] : 0)
            : values[number],
        ),
      );
    }
  }
  return found.sort().join(",");
}
function negated(text: string, locale: string) {
  text = normalized(text, locale);
  return locale === "ja-JP"
    ? /ない|ません|いいえ|なし|無し|無糖/u.test(text)
    : /\b(?:no|non|ne|pas|sin|sans|ohne|nicht|kein(?:e|en|er|es)?)\b/u.test(
        text,
      );
}
function speechText(text: string, locale: string) {
  const value =
    locale === "ja-JP"
      ? normalized(text, locale)
          .replace(/私/g, "わたし")
          .replace(/探/g, "さが")
          .replace(/赤/g, "あか")
          .replace(/青/g, "あお")
          .replace(/電話/g, "でんわ")
          .replace(/[ァ-ヶ]/g, (letter) =>
            String.fromCharCode(letter.charCodeAt(0) - 0x60),
          )
      : normalized(text, locale).normalize("NFD").replace(/\p{M}/gu, "");
  return value.replace(/ß/g, "ss").replace(/[^\p{L}\p{N}]/gu, "");
}
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j++)
      next.push(
        Math.min(next[j] + 1, row[j + 1] + 1, row[j] + Number(a[i] !== b[j])),
      );
    row = next;
  }
  return row[b.length];
}
const meanings: Record<string, string[]> = {
  "es-ES": [
    "tren|trenes",
    "autobus|bus|autobuses",
    "cafe|cafes",
    "te|tes",
    "agua",
    "leche",
    "pan",
    "queso",
    "manzana|manzanas",
    "maleta|maletas|equipaje",
    "telefono|movil",
    "cuaderno|libreta",
    "carta",
    "invitacion",
    "tarjeta",
    "cesta|cestas",
    "regalo|regalos",
    "estacion",
    "libreria",
    "biblioteca",
    "plaza",
    "parque",
    "patio",
    "hotel",
    "reunion|cita",
    "taller",
    "gusta|gusto",
    "disgusta|odio|detesto",
    "barato|barata",
    "caro|cara",
    "cerca",
    "lejos",
    "entrada",
    "salida",
    "puerta",
    "direccion",
    "billete|billetes",
    "bebida|bebidas",
    "kilo|kilos|kg",
    "euro|euros",
    "hoy",
    "manana",
    "primero",
    "despues|luego",
    "pequeno|pequena",
    "grande",
    "and[eé]n",
    "de la manana",
    "de la tarde",
  ],
  "fr-FR": [
    "train|trains",
    "bus|autobus",
    "cafe|cafes",
    "the|thes",
    "eau",
    "lait",
    "pain",
    "fromage",
    "pomme|pommes",
    "valise|valises|bagage",
    "telephone|portable",
    "carnet|cahier",
    "lettre",
    "invitation",
    "badge",
    "panier|paniers",
    "cadeau|cadeaux",
    "gare",
    "librairie",
    "bibliotheque",
    "place",
    "parc",
    "cour",
    "hotel",
    "reunion|rendez.?vous",
    "atelier",
    "aime|aimes",
    "deteste|hais",
    "moins cher|moins chere",
    "plus cher|plus chere",
    "pres",
    "loin",
    "entree",
    "sortie",
    "porte",
    "adresse",
    "billet|billets",
    "boisson|boissons",
    "kilo|kilos|kg",
    "euro|euros",
    "aujourdhui|aujourd.hui",
    "demain",
    "dabord|d.abord|premier",
    "ensuite|apres",
    "petit|petite",
    "grand|grande",
    "quai",
    "du matin",
    "de lapres.midi|du soir",
    "panneau|panneaux",
    "table|tables",
    "fleur|fleurs",
    "lampe|lampes",
    "banc|bancs",
    "plan|plans|carte|cartes",
  ],
  "de-DE": [
    "zug|zuge|zuges",
    "bus|busse|busses",
    "kaffee|kaffees|cafe",
    "tee|tees",
    "wasser",
    "milch",
    "brot",
    "kase",
    "apfel|apfeln|apfels",
    "koffer|gepack",
    "telefon|handy",
    "notizbuch|heft",
    "brief",
    "einladung",
    "namensschild|ausweis|karte",
    "korb|korbe",
    "geschenk|geschenke",
    "bahnhof",
    "buchhandlung",
    "bibliothek",
    "platz",
    "park",
    "innenhof|hof",
    "hotel",
    "besprechung|treffen|termin",
    "workshop",
    "mag|liebe|gefallt",
    "hasse|verabscheue",
    "billiger|gunstiger",
    "teurer",
    "nahe|nah",
    "weit|fern",
    "eingang",
    "ausgang",
    "tur",
    "adresse",
    "fahrkarte|fahrkarten|ticket|tickets",
    "getrank|getranke",
    "kilo|kilogramm|kg",
    "euro|euros",
    "heute",
    "morgen",
    "zuerst|erst",
    "danach|dann|anschliessend",
    "klein|kleine|kleinen",
    "gross|grosse|grossen",
    "bahnsteig",
    "morgens|vormittags",
    "abends|nachmittags|am abend|am nachmittag",
  ],
  "ja-JP": [
    "電車|列車|でんしゃ|れっしゃ",
    "バス|ばす",
    "コーヒー|こーひー|カフェ|かふぇ",
    "お茶|紅茶|おちゃ|こうちゃ|ティー|てぃー",
    "水|みず",
    "牛乳|ぎゅうにゅう|ミルク|みるく",
    "パン|ぱん",
    "チーズ|ちーず",
    "りんご|リンゴ|林檎",
    "スーツケース|すーつけーす|鞄|かばん",
    "電話|でんわ",
    "ノート|のーと",
    "手紙|てがみ",
    "招待状|しょうたいじょう",
    "名札|なふだ",
    "かご|カゴ|籠",
    "プレゼント|ぷれぜんと|贈り物",
    "駅|えき",
    "本屋|ほんや",
    "図書館|としょかん",
    "広場|ひろば",
    "公園|こうえん",
    "中庭|なかにわ",
    "ホテル|ほてる",
    "会議|かいぎ|約束|やくそく",
    "ワークショップ|わーくしょっぷ",
    "好き|すき",
    "嫌い|きらい",
    "安い|やすい",
    "高い|たかい",
    "近|ちか",
    "遠|とお",
    "入口|いりぐち",
    "出口|でぐち",
    "ドア|どあ|扉|とびら",
    "住所|じゅうしょ",
    "切符|きっぷ|チケット|ちけっと",
    "飲み物|のみもの",
    "キロ|きろ|kg",
    "ユーロ|ゆーろ",
    "今日|きょう",
    "明日|あした",
    "最初|まず",
    "次|その後|あと",
    "小さい|ちいさい",
    "大きい|おおきい",
    "ホーム|ほーむ",
    "午前|ごぜん",
    "午後|ごご",
  ],
};
const timeQualifiers = new Set([
  "de la manana",
  "de la tarde",
  "du matin",
  "de lapres.midi|du soir",
  "morgens|vormittags",
  "abends|nachmittags|am abend|am nachmittag",
  "午前|ごぜん",
  "午後|ごご",
]);
function meaningWords(text: string, locale: string) {
  text = normalized(text, locale);
  const value =
    locale === "ja-JP"
      ? text
      : text.normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss");
  return (meanings[locale] || []).flatMap((words, i) =>
    new RegExp(locale === "ja-JP" ? words : `\\b(?:${words})\\b`, "u").test(
      value,
    )
      ? [i]
      : [],
  );
}
const owners: Record<string, string[]> = {
  "es-ES": [
    "mi|mis|mio|mia|mios|mias",
    "tu|tus|tuyo|tuya|tuyos|tuyas",
    "su|sus|suyo|suya|suyos|suyas",
  ],
  "fr-FR": [
    "mon|ma|mes|mien|mienne|miens|miennes|moi",
    "ton|ta|tes|tien|tienne|tiens|tiennes|toi",
    "son|sa|ses|sien|sienne|siens|siennes",
  ],
  "de-DE": [
    "mein|meine|meinen|meiner|meines|mir",
    "dein|deine|deinen|deiner|deines|ihr|ihre|ihren|ihrer|ihres",
    "sein|seine|seinen|seiner|seines",
  ],
  "ja-JP": [
    "私|わたし|僕|ぼく|自分|じぶん",
    "あなた|君|きみ",
    "彼|かれ|彼女|かのじょ",
  ],
};
function ownerWords(text: string, locale: string) {
  const value =
    locale === "ja-JP" ? text : text.normalize("NFD").replace(/\p{M}/gu, "");
  return (owners[locale] || []).flatMap((words, i) =>
    new RegExp(locale === "ja-JP" ? words : `\\b(?:${words})\\b`, "u").test(
      value,
    )
      ? [i]
      : [],
  );
}
function intentText(text: string, locale: string) {
  const value = normalized(text, locale);
  return locale === "ja-JP"
    ? value
    : value
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/ß/g, "ss")
        .replace(/'/g, "");
}
function queryKind(text: string, locale: string) {
  const value = intentText(text, locale);
  const when: Record<string, RegExp> = {
    "es-ES": /\b(?:cuando|a que hora)\b/u,
    "fr-FR": /\b(?:quand|a quelle heure)\b/u,
    "de-DE": /\b(?:wann|wie viel uhr|wieviel uhr|um wie viel uhr)\b/u,
    "ja-JP": /何時|なんじ|いつ/u,
  };
  const where: Record<string, RegExp> = {
    "es-ES": /\b(?:donde|adonde)\b/u,
    "fr-FR": /\bou\b/u,
    "de-DE": /\b(?:wo|wohin)\b/u,
    "ja-JP": /どこ|どちら|場所|ばしょ/u,
  };
  return when[locale]?.test(value)
    ? "when"
    : where[locale]?.test(value)
      ? "where"
      : null;
}
function preferenceValue(text: string, locale: string) {
  const words = meaningWords(text, locale);
  const value = words.includes(27) ? -1 : words.includes(26) ? 1 : 0;
  return value * (negated(text, locale) ? -1 : 1);
}
function identity(text: string, locale: string) {
  const value = intentText(text, locale).replace(
    /^(?:hola|bonjour|hallo|こんにちは)\s*/u,
    "",
  );
  const origin: Record<string, RegExp> = {
    "es-ES": /^(?:soy de|vengo de) (.+)$/u,
    "fr-FR": /^(?:je viens de|je suis de) (.+)$/u,
    "de-DE": /^ich (?:komme|bin) aus (.+)$/u,
    "ja-JP": /^(?:私は|わたしは)?(.+?)(?:出身です|の出身です|から来ました)$/u,
  };
  const name: Record<string, RegExp> = {
    "es-ES": /^(?:me llamo|soy|mi nombre es) (.+)$/u,
    "fr-FR":
      /^(?:je mappelle|je suis|moi cest|mon nom est|mon prenom est) (.+)$/u,
    "de-DE": /^(?:ich heisse|ich bin|mein name ist) (.+)$/u,
    "ja-JP":
      /^(?:私は|わたしは)?(.+?)(?:です|といいます|と言います|と申します|ともうします)$/u,
  };
  const from = origin[locale]?.exec(value);
  if (from) return { kind: "origin", value: speechText(from[1], locale) };
  const who = name[locale]?.exec(value);
  return who ? { kind: "name", value: speechText(who[1], locale) } : null;
}
const requestWords: Record<string, RegExp> = {
  "es-ES":
    /\b(?:busco|buscar|buscando|necesito|perdi|quiero|quisiera|gustaria|deseo|donde)\b/u,
  "fr-FR":
    /\b(?:cherche|chercher|recherche|besoin|perdu|veux|voudrais|aimerais|jaimerais|souhaite|ou)\b/u,
  "de-DE":
    /\b(?:suche|suchen|brauche|verloren|mochte|hatte|will|bestellen|wo)\b/u,
  "ja-JP":
    /探|さが|ほしい|欲しい|必要|なくし|無くし|どこ|ください|下さい|お願いします/u,
};
function bareReply(text: string, locale: string, entities: number[]) {
  let value = intentText(text, locale);
  for (const index of entities) {
    const words = meanings[locale]?.[index];
    if (words)
      value = value.replace(
        new RegExp(locale === "ja-JP" ? words : `\\b(?:${words})\\b`, "gu"),
        " ",
      );
  }
  const fillers: Record<string, RegExp> = {
    "es-ES":
      /\b(?:eh|em|el|la|los|las|un|una|unos|unas|mi|mis|al|por favor)\b/gu,
    "fr-FR":
      /\b(?:euh|heu|hum|e|le|la|les|un|une|des|du|de|ma|mon|mes|au|aux|sil vous plait|sil te plait)\b/gu,
    "de-DE":
      /\b(?:ah|ahm|hm|der|die|das|den|dem|ein|eine|einen|mein|meine|meinen|zum|zur|bitte)\b/gu,
    "ja-JP":
      /ええと|えーと|えっと|あの|(?:私|わたし)の|です|を|は|お願いします|おねがいします|ください|下さい/gu,
  };
  return (
    value.replace(fillers[locale] || /$^/gu, "").replace(/[^\p{L}\p{N}]/gu, "")
      .length === 0
  );
}
function lessonIntent(
  answer: string,
  model: string,
  locale: string,
  skill?: string,
) {
  if (!skill) return false;
  const spoken = intentText(answer, locale),
    target = intentText(model, locale);
  if (skill === "introduce") {
    const heard = identity(answer, locale),
      expected = identity(model, locale);
    if (
      expected &&
      !heard &&
      distance(speechText(answer, locale), expected.value) <= 1
    )
      return true;
    return Boolean(
      heard &&
      expected &&
      heard.kind === expected.kind &&
      distance(heard.value, expected.value) <= 1,
    );
  }
  const expectedEntities = meaningWords(model, locale).filter(
      (word) => word !== 26 && word !== 27,
    ),
    heardEntities = meaningWords(answer, locale);
  const sameEntities =
    expectedEntities.length > 0 &&
    expectedEntities.every((word) => heardEntities.includes(word));
  if (skill === "describe") {
    const colours = [0, 1, 2, 9, 10, 11, 12];
    const expected = colours.filter((i) =>
      slots[locale]?.[i]?.test(normalized(model, locale)),
    );
    if (
      expected.length &&
      expected.every((i) =>
        slots[locale]?.[i]?.test(normalized(answer, locale)),
      )
    )
      return !queryKind(answer, locale);
  }
  if (skill === "confirm") {
    const yes: Record<string, RegExp> = {
      "es-ES": /^si(?:\s|$)/u,
      "fr-FR": /^oui(?:\s|$)/u,
      "de-DE": /^ja(?:\s|$)/u,
      "ja-JP": /^はい/u,
    };
    if (
      yes[locale]?.test(target) &&
      /^(?:si|oui|ja|はい|そうです)$/u.test(spoken)
    )
      return true;
  }
  if (skill === "possession") {
    const own = ownerWords(normalized(answer, locale), locale),
      expected = ownerWords(normalized(model, locale), locale);
    if (
      own.length &&
      expected.length &&
      own.join() === expected.join() &&
      !queryKind(answer, locale)
    )
      return (
        sameEntities ||
        Boolean(
          {
            "es-ES": /^(?:es |esta es )?(?:mio|mia)$/u,
            "fr-FR": /^(?:cest |elle est |il est )?a moi$/u,
            "de-DE": /^(?:das |der |es )?gehort mir$/u,
            "ja-JP": /^(?:これは)?(?:私|わたし)の(?:もの)?です$/u,
          }[locale]?.test(spoken),
        )
      );
  }
  if (skill === "choose" && sameEntities)
    return (
      Boolean(requestWords[locale]?.test(spoken)) ||
      bareReply(answer, locale, expectedEntities) ||
      expectedEntities.every((word) => word === 28 || word === 29)
    );
  if (skill === "time" || skill === "numbers") {
    const value = numberSlots(model, locale);
    if (
      value &&
      value === numberSlots(answer, locale) &&
      (sameEntities ||
        expectedEntities.every((word) =>
          timeQualifiers.has(meanings[locale][word]),
        ))
    )
      return queryKind(answer, locale) !== "where";
    return (
      skill === "time" &&
      sameEntities &&
      queryKind(model, locale) === "when" &&
      queryKind(answer, locale) === "when"
    );
  }
  if (
    skill === "locate" &&
    !queryKind(model, locale) &&
    !queryKind(answer, locale)
  ) {
    const direction = [3, 4].filter((i) =>
      slots[locale]?.[i]?.test(normalized(model, locale)),
    );
    if (
      direction.length &&
      direction.every((i) =>
        slots[locale]?.[i]?.test(normalized(answer, locale)),
      )
    )
      return true;
    if (sameEntities && bareReply(model, locale, expectedEntities)) return true;
  }
  if (skill === "locate")
    return (
      sameEntities &&
      queryKind(model, locale) === "where" &&
      (queryKind(answer, locale) === "where" ||
        bareReply(answer, locale, expectedEntities))
    );
  if (skill === "find")
    return (
      sameEntities &&
      (Boolean(requestWords[locale]?.test(spoken)) ||
        bareReply(answer, locale, expectedEntities))
    );
  if (skill === "order")
    return (
      sameEntities &&
      (Boolean(requestWords[locale]?.test(spoken)) ||
        bareReply(answer, locale, expectedEntities))
    );
  if (skill === "preference")
    return (
      sameEntities &&
      preferenceValue(answer, locale) !== 0 &&
      preferenceValue(answer, locale) === preferenceValue(model, locale)
    );
  if (skill === "invite") {
    const invitation: Record<string, RegExp> = {
      "es-ES": /\b(?:vamos|vayamos|ven|vienes|acompanas)\b/u,
      "fr-FR": /\b(?:allons|on va|viens|venez|vous venez)\b/u,
      "de-DE": /\b(?:gehen wir|komm|kommen sie|lass uns|wollen wir)\b/u,
      "ja-JP":
        /行きましょう|いきましょう|行きませんか|いきませんか|一緒に|いっしょに/u,
    };
    return (
      sameEntities &&
      Boolean(invitation[locale]?.test(spoken)) &&
      Boolean(invitation[locale]?.test(target))
    );
  }
  if (skill === "ask_help") {
    const help: Record<string, RegExp> = {
      "es-ES": /ayud/u,
      "fr-FR": /aide|aider/u,
      "de-DE": /hilfe|helfen/u,
      "ja-JP": /手伝|てつだ|助け|たすけ/u,
    };
    return Boolean(help[locale]?.test(spoken) && help[locale]?.test(target));
  }
  return false;
}
function compatible(answer: string, model: string, locale: string) {
  if (numberSlots(answer, locale) !== numberSlots(model, locale)) return false;
  answer = normalized(answer, locale);
  model = normalized(model, locale);
  const spokenPreference = preferenceValue(answer, locale),
    expectedPreference = preferenceValue(model, locale);
  if (spokenPreference && expectedPreference) {
    if (spokenPreference !== expectedPreference) return false;
  } else if (negated(answer, locale) !== negated(model, locale)) return false;
  const spokenQuery = queryKind(answer, locale),
    expectedQuery = queryKind(model, locale);
  if (spokenQuery && expectedQuery && spokenQuery !== expectedQuery)
    return false;
  const heardOwners = ownerWords(answer, locale),
    expectedOwners = ownerWords(model, locale);
  if (
    heardOwners.length &&
    expectedOwners.length &&
    heardOwners.join() !== expectedOwners.join()
  )
    return false;
  const heardWords = meaningWords(answer, locale),
    expectedWords = meaningWords(model, locale);
  if (
    heardWords
      .filter((word) => word !== 26 && word !== 27)
      .some((word) => !expectedWords.includes(word))
  )
    return false;
  const patterns = slots[locale] || [];
  // A known conflicting word is a different meaning, even when its spelling is close.
  for (const group of [
    [0, 1, 2, 9, 10, 11, 12],
    [3, 4],
    [5, 6],
    [7, 8],
  ]) {
    const heard = group.filter((i) => patterns[i]?.test(answer));
    const expected = group.filter((i) => patterns[i]?.test(model));
    if (heard.length && expected.length && heard.join() !== expected.join())
      return false;
  }
  return true;
}
export function matchesSpoken(
  answer: string,
  accepted: string[],
  locale: string,
  foils: string[] = [],
  skill?: string,
) {
  // Whisper can render initial えーと as 8 before a counter-free request or short value.
  const spoken = normalized(answer, locale),
    primary = accepted[0] || "";
  // A short French direction can be decoded with English spelling.
  if (
    locale === "fr-FR" &&
    skill === "locate" &&
    /^(?:[aà]\s*)?g(?:o|ou|u|oa|au)(?:sh|ch)e?$/u.test(spoken) &&
    accepted.some((model) => /\bgauche\b/u.test(normalized(model, locale)))
  )
    answer = "à gauche";
  if (locale === "ja-JP" && !numberSlots(primary, locale)) {
    const seeking =
      skill === "find" &&
      /スーツケース.*(?:探|さが)/u.test(primary) &&
      /^8スーツケース(?:を)?(?:探|さが)/u.test(spoken);
    const shortValue =
      (skill === "describe" || skill === "locate") &&
      /^8(?:赤|青|緑|黒|白|黄色|あか|あお|みどり|くろ|しろ|きいろ|駅|えき|カフェ|かふぇ)/u.test(
        spoken,
      ) &&
      lessonIntent(spoken.slice(1), primary, locale, skill);
    if (seeking || shortValue) answer = spoken.slice(1);
  }
  const heardOwners = ownerWords(normalized(answer, locale), locale),
    expectedOwners = ownerWords(normalized(accepted[0] || "", locale), locale);
  if (
    heardOwners.length &&
    expectedOwners.length &&
    heardOwners.join() !== expectedOwners.join()
  )
    return false;
  if (matches(answer, accepted, locale)) return true;
  const heard = speechText(answer, locale);
  if (
    heard &&
    accepted.some(
      (model) =>
        speechText(model, locale) === heard &&
        compatible(answer, model, locale),
    )
  )
    return true;
  let best = Infinity;
  for (const model of accepted) {
    if (!compatible(answer, model, locale)) continue;
    if (
      lessonIntent(answer, model, locale, skill) &&
      !foils.some((foil) => matches(answer, [foil], locale))
    )
      return true;
    if (heard.length < 3) continue;
    const target = speechText(model, locale);
    const allowance =
      target.length < 6
        ? 1
        : Math.min(4, Math.max(1, Math.floor(target.length * 0.22)));
    const edits = distance(heard, target);
    if (edits <= allowance && heard.length >= target.length * 0.7)
      best = Math.min(best, edits);
  }
  return (
    best < Infinity &&
    foils.every((foil) => distance(heard, speechText(foil, locale)) > best)
  );
}

// A selected card supplies context, never evidence that unrelated speech was correct.
export function canUseSpokenChoice(
  answer: string,
  model: string,
  locale: string,
) {
  if (!compatible(answer, model, locale)) return false;
  const polite: Record<string, RegExp> = {
    "fr-FR": /s[’']?il vous pla[iî]t|s[’']?il te pla[iî]t/giu,
    "es-ES": /por favor/giu,
    "de-DE": /\bbitte\b/giu,
    "ja-JP": /お願いします|おねがいします|ください/gu,
  };
  const pattern = polite[locale];
  const targetCore = speechText(
    pattern ? model.replace(pattern, "") : model,
    locale,
  );
  const heard = speechText(
    pattern && targetCore ? answer.replace(pattern, "") : answer,
    locale,
  );
  const target = targetCore || speechText(model, locale);
  const length = Math.max(heard.length, target.length);
  return (
    heard.length >= 2 &&
    distance(heard, target) <= Math.max(1, Math.floor(length / 3))
  );
}
