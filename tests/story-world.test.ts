import { describe, expect, it } from "vitest";
import { stories } from "../content/catalog";
import {
  storyQuestStops,
  storyWalkable,
  storyWalkingPath,
  storyWorlds,
} from "../content/story-world";

describe("shared story worlds", () => {
  it("gives every story seven named quest stops and a distinct project", () => {
    expect(Object.keys(storyWorlds).sort()).toEqual(
      stories.map((s) => s.id).sort(),
    );
    expect(new Set(Object.values(storyWorlds).map((w) => w.project)).size).toBe(
      stories.length,
    );
    for (const world of Object.values(storyWorlds)) {
      expect(world.stops).toHaveLength(7);
      expect(world.stops.every((s) => s.length > 3)).toBe(true);
    }
  });
  it("can reach every quest from every open tile without crossing a tree or boundary", () => {
    const targets = [...storyQuestStops, { x: 20, y: 18 }, { x: 20, y: 20 }];
    for (let x = 7; x <= 21; x++)
      for (let y = 14; y <= 20; y++) {
        const from = { x, y };
        if (!storyWalkable(from)) continue;
        for (const target of targets) {
          const path = storyWalkingPath(from, target);
          expect(path.at(-1) || from).toEqual(target);
          let last = from;
          for (const step of path) {
            expect(storyWalkable(step)).toBe(true);
            expect(Math.abs(step.x - last.x) + Math.abs(step.y - last.y)).toBe(
              1,
            );
            last = step;
          }
        }
      }
    expect(storyWalkingPath({ x: 14, y: 20 }, { x: 20, y: 19 })).toEqual([]);
    expect(storyWalkable({ x: 7.5, y: 16 })).toBe(false);
  });
});
