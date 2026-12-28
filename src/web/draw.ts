import { BlotState, CELL, Dir, EXPLOSION_SMALL_FRAMES, H, Simulation, Tile, W } from "../engine";
import type { Framebuffer } from "./framebuffer";
import { BLACK } from "./image";
import { ESCAPE_ROW, Pose, SPRITE, spriteAt, Thing, THINGS_ROW } from "./sheet";
import type { Theme } from "./theme";

const WALK: Record<Dir, number> = { [Dir.Left]: Pose.Left, [Dir.Right]: Pose.Right, [Dir.Up]: Pose.Up, [Dir.Down]: Pose.Down };

/** The picture for each element a cell can show; anything else is drawn as empty. */
const CELL_THINGS: Partial<Record<number, number>> = {
  [Tile.Bomb]: Thing.Bomb,
  [Tile.Boulder]: Thing.Boulder,
  [Tile.Brick]: Thing.Brick,
  [Tile.Metal]: Thing.Metal,
  [Tile.Earth]: Thing.Earth,
};

export function drawSprite(fb: Framebuffer, theme: Theme, row: number, column: number, x: number, y: number): void {
  const [sx, sy] = spriteAt(row, column);
  fb.blit(theme.sprites, sx, sy, SPRITE, SPRITE, x, y);
}

/** Draws the board: cells, escaping blots, moving objects, standing blots, then any explosions. */
export function drawBoard(fb: Framebuffer, theme: Theme, sim: Simulation, rows = H): void {
  const picture = sim.picture;
  const thing = (column: number, x: number, y: number) => drawSprite(fb, theme, THINGS_ROW, column, x, y);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < W; x++) {
      const c = x + y * W;
      const v = sim.visual[c];
      const column = CELL_THINGS[v];
      if (column === undefined) fb.fill(x * SPRITE, y * SPRITE, SPRITE, SPRITE, BLACK);
      else thing(column + (v === Tile.Bomb ? picture : 0), x * SPRITE, y * SPRITE);
      const g = sim.grid[c];
      if (g === Tile.BlueEscaping || g === Tile.RedEscaping) {
        const p = g === Tile.BlueEscaping ? 0 : 1;
        drawSprite(fb, theme, ESCAPE_ROW + p, sim.escapeStep(p), x * SPRITE, y * SPRITE);
      }
    }
  }

  for (let i = sim.movers.length - 1; i >= 0; i--) {
    const m = sim.movers[i];
    if (!m) continue;
    const x = (m.x * SPRITE) / CELL;
    const y = (m.y * SPRITE) / CELL;
    if (m.player >= 0) drawSprite(fb, theme, m.player, (m.walking ? WALK[m.dir] : Pose.Idle) + picture, x, y);
    else if (m.tile === Tile.Bomb) thing(Thing.Bomb + picture, x, y);
    else thing(Thing.Boulder, x, y);
  }

  sim.blots.forEach((blot, p) => {
    if (blot.state !== BlotState.Playing || blot.x < 0 || sim.movers[p]) return;
    drawSprite(fb, theme, p, Pose.Idle + picture, blot.x * SPRITE, blot.y * SPRITE);
  });

  if (sim.freeze > 0) {
    const t = sim.freezeElapsed;
    for (const e of sim.explosions) {
      if (t < e.start || t >= e.end) continue;
      thing(t < e.start + EXPLOSION_SMALL_FRAMES ? Thing.ExplosionSmall : Thing.ExplosionLarge, e.x * SPRITE, e.y * SPRITE);
    }
  }
}
