import { BlotState, CELL, Dir, EXPLOSION_SMALL_FRAMES, H, type Mover, Simulation, Tile, tileChar, W } from "../engine";
import type { Framebuffer } from "./framebuffer";
import { BLACK, type Image, isTransparent, newImage } from "./image";
import { ESCAPE_ROW, Extra, EXTRA_ROW, FONT_COLUMNS, GLYPH_H, GLYPH_W, GLYPHS, Pose, SPRITE, spriteAt, Thing, THINGS_ROW } from "./sheet";
import type { Theme } from "./theme";

const WALK: Record<Dir, number> = { [Dir.Left]: Pose.Left, [Dir.Right]: Pose.Right, [Dir.Up]: Pose.Up, [Dir.Down]: Pose.Down };

/**
 * The pictures of an element: where the first is in the sheet, whether it is animated, and the
 * picture it alternates with its first while it falls, if it has one.
 */
interface Look {
  row: number;
  column: number;
  animated?: boolean;
  falling?: number;
}

/** The pictures for each element a cell can show; anything else is drawn as empty. */
const LOOKS: Partial<Record<number, Look>> = {
  [Tile.Bomb]: { row: THINGS_ROW, column: Thing.Bomb, animated: true },
  [Tile.Boulder]: { row: THINGS_ROW, column: Thing.Boulder },
  [Tile.Brick]: { row: THINGS_ROW, column: Thing.Brick },
  [Tile.Metal]: { row: THINGS_ROW, column: Thing.Metal },
  [Tile.Earth]: { row: THINGS_ROW, column: Thing.Earth },
  [Tile.SteelBall]: { row: EXTRA_ROW, column: Extra.SteelBall },
  [Tile.RoundEmp]: { row: EXTRA_ROW, column: Extra.RoundEmp, animated: true },
  [Tile.SquareEmp]: { row: EXTRA_ROW, column: Extra.SquareEmp, animated: true },
  [Tile.Clay]: { row: EXTRA_ROW, column: Extra.Clay },
  [Tile.Sand]: { row: EXTRA_ROW, column: Extra.Sand, falling: Extra.SandFalling },
  [Tile.Gunpowder]: { row: EXTRA_ROW, column: Extra.Gunpowder, animated: true, falling: Extra.GunpowderFalling },
  [Tile.Dynamite]: { row: EXTRA_ROW, column: Extra.Dynamite, animated: true },
};

/**
 * Draws an element over what is already there, if the tile is one, as it looks in the given
 * picture of its animation. An element whose row the theme's sheet leaves out is drawn as its map
 * character.
 */
function drawElement(fb: Framebuffer, theme: Theme, tile: number, picture: number, falling: boolean, x: number, y: number): void {
  const look = LOOKS[tile];
  if (!look) return;
  if ((look.row + 1) * SPRITE > theme.sprites.height) {
    drawText(fb, theme, tileChar(tile), x + (SPRITE - GLYPH_W) / 2, y);
    return;
  }
  let column = look.column;
  if (falling && look.falling !== undefined) column = picture ? look.falling : look.column;
  else if (look.animated) column += picture;
  drawOver(fb, theme, look.row, column, x, y);
}

/** The screen: the board, with a row for the status bar below. */
export const SCREEN_W = W * SPRITE;
export const SCREEN_H = (H + 1) * SPRITE;

/** Draws a picture on black. */
export function drawSprite(fb: Framebuffer, theme: Theme, row: number, column: number, x: number, y: number): void {
  fb.fill(x, y, SPRITE, SPRITE, BLACK);
  drawOver(fb, theme, row, column, x, y);
}

/** Draws a picture over what is already there, which shows through its transparent pixels. */
function drawOver(fb: Framebuffer, theme: Theme, row: number, column: number, x: number, y: number): void {
  const [sx, sy] = spriteAt(row, column);
  fb.blit(theme.sprites, sx, sy, SPRITE, SPRITE, x, y, !opaque(theme.sprites, sx, sy));
}

const opaques = new WeakMap<Image, Map<number, boolean>>();

/** Whether a picture has no transparent pixels, so can be copied a row at a time. */
function opaque(sprites: Image, sx: number, sy: number): boolean {
  let pictures = opaques.get(sprites);
  if (!pictures) opaques.set(sprites, (pictures = new Map()));
  const key = sy * sprites.width + sx;
  let result = pictures.get(key);
  if (result === undefined) {
    result = true;
    for (let row = 0; row < SPRITE && result; row++) {
      for (let col = 0; col < SPRITE; col++) {
        if (isTransparent(sprites.pixels[key + row * sprites.width + col])) {
          result = false;
          break;
        }
      }
    }
    pictures.set(key, result);
  }
  return result;
}

const backgrounds = new WeakMap<Image, Image>();

/** The board's background across a whole framebuffer: the empty picture, repeated in line with the cells, on black. */
function background(fb: Framebuffer, theme: Theme): Image {
  const cached = backgrounds.get(theme.sprites);
  if (cached && cached.width === fb.width && cached.height === fb.height) return cached;
  const image = newImage(fb.width, fb.height);
  const [sx, sy] = spriteAt(THINGS_ROW, Thing.Empty);
  const { sprites } = theme;
  for (let py = 0; py < image.height; py++) {
    for (let px = 0; px < image.width; px++) {
      const pixel = sprites.pixels[(sy + (py % SPRITE)) * sprites.width + sx + (px % SPRITE)];
      if (!isTransparent(pixel)) image.pixels[py * image.width + px] = pixel;
    }
  }
  backgrounds.set(theme.sprites, image);
  return image;
}

