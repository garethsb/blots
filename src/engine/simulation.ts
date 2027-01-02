import {
  ANIMATION_CYCLE,
  ANIMATION_FRAMES,
  ANIMATION_PICTURES,
  CELL,
  ESCAPE_STEP_FRAMES,
  EXPLOSION_END_FRAMES,
  EXPLOSION_FRAMES,
  FRAMES_PER_SECOND,
  H,
  MAX_MOVERS,
  MOVE_SPEED,
  W,
} from "./rules.ts";
import { diggable, explodable, explodesOnImpact, explosive, falls, isVacating, occupiedBy, pushable, Tile, vacatingBy } from "./tiles.ts";

export const Dir = { Left: 0, Right: 1, Up: 2, Down: 3 } as const;
export type Dir = (typeof Dir)[keyof typeof Dir];

export const BlotState = { Playing: 0, Dead: 1, Escaped: 2, TimedOut: 3 } as const;
export type BlotState = (typeof BlotState)[keyof typeof BlotState];

/** An object moving between cells, in positions (`CELL` to a cell). */
export interface Mover {
  /** What the object becomes when it stops: an element that falls, or `Occupied` for a blot. */
  tile: number;
  /** 0 for Blue, 1 for Red, or -1 if this is not a blot. */
  player: number;
  /** Whether a blot is walking, rather than being carried down by a boulder. */
  walking: boolean;
  x: number;
  y: number;
  tx: number;
  ty: number;
  dir: Dir;
}

export interface Blot {
  /** Cell position, or -1 once the blot has gone. While moving, this is the destination cell. */
  x: number;
  y: number;
  state: BlotState;
  escapeStart: number;
}

export interface PlayerInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  suicide: boolean;
}

export const NO_INPUT: PlayerInput = { left: false, right: false, up: false, down: false, suicide: false };

/** An explosion, timed in frames from the start of the freeze it belongs to. */
export interface Explosion {
  x: number;
  y: number;
  start: number;
  end: number;
}

/**
 * Something a chain of explosions removes from the board, drawn as a moving object would be until
 * `until` frames into the freeze, when the chain reaches it: a cell's element, a blot or an object.
 */
export interface Remains extends Mover {
  until: number;
}

/** The state of a game at the start of a frame, from `Simulation.save`. */
export interface SimState {
  grid: Uint8Array;
  visual: Uint8Array;
  movers: (Mover | null)[];
  blots: [Blot, Blot];
  frame: number;
  time: number;
  freeze: number;
  freezeElapsed: number;
  explosions: Explosion[];
  remains: Remains[];
  secondCounter: number;
  clock: number;
}

export interface LevelStart {
  grid: Uint8Array;
  timeLimit: number;
}

/** The order in which an explosion visits its neighbours: column by column. */
const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1], [0, 1],
  [1, -1], [1, 0], [1, 1],
];

const BOTTOM = H - 1;

/**
 * The game, one frame at a time. Each call to `step` runs the same phases in the same order:
 * moving objects, gravity, then player input (Blue before Red), then the timer.
 */
export class Simulation {
  readonly grid: Uint8Array;
  /** What each cell looks like, which can lag behind `grid` while objects are moving. */
  readonly visual: Uint8Array;
  readonly movers: (Mover | null)[] = new Array<Mover | null>(MAX_MOVERS).fill(null);
  readonly blots: [Blot, Blot];
  /** Animation counter, counting round `ANIMATION_CYCLE`. */
  frame = 0;
  /** Seconds remaining. */
  time: number;
  /** Frames remaining in the current explosion freeze. */
  freeze = 0;
  freezeElapsed = 0;
  explosions: Explosion[] = [];
  /** What the current freeze's explosions have removed but not yet reached, as the original game draws them one at a time. */
  remains: Remains[] = [];

  private secondCounter = 1;
  private clock = 0;
  /** The cells of EMPs set off this frame, since each goes off at most once in a chain of explosions. */
  private readonly empsFired = new Set<number>();
  /** The blots and objects this frame's explosions have reached, each noted in `remains` once. */
  private readonly caught = new Set<Blot | Mover>();

