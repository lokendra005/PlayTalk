import { it, expect } from "vitest";
import { chapters } from "../content/catalog";
import { sceneScript } from "../content/scene-script";
it("gives every story beat contextual target dialogue and an English meaning", () => {
  const distinct = new Set();
  for (const c of chapters)
    for (const route of [0, 1])
      for (const node of [0, 1, 2, 4, 5, 6]) {
        const line = sceneScript(c, node, route);
        expect(line.lineEn.length).toBeGreaterThan(6);
        expect(line.lineTarget.length).toBeGreaterThan(3);
        expect(line.lineTarget).not.toBe(line.lineEn);
        distinct.add(line.lineEn);
        if (c.locale === "ja-JP")
          expect(line.lineTarget).toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
      }
  expect(distinct.size).toBeGreaterThan(70);
});
it("keeps the right person speaking before and after the meeting and marks separate practice", () => {
  const c = (id: string) => chapters.find((c) => c.id === id)!;
  expect(sceneScript(c("market:c3:fr-FR"), 0, 0).speaker).toBe("Iker");
  expect(sceneScript(c("market:c3:fr-FR"), 4, 0).speaker).toBe("Noa");
  expect(sceneScript(c("coast:c2:de-DE"), 1, 0).speaker).toBe("Ticket clerk");
  expect(sceneScript(c("coast:c2:de-DE"), 5, 0).speaker).toBe(
    "Travel companion",
  );
  expect(sceneScript(c("firstday:c3:ja-JP"), 4, 0).speaker).toBe(
    "New volunteer",
  );
  expect(sceneScript(c("suitcase:c3:es-ES"), 2, 0).speaker).toBe(
    "Receptionist",
  );
  for (const chapter of chapters)
    expect(sceneScript(chapter, 6, 0).speaker).toBe("Practice partner");
});
