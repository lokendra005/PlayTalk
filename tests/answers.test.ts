import { it, expect } from "vitest";
import { canUseSpokenChoice, matches, matchesSpoken } from "../lib/answers";
import { chapters, tasksFor } from "../content/catalog";
it("offers a contextual Japanese name reply while rejecting the unrelated ASR homophone", () => {
  const chapter = chapters.find((c) => c.id === "suitcase:c1:ja-JP")!;
  const task = tasksFor(chapter, 0)[2];
  expect(task.model).toBe("マテオです");
  for (const text of ["マテオ", "マテオです"])
    expect(matchesSpoken(text, task.accepted, "ja-JP", [], task.skill)).toBe(
      true,
    );
  expect(matchesSpoken("待てよ", task.accepted, "ja-JP", [], task.skill)).toBe(
    false,
  );
  expect(canUseSpokenChoice("待てよ", task.model, "ja-JP")).toBe(false);
});
it("requires spoken evidence even when the right card is selected in every language", () => {
  for (const [locale, model, close, polite, random] of [
    [
      "fr-FR",
      "Je cherche le plan.",
      "Je cherch le plan",
      "S’il vous plaît",
      "Les poissons dansent sur la lune",
    ],
    [
      "de-DE",
      "Ich suche meinen Koffer",
      "Ich suche mein Kofer",
      "Bitte",
      "Die Katze spielt im Garten",
    ],
    [
      "es-ES",
      "Busco mi maleta",
      "Busco mi malleta",
      "Por favor",
      "Los pájaros cantan muy alto",
    ],
    [
      "ja-JP",
      "私のスーツケースを探しています",
      "私のスーツケーズを探しています",
      "お願いします",
      "今日は天気がいいです",
    ],
  ]) {
    expect(canUseSpokenChoice(close, model, locale), close).toBe(true);
    for (const text of [random, polite, "random words", "hmm", "...", ""]) {
      expect(
        canUseSpokenChoice(text, model, locale),
        `${locale}: ${text}`,
      ).toBe(false);
      expect(matchesSpoken(text, [model], locale), `${locale}: ${text}`).toBe(
        false,
      );
    }
  }
  expect(
    canUseSpokenChoice(
      "S’il vous plaît",
      "La valise rouge est à moi.",
      "fr-FR",
    ),
  ).toBe(false);
  expect(
    canUseSpokenChoice(
      "S’il vous plaît",
      "Une table, s’il vous plaît.",
      "fr-FR",
    ),
  ).toBe(false);
  expect(canUseSpokenChoice("Bonjour", "Bonjour !", "fr-FR")).toBe(true);
  expect(
    canUseSpokenChoice("Le bon", "Le banc, s’il vous plaît.", "fr-FR"),
  ).toBe(true);
  expect(
    canUseSpokenChoice("Ah bon", "Le banc, s’il vous plaît.", "fr-FR"),
  ).toBe(false);
});
it("accepts close beginner speech in four languages without changing written grading", () => {
  for (const [locale, spoken, model] of [
    ["fr-FR", "Je cherche ma balise", "Je cherche ma valise"],
    ["fr-FR", "Je cherch ma valise", "Je cherche ma valise"],
    ["de-DE", "Ich suche mein Koffer", "Ich suche meinen Koffer"],
    ["de-DE", "Ich suche meinen Kofer", "Ich suche meinen Koffer"],
    ["es-ES", "Busco mi malleta", "Busco mi maleta"],
    ["es-ES", "Ola", "Hola"],
    ["es-ES", "Si", "Sí"],
    [
      "ja-JP",
      "私のスーツケーズを探しています",
      "私のスーツケースを探しています",
    ],
    [
      "ja-JP",
      "わたしのスーツケースをさがしています",
      "私のスーツケースを探しています",
    ],
    ["ja-JP", "スーツケースを探してます", "スーツケースを探しています"],
  ]) {
    expect(matchesSpoken(spoken, [model], locale), `${locale}:${spoken}`).toBe(
      true,
    );
    expect(matches(spoken, [model], locale)).toBe(false);
  }
});
it("rejects conflicting meaning, numbers and negation even with a long shared prefix", () => {
  for (const [locale, spoken, model] of [
    ["fr-FR", "Elle est rose", "Elle est rouge"],
    ["fr-FR", "À deux heures", "À dix heures"],
    ["fr-FR", "Je cherche mon téléphone", "Je cherche ma valise"],
    ["fr-FR", "Un thé avec sucre", "Un thé sans sucre"],
    ["es-ES", "Es rosa", "Es roja"],
    ["es-ES", "Un té con azúcar", "Un té sin azúcar"],
    ["es-ES", "No busco mi maleta", "Busco mi maleta"],
    ["de-DE", "Ich mag Kaffee nicht", "Ich mag Kaffee"],
    ["de-DE", "Ein Ticket bitte", "Zwei Tickets bitte"],
    ["ja-JP", "右です", "左です"],
    ["ja-JP", "二時です", "九時です"],
    ["ja-JP", "分かります", "分かりません"],
    ["ja-JP", "一キロください", "半キロください"],
    ["ja-JP", "私の電話を探しています", "私のスーツケースを探しています"],
  ])
    expect(matchesSpoken(spoken, [model], locale), `${locale}:${spoken}`).toBe(
      false,
    );
  expect(matchesSpoken("bonjour", ["Je cherche ma valise"], "fr-FR")).toBe(
    false,
  );
  expect(matchesSpoken("", ["Hola"], "es-ES")).toBe(false);
});
it("rejects an utterance that is at least as close to an offered distractor", () => {
  expect(
    matchesSpoken("Je cherche ma balise", ["Je cherche ma valise"], "fr-FR", [
      "Je cherche ma balise",
    ]),
  ).toBe(false);
});

