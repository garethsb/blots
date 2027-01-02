import { ANIMATION_PICTURES, ESCAPE_STEPS } from "../src/engine/rules.ts";
import { BLACK, isTransparent, newImage, type Image, TRANSPARENT } from "../src/web/image.ts";
import { ESCAPE_ROW, ORIGINAL_SHEET_ROWS, Pose, SHEET_COLUMNS, SPRITE, spriteAt, Thing, THINGS_ROW } from "../src/web/sheet.ts";
import { draw, Picture, rgb, shaded, sphereLight, type View } from "./picture.ts";

/** The cats theme: brown tabbies in blue and red collars, balls of yarn, mice, cardboard boxes and radiators. */

const EYE = rgb(119, 221, 68);
const PUPIL = rgb(17, 17, 17);
const PINK = rgb(255, 136, 170);
const WHISKER = rgb(221, 221, 221);
const BELL = rgb(255, 204, 34);

const MAIN = rgb(187, 119, 51);
const LIGHT = rgb(238, 170, 102);
const DARK = rgb(119, 68, 17);
const STRIPE = rgb(102, 51, 0);
const COLLARS = [rgb(34, 85, 255), rgb(238, 17, 17)];

const MOUSE = rgb(136, 136, 153);
const MOUSE_LIGHT = rgb(187, 187, 204);
const MOUSE_DARK = rgb(85, 85, 102);

const YARN = rgb(221, 68, 153);
const YARN_LIGHT = rgb(255, 136, 204);
const YARN_DARK = rgb(153, 17, 102);

const FLAP_FRAME = rgb(221, 221, 204);
const FLAP_FRAME_DARK = rgb(136, 136, 119);
const FLAP = rgb(85, 102, 119);
const FLAP_LIGHT = rgb(153, 170, 187);

const CARPET = rgb(10, 11, 20);
const CARPET_LOOP = rgb(34, 37, 64);
const CARPET_DARK = rgb(0, 0, 0);

const BOX = rgb(190, 140, 85);
const BOX_LIGHT = rgb(222, 178, 120);
const BOX_DARK = rgb(128, 86, 44);
const TAPE = rgb(214, 196, 150);

const STEEL = rgb(150, 156, 166);
const STEEL_LIGHT = rgb(206, 212, 220);
const STEEL_DARK = rgb(88, 94, 106);

const PUFF = rgb(240, 236, 228);
const PUFF_GREY = rgb(188, 184, 178);
const PUFF_DARK = rgb(128, 122, 116);
const STAR = rgb(255, 221, 51);

/** Sitting, seen from the front: h head, f body, l light fur, s stripes, i inside the ears. */
const FRONT = [
  "..d..........d..",
  "..hd........dh..",
  "..hih......hih..",
  "..hhhhshhshhhh..",
  ".hhhhhhsshhhhhh.",
  ".hhhephhhhpehhh.",
  ".hhhhhhhhhhhhhh.",
  "whhhhhlnnlhhhhhw",
  "w.hhhhhllhhhhh.w",
  "...cccccccccc...",
  "....fffbbfff....",
  "...fffllllfff...",
  "...fffllllfff...",
  "..ffffllllffff..",
  "..ffffffffffff..",
  "..fllffffffllf..",
];

/** Sitting, seen from behind. */
const BACK = [
  "..d..........d..",
  "..hd........dh..",
  "..hdh......hdh..",
  "..hhhhhhhhhhhh..",
  ".hhhhhhsshhhhhh.",
  ".hhhhhhhhhhhhhh.",
  ".hhhhhhsshhhhhh.",
  ".hhhhhhhhhhhhhh.",
  "..hhhhhhhhhhhh..",
  "...cccccccccc...",
  "....ffffffff....",
  "...ffsffffsff...",
  "...ffffffffff...",
  "..fffsffffsfff..",
  "..ffffffffffff..",
  "..ffffffffffff..",
];

/** Walking left, seen from the side, down to the top of the legs. */
const SIDE = [
  ".d...d..........",
  ".hi..hh.........",
  ".hhhhhhh........",
  "hhhhsshh........",
  "hpehhhhh........",
  "hhhhhhhcfffff...",
  "nlhhhhhcfsffsff.",
  "wllhhhhcfsffsff.",
  ".llhhhhcfsffsff.",
  "..lllllbfffffff.",
  "...lllllfffffff.",
  "...lllllffffff..",
  ".....fffffffff..",
];

/** The legs, apart and together. */
const STRIDE = [
  [".....d..f.d..f..", ".....d..f.d..f..", ".....f..l.f..l.."],
  ["......fd...fd...", "......fd...fd...", "......lf...lf..."],
];