  /** With `blots: false`, the blots' start cells are left as they are and neither blot plays. */
  constructor(level: LevelStart, options: { blots?: boolean } = {}) {
    if (level.grid.length !== W * H) throw new Error(`Expected a ${W} × ${H} grid`);
    this.grid = Uint8Array.from(level.grid);
    this.blots = [newBlot(), newBlot()];
    for (let i = 0; i < W && options.blots !== false; i++) {
      for (let j = 0; j < H; j++) {
        const v = this.grid[i + j * W];
        if (v === Tile.BlueStart || v === Tile.RedStart) {
          const blot = this.blots[v === Tile.BlueStart ? 0 : 1];
          blot.x = i;
          blot.y = j;
          this.grid[i + j * W] = Tile.Occupied;
        }
      }
    }
    for (const blot of this.blots) {
      if (blot.x < 0) blot.state = BlotState.Escaped;
    }
    this.visual = this.grid.map((v) => (v === Tile.Occupied ? Tile.Empty : v));
    this.time = level.timeLimit + 1;
  }

  /** True once both blots have left the board, by escaping, dying or running out of time. */
  get finished(): boolean {
    return this.blots[0].x < 0 && this.blots[1].x < 0;
  }

  get succeeded(): boolean {
    return this.blots.every((b) => b.state === BlotState.Escaped);
  }

  /** Which picture of an animation, such as a blot's walk or a bomb's fuse, to show. Like the original, it starts on the second. */
  get picture(): number {
    return (Math.floor(this.frame / ANIMATION_FRAMES) + 1) % ANIMATION_PICTURES;
  }

  /** How far through its escape animation a blot is, from 0 to `ESCAPE_STEPS - 1`. */
  escapeStep(player: number): number {
    return Math.floor(this.escapeElapsed(player) / ESCAPE_STEP_FRAMES);
  }

  /** Frames since a blot's escape animation started, counting round `ANIMATION_CYCLE`. */
  private escapeElapsed(player: number): number {
    return (this.frame - this.blots[player].escapeStart + ANIMATION_CYCLE) % ANIMATION_CYCLE;
  }

  /** A copy of everything that affects later frames, for `restore`. */
  save(): SimState {
    return {
      grid: this.grid.slice(),
      visual: this.visual.slice(),
      movers: this.movers.map((m) => m && { ...m }),
      blots: [{ ...this.blots[0] }, { ...this.blots[1] }],
      frame: this.frame,
      time: this.time,
      freeze: this.freeze,
      freezeElapsed: this.freezeElapsed,
      explosions: this.explosions.map((e) => ({ ...e })),
      remains: this.remains.map((r) => ({ ...r })),
      secondCounter: this.secondCounter,
      clock: this.clock,
    };
  }

  restore(s: SimState): void {
    this.grid.set(s.grid);
    this.visual.set(s.visual);
    s.movers.forEach((m, i) => (this.movers[i] = m && { ...m }));
    s.blots.forEach((b, i) => Object.assign(this.blots[i], b));
    this.frame = s.frame;
    this.time = s.time;
    this.freeze = s.freeze;
    this.freezeElapsed = s.freezeElapsed;
    this.explosions = s.explosions.map((e) => ({ ...e }));
    this.remains = s.remains.map((r) => ({ ...r }));
    this.secondCounter = s.secondCounter;
    this.clock = s.clock;
  }

  /**
   * Advances one frame. Returns false if the frame was spent frozen by an explosion.
   * With `timer: false`, the time limit does not count down.
   */
  step(blue: PlayerInput, red: PlayerInput, options: { timer?: boolean } = {}): boolean {
    if (this.freeze > 0) {
      this.freeze--;
      this.freezeElapsed++;
      return false;
    }
    this.clock = 0;
    this.explosions = [];
    this.remains = [];
    this.empsFired.clear();
    this.caught.clear();

    this.updateMovers();
    this.applyGravity();
    this.readPlayers(blue, red);
    if (options.timer !== false) this.tickTimer();

    if (this.clock > 0) {
      this.freeze = this.clock;
      this.freezeElapsed = 0;
    }
    return true;
  }

  /**
   * Starts a bomb, boulder or blot moving without reserving any cells, as the title screen
   * does. Returns false if there is no free slot: a blot's slot is free once its last move ends.
   */
  launch(what: { tile: number } | { player: number }, fx: number, fy: number, tx: number, ty: number, dir: Dir): boolean {
    const mover = "player" in what ? blotMover(what.player, true) : object(what.tile);
    const slot = mover.player >= 0 ? (this.movers[mover.player] ? -1 : mover.player) : this.freeSlot();
    if (slot < 0) return false;
    this.movers[slot] = { ...mover, x: fx, y: fy, tx, ty, dir };
    return true;
  }

