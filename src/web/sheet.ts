/**
 * The layout of a theme's sprite sheet: pictures of `SPRITE` × `SPRITE` pixels, in a grid
 * `SHEET_COLUMNS` across and `SHEET_ROWS` down.
 *
 * - Rows 0 and 1: Blue's and Red's blot, `ANIMATION_PICTURES` pictures for each pose in `Pose`.
 * - Rows 2 and 3: Blue's and Red's escape, one picture for each step.
 * - Row 4: the other things in `Thing`.
 */
import { ANIMATION_PICTURES as P } from "../engine/rules.ts";

export const SPRITE = 16;
export const SHEET_COLUMNS = 16;
export const SHEET_ROWS = 5;

/** The first of each pose's pictures, in a blot's row. Walking poses follow the engine's directions. */
export const Pose = { Idle: 0, Left: P, Right: 2 * P, Up: 3 * P, Down: 4 * P } as const;

export const ESCAPE_ROW = 2;
export const THINGS_ROW = 4;

/** The columns of the things in row 4. The bomb has `ANIMATION_PICTURES` pictures. */
export const Thing = {
  Bomb: 0,
  Boulder: P,
  Brick: P + 1,
  Metal: P + 2,
  Earth: P + 3,
  ExplosionSmall: P + 4,
  ExplosionLarge: P + 5,
} as const;

/** The pixel position of a picture in the sheet. */
export function spriteAt(row: number, column: number): [number, number] {
  return [column * SPRITE, row * SPRITE];
}
