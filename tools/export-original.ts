/**
 * Exports the original Archimedes game's graphics, title-screen text and levels into
 * themes/original/ and levels/original/. Run with `npm run export-original -- <path to !Blots>`.
 *
 * - Data1: 73 sprites, 16 × 16 pixels at one byte per pixel, in the RISC OS 256-colour palette.
 * - Data2: the 100 level keys, eight bytes each, encoded as (c XOR 0x47) + 32.
 * - Data3: the font, 96 glyphs of 8 × 16 pixels from character 32, each on the panel's background.
 * - Data4: the title screen's scroll text, as (c - 32) XOR 0x14.
 * - Congrats: a 320 × 256 picture.
 * - SCREENS_00/SCREEN_001 to SCREENS_01/SCREEN_100: the levels: a 16-bit little-endian time
 *   limit in seconds, a null-terminated name, then the 20 × 15 grid row by row, one byte per tile.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ANIMATION_PICTURES, ESCAPE_STEPS, H, type LevelJson, levelToJson, Tile, W } from "../src/engine/index.ts";
import { type Image, newImage, rgba } from "../src/web/image.ts";
import { ESCAPE_ROW, FONT_COLUMNS, GLYPH_H, GLYPH_W, GLYPHS, ORIGINAL_SHEET_ROWS, Pose, SHEET_COLUMNS, SPRITE, spriteAt, Thing, THINGS_ROW } from "../src/web/sheet.ts";
import { encodePng } from "./png.ts";

const source = process.argv[2] ?? "original/archimedes/!Blots";
const read = (path: string) => new Uint8Array(readFileSync(join(source, path)));
const out = (path: string) => new URL(`../${path}`, import.meta.url);

/** The RISC OS default 256-colour palette. Each colour byte is B3 G3 G2 R3 B2 R2 T1 T0. */
const PALETTE = Array.from({ length: 256 }, (_, c) => {
  const tint = c & 3;
  const r = (((c >> 4) & 1) << 3) | (((c >> 2) & 1) << 2) | tint;
  const g = (((c >> 6) & 1) << 3) | (((c >> 5) & 1) << 2) | tint;
  const b = (((c >> 7) & 1) << 3) | (((c >> 3) & 1) << 2) | tint;
  return rgba(r * 17, g * 17, b * 17);
});

const TRANSPARENT = rgba(0, 0, 0, 0);

/** Copies a block of palette-indexed pixels into an image. */
function paste(image: Image, bytes: Uint8Array, w: number, h: number, x0: number, y0: number, colour = (c: number, _y: number) => PALETTE[c]): void {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) image.pixels[(y0 + y) * image.width + x0 + x] = colour(bytes[y * w + x], y);
  }
}

const data1 = read("Data1");
const sprite = (n: number) => data1.subarray(n * 256, (n + 1) * 256);
const PANEL = 72;

const sheet = newImage(SHEET_COLUMNS * SPRITE, ORIGINAL_SHEET_ROWS * SPRITE);
const put = (row: number, column: number, n: number) => paste(sheet, sprite(n), SPRITE, SPRITE, ...spriteAt(row, column));
for (let player = 0; player < 2; player++) {
  for (const pose of Object.values(Pose)) for (let f = 0; f < ANIMATION_PICTURES; f++) put(player, pose + f, player * 16 + pose + f);
  for (let step = 0; step < ESCAPE_STEPS; step++) put(ESCAPE_ROW + player, step, 40 + player * 16 + step);
}
const things: Record<keyof typeof Thing, number> = {
  Bomb: 32,
  Boulder: 34,
  Brick: 35,
  Metal: 36,
  Earth: 37,
  ExplosionSmall: 38,
  ExplosionLarge: 39,
  Panel: PANEL,
};
for (const [name, n] of Object.entries(things)) put(THINGS_ROW, Thing[name as keyof typeof Thing], n);
put(THINGS_ROW, Thing.Bomb + 1, 33);
writeFileSync(out("themes/original/sprites.png"), encodePng(sheet));

// The glyphs' background is the panel, whose colour changes only from row to row; it becomes transparent.
const data3 = read("Data3");
const panelRow = (y: number) => sprite(PANEL)[y * SPRITE];
const font = newImage(FONT_COLUMNS * GLYPH_W, (GLYPHS / FONT_COLUMNS) * GLYPH_H, TRANSPARENT);
for (let g = 0; g < GLYPHS; g++) {
  const glyph = data3.subarray(g * GLYPH_W * GLYPH_H, (g + 1) * GLYPH_W * GLYPH_H);
  paste(font, glyph, GLYPH_W, GLYPH_H, (g % FONT_COLUMNS) * GLYPH_W, Math.floor(g / FONT_COLUMNS) * GLYPH_H, (c, y) =>
    c === panelRow(y) ? TRANSPARENT : PALETTE[c],
  );
}
writeFileSync(out("themes/original/font.png"), encodePng(font));

const congrats = newImage(320, 256);
paste(congrats, read("Congrats"), 320, 256, 0, 0);
writeFileSync(out("themes/original/congrats.png"), encodePng(congrats));

const scroll = String.fromCharCode(...read("Data4").map((b) => (b ^ 0x14) + 32));
writeFileSync(out("themes/original/scrolltext.txt"), scroll + "\n");

/** The tiles of the original level files, which have their own byte values. */
const ORIGINAL_TILES: Record<number, number> = {
  0: Tile.Bomb,
  2: Tile.Boulder,
  3: Tile.Brick,
  4: Tile.Metal,
  5: Tile.Earth,
  6: Tile.BlueStart,
  7: Tile.RedStart,
  0xff: Tile.Empty,
};
function tile(b: number): number {
  const t = ORIGINAL_TILES[b];
  if (t === undefined) throw new Error(`Unknown tile byte ${b}`);
  return t;
}

const keys = read("Data2");
const levels: LevelJson[] = [];
for (let n = 1; n <= 100; n++) {
  const data = read(`SCREENS_0${Math.floor((n - 1) / 50)}/SCREEN_${String(n).padStart(3, "0")}`);
  const end = data.indexOf(0, 2);
  levels.push(
    levelToJson({
      name: String.fromCharCode(...data.subarray(2, end)),
      key: String.fromCharCode(...keys.subarray((n - 1) * 8, n * 8).map((b) => ((b ^ 0x47) + 0x20) & 0xff)),
      timeLimit: data[0] | (data[1] << 8),
      grid: data.slice(end + 1, end + 1 + W * H).map(tile),
    }),
  );
}
writeFileSync(out("levels/original/levels.json"), JSON.stringify({ name: "Original", levels }, null, 2) + "\n");

console.log(`Exported the original theme and ${levels.length} levels from ${source}`);
