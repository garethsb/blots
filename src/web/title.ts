import { CELL, Dir, H, NO_INPUT, Simulation, Tile, W } from "../engine";
import { drawBoard, drawSprite, SCREEN_W } from "./draw";
import type { Framebuffer } from "./framebuffer";
import { type Image, isTransparent, newImage } from "./image";
import { FONT_COLUMNS, GLYPH_H, GLYPH_W, GLYPHS, SPRITE, spriteAt, Thing, THINGS_ROW } from "./sheet";
import type { Theme } from "./theme";

/** Where the boulders (the first 55) and bombs (the last 9) fall to, in cells. The boulders spell out BLOTS. */
const DROPS: ReadonlyArray<readonly [number, number]> = [
  [0, 9], [0, 8], [0, 7], [0, 6], [0, 5], [0, 4], [0, 3], [1, 9], [1, 6], [1, 3], [2, 8], [2, 7], [2, 5], [2, 4],
  [4, 9], [4, 8], [4, 7], [4, 6], [4, 5], [4, 4], [4, 3], [5, 9], [6, 9],
  [8, 8], [8, 7], [8, 6], [8, 5], [8, 4], [9, 9], [9, 3], [10, 9], [10, 3], [11, 8], [11, 7], [11, 6], [11, 5], [11, 4],
  [13, 3], [14, 9], [14, 8], [14, 7], [14, 6], [14, 5], [14, 4], [14, 3], [15, 3],
  [17, 8], [17, 5], [17, 4], [18, 9], [18, 6], [18, 3], [19, 8], [19, 7], [19, 4],
  [1, 8], [3, 8], [5, 8], [7, 8], [9, 8], [10, 8], [12, 8], [15, 8], [18, 8],
];
const BOULDER_COUNT = 55;

/** The rows the blots walk round, below the metal shelf, in positions. */
const TOP = 11 * CELL;
const BOTTOM = 12 * CELL;
const RIGHT = (W - 1) * CELL;

type Leg = readonly [fx: number, fy: number, tx: number, ty: number, dir: Dir];

/** The blots' circuit round the two rows below the shelf: Blue's and Red's moves for each leg, in opposite directions. */
const LAPS: ReadonlyArray<readonly [Leg, Leg]> = [
  [[0, TOP, RIGHT, TOP, Dir.Right], [RIGHT, BOTTOM, 0, BOTTOM, Dir.Left]],
  [[RIGHT, TOP, RIGHT, BOTTOM, Dir.Down], [0, BOTTOM, 0, TOP, Dir.Up]],
  [[RIGHT, BOTTOM, 0, BOTTOM, Dir.Left], [0, TOP, RIGHT, TOP, Dir.Right]],
  [[0, BOTTOM, 0, TOP, Dir.Up], [RIGHT, TOP, RIGHT, BOTTOM, Dir.Down]],
];

/** The board rows drawn above the scroll text; below are a row of bricks, the scroll text and more bricks. */
const BOARD_ROWS = 13;
const SCROLL_Y = 14 * SPRITE;

/** Pixels the scroll text moves each frame: half a character. */
const SCROLL_STEP = GLYPH_W / 2;

/**
 * The title screen: boulders and bombs drop to spell BLOTS, using the real engine, so the bombs
 * explode; the blots walk round below; and the scroll text runs along the bottom.
 */
export class Title {
  private readonly sim: Simulation;
  /** The scroll text's strip of the screen, on the panel. */
  private readonly band: Image;
  private readonly panel: Uint32Array;
  private dropped = 0;
  private lap = -1;
  private scrollIndex = 0;
  private scrollHalf = 0;

