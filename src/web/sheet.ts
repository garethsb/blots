/**
 * The layout of a theme's sprite sheet: pictures of `SPRITE` × `SPRITE` pixels, in a grid
 * `SHEET_COLUMNS` across and `SHEET_ROWS` down. Pictures are drawn over the board's background,
 * and their transparent pixels let it, or whatever else is beneath, show through.
 *
 * - Rows 0 and 1: Blue's and Red's blot, `ANIMATION_PICTURES` pictures for each pose in `Pose`.
 * - Rows 2 and 3: Blue's and Red's escape, one picture for each step.
 * - Row 4: the other things in `Thing`.
 * - Row 5: the extra elements in `Extra`, which the original game does not have.
 */
import { ANIMATION_PICTURES as P } from "../engine/rules.ts";

export const SPRITE = 16;
export const SHEET_COLUMNS = 16;
export const SHEET_ROWS = 6;
/** The rows of the original game's pictures. A sheet can stop after them, leaving out the extra elements. */
export const ORIGINAL_SHEET_ROWS = 5;

/** The first of each pose's pictures, in a blot's row. Walking poses follow the engine's directions. */
export const Pose = { Idle: 0, Left: P, Right: 2 * P, Up: 3 * P, Down: 4 * P } as const;

export const ESCAPE_ROW = 2;
export const THINGS_ROW = 4;

/**
 * The columns of the things in row 4. The bomb has `ANIMATION_PICTURES` pictures. The panel is
 * the background for text, repeated across the screen; each of its rows should be one colour,
 * so that text can scroll across it. Empty is the board's background, repeated under everything
 * on it, in line with the cells, on black.
 */
export const Thing = {
  Bomb: 0,
  Boulder: P,
  Brick: P + 1,
  Metal: P + 2,
  Earth: P + 3,
  ExplosionSmall: P + 4,
  ExplosionLarge: P + 5,
  Panel: P + 6,
  Empty: P + 7,
} as const;

export const EXTRA_ROW = 5;

/**
 * The columns of the extra elements in row 5. The EMPs, gunpowder and dynamite have
 * `ANIMATION_PICTURES` pictures. Sand and gunpowder have another picture for falling.
 */
export const Extra = {
  SteelBall: 0,
  RoundEmp: 1,
  SquareEmp: 1 + P,
  Clay: 1 + 2 * P,
  Sand: 2 + 2 * P,
  SandFalling: 3 + 2 * P,
  Gunpowder: 4 + 2 * P,
  GunpowderFalling: 4 + 3 * P,
  Dynamite: 5 + 3 * P,
} as const;

/** The pixel position of a picture in the sheet. */
export function spriteAt(row: number, column: number): [number, number] {
  return [column * SPRITE, row * SPRITE];
}

/**
 * The layout of a theme's font: `GLYPHS` characters from space (32), each `GLYPH_W` × `GLYPH_H`
 * pixels, `FONT_COLUMNS` to a row. The background is transparent, to show the panel behind.
 */
export const GLYPH_W = 8;
export const GLYPH_H = 16;
export const GLYPHS = 96;
export const FONT_COLUMNS = 16;