it("protects lesson nouns, transport and preference polarity inside long shared sentences", () => {
  for (const [locale, spoken, model] of [
    ["es-ES", "Quisiera un té, por favor", "Quisiera un café, por favor"],
    [
      "fr-FR",
      "Je voudrais un thé, s’il vous plaît",
      "Je voudrais un café, s’il vous plaît",
    ],
    [
      "de-DE",
      "Ich hätte gern einen Tee, bitte",
      "Ich hätte gern einen Kaffee, bitte",
    ],
    ["de-DE", "Wann fährt der Bus ab?", "Wann fährt der Zug ab?"],
    ["de-DE", "Wo ist der Eingang?", "Wo ist der Ausgang?"],
    ["ja-JP", "入口はどこですか", "出口はどこですか"],
    ["ja-JP", "バスは何時に出発しますか", "電車は何時に出発しますか"],
    ["es-ES", "Me disgusta esta cesta", "Me gusta esta cesta"],
    ["es-ES", "Me disgusta el queso", "Me gusta el queso"],
    [
      "ja-JP",
      "このプレゼントは嫌いではありません",
      "このプレゼントは好きではありません",
    ],
  ])
    expect(matchesSpoken(spoken, [model], locale), `${locale}:${spoken}`).toBe(
      false,
    );
});

it("keeps my, your and their objects distinct while allowing beginner case errors", () => {
  for (const [locale, spoken, model] of [
    ["es-ES", "Busco tu maleta", "Busco mi maleta"],
    ["fr-FR", "Je cherche ta valise", "Je cherche ma valise"],
    ["de-DE", "Ich suche deinen Koffer", "Ich suche meinen Koffer"],
    [
      "ja-JP",
      "あなたのスーツケースを探しています",
      "私のスーツケースを探しています",
    ],
  ])
    expect(matchesSpoken(spoken, [model], locale)).toBe(false);
  expect(
    matchesSpoken(
      "Ich suche mein Koffer",
      ["Ich suche meinen Koffer"],
      "de-DE",
    ),
  ).toBe(true);
});

it("accepts natural beginner wording for the lesson intent instead of requiring a memorized script", () => {
  for (const [locale, skill, spoken, model] of [
    ["fr-FR", "locate", "Où se trouve le café", "Où est le café"],
    ["fr-FR", "locate", "Le café est où", "Où est le café"],
    ["fr-FR", "locate", "C’est où le café", "Où est le café"],
    ["fr-FR", "locate", "Pouvez-vous me dire où est le café", "Où est le café"],
    ["fr-FR", "locate", "Où est le café, s’il vous plaît", "Où est le café"],
    ["fr-FR", "locate", "Le café", "Où est le café"],
    ["fr-FR", "locate", "E. La gare.", "Où est la gare"],
    ["de-DE", "locate", "Äh, Bahnhof", "Wo ist der Bahnhof"],
    ["es-ES", "locate", "Eh, estación", "Dónde está la estación"],
    ["ja-JP", "locate", "ええと駅", "駅はどこですか"],
    ["de-DE", "locate", "Wo finde ich das Café", "Wo ist das Café"],
    ["es-ES", "locate", "Dónde se encuentra el café", "Dónde está el café"],
    ["ja-JP", "locate", "カフェはどこにありますか", "カフェはどこですか"],
    ["ja-JP", "locate", "カフェの場所を教えてください", "カフェはどこですか"],
    ["fr-FR", "introduce", "Je suis Ana", "Je m’appelle Ana"],
    ["fr-FR", "introduce", "Moi c’est Ana", "Je m’appelle Ana"],
    ["fr-FR", "introduce", "Mon prénom est Ana", "Je m’appelle Ana"],
    ["es-ES", "introduce", "Mi nombre es Ana", "Me llamo Ana"],
    ["ja-JP", "introduce", "アナと申します", "アナです"],
    ["ja-JP", "locate", "カフェはどちらですか", "カフェはどこですか"],
    [
      "de-DE",
      "order",
      "Ich würde gern einen Kaffee bestellen",
      "Ich hätte gern einen Kaffee, bitte",
    ],
    ["de-DE", "introduce", "Ich bin Ana", "Ich heiße Ana"],
    ["es-ES", "introduce", "Soy Ana", "Me llamo Ana"],
    ["ja-JP", "introduce", "私はアナです", "アナです"],
    ["ja-JP", "introduce", "アナと言います", "アナです"],
    [
      "fr-FR",
      "order",
      "J’aimerais un café, s’il vous plaît",
      "Je voudrais un café, s’il vous plaît",
    ],
    [
      "de-DE",
      "order",
      "Einen Kaffee bitte",
      "Ich hätte gern einen Kaffee, bitte",
    ],
    [
      "es-ES",
      "order",
      "Me gustaría un café, por favor",
      "Quisiera un café, por favor",
    ],
    ["ja-JP", "order", "コーヒーを一杯ください", "コーヒーをください"],
    [
      "fr-FR",
      "find",
      "Je suis à la recherche de ma valise",
      "Je cherche ma valise",
    ],
  ])
    expect(
      matchesSpoken(spoken, [model], locale, [], skill),
      `${locale}:${spoken}`,
    ).toBe(true);
});