  constructor(
    private readonly theme: Theme,
    private readonly scrolltext: string,
  ) {
    const grid = new Uint8Array(W * H).fill(Tile.Earth);
    grid.fill(Tile.Metal, 10 * W, 11 * W);
    this.sim = new Simulation({ grid, timeLimit: 0 }, { blots: false });

    const [px, py] = spriteAt(THINGS_ROW, Thing.Panel);
    this.panel = Uint32Array.from({ length: SPRITE }, (_, y) => theme.sprites.pixels[(py + y) * theme.sprites.width + px]);
    this.band = newImage(SCREEN_W, SPRITE);
    for (let y = 0; y < SPRITE; y++) this.band.pixels.fill(this.panel[y], y * SCREEN_W, (y + 1) * SCREEN_W);
  }

  tick(): void {
    if (!this.sim.step(NO_INPUT, NO_INPUT, { timer: false })) return;
    this.scroll();

    const sim = this.sim;
    if (!sim.movers[2] && this.dropped < BOULDER_COUNT) this.drop(Tile.Boulder);
    if (!sim.movers[2]) this.drop(Tile.Bomb);
    if (this.dropped === DROPS.length) this.dropped = 0;

    if (!sim.movers[0]) {
      this.lap = (this.lap + 1) % LAPS.length;
      LAPS[this.lap].forEach(([fx, fy, tx, ty, dir], player) => sim.launch({ player }, fx, fy, tx, ty, dir));
    }

    // Nothing here reserves cells, but everything that moves wipes out the earth it leaves behind,
    // while the earth ahead stays until it is covered.
    for (const m of sim.movers) {
      if (!m) continue;
      const ahead = m.dir === Dir.Left || m.dir === Dir.Up ? 0 : CELL - 1;
      const behind = CELL - 1 - ahead;
      sim.visual[((m.x + behind) >> 4) + ((m.y + behind) >> 4) * W] = Tile.Empty;
    }
  }

  draw(fb: Framebuffer): void {
    drawBoard(fb, this.theme, this.sim, BOARD_ROWS);
    for (let x = 0; x < SCREEN_W; x += SPRITE) {
      drawSprite(fb, this.theme, THINGS_ROW, Thing.Brick, x, SCROLL_Y - SPRITE);
      drawSprite(fb, this.theme, THINGS_ROW, Thing.Brick, x, SCROLL_Y + SPRITE);
    }
    fb.blit(this.band, 0, 0, SCREEN_W, SPRITE, 0, SCROLL_Y);
  }

  private drop(tile: number): void {
    const [x, y] = DROPS[this.dropped++];
    this.sim.launch({ tile }, x * CELL, 0, x * CELL, y * CELL, Dir.Down);
    const below = x + (y + 1) * W;
    if (tile === Tile.Boulder && this.sim.grid[below] === Tile.Empty) {
      this.sim.grid[below] = Tile.Earth;
      this.sim.visual[below] = Tile.Earth;
    }
  }

  /** Scrolls the text left by half a character, drawing the next half character at the right. */
  private scroll(): void {
    const { band, panel, theme } = this;
    band.pixels.copyWithin(0, SCROLL_STEP);
    let g = this.scrolltext.charCodeAt(this.scrollIndex) - 32;
    if (!(g >= 0 && g < GLYPHS)) g = 0;
    const gx = (g % FONT_COLUMNS) * GLYPH_W + this.scrollHalf * SCROLL_STEP;
    const gy = Math.floor(g / FONT_COLUMNS) * GLYPH_H;
    for (let y = 0; y < SPRITE; y++) {
      for (let k = 0; k < SCROLL_STEP; k++) {
        const pixel = y < GLYPH_H ? theme.font.pixels[(gy + y) * theme.font.width + gx + k] : panel[y];
        band.pixels[y * SCREEN_W + SCREEN_W - SCROLL_STEP + k] = isTransparent(pixel) ? panel[y] : pixel;
      }
    }
    this.scrollIndex += this.scrollHalf;
    if (this.scrollIndex >= this.scrolltext.length) this.scrollIndex = 0;
    this.scrollHalf = 1 - this.scrollHalf;
  }
}