/** Standing, seen from the front or behind, below the head: chest or back, then shoulders and haunches. */
const WALK_FRONT = ["...cccccccccc...", "...ffffbbffff...", "..ffffllllffff..", "..dfffllllfffd.."];
const WALK_BACK = ["...cccccccccc...", "...ffffffffff...", "..fffsffffsfff..", "..dffffffffffd.."];

/** The legs seen from the front or behind, stepping with one and then the other. */
const STEPS = [
  [".....ff..ff.....", ".....ff..ll.....", ".....ll........."],
  [".....ff..ff.....", ".....ll..ff.....", ".........ll....."],
];

/** A cat facing left (side), towards the viewer (front) or away (back), sitting or walking, in the player's collar. */
export function cat(player: number, view: View, frame: number, walking = false): Picture {
  const collar = COLLARS[player];
  const p = new Picture();
  const pixels = (colour: number, points: number[][]) => points.forEach(([x, y]) => p.set(x, y, colour));

  const side = view === "side";
  const sitting = view === "front" ? FRONT : BACK;
  const rows = side
    ? [...SIDE, ...STRIDE[frame]]
    : walking
      ? [...sitting.slice(0, 9), ...(view === "front" ? WALK_FRONT : WALK_BACK), ...STEPS[frame]]
      : sitting;
  const fixed = (c: number) => () => c;
  draw(p, rows, {
    h: side ? shaded(3.5, 4.5, 4, 3.5, LIGHT, MAIN, DARK) : shaded(7.5, 5, 6.5, 4.5, LIGHT, MAIN, DARK),
    f: side ? shaded(10.5, 8.5, 5, 3, LIGHT, MAIN, DARK) : shaded(7.5, 12.5, 5.5, 3.5, LIGHT, MAIN, DARK),
    l: fixed(LIGHT),
    d: fixed(DARK),
    s: fixed(STRIPE),
    i: fixed(PINK),
    n: fixed(PINK),
    e: fixed(EYE),
    p: fixed(PUPIL),
    w: fixed(WHISKER),
    c: fixed(collar),
    b: fixed(BELL),
  });
  if (side) {
    // The tail held up behind, swaying.
    pixels(MAIN, [[15, 6], [15, 5], [15, 4]]);
    pixels(DARK, frame ? [[15, 3], [15, 2]] : [[14, 3], [14, 2]]);
  } else if (walking && view === "front") {
    // The tail held up behind, showing over a shoulder.
    pixels(MAIN, [[14, 10], [15, 9]]);
    pixels(DARK, frame ? [[15, 8], [15, 7]] : [[14, 8], [14, 7]]);
  } else if (walking) {
    // The tail held up in the middle of the back.
    pixels(DARK, [[7, 10], [7, 11], [frame ? 8 : 7, 12]]);
  } else if (view === "front") {
    // The tail curled round on the right, its tip twitching.
    pixels(MAIN, [[14, 15], [15, 14], [15, 13], [15, 12]]);
    pixels(DARK, frame ? [[15, 11], [15, 10]] : [[14, 11], [14, 10]]);
  } else {
    // The tail, up the middle of the back.
    for (let y = 11; y <= 15; y++) p.set(frame && y < 13 ? 8 : 7, y, DARK);
  }
  return p;
}

/** A cat flap, its flap hinged at the top and swung by `angle` degrees: in, if positive, or out, showing the dark beyond. */
function flap(angle: number): Picture {
  const p = new Picture();
  for (let y = 2; y <= 15; y++) {
    for (let x = 2; x <= 13; x++) {
      const corner = y === 2 && (x === 2 || x === 13);
      const border = x <= 3 || x >= 12 || y <= 3 || y === 15;
      if (border && !corner) p.set(x, y, x === 13 || y === 15 ? FLAP_FRAME_DARK : FLAP_FRAME);
    }
  }
  p.rect(4, 4, 11, 14, BLACK);
  const h = Math.round(11 * Math.cos((angle * Math.PI) / 180));
  for (let y = 4; y < 4 + h; y++) {
    for (let x = 4; x <= 11; x++) p.set(x, y, y === 4 ? FLAP_FRAME_DARK : angle < 0 && y === 5 ? FLAP_LIGHT : FLAP);
  }
  if (h > 3) p.set(5, 6, FLAP_LIGHT);
  return p;
}