it("accepts short context answers and equivalent quantities without accepting different objects or values", () => {
  for (const [locale, skill, spoken, model] of [
    ["ja-JP", "describe", "赤", "赤です"],
    ["ja-JP", "introduce", "アナ", "アナです"],
    ["fr-FR", "find", "Ma valise", "Je cherche ma valise"],
    ["de-DE", "find", "Mein Koffer", "Ich suche meinen Koffer"],
    ["es-ES", "find", "Mi maleta", "Busco mi maleta"],
    ["ja-JP", "find", "私のスーツケース", "私のスーツケースを探しています"],
    ["fr-FR", "describe", "Rouge", "Elle est rouge"],
    ["de-DE", "describe", "Rot", "Er ist rot"],
    ["es-ES", "describe", "Rojo", "Es roja"],
    ["fr-FR", "possession", "C’est à moi", "C’est ma valise"],
    ["es-ES", "possession", "Es mío", "Es mi maleta"],
    ["de-DE", "possession", "Das gehört mir", "Das ist mein Koffer"],
    ["ja-JP", "possession", "私のものです", "私のスーツケースです"],
    [
      "fr-FR",
      "numbers",
      "2 billets s’il vous plaît",
      "Deux billets s’il vous plaît",
    ],
    ["es-ES", "numbers", "2 billetes por favor", "Dos billetes por favor"],
    ["de-DE", "numbers", "2 Tickets bitte", "Zwei Tickets bitte"],
    ["ja-JP", "numbers", "切符を2枚ください", "切符を二枚ください"],
    ["de-DE", "time", "18:30", "Um halb sieben am Abend"],
    ["fr-FR", "time", "À 18h30", "À dix-huit heures trente"],
    ["fr-FR", "time", "À six heures et demie", "À dix-huit heures trente"],
    ["es-ES", "time", "A las 18:30", "A las seis y media de la tarde"],
    ["ja-JP", "time", "午後6時半です", "午後六時半です"],
  ])
    expect(matchesSpoken(spoken, [model], locale, [], skill), spoken).toBe(
      true,
    );
  for (const [locale, skill, spoken, model] of [
    ["fr-FR", "possession", "C’est mon chien", "C’est ma valise"],
    ["de-DE", "possession", "Das ist mein Garten", "Das ist mein Koffer"],
    ["es-ES", "possession", "Es mi perro", "Es mi maleta"],
    ["ja-JP", "possession", "これは私の犬です", "私のスーツケースです"],
    ["ja-JP", "introduce", "ユキ", "アナです"],
    ["fr-FR", "locate", "Quand est le café", "Où est le café"],
    ["de-DE", "time", "Wo ist der Termin", "Wann ist der Termin"],
    [
      "fr-FR",
      "numbers",
      "3 billets s’il vous plaît",
      "Deux billets s’il vous plaît",
    ],
    ["ja-JP", "numbers", "切符を三枚ください", "切符を二枚ください"],
    ["de-DE", "time", "19:30", "Um halb sieben abends"],
    ["fr-FR", "choose", "Le plus cher", "Le moins cher"],
    ["ja-JP", "choose", "大きいのをください", "小さいのをください"],
    ["fr-FR", "locate", "Ensuite au café", "D’abord au café"],
  ])
    expect(matchesSpoken(spoken, [model], locale, [], skill), spoken).toBe(
      false,
    );
});

