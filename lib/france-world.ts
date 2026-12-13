import { type Point } from "../content/france";
export const WORLD = { width: 28, height: 25, ox: 670, oy: 64, tw: 22, th: 11 };
export const buildings = [
  { id: "airport", x: 2, y: 2, w: 9, d: 5 },
  { id: "cafe", x: 19, y: 10, w: 6, d: 4 },
  { id: "lodging", x: 5, y: 18, w: 5, d: 5 },
  { id: "books", x: 22, y: 20, w: 4, d: 3 },
];
export function project(x: number, y: number, z = 0) {
  return {
    x: WORLD.ox + (x - y) * WORLD.tw,
    y: WORLD.oy + (x + y) * WORLD.th - z * 20,
  };
}
export function walkable(x: number, y: number) {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 1 &&
    y >= 1 &&
    x < WORLD.width - 1 &&
    y < WORLD.height - 1 &&
    !(y >= 12 && y <= 13 && (x < 13 || x > 15)) &&
    !buildings.some(
      (b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.d,
    ) &&
    !(x >= 17 && x <= 23 && y >= 3 && y <= 4)
  );
}
export function walkingPath(from: Point, to: Point): Point[] {
  const start = { x: Math.round(from.x), y: Math.round(from.y) };
  const end = { x: Math.round(to.x), y: Math.round(to.y) };
  if (!walkable(end.x, end.y)) return [];
  const key = (p: Point) => `${p.x},${p.y}`;
  const queue = [start],
    previous = new Map<string, Point | null>([[key(start), null]]);
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    if (key(current) === key(end)) {
      const path: Point[] = [];
      let p: Point = current;
      while (previous.get(key(p))) {
        path.unshift(p);
        p = previous.get(key(p))!;
      }
      return path;
    }
    for (const delta of [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: 0, y: -1 },
    ]) {
      const p = { x: current.x + delta.x, y: current.y + delta.y };
      if (walkable(p.x, p.y) && !previous.has(key(p))) {
        previous.set(key(p), current);
        queue.push(p);
      }
    }
  }
  return [];
}