/** Draws `src` over `p`, leaving out what it leaves unpainted, scaled by `s` about the middle of its bottom edge, which lands at (8, bottom). */
function overlay(p: Picture, src: Picture, s: number, bottom: number): void {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const c = src.get(Math.floor(8 + (x + 0.5 - 8) / s), Math.floor(16 + (y + 0.5 - bottom) / s));
      if (!isTransparent(c)) p.set(x, y, c);
    }
  }
}

/** Step 0–15 of a cat leaving through a cat flap: it walks in and shrinks away, its tail goes last, and the flap swings shut. */
export function catFlap(player: number, step: number): Picture {
  if (step < 6) {
    const p = flap(step < 2 ? 0 : 80);
    overlay(p, cat(player, "back", step & 1, true), 1 - step * 0.08, 16 - step * 0.3);
    return p;
  }
  if (step < 8) {
    const p = flap(step === 6 ? 80 : 60);
    const tail = step === 6 ? [10, 11, 12, 13, 14] : [12, 13, 14];
    tail.forEach((y, i) => p.set(7, y, i === tail.length - 1 ? DARK : MAIN));
    return p;
  }
  return flap([45, -35, 25, -15, 10, -5, 0, 0][step - 8]);
}

/** A grey mouse facing left, twitching its nose and swishing its tail. */
export function mouse(frame: number): Picture {
  const p = new Picture();
  const tail = frame
    ? [[13, 13], [14, 13], [15, 12], [15, 11], [15, 10], [14, 9], [14, 8]]
    : [[13, 13], [14, 14], [15, 14], [15, 13], [15, 12], [15, 11], [15, 10]];
  tail.forEach(([x, y]) => p.set(x, y, PINK));
  const body = shaded(9, 10.5, 4.6, 3.4, MOUSE_LIGHT, MOUSE, MOUSE_DARK);
  p.ellipse(9, 10.5, 4.6, 3.4, (dx, dy) => body(9 + dx * 4.6, 10.5 + dy * 3.4));
  const head = shaded(4.5, 10.5, 3.2, 2.4, MOUSE_LIGHT, MOUSE, MOUSE_DARK);
  p.ellipse(4.5, 10.5, 3.2, 2.4, (dx, dy) => head(4.5 + dx * 3.2, 10.5 + dy * 2.4));
  p.disc(6.5, 6.8, 2.2, (dx, dy) => (dx * dx + dy * dy > 0.45 ? MOUSE_DARK : PINK));
  p.set(3, 9, PUPIL);
  p.set(frame ? 0 : 1, 11, PINK);
  for (const [x, y] of frame ? [[1, 10], [1, 12]] : [[0, 10], [0, 12]]) p.set(x, y, WHISKER);
  for (const x of [6, 7, 10, 11]) p.set(x, 14, PINK);
  return p;
}

/**
 * A ball of yarn: two bands of strands wound across each other, drawn as arcs of circles centred
 * off the ball, one band over the top left and one under the bottom right.
 */
export function yarn(): Picture {
  const p = new Picture();
  const R = 6.8;
  p.disc(7.5, 7.5, R, (dx, dy) => {
    const l = sphereLight(dx, dy);
    const base = l > 0.5 ? YARN_LIGHT : l > -0.25 ? YARN : YARN_DARK;
    const x = 7.5 + dx * R;
    const y = 7.5 + dy * R;
    const upper = dx + dy < 0.15;
    const [cx, cy, radii] = upper ? [16, 17, [11, 13.5, 16]] : [-1, -2, [11.5, 14, 16.5]];
    const d = Math.hypot(x - cx, y - cy);
    const onStrand = radii.some((r) => Math.abs(d - r) < 0.5) || Math.abs(dx + dy - 0.15) < 0.12;
    return onStrand ? (base === YARN_LIGHT ? YARN : YARN_DARK) : base;
  });
  return p;
}

/** Carpet, for digging through: a dark loop pile that repeats every four pixels, so it tiles. */
export function carpet(): Picture {
  const p = new Picture();
  p.paint((x, y) => {
    if (y % 2 === 0 && (x + (y % 4 === 0 ? 0 : 2)) % 4 === 1) return CARPET_LOOP;
    if (y % 2 === 1 && (x + y) % 4 === 0) return CARPET_DARK;
    return CARPET;
  });
  return p;
}