/** Draws the board's background over a block of the board. */
function drawBackground(fb: Framebuffer, theme: Theme, x: number, y: number, w: number, h: number): void {
  fb.blit(background(fb, theme), x, y, w, h, x, y);
}

/** Draws text in the theme's font, over whatever is already there. Characters the font lacks show as "?". */
export function drawText(fb: Framebuffer, theme: Theme, text: string, x: number, y: number): void {
  for (let i = 0; i < text.length; i++) {
    let g = text.charCodeAt(i) - 32;
    if (g < 0 || g >= GLYPHS) g = "?".charCodeAt(0) - 32;
    fb.blit(theme.font, (g % FONT_COLUMNS) * GLYPH_W, Math.floor(g / FONT_COLUMNS) * GLYPH_H, GLYPH_W, GLYPH_H, x + i * GLYPH_W, y, true);
  }
}

/** Draws text centred across the screen. */
export function drawCentred(fb: Framebuffer, theme: Theme, text: string, y: number): void {
  drawText(fb, theme, text, (SCREEN_W - text.length * GLYPH_W) >> 1, y);
}

/** Draws the panel across the screen, as the background for a line of text. */
export function drawPanelRow(fb: Framebuffer, theme: Theme, y: number): void {
  for (let x = 0; x < SCREEN_W; x += SPRITE) drawSprite(fb, theme, THINGS_ROW, Thing.Panel, x, y);
}

export function pad(n: number, digits: number): string {
  return String(n).padStart(digits, "0");
}

/** The status bar below the board: the time left, the level's name and the score. */
export function drawStatusBar(fb: Framebuffer, theme: Theme, sim: Simulation, name: string, score: number): void {
  const y = H * SPRITE;
  drawPanelRow(fb, theme, y);
  drawText(fb, theme, pad(Math.max(0, sim.time), 3), 0, y);
  drawText(fb, theme, name, (SCREEN_W - SPRITE - name.length * GLYPH_W) >> 1, y);
  const s = pad(score, 6);
  drawText(fb, theme, s, SCREEN_W - s.length * GLYPH_W, y);
}

/** Draws a level as it starts, with each blot standing where it starts, as the editor shows it. */
export function drawLevel(fb: Framebuffer, theme: Theme, grid: Uint8Array): void {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) drawLevelTile(fb, theme, grid[x + y * W], x * SPRITE, y * SPRITE);
  }
}

/** Draws one of the tiles a level is made of. */
export function drawLevelTile(fb: Framebuffer, theme: Theme, tile: number, x: number, y: number): void {
  drawBackground(fb, theme, x, y, SPRITE, SPRITE);
  if (tile === Tile.BlueStart || tile === Tile.RedStart) drawOver(fb, theme, tile === Tile.BlueStart ? 0 : 1, Pose.Idle, x, y);
  else drawElement(fb, theme, tile, 0, false, x, y);
}

/**
 * Draws the board, in layers: the background, cells and escaping blots, then what a chain of
 * explosions has not yet reached and moving objects, each clearing its square back to the
 * background as it goes, then standing blots, then any explosions.
 */
export function drawBoard(fb: Framebuffer, theme: Theme, sim: Simulation, rows = H): void {
  const picture = sim.picture;

  drawBackground(fb, theme, 0, 0, SCREEN_W, rows * SPRITE);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < W; x++) {
      const c = x + y * W;
      drawElement(fb, theme, sim.visual[c], picture, false, x * SPRITE, y * SPRITE);
      const g = sim.grid[c];
      if (g === Tile.BlueEscaping || g === Tile.RedEscaping) {
        const p = g === Tile.BlueEscaping ? 0 : 1;
        drawOver(fb, theme, ESCAPE_ROW + p, sim.escapeStep(p), x * SPRITE, y * SPRITE);
      }
    }
  }

  const t = sim.freezeElapsed;
  const remains = sim.freeze > 0 ? sim.remains.filter((r) => t < r.until) : [];
  for (const m of [...remains, ...sim.movers.filter(Boolean).reverse()] as Mover[]) {
    const x = (m.x * SPRITE) / CELL;
    const y = (m.y * SPRITE) / CELL;
    drawBackground(fb, theme, x, y, SPRITE, SPRITE);
    if (m.player >= 0) drawOver(fb, theme, m.player, (m.walking ? WALK[m.dir] : Pose.Idle) + picture, x, y);
    else drawElement(fb, theme, m.tile, picture, m.dir === Dir.Down, x, y);
  }

  sim.blots.forEach((blot, p) => {
    if (blot.state !== BlotState.Playing || blot.x < 0 || sim.movers[p]) return;
    drawOver(fb, theme, p, Pose.Idle + picture, blot.x * SPRITE, blot.y * SPRITE);
  });

  if (sim.freeze > 0) {
    for (const e of sim.explosions) {
      if (t < e.start || t >= e.end) continue;
      drawOver(fb, theme, THINGS_ROW, t < e.start + EXPLOSION_SMALL_FRAMES ? Thing.ExplosionSmall : Thing.ExplosionLarge, e.x * SPRITE, e.y * SPRITE);
    }
  }
}
