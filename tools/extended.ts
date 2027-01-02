import { ANIMATION_PICTURES } from "../src/engine/rules.ts";
import { BLACK, type Image, newImage, rgba, TRANSPARENT } from "../src/web/image.ts";
import { ESCAPE_ROW, EXTRA_ROW, Extra, ORIGINAL_SHEET_ROWS, SHEET_COLUMNS, SHEET_ROWS, SPRITE, spriteAt, Thing, THINGS_ROW } from "../src/web/sheet.ts";
import { clearBackground, ORIGINAL_FIXES } from "./background.ts";

/**
 * The extended theme: the original graphics with a brown boulder, and pictures in the same style for
 * the extra elements, all with transparent backgrounds. Colours are written as in the Archimedes palette, one hex digit for each of
 * red, green and blue.
 */

const c = (hex: string): number => rgba(...(Array.from(hex.slice(1), (d) => parseInt(d, 16) * 17) as [number, number, number]));

type Tile = Uint32Array;

function tileAt(sheet: Image, row: number, column: number): Tile {
  const [x0, y0] = spriteAt(row, column);
  const tile = new Uint32Array(SPRITE * SPRITE);
  for (let y = 0; y < SPRITE; y++) tile.set(sheet.pixels.subarray((y0 + y) * sheet.width + x0, (y0 + y) * sheet.width + x0 + SPRITE), y * SPRITE);
  return tile;
}

function recolour(tile: Tile, colours: Record<string, string>): Tile {
  const map = new Map(Object.entries(colours).map(([from, to]) => [c(from), c(to)]));
  return tile.map((p) => map.get(p) ?? p);
}

/** Paints rows of characters onto a tile at (x0, y0); "." leaves a pixel as it is. */
function paint(tile: Tile, x0: number, y0: number, rows: readonly string[], key: Record<string, string>): Tile {
  rows.forEach((line, dy) => {
    for (let dx = 0; dx < line.length; dx++) if (line[dx] !== ".") tile[(y0 + dy) * SPRITE + x0 + dx] = c(key[line[dx]]);
  });
  return tile;
}

/** Moves a tile's pixels one to the right, wrapping the last column round to the first. */
function shiftRight(tile: Tile): Tile {
  return tile.map((_, i) => tile[i % SPRITE === 0 ? i + SPRITE - 1 : i - 1]);
}

/** The boulder's greys, as shades of the brick's muddy brown `#951`. */
const BROWN = { "#444": "#420", "#555": "#531", "#666": "#631", "#777": "#741", "#888": "#841", "#999": "#951" };
/** The boulder's greys, lighter, for polished steel. */
const STEEL = { "#444": "#555", "#555": "#777", "#666": "#999", "#777": "#aaa", "#888": "#ccc", "#999": "#ddd" };

/** The EMP's window: a dark rim lit from the top left, a blue lens and a glint. */
const WINDOW = { a: "#444", d: "#777", b: "#07c", c: "#3cf", w: "#fff" };
const ROUND_WINDOW = [
  "...aaaa...",
  "..abbbba..",
  ".abccccbd.",
  "abwcccccbd",
  "abccccccbd",
  "abccccccbd",
  "abccccccbd",
  ".abccccbd.",
  "..dbbbbd..",
  "...dddd...",
];
const SQUARE_WINDOW = [
  "aaaaaaaaad",
  "abbbbbbbbd",
  "abwcccccbd",
  "abccccccbd",
  "abccccccbd",
  "abccccccbd",
  "abccccccbd",
  "abccccccbd",
  "abbbbbbbbd",
  "addddddddd",
];
/** The EMP's indicator light, blinking between red and yellow, with a highlight at the top left. */
const LIGHT = ["hr", "rr"];
const LIGHTS = [
  { r: "#d10", h: "#f42" },
  { r: "#fc0", h: "#ff6" },
];

/** A looser version of the earth's grid of dots, for sand and gunpowder: the dots' columns in each row. */
const LOOSE: Record<number, number[]> = {
  0: [1, 9, 13],
  2: [1, 5, 7, 9, 13, 15],
  4: [5, 13],
  6: [3, 5, 9, 11, 15],
  8: [1, 9],
  10: [1, 3, 7, 11, 13],
  12: [5, 13],
  14: [1, 5, 7, 13, 15],
};
/** Gunpowder's sparks, one in each picture. Falling, it alternates between its first picture and its second shifted. */
const SPARKS = [
  [5, 4],
  [13, 10],
];

function loose(colour: string): Tile {
  const tile = new Uint32Array(SPRITE * SPRITE).fill(BLACK);
  for (const [y, xs] of Object.entries(LOOSE)) for (const x of xs) tile[Number(y) * SPRITE + x] = c(colour);
  return tile;
}