  private updateMovers(): void {
    for (let i = MAX_MOVERS - 1; i >= 0; i--) {
      const m = this.movers[i];
      if (!m) continue;
      const occupied = occupiedBy(m.tile);
      const vacating = vacatingBy(m.tile);
      switch (m.dir) {
        case Dir.Left:
          if (m.x % CELL === 0) this.set(cellAt(m.x, m.y) - 1, occupied);
          m.x -= MOVE_SPEED;
          if (m.x % CELL === 0) {
            const c = cellAt(m.x, m.y);
            this.set(c, occupied);
            this.vacate(c + 1);
          }
          break;
        case Dir.Right:
          if (m.x % CELL === 0) this.set(cellAt(m.x, m.y) + 1, occupied);
          m.x += MOVE_SPEED;
          if (m.x % CELL === 0) {
            const c = cellAt(m.x, m.y);
            this.set(c, occupied);
            this.vacate(c - 1);
          }
          break;
        case Dir.Up:
          if (m.y % CELL === 0) this.set(cellAt(m.x, m.y) - W, vacating);
          m.y -= MOVE_SPEED;
          if (m.y % CELL === 0) {
            const c = cellAt(m.x, m.y);
            this.set(c, occupied);
            this.vacate(c + W);
          }
          break;
        case Dir.Down:
          if (m.y % CELL === 0) this.set(cellAt(m.x, m.y) + W, occupied);
          m.y += MOVE_SPEED;
          if (m.y % CELL === 0) {
            const c = cellAt(m.x, m.y);
            this.vacate(c - W);
            this.set(c, vacating);
          }
          break;
      }
    }

    this.frame = (this.frame + 1) % ANIMATION_CYCLE;

    for (let i = MAX_MOVERS - 1; i >= 0; i--) {
      const m = this.movers[i];
      if (!m) continue;
      const arrived = m.dir === Dir.Left || m.dir === Dir.Right ? m.x === m.tx : m.y === m.ty;
      if (arrived) this.complete(i, m);
    }
  }

  private complete(slot: number, m: Mover): void {
    const cx = Math.floor(m.x / CELL);
    const cy = Math.floor(m.y / CELL);
    const c = cx + cy * W;
    this.grid[c] = m.tile;
    this.visual[c] = m.tile === Tile.Occupied ? Tile.Empty : m.tile;
    this.movers[slot] = null;
    if (m.dir !== Dir.Down) return;

    if (explodesOnImpact(m.tile)) {
      if (cy >= BOTTOM) {
        this.explode(cx, cy);
      } else {
        const below = this.grid[c + W];
        if (below !== Tile.Empty && !isVacating(below)) this.explode(cx, cy);
      }
    } else if (falls(m.tile)) {
      this.landed(cx, cy, m.tile);
    }
  }

  /** Something that falls, and does not go off when it lands, lands as a boulder does. */
  private landed(cx: number, cy: number, tile: number): void {
    if (cy < BOTTOM && explodesOnImpact(this.grid[cx + (cy + 1) * W])) {
      this.explode(cx, cy + 1);
      return;
    }
    for (let p = 0; p < 2; p++) {
      const blot = this.blots[p];
      if (blot.x !== cx) continue;
      if (blot.y === cy) {
        blot.x = -1;
        blot.y = -1;
        continue;
      }
      if (blot.y !== cy + 1 || blot.state !== BlotState.Playing) continue;
      if (blot.y < BOTTOM && this.grid[cx + (blot.y + 1) * W] === Tile.Empty) {
        // It drives the blot down into the empty cell beneath it.
        this.createMover(object(tile), cx * CELL, cy * CELL, cx * CELL, (cy + 1) * CELL, Dir.Down);
        this.createMover(blotMover(p, false), cx * CELL, blot.y * CELL, cx * CELL, (blot.y + 1) * CELL, Dir.Down);
        blot.y++;
      } else {
        blot.state = BlotState.Dead;
        this.createMover(object(tile), cx * CELL, cy * CELL, cx * CELL, (cy + 1) * CELL, Dir.Down);
        return;
      }
    }
  }

  private applyGravity(): void {
    const g = this.grid;
    for (let x = W - 1; x >= 0; x--) {
      for (let y = BOTTOM; y >= 0; y--) {
        const c = x + y * W;
        const v = g[c];
        if (falls(v)) {
          if (y === BOTTOM || g[c + W] !== Tile.Empty) continue;
          this.createMover(object(v), x * CELL, y * CELL, x * CELL, (y + 1) * CELL, Dir.Down);
        } else if (v === Tile.BlueEscaping || v === Tile.RedEscaping) {
          if (this.frame % ESCAPE_STEP_FRAMES !== 0) continue;
          const p = v === Tile.BlueEscaping ? 0 : 1;
          const blot = this.blots[p];
          if (this.escapeElapsed(p) === ANIMATION_CYCLE - ESCAPE_STEP_FRAMES) {
            g[c] = Tile.Empty;
            this.visual[c] = Tile.Empty;
            blot.x = -1;
            blot.y = -1;
          }
        }
      }
    }
  }

