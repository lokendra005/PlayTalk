import { it, expect } from "vitest";
import { chapters } from "../content/catalog";
import { storyJourney } from "../content/journey";
it("gives every chapter/locale/route a personal stake, relationship and complete character beats", () => {
  for (const c of chapters)
    for (const route of [0, 1])
      for (let node = -1; node <= 7; node++) {
        const result = storyJourney(c, node, route);
        expect(result.journey.stakes.length).toBeGreaterThan(60);
        expect(result.journey.relationship.length).toBeGreaterThan(30);
        expect(result.journey.growth.length).toBeGreaterThan(40);
        expect(result.narrationEn).not.toMatch(/undefined|\[object Object\]/);
        if (node === 6)
          expect(result.narrationEn).toContain("A short practice scene");
      }
  expect(
    new Set(chapters.map((c) => storyJourney(c, 0, 0).journey.title)).size,
  ).toBe(6);
});
it("keeps choice consequences at the chosen chapter and corrects kitchen/counter and final-scene continuity", () => {
  const c = chapters.find((c) => c.id === "chef:c2:es-ES")!;
  expect(storyJourney(c, 4, 0).narrationEn).toContain(
    "route through the kitchen",
  );
  expect(storyJourney(c, 4, 1).narrationEn).toContain(
    "route through the front counter",
  );
  expect(storyJourney(c, 3, 0).narrationEn).toBe(
    storyJourney(c, 3, 1).narrationEn,
  );
  const finale = chapters.find((c) => c.id === "letter:c3:es-ES")!;
  expect(storyJourney(finale, 4, 0).narrationEn).not.toContain(
    "opens a book at the bookshop",
  );
  const french = chapters.find((c) => c.id === "suitcase:c1:fr-FR")!;
  expect(storyJourney(french, 2, 0).narrationEn).toContain("Mathieu");
  expect(storyJourney(french, 2, 0).narrationEn).not.toContain("Mateo");
});

it("reveals discoveries through progress and reserves the cliffhanger for completion", () => {
  for (const c of chapters) {
    const base = (c.number - 1) * 3;
    for (const route of [0, 1]) {
      expect(storyJourney(c, 0, route).episode.discoveries).toHaveLength(base);
      expect(storyJourney(c, 1, route).episode.discoveries).toHaveLength(
        base + 1,
      );
      expect(storyJourney(c, 3, route).episode.discoveries).toHaveLength(
        base + 2,
      );
      expect(storyJourney(c, 6, route).episode.discoveries).toHaveLength(
        base + 3,
      );
      expect(storyJourney(c, 6, route).episode.cliffhanger).toBeNull();
      expect(storyJourney(c, 7, route).episode.cliffhanger).toBeTruthy();
      expect(storyJourney(c, 7, route).narrationEn).toContain(
        storyJourney(c, 7, route).episode.cliffhanger,
      );
      if (c.number > 1)
        expect(storyJourney(c, -1, route).narrationEn).toContain("Previously:");
    }
  }
});
