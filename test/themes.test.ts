import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NO_INPUT, parseCollection, Simulation, Tile } from "../src/engine";
import { drawBoard, drawLevelTile, drawStatusBar, drawText, SCREEN_H, SCREEN_W } from "../src/web/draw";
import { Framebuffer } from "../src/web/framebuffer";
import { BLACK, isTransparent } from "../src/web/image";
import { GLYPH_W, ORIGINAL_SHEET_ROWS, SHEET_COLUMNS, SHEET_ROWS, SPRITE, spriteAt, Thing, THINGS_ROW } from "../src/web/sheet";
import type { Theme } from "../src/web/theme";
import { catsSheet } from "../tools/cats";
import { extendedSheet } from "../tools/extended";
import { decodePng, encodePng } from "../tools/png";
import { readTheme } from "./helpers";

/** Set BLOTS_SNAPSHOTS to a folder to save pictures of the themes. */
const SNAPSHOTS = process.env.BLOTS_SNAPSHOTS;

const original = parseCollection(JSON.parse(readFileSync("levels/original/levels.json", "utf8")));

function sprite(theme: Theme, row: number, column: number): number[] {
  const [px, py] = spriteAt(row, column);
  return Array.from({ length: SPRITE }, (_, y) => Array.from(theme.sprites.pixels.subarray((py + y) * theme.sprites.width + px, (py + y) * theme.sprites.width + px + SPRITE))).flat();
}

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

  it("lets a sprite sheet leave out the extra elements", async () => {
    const [original, cats, extended] = await Promise.all([readTheme("original"), readTheme("cats"), readTheme("extended")]);
    expect([original, cats, extended].map((theme) => theme.sprites.height)).toEqual([ORIGINAL_SHEET_ROWS * SPRITE, ORIGINAL_SHEET_ROWS * SPRITE, SHEET_ROWS * SPRITE]);
  });

  it("draws an element the sheet leaves out as its map character", async () => {
    const theme = await readTheme("original");
    const drawn = (draw: (fb: Framebuffer) => void) => {
      const fb = new Framebuffer(SPRITE, SPRITE);
      draw(fb);
      return Array.from(fb.pixels);
    };
    expect(drawn((fb) => drawLevelTile(fb, theme, Tile.SteelBall, 0, 0))).toEqual(
      drawn((fb) => {
        fb.fill(0, 0, SPRITE, SPRITE, BLACK);
        drawText(fb, theme, "@", (SPRITE - GLYPH_W) / 2, 0);
      }),
    );
  });

  it("draws the extended theme with tools/draw-extended.ts, changing only the boulder from the original", async () => {
    const [extended, original] = await Promise.all([readTheme("extended"), readTheme("original")]);
    expect(extended.name).toBe("Extended");
    expect(Array.from(extended.sprites.pixels)).toEqual(Array.from(extendedSheet(decodePng(readFileSync("themes/original/sprites.png"))).pixels));
    for (let row = 0; row < ORIGINAL_SHEET_ROWS; row++) {
      for (let column = 0; column < SHEET_COLUMNS; column++) {
        const picture = expect(sprite(extended, row, column));
        if (row === THINGS_ROW && column === Thing.Boulder) picture.not.toEqual(sprite(original, row, column));
        else picture.toEqual(sprite(original, row, column));
      }
    }
    expect(extended.font).toEqual(original.font);
  });

  it.each(["original", "cats", "extended"])("has a panel in the %s theme whose rows are each one colour", async (folder) => {
    for (const row of panelRows(await readTheme(folder))) expect(new Set(row).size).toBe(1);
  });

  it.skipIf(!SNAPSHOTS)("draws each theme's sprite sheet and level 1", async () => {
    mkdirSync(SNAPSHOTS!, { recursive: true });
    for (const folder of ["original", "cats", "extended"]) {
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
