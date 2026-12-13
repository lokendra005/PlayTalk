import { it, expect } from "vitest";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { sceneArt } from "../lib/art";
it("has transparent eight-pose atlases with distinct populated cells", async () => {
  for (const actor of ["lucia", "mateo"]) {
    const path = `public/art/story/${actor}-sprites.webp`,
      m = await sharp(path).metadata();
    expect(m.width).toBe(1600);
    expect(m.height).toBe(800);
    expect(m.hasAlpha).toBe(true);
    const hashes = [];
    for (let i = 0; i < 8; i++) {
      const image = sharp(path).extract({
        left: (i % 4) * 400,
        top: Math.floor(i / 4) * 400,
        width: 400,
        height: 400,
      });
      const stats = await image.clone().stats();
      expect(stats.channels.at(-1)!.min).toBe(0);
      expect(stats.channels.at(-1)!.max).toBeGreaterThan(240);
      hashes.push(
        createHash("sha256")
          .update(await image.png().toBuffer())
          .digest("hex"),
      );
    }
    expect(new Set(hashes).size).toBe(8);
  }
});
it("has a real optimized image for each storyline setting", () => {
  for (const scene of [
    "airport",
    "city",
    "station",
    "cafe",
    "hotel",
    "community",
    "picnic",
    "reading",
    "market",
    "festival",
  ])
    expect(existsSync(`public${sceneArt(scene)}`)).toBe(true);
});
