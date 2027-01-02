import { BLACK, type Image, TRANSPARENT } from "../src/web/image.ts";
import { ESCAPE_STEPS } from "../src/engine/rules.ts";
import { ESCAPE_ROW, Pose, SHEET_COLUMNS, SPRITE, spriteAt, Thing, THINGS_ROW } from "../src/web/sheet.ts";

/**
 * A picture whose background the edge alone does not find: black pixels, with the black joined to
 * them, that are background too, and black pixels that are not, even though they are joined to it.
 */
export interface BackgroundFix {
  row: number;
  column: number;
  clear?: [number, number][];
  keep?: [number, number][];
}

/** A blot's pupil: a 4 × 4 block with its corners cut, from (x, y). */
const pupil = (x: number, y: number): [number, number][] =>
  [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [1, 3], [2, 3]].map(([dx, dy]) => [x + dx, y + dy]);

/**
 * The original game's pictures, which the extended theme draws on: the black under the bomb's fuse, in the small explosion, between
 * the sideways blots' eyes and in the specks of the escapes is background, joined to the rest only
 * at corners or not at all; the pupils of the blots facing up and down are open to the picture's edge.
 */
export const ORIGINAL_FIXES: BackgroundFix[] = [
  ...[0, 1].map((f) => ({ row: THINGS_ROW, column: Thing.Bomb + f, clear: [[8, 1]] as [number, number][] })),
  { row: THINGS_ROW, column: Thing.ExplosionSmall, clear: [[7, 4]] },
  ...[0, 1].flatMap((row) => {
    const sideways: [number, number][][] = [
      [[2, 3], [1, 7], [2, 10]],
      [[2, 3], [1, 5], [1, 8], [2, 10]],
    ];
    const mirror = (points: [number, number][]) => points.map(([x, y]): [number, number] => [SPRITE - 1 - x, y]);
    return [
      ...sideways.map((clear, f) => ({ row, column: Pose.Left + f, clear })),
      ...sideways.map((clear, f) => ({ row, column: Pose.Right + f, clear: mirror(clear) })),
      ...[1, 2].map((x, f) => ({ row, column: Pose.Up + f, keep: [...pupil(x, 2), ...pupil(x + 9, 2)] })),
      ...[1, 2].map((x, f) => ({ row, column: Pose.Down + f, keep: [...pupil(x, 10), ...pupil(x + 9, 10)] })),
    ];
  }),
  ...[0, 1].flatMap((player) =>
    Array.from({ length: ESCAPE_STEPS }, (_, step) => ({
      row: ESCAPE_ROW + player,
      column: step,
      clear: (step === 0 ? [[5, 14], [10, 14]] : [[7, 1]]) as [number, number][],
    })),
  ),
];

/**
 * Makes the background of each picture in a sprite sheet transparent: the black pixels joined to
 * the picture's edge, side by side rather than at corners, except as `fixes` say.
 */
export function clearBackground(sheet: Image, fixes: BackgroundFix[] = []): Image {
  const pixels = sheet.pixels.slice();
  for (let row = 0; row < sheet.height / SPRITE; row++) {
    for (let column = 0; column < SHEET_COLUMNS; column++) {
      const [x0, y0] = spriteAt(row, column);
      const at = (x: number, y: number) => (y0 + y) * sheet.width + x0 + x;
      const fix = fixes.find((f) => f.row === row && f.column === column);
      const kept = new Set((fix?.keep ?? []).map(([x, y]) => at(x, y)));
      const stack: [number, number][] = [...(fix?.clear ?? [])];
      for (let i = 0; i < SPRITE; i++) stack.push([i, 0], [i, SPRITE - 1], [0, i], [SPRITE - 1, i]);
      while (stack.length > 0) {
        const [x, y] = stack.pop()!;
        if (x < 0 || x >= SPRITE || y < 0 || y >= SPRITE || pixels[at(x, y)] !== BLACK || kept.has(at(x, y))) continue;
        pixels[at(x, y)] = TRANSPARENT;
        stack.push([x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]);
      }
    }
  }
  return { ...sheet, pixels };
}