/** A cardboard box, taped shut, with a gap below so that a stack of boxes shows each one. */
export function box(): Picture {
  const p = new Picture();
  p.rect(0, 0, 15, 14, BOX);
  p.rect(0, 0, 15, 0, BOX_LIGHT);
  p.rect(0, 0, 0, 14, BOX_LIGHT);
  p.rect(15, 1, 15, 14, BOX_DARK);
  p.rect(1, 14, 15, 14, BOX_DARK);
  p.rect(1, 4, 14, 4, BOX_DARK);
  p.rect(7, 0, 8, 6, TAPE);
  p.rect(2, 9, 5, 11, TAPE);
  return p;
}

/** A steel radiator: fins that catch the light, with dark grooves between, on a pipe along the bottom. */
export function radiator(): Picture {
  const p = new Picture();
  p.paint((x, y) => {
    const fin = x % 4;
    if (y === 15) return STEEL_DARK;
    if (y === 0) return fin === 1 || fin === 2 ? STEEL : null;
    return fin === 1 ? STEEL_LIGHT : fin === 2 ? STEEL : STEEL_DARK;
  });
  return p;
}

/** A puff of fur: a lumpy cloud made of discs, with tufts of fur and, when it is large, stars. */
export function puff(large: boolean): Picture {
  const p = new Picture();
  const discs = large
    ? [[5, 5.5, 3.6], [10.5, 5, 3.8], [8, 9, 4.6], [3.8, 10, 3.2], [12, 10.5, 3.2]]
    : [[6.5, 7, 2.6], [9.5, 6.5, 2.6], [8, 9.5, 3]];
  const r = large ? 7 : 4.5;
  const tone = shaded(7.5, 7.5, r, r, PUFF, PUFF_GREY, PUFF_DARK);
  p.paint((x, y) => (discs.some(([cx, cy, cr]) => Math.hypot(x - cx, y - cy) <= cr) ? tone(x, y) : null));
  const tufts = large
    ? [[4, 4], [5, 4], [11, 3], [12, 4], [7, 10], [8, 11], [3, 11], [13, 11], [9, 7]]
    : [[6, 6], [7, 6], [9, 9], [10, 8]];
  for (const [x, y] of tufts) p.set(x, y, MAIN);
  const stars = large ? [[1, 2], [14, 1], [14, 14]] : [[3, 4], [12, 11]];
  for (const [x, y] of stars) {
    p.set(x, y, STAR);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(x + dx, y + dy, STAR);
  }
  return p;
}

/** A polished wooden shelf behind text: lit from above, each row one colour, as `sheet.ts` asks of a panel. */
export function shelf(): Picture {
  const LIGHT_BY_ROW = [68, 119, 170, 221, 255, 238, 221, 204, 187, 170, 153, 136, 119, 102, 85, 68];
  const p = new Picture();
  p.paint((_, y) => {
    const l = LIGHT_BY_ROW[y];
    return rgb(Math.round(l * 0.72), Math.round(l * 0.46), Math.round(l * 0.26));
  });
  return p;
}

/** The sprite sheet's rows for the original game's pictures, laid out as in `src/web/sheet.ts`. */
export function catsSheet(): Image {
  const sheet = newImage(SHEET_COLUMNS * SPRITE, ORIGINAL_SHEET_ROWS * SPRITE, TRANSPARENT);
  const put = (row: number, column: number, picture: Picture) => {
    const [x0, y0] = spriteAt(row, column);
    for (let y = 0; y < SPRITE; y++) sheet.pixels.set(picture.px.subarray(y * 16, y * 16 + 16), (y0 + y) * sheet.width + x0);
  };
  for (let player = 0; player < 2; player++) {
    for (let f = 0; f < ANIMATION_PICTURES; f++) {
      const side = cat(player, "side", f);
      put(player, Pose.Idle + f, cat(player, "front", f));
      put(player, Pose.Left + f, side);
      put(player, Pose.Right + f, side.mirror());
      put(player, Pose.Up + f, cat(player, "back", f, true));
      put(player, Pose.Down + f, cat(player, "front", f, true));
    }
    for (let step = 0; step < ESCAPE_STEPS; step++) put(ESCAPE_ROW + player, step, catFlap(player, step));
  }
  for (let f = 0; f < ANIMATION_PICTURES; f++) put(THINGS_ROW, Thing.Bomb + f, mouse(f));
  put(THINGS_ROW, Thing.Boulder, yarn());
  put(THINGS_ROW, Thing.Brick, box());
  put(THINGS_ROW, Thing.Metal, radiator());
  put(THINGS_ROW, Thing.Earth, carpet());
  put(THINGS_ROW, Thing.ExplosionSmall, puff(false));
  put(THINGS_ROW, Thing.ExplosionLarge, puff(true));
  put(THINGS_ROW, Thing.Panel, shelf());
  return sheet;
}
