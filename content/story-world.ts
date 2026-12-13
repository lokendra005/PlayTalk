import type { Point } from "./france";

// The scene's open plaza stays below the buildings and clear of its trees.
export function storyWalkable(p: Point) {
  return (
    Number.isInteger(p.x) &&
    Number.isInteger(p.y) &&
    p.x >= 7 &&
    p.x <= 21 &&
    p.y >= 14 &&
    p.y <= 20 &&
    !(p.x === 20 && p.y === 19)
  );
}
export function storyWalkingPath(from: Point, to: Point): Point[] {
  if (!storyWalkable(from) || !storyWalkable(to)) return [];
  const key = (p: Point) => `${p.x},${p.y}`;
  const queue = [from],
    previous = new Map<string, Point | null>([[key(from), null]]);
  for (const p of queue) {
    if (key(p) === key(to)) {
      const path: Point[] = [];
      let at = p;
      while (previous.get(key(at))) {
        path.unshift(at);
        at = previous.get(key(at))!;
      }
      return path;
    }
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const next = { x: p.x + dx, y: p.y + dy };
      if (storyWalkable(next) && !previous.has(key(next))) {
        previous.set(key(next), p);
        queue.push(next);
      }
    }
  }
  return [];
}
export const storyQuestStops: Point[] = Array.from({ length: 7 }, (_, i) => ({
  x: 8 + i * 2,
  y: i % 2 ? 17 : 15,
}));
export const storyWorlds: Record<string, { project: string; stops: string[] }> =
  {
    suitcase: {
      project: "Reopen the departure trail",
      stops: [
        "Arrivals",
        "Help desk",
        "Baggage clue",
        "Choose a lead",
        "Meet your ally",
        "Find the owner",
        "Departure gate",
      ],
    },
    letter: {
      project: "Light the midnight trail",
      stops: [
        "The invitation",
        "First neighbour",
        "Hidden address",
        "Choose a lead",
        "Clock square",
        "The bookshop",
        "Midnight meeting",
      ],
    },
    coast: {
      project: "Bring the coast festival to life",
      stops: [
        "Station square",
        "Find a connection",
        "Meet a traveller",
        "Choose your route",
        "Seaside café",
        "Festival road",
        "The coast",
      ],
    },
    market: {
      project: "Bring the neighbourhood picnic together",
      stops: [
        "Market entrance",
        "Meet a vendor",
        "Find the ingredients",
        "Choose a stall",
        "The hidden gift",
        "Invite a neighbour",
        "Picnic square",
      ],
    },
    chef: {
      project: "Get the community kitchen ready",
      stops: [
        "Kitchen door",
        "Meet the chef",
        "Find ingredients",
        "Choose your plan",
        "Prepare the table",
        "Help a guest",
        "Serve together",
      ],
    },
    firstday: {
      project: "Build your place in the neighbourhood",
      stops: [
        "Welcome square",
        "Introduce yourself",
        "Find your room",
        "Choose your next stop",
        "Meet a teammate",
        "Ask for help",
        "Your new community",
      ],
    },
  };
