import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CELL, EXPLOSION_SMALL_FRAMES, FRAMES_PER_MOVE, H, NO_INPUT, parseCollection, parseRow, Simulation, Tile, W } from "../src/engine";
import { drawBoard, drawLevelTile, drawStatusBar, drawText, SCREEN_H, SCREEN_W } from "../src/web/draw";
import { Framebuffer } from "../src/web/framebuffer";
import { BLACK, isTransparent, rgba } from "../src/web/image";
import { ESCAPE_ROW, Extra, EXTRA_ROW, GLYPH_W, ORIGINAL_SHEET_ROWS, SHEET_COLUMNS, SHEET_ROWS, SPRITE, spriteAt, Thing, THINGS_ROW } from "../src/web/sheet";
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

/** A board from rows of map characters, placed at the top left; the rest is metal. */
function board(rows: string[]): Simulation {
  const grid = new Uint8Array(W * H).fill(Tile.Metal);
  rows.forEach((row, y) => parseRow(row).forEach((tile, x) => (grid[x + y * W] = tile)));
  return new Simulation({ grid, timeLimit: 999 });
}

/** The pixels drawn in a square of the screen whose top left is at (x, y). */
function block(fb: Framebuffer, x: number, y: number): number[] {
  return Array.from({ length: SPRITE }, (_, row) => Array.from(fb.pixels.subarray((y + row) * fb.width + x, (y + row) * fb.width + x + SPRITE))).flat();
}

const cell = (fb: Framebuffer, x: number, y: number) => block(fb, x * SPRITE, y * SPRITE);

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

  it("draws the extended theme with tools/draw-extended.ts, changing only backgrounds, the boulder and a pixel of some escapes from the original", async () => {
    const [extended, original] = await Promise.all([readTheme("extended"), readTheme("original")]);
    expect(extended.name).toBe("Extended");
    expect(Array.from(extended.sprites.pixels)).toEqual(Array.from(extendedSheet(decodePng(readFileSync("themes/original/sprites.png"))).pixels));
    for (let row = 0; row < ORIGINAL_SHEET_ROWS; row++) {
      for (let column = 0; column < SHEET_COLUMNS; column++) {
        const before = sprite(original, row, column);
        const after = sprite(extended, row, column);
        after.forEach((p, i) => isTransparent(p) && expect(before[i]).toBe(BLACK));
        const changed = after.filter((p, i) => !isTransparent(p) && p !== before[i]).length;
        if (row === THINGS_ROW && column === Thing.Boulder) expect(changed).toBeGreaterThan(0);
        else if (row >= ESCAPE_ROW && row <= ESCAPE_ROW + 1 && [6, 8, 10, 12].includes(column)) expect(changed).toBe(1);
        else expect(changed).toBe(0);
      }
    }
    expect(extended.font).toEqual(original.font);
  });

  it("leaves no black round the edges of the extended theme's pictures", async () => {
    const extended = await readTheme("extended");
    for (let row = 0; row < SHEET_ROWS; row++) {
      for (let column = 0; column < SHEET_COLUMNS; column++) {
        const picture = sprite(extended, row, column);
        for (let i = 0; i < SPRITE; i++) {
          for (const [x, y] of [[i, 0], [i, SPRITE - 1], [0, i], [SPRITE - 1, i]]) expect(picture[y * SPRITE + x]).not.toBe(BLACK);
        }
      }
    }
  });

  it("shows an EMP through its explosion", async () => {
    const theme = await readTheme("extended");
    const sim = board([":::", ":e:", ":.:", "###"]);
    for (let i = 0; i <= FRAMES_PER_MOVE; i++) sim.step(NO_INPUT, NO_INPUT);
    expect(sim.explosions).toEqual([expect.objectContaining({ x: 1, y: 2 })]);
    const fb = new Framebuffer(SCREEN_W, SCREEN_H);
    drawBoard(fb, theme, sim);
    const emp = sprite(theme, EXTRA_ROW, Extra.RoundEmp + sim.picture);
    const explosion = sprite(theme, THINGS_ROW, sim.freezeElapsed < EXPLOSION_SMALL_FRAMES ? Thing.ExplosionSmall : Thing.ExplosionLarge);
    const expected = explosion.map((p, i) => (!isTransparent(p) ? p : !isTransparent(emp[i]) ? emp[i] : BLACK));
    expect(cell(fb, 1, 2)).toEqual(expected);
    expect(expected.filter((p, i) => p === emp[i] && p !== explosion[i]).length).toBeGreaterThan(0);
  });

  it("draws a theme's empty picture under everything on the board, in line with the cells", async () => {
    const extended = await readTheme("extended");
    const pixels = extended.sprites.pixels.slice();
    const [ex, ey] = spriteAt(THINGS_ROW, Thing.Empty);
    for (let y = 0; y < SPRITE; y++) for (let x = 0; x < SPRITE; x++) pixels[(ey + y) * extended.sprites.width + ex + x] = rgba(x * 16, y * 16, 128);
    const theme = { ...extended, sprites: { ...extended.sprites, pixels } };
    const empty = sprite(theme, THINGS_ROW, Thing.Empty);
    const over = (picture: number[], under: number[]) => picture.map((p, i) => (isTransparent(p) ? under[i] : p));

    const sim = board([":::", ":o:", ":.:", ":.:", ":::"]);
    for (let i = 0; i < 1 + FRAMES_PER_MOVE / 2; i++) sim.step(NO_INPUT, NO_INPUT);
    const boulder = sim.movers.find((m) => m?.tile === Tile.Boulder)!;
    expect(boulder.y % CELL).not.toBe(0);
    const fb = new Framebuffer(SCREEN_W, SCREEN_H);
    drawBoard(fb, theme, sim);

    expect(cell(fb, 1, 3)).toEqual(empty);
    expect(cell(fb, 0, 0)).toEqual(over(sprite(theme, THINGS_ROW, Thing.Earth), empty));
    const [bx, by] = [(boulder.x * SPRITE) / CELL, (boulder.y * SPRITE) / CELL];
    const behind = Array.from({ length: SPRITE * SPRITE }, (_, i) => empty[((by + Math.floor(i / SPRITE)) % SPRITE) * SPRITE + ((bx + i) % SPRITE)]);
    expect(block(fb, bx, by)).toEqual(over(sprite(theme, THINGS_ROW, Thing.Boulder), behind));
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
