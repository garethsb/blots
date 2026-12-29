import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NO_INPUT, parseCollection, Simulation } from "../src/engine";
import { drawBoard, drawStatusBar, drawText, SCREEN_H, SCREEN_W } from "../src/web/draw";
import { Framebuffer } from "../src/web/framebuffer";
import { isTransparent } from "../src/web/image";
import { SPRITE, spriteAt, Thing, THINGS_ROW } from "../src/web/sheet";
import { loadTheme, type Theme } from "../src/web/theme";
import { catsSheet } from "../tools/cats";
import { decodePng, encodePng } from "../tools/png";

/** Set BLOTS_SNAPSHOTS to a folder to save pictures of the themes. */
const SNAPSHOTS = process.env.BLOTS_SNAPSHOTS;

export const readTheme = (folder: string) =>
  loadTheme(folder, async (path) => new Uint8Array(readFileSync(join("themes", path))), async (bytes) => decodePng(bytes));

const original = parseCollection(JSON.parse(readFileSync("levels/original/levels.json", "utf8")));

function panelRows(theme: Theme): number[][] {
  const [px, py] = spriteAt(THINGS_ROW, Thing.Panel);
  return Array.from({ length: SPRITE }, (_, y) => Array.from(theme.sprites.pixels.subarray((py + y) * theme.sprites.width + px, (py + y) * theme.sprites.width + px + SPRITE)));
}

describe("the themes", () => {
  it("has the original theme's font, congratulations picture and scroll text", async () => {
    const theme = await readTheme("original");
    expect(theme.name).toBe("Original");
    expect(theme.scrolltext).toMatch(/^BLOTS \(c\) 1992 Martin Bright/);
    expect(Array.from(theme.font.pixels).some(isTransparent)).toBe(true);
    expect(Array.from(theme.congrats.pixels).some(isTransparent)).toBe(false);
  });

  it("draws the cats theme with tools/draw-cats.ts, and takes the rest from the original theme", async () => {
    const [cats, base] = await Promise.all([readTheme("cats"), readTheme("original")]);
    expect(cats.name).toBe("Cats");
    expect(Array.from(cats.sprites.pixels)).toEqual(Array.from(catsSheet().pixels));
    expect(cats.font).toEqual(base.font);
    expect(cats.scrolltext).toBe(base.scrolltext);
  });

  it.each(["original", "cats"])("has a panel in the %s theme whose rows are each one colour", async (folder) => {
    for (const row of panelRows(await readTheme(folder))) expect(new Set(row).size).toBe(1);
  });

  it.skipIf(!SNAPSHOTS)("draws each theme's sprite sheet and level 1", async () => {
    mkdirSync(SNAPSHOTS!, { recursive: true });
    for (const folder of ["original", "cats"]) {
      const theme = await readTheme(folder);
      writeFileSync(join(SNAPSHOTS!, `${folder}-sheet.png`), encodePng(theme.sprites, 5));
      const level = original.levels[0];
      const sim = new Simulation(level);
      sim.step(NO_INPUT, NO_INPUT);
      const fb = new Framebuffer(SCREEN_W, SCREEN_H);
      drawBoard(fb, theme, sim);
      drawStatusBar(fb, theme, sim, level.name, 0);
      writeFileSync(join(SNAPSHOTS!, `${folder}-level1.png`), encodePng({ width: fb.width, height: fb.height, pixels: fb.pixels }, 2));
    }
    const theme = await readTheme("original");
    const fb = new Framebuffer(SCREEN_W, 6 * 16);
    for (let row = 0; row < 6; row++) {
      drawText(fb, theme, String.fromCharCode(...Array.from({ length: 16 }, (_, i) => 32 + row * 16 + i)), 0, row * 16);
    }
    writeFileSync(join(SNAPSHOTS!, "original-font.png"), encodePng({ width: fb.width, height: fb.height, pixels: fb.pixels }, 3));
  });
});