it("keeps city quantities tied to their object while allowing a clock without a spoken time qualifier", () => {
  for (const noun of ["panneaux", "tables", "fleurs", "lampes", "bancs"])
    expect(
      matchesSpoken("deux", [`Deux ${noun}`], "fr-FR", [], "numbers"),
      noun,
    ).toBe(false);
  expect(
    matchesSpoken(
      "18h30",
      ["À six heures et demie du soir"],
      "fr-FR",
      [],
      "time",
    ),
  ).toBe(true);
});

it("an owner-free accepted alias cannot erase conflicting explicit ownership", () => {
  expect(
    matchesSpoken(
      "あなたのスーツケースを探しています",
      ["私のスーツケースを探しています", "スーツケースを探しています"],
      "ja-JP",
      [],
      "find",
    ),
  ).toBe(false);
  expect(
    matchesSpoken(
      "スーツケースを探してます",
      ["私のスーツケースを探しています", "スーツケースを探しています"],
      "ja-JP",
      [],
      "find",
    ),
  ).toBe(true);
});

it("handles the observed Japanese hesitation-as-8 artifact only in a counter-free suitcase-seeking utterance", () => {
  const model = "私のスーツケースを探しています";
  for (const spoken of [
    "8スーツケース探してます",
    "８スーツケースを探しています",
  ])
    expect(matchesSpoken(spoken, [model], "ja-JP", [], "find")).toBe(true);
  expect(matches("8スーツケース探してます", [model], "ja-JP")).toBe(false);
  for (const spoken of [
    "8 スーツケース探してます",
    "8のスーツケースを探してます",
    "8個のスーツケースを探してます",
    "8つのスーツケースを探してます",
    "8枚スーツケースを探してます",
    "9スーツケース探してます",
    "8スーツケースを買いました",
  ])
    expect(matchesSpoken(spoken, [model], "ja-JP", [], "find"), spoken).toBe(
      false,
    );
  expect(matchesSpoken("8時です", ["十時です"], "ja-JP", [], "time")).toBe(
    false,
  );
  expect(
    matchesSpoken(
      "切符を8枚ください",
      ["切符を二枚ください"],
      "ja-JP",
      [],
      "numbers",
    ),
  ).toBe(false);
});

it("handles the same Japanese filler artifact before short colours/locations without changing critical values", () => {
  expect(matchesSpoken("8.赤", ["赤いです"], "ja-JP", [], "describe")).toBe(
    true,
  );
  expect(matchesSpoken("8駅", ["駅はどこですか"], "ja-JP", [], "locate")).toBe(
    true,
  );
  expect(
    matchesSpoken("8カフェ", ["カフェはどこですか"], "ja-JP", [], "locate"),
  ).toBe(true);
  for (const answer of ["8青", "8 赤", "8個の赤", "8つの赤", "8の赤", "9赤"])
    expect(
      matchesSpoken(answer, ["赤いです"], "ja-JP", [], "describe"),
      answer,
    ).toBe(false);
  expect(
    matchesSpoken("8カフェ", ["駅はどこですか"], "ja-JP", [], "locate"),
  ).toBe(false);
  expect(
    matchesSpoken(
      "8赤いスーツケースはあなたのです",
      ["私の赤いスーツケースです"],
      "ja-JP",
      [],
      "describe",
    ),
  ).toBe(false);
  expect(matches("8.赤", ["赤いです"], "ja-JP")).toBe(false);

  expect(matchesSpoken("８．赤", ["赤いです"], "ja-JP", [], "describe")).toBe(
    true,
  );
  expect(matchesSpoken("8個赤", ["赤いです"], "ja-JP", [], "describe")).toBe(
    false,
  );
  expect(matchesSpoken("8つ赤", ["赤いです"], "ja-JP", [], "describe")).toBe(
    false,
  );
});

it("accepts short phonetic French left directions without weakening other meanings or written answers", () => {
  for (const text of ["A. Gush?", "à gosh", "goash", "gaush"]) {
    expect(
      matchesSpoken(
        text,
        ["Le café est à gauche.", "à gauche"],
        "fr-FR",
        ["Le café est à droite."],
        "locate",
      ),
    ).toBe(true);
    expect(matches(text, ["à gauche"], "fr-FR")).toBe(false);
    expect(matchesSpoken(text, ["à droite"], "fr-FR", [], "locate")).toBe(
      false,
    );
    expect(matchesSpoken(text, ["à gauche"], "fr-FR", [], "order")).toBe(false);
  }
  for (const text of [
    "à droite",
    "pas à gush",
    "deux à gush",
    "la gare est à gush",
    "rose",
  ]) {
    expect(
      matchesSpoken(
        text,
        ["Le café est à gauche.", "à gauche"],
        "fr-FR",
        ["Le café est à droite."],
        "locate",
      ),
      text,
    ).toBe(false);
  }
});
