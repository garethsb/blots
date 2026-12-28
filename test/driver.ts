import { falls, H, InputRecorder, NO_INPUT, PlayerInput, Simulation, Tile, tileChar, W } from "../src/engine";

const STEP: Record<string, readonly [number, number]> = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] };

/** The grid as text, with B and R for the blots, for failure messages. */
export function showGrid(sim: Simulation): string {
  const rows = [];
  for (let y = 0; y < H; y++) {
    const cells = [];
    for (let x = 0; x < W; x++) {
      const p = sim.blots.findIndex((b) => b.x === x && b.y === y);
      cells.push(p === 0 ? "B" : p === 1 ? "R" : tileChar(sim.grid[x + y * W]));
    }
    rows.push(`${String(y).padStart(2)} ${cells.join(" ")}`);
  }
  const columns = Array.from({ length: W }, (_, x) => x % 10).join(" ");
  return `   ${columns}\n${rows.join("\n")}\n`;
}

/**
 * Plays a level by holding direction keys, as a player would. Each blot has a queue of
 * moves (L, R, U, D); the key for the next move is held until the blot starts it, so
 * consecutive moves run on without a pause. Player 0 is Blue and player 1 is Red.
 */
export class Driver {
  /** Everything the driver pressed, as a player's input log. */
  readonly recorder = new InputRecorder();
  private readonly queues: [string[], string[]] = [[], []];

  constructor(
    readonly sim: Simulation,
    private readonly onFrame: () => void = () => {},
  ) {}

  tick(): void {
    const before = this.sim.blots.map((b) => `${b.x},${b.y},${b.state}`);
    const [blue, red] = [this.input(0), this.input(1)];
    this.recorder.record(blue, red);
    this.sim.step(blue, red);
    this.onFrame();
    this.sim.blots.forEach((b, p) => {
      if (`${b.x},${b.y},${b.state}` !== before[p]) this.queues[p].shift();
    });
  }

  /** Queues moves for a blot, such as "LLU D". */
  move(p: number, moves: string): this {
    this.queues[p].push(...moves.replace(/\s/g, ""));
    return this;
  }

  /**
   * Queues the shortest walk for a blot through empty space and earth, never digging out
   * earth that holds something up.
   */
  goto(p: number, tx: number, ty: number): this {
    const { grid } = this.sim;
    const blot = this.sim.blots[p];
    const start = blot.x + blot.y * W;
    const goal = tx + ty * W;
    const from = new Map<number, [number, string]>([[start, [-1, ""]]]);
    const queue = [start];
    while (queue.length && !from.has(goal)) {
      const c = queue.shift()!;
      for (const [d, [dx, dy]] of Object.entries(STEP)) {
        const x = (c % W) + dx;
        const y = Math.floor(c / W) + dy;
        const n = x + y * W;
        if (x < 0 || x >= W || y < 0 || y >= H || from.has(n)) continue;
        const v = grid[n];
        if (v !== Tile.Empty && v !== Tile.Earth) continue;
        if (v === Tile.Earth && y > 0 && falls(grid[n - W])) continue;
        from.set(n, [c, d]);
        queue.push(n);
      }
    }
    if (!from.has(goal)) throw new Error(`No way for blot ${p} to reach ${tx},${ty}\n${showGrid(this.sim)}`);
    let path = "";
    for (let c = goal; c !== start; c = from.get(c)![0]) path = from.get(c)![1] + path;
    return this.move(p, path);
  }

  /** Runs until both blots have made all their queued moves. */
  run(limit = 2000): this {
    for (let n = 0; this.queues[0].length || this.queues[1].length || this.sim.movers[0] || this.sim.movers[1]; n++) {
      if (n > limit) throw new Error(`Stuck with moves ${JSON.stringify(this.queues)} left\n${showGrid(this.sim)}`);
      this.tick();
    }
    return this;
  }

  /** Runs until nothing is moving or exploding. */
  settle(limit = 2000): this {
    for (let n = 0; this.sim.freeze > 0 || this.sim.movers.some(Boolean); n++) {
      if (n > limit) throw new Error(`Never settled\n${showGrid(this.sim)}`);
      this.tick();
    }
    return this;
  }

  /** Runs until both blots have left the board. */
  finish(limit = 500): this {
    for (let n = 0; !this.sim.finished || this.sim.freeze > 0; n++) {
      if (n > limit) throw new Error(`Never finished\n${showGrid(this.sim)}`);
      this.tick();
    }
    return this;
  }

  private input(p: number): PlayerInput {
    const d = this.queues[p][0];
    if (!d) return NO_INPUT;
    return { left: d === "L", right: d === "R", up: d === "U", down: d === "D", suicide: false };
  }
}