  private readPlayers(blue: PlayerInput, red: PlayerInput): void {
    for (let p = 0; p < 2; p++) {
      const input = p === 0 ? blue : red;
      const blot = this.blots[p];
      if (this.movers[p] || blot.state !== BlotState.Playing || blot.x < 0) continue;

      let dx = 0;
      let dy = 0;
      let dir: Dir;
      if (input.left) {
        if (blot.x <= 0) { this.escape(p); continue; }
        dx = -1;
        dir = Dir.Left;
      } else if (input.right) {
        if (blot.x >= W - 1) { this.escape(p); continue; }
        dx = 1;
        dir = Dir.Right;
      } else if (input.up) {
        if (blot.y <= 0) { this.escape(p); continue; }
        dy = -1;
        dir = Dir.Up;
      } else if (input.down) {
        if (blot.y >= BOTTOM) { this.escape(p); continue; }
        dy = 1;
        dir = Dir.Down;
      } else {
        if (input.suicide) this.explode(blot.x, blot.y);
        continue;
      }

      const nx = blot.x + dx;
      const ny = blot.y + dy;
      const target = this.grid[nx + ny * W];
      if (pushable(target)) {
        const bx = nx + dx;
        const by = ny + dy;
        if (bx < 0 || bx >= W || by < 0 || by >= H || this.grid[bx + by * W] !== Tile.Empty) continue;
        this.createMover(object(target), nx * CELL, ny * CELL, bx * CELL, by * CELL, dir);
      } else if (target !== Tile.Empty && !diggable(target)) {
        continue;
      }
      this.createMover(blotMover(p, true), blot.x * CELL, blot.y * CELL, nx * CELL, ny * CELL, dir);
      blot.x = nx;
      blot.y = ny;
    }
  }

  private escape(p: number): void {
    const blot = this.blots[p];
    this.grid[blot.x + blot.y * W] = p === 0 ? Tile.BlueEscaping : Tile.RedEscaping;
    this.visual[blot.x + blot.y * W] = Tile.Empty;
    blot.state = BlotState.Escaped;
    blot.escapeStart = this.frame - (this.frame % ESCAPE_STEP_FRAMES);
  }

  private tickTimer(): void {
    if (--this.secondCounter > 0) return;
    this.secondCounter = FRAMES_PER_SECOND;
    if (--this.time > 0) return;
    for (const blot of this.blots) {
      blot.state = BlotState.TimedOut;
      blot.x = -1;
      blot.y = -1;
    }
  }