/** Dynamite's sticks, lit from the left, with lighter tops; the last column of each is darkest. */
const STICK = ["#a22", "#911", "#800", "#500"];
const STICK_TOP = ["#b33", "#a22", "#911", "#500"];
/** The band round the sticks, rounded by lighter and darker columns at its ends. */
const BAND: Record<number, string> = { 0: "#ccc", 1: "#bbb", 13: "#888", 14: "#777" };
const FUSE = [
  [9, 1],
  [10, 0],
  [11, 0],
  [12, 1],
  [13, 2],
];

/** A bundle of dynamite under a black top row and right-hand column, with the bomb's fuse spark. */
function dynamite(bomb: Tile): Tile {
  const tile = new Uint32Array(SPRITE * SPRITE).fill(BLACK);
  for (let y = 1; y < SPRITE; y++) {
    for (let x = 0; x < SPRITE - 1; x++) {
      const shade = x === SPRITE - 2 ? 3 : x % 4;
      tile[y * SPRITE + x] = c(y >= 7 && y <= 9 ? (BAND[x] ?? "#aaa") : (y === 1 ? STICK_TOP : STICK)[shade]);
    }
  }
  for (const [x, y] of FUSE) tile[y * SPRITE + x] = c("#aaa");
  const wire = [BLACK, TRANSPARENT, c("#aaa"), c("#800")];
  for (let y = 1; y <= 4; y++) {
    for (let x = 13; x < SPRITE; x++) if (!wire.includes(bomb[y * SPRITE + x])) tile[y * SPRITE + x] = bomb[y * SPRITE + x];
  }
  return tile;
}

/** The whole sprite sheet, laid out as in `src/web/sheet.ts`, built on the original theme's sheet. */
export function extendedSheet(original: Image): Image {
  const sheet = newImage(SHEET_COLUMNS * SPRITE, SHEET_ROWS * SPRITE);
  sheet.pixels.set(original.pixels.subarray(0, ORIGINAL_SHEET_ROWS * SPRITE * sheet.width));
  const put = (row: number, column: number, tile: Tile) => {
    const [x0, y0] = spriteAt(row, column);
    for (let y = 0; y < SPRITE; y++) sheet.pixels.set(tile.subarray(y * SPRITE, (y + 1) * SPRITE), (y0 + y) * sheet.width + x0);
  };

  // In the original's escapes, one pixel of the blot's forehead keeps its first colour as the rest darkens.
  for (let row = ESCAPE_ROW; row <= ESCAPE_ROW + 1; row++) {
    for (const step of [6, 8, 10, 12]) {
      const [x0, y0] = spriteAt(row, step);
      const at = (x: number, y: number) => (y0 + y) * sheet.width + x0 + x;
      sheet.pixels[at(9, 4)] = sheet.pixels[at(8, 4)];
    }
  }

  const boulder = tileAt(original, THINGS_ROW, Thing.Boulder);
  const metal = tileAt(original, THINGS_ROW, Thing.Metal);
  const earth = tileAt(original, THINGS_ROW, Thing.Earth);
  put(THINGS_ROW, Thing.Boulder, recolour(boulder, BROWN));

  const steel = recolour(boulder, STEEL);
  const shine = paint(steel.slice(), 4, 3, [".ww.", "wwww", "www.", ".w.."], { w: "#fff" });
  put(EXTRA_ROW, Extra.SteelBall, paint(shine, 3, 2, [".ee..", "e....", "e...."], { e: "#eee" }));

  for (let f = 0; f < ANIMATION_PICTURES; f++) {
    const light = LIGHTS[f];
    put(EXTRA_ROW, Extra.RoundEmp + f, paint(paint(steel.slice(), 3, 3, ROUND_WINDOW, WINDOW), 12, 2, LIGHT, light));
    put(EXTRA_ROW, Extra.SquareEmp + f, paint(paint(metal.slice(), 3, 3, SQUARE_WINDOW, WINDOW), 13, 1, LIGHT, light));
  }

  put(EXTRA_ROW, Extra.Clay, recolour(earth, { "#511": "#999" }));

  const sand = loose("#a62");
  put(EXTRA_ROW, Extra.Sand, sand);
  put(EXTRA_ROW, Extra.SandFalling, shiftRight(sand));

  const gunpowder = SPARKS.map(([x, y]) => {
    const sparking = loose("#911");
    sparking[y * SPRITE + x] = c("#fb3");
    return sparking;
  });
  gunpowder.forEach((sparking, f) => put(EXTRA_ROW, Extra.Gunpowder + f, sparking));
  put(EXTRA_ROW, Extra.GunpowderFalling, shiftRight(gunpowder[1]));

  for (let f = 0; f < ANIMATION_PICTURES; f++) put(EXTRA_ROW, Extra.Dynamite + f, dynamite(tileAt(original, THINGS_ROW, Thing.Bomb + f)));
  return clearBackground(sheet, ORIGINAL_FIXES);
}