  /**
   * An explosion centred on a cell, which clears it if what explodes there is explodable. Something
   * that is not, an EMP, goes off at most once a frame. Returns whether anything exploded.
   */
  private explode(cx: number, cy: number, destroyed = explodable(this.grid[cx + cy * W])): boolean {
    const c = cx + cy * W;
    if (!destroyed) {
      if (this.empsFired.has(c)) return false;
      this.empsFired.add(c);
    }
    const start = this.clock;
    const event: Explosion = { x: cx, y: cy, start, end: 0 };
    this.explosions.push(event);
    this.catch(cx, cy, start);
    if (destroyed) this.clear(c, start);
    this.clock += EXPLOSION_FRAMES;

    // Explosives are left to go off in turn.
    for (const [dx, dy] of NEIGHBOURS) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || x >= W || y < 0 || y >= H) continue;
      const n = this.grid[x + y * W];
      if (!explodable(n) || explosive(n)) continue;
      this.clear(x + y * W, this.clock);
    }

    let chained = false;
    for (const [dx, dy] of NEIGHBOURS) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || x >= W || y < 0 || y >= H) continue;
      if (explosive(this.grid[x + y * W])) chained = this.explode(x, y) || chained;
    }

    for (let i = 2; i < MAX_MOVERS; i++) {
      const m = this.movers[i];
      if (!m) continue;
      const mx = Math.floor(m.x / CELL);
      const my = Math.floor(m.y / CELL);
      if (Math.abs(cx - mx) >= 2 || Math.abs(cy - my) >= 2) continue;
      if (explodable(m.tile)) {
        this.movers[i] = null;
        if (explosive(m.tile)) this.explode(mx, my, true);
      } else if (explosive(m.tile)) {
        this.explode(mx, my, false);
      }
    }

    if (!chained) this.clock += EXPLOSION_END_FRAMES;
    event.end = this.clock;

    for (let p = 0; p < 2; p++) {
      const blot = this.blots[p];
      if (Math.abs(blot.x - cx) >= 2 || Math.abs(blot.y - cy) >= 2) continue;
      blot.x = -1;
      blot.y = -1;
      blot.state = BlotState.Dead;
      this.movers[p] = null;
    }
    return true;
  }

  /** Empties a cell, still showing what was there until `until` frames into the freeze. */
  private clear(c: number, until: number): void {
    const tile = this.visual[c];
    if (tile !== Tile.Empty) {
      const x = (c % W) * CELL;
      const y = Math.floor(c / W) * CELL;
      this.remains.push({ tile, player: -1, walking: false, x, y, tx: x, ty: y, dir: Dir.Left, until });
    }
    this.grid[c] = Tile.Empty;
    this.visual[c] = Tile.Empty;
  }

  /**
   * Notes the blots and explodable objects in reach of an explosion starting at `start`, which
   * will be gone when the chain finishes, to show them until the blast has shown for a while, or
   * until it starts for one at its centre.
   */
  private catch(cx: number, cy: number, start: number): void {
    const until = (x: number, y: number) => (x === cx && y === cy ? start : start + EXPLOSION_FRAMES);
    this.blots.forEach((blot, p) => {
      if (blot.state !== BlotState.Playing || blot.x < 0 || this.caught.has(blot)) return;
      if (Math.abs(blot.x - cx) >= 2 || Math.abs(blot.y - cy) >= 2) return;
      this.caught.add(blot);
      const m = this.movers[p] ?? { tile: Tile.Occupied, player: p, walking: false, x: blot.x * CELL, y: blot.y * CELL, tx: blot.x * CELL, ty: blot.y * CELL, dir: Dir.Down };
      this.remains.push({ ...m, until: until(blot.x, blot.y) });
    });
    for (let i = 2; i < MAX_MOVERS; i++) {
      const m = this.movers[i];
      if (!m || !explodable(m.tile) || this.caught.has(m)) continue;
      const mx = Math.floor(m.x / CELL);
      const my = Math.floor(m.y / CELL);
      if (Math.abs(cx - mx) >= 2 || Math.abs(cy - my) >= 2) continue;
      this.caught.add(m);
      this.remains.push({ ...m, until: until(mx, my) });
    }
  }

  private createMover(what: Pick<Mover, "tile" | "player" | "walking">, fx: number, fy: number, tx: number, ty: number, dir: Dir): void {
    const slot = what.player >= 0 ? what.player : this.freeSlot();
    if (slot < 0) return;
    this.movers[slot] = { ...what, x: fx, y: fy, tx, ty, dir };
    const occupied = occupiedBy(what.tile);
    const c = cellAt(fx, fy);
    this.set(c, occupied);
    this.visual[c] = Tile.Empty;
    switch (dir) {
      case Dir.Left: this.set(c - 1, occupied); break;
      case Dir.Right: this.set(c + 1, occupied); break;
      case Dir.Up: this.set(c - W, occupied); break;
      case Dir.Down:
        this.set(c, vacatingBy(what.tile));
        this.set(c + W, occupied);
        break;
    }
  }

  /** Slots 0 and 1 belong to the blots. */
  private freeSlot(): number {
    for (let i = 2; i < MAX_MOVERS; i++) if (!this.movers[i]) return i;
    return -1;
  }

  private set(c: number, v: number): void {
    if (c >= 0 && c < W * H) this.grid[c] = v;
  }

  private vacate(c: number): void {
    if (c < 0 || c >= W * H) return;
    this.grid[c] = Tile.Empty;
    this.visual[c] = Tile.Empty;
  }
}

function newBlot(): Blot {
  return { x: -1, y: -1, state: BlotState.Playing, escapeStart: 0 };
}

function object(tile: number): Pick<Mover, "tile" | "player" | "walking"> {
  return { tile, player: -1, walking: false };
}

function blotMover(player: number, walking: boolean): Pick<Mover, "tile" | "player" | "walking"> {
  return { tile: Tile.Occupied, player, walking };
}

function cellAt(x: number, y: number): number {
  return Math.floor(x / CELL) + Math.floor(y / CELL) * W;
}
