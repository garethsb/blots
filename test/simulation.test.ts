import { describe, expect, it } from "vitest";
import {
  ANIMATION_CYCLE,
  BlotState,
  CELL,
  EXPLOSION_END_FRAMES as T,
  EXPLOSION_FRAMES as E,
  FRAMES_PER_MOVE as F,
  FRAMES_PER_SECOND,
  H,
  NO_INPUT,
  parseRow,
  PlayerInput,
  Simulation,
  Tile,
  W,
} from "../src/engine";

/** Builds a level from rows of map characters, placed at the top left; the rest is metal. */
function level(rows: string[], timeLimit = 999): Simulation {
  const grid = new Uint8Array(W * H).fill(Tile.Metal);
  rows.forEach((row, y) => parseRow(row).forEach((tile, x) => (grid[x + y * W] = tile)));
  return new Simulation({ grid, timeLimit });
}

const at = (sim: Simulation, x: number, y: number) => sim.grid[x + y * W];

function press(dir: keyof PlayerInput): PlayerInput {
  return { ...NO_INPUT, [dir]: true };
}

/** Runs frames, giving each player input on the first frame only. */
function run(sim: Simulation, frames: number, blue = NO_INPUT, red = NO_INPUT): void {
  for (let i = 0; i < frames; i++) {
    sim.step(i === 0 ? blue : NO_INPUT, i === 0 ? red : NO_INPUT);
  }
}

describe("gravity", () => {
  it("drops an unsupported boulder one cell per move, after a frame to start", () => {
    const sim = level([":::", ":o:", ":.:", ":::"]);
    run(sim, F);
    expect(at(sim, 1, 2)).toBe(Tile.Occupied);
    run(sim, 1);
    expect(at(sim, 1, 2)).toBe(Tile.Boulder);
    expect(at(sim, 1, 1)).toBe(Tile.Empty);
  });

  it("keeps falling at a constant speed", () => {
    const sim = level([":::", ":o:", ":.:", ":.:", ":::"]);
    run(sim, 2 * F);
    expect(at(sim, 1, 3)).not.toBe(Tile.Boulder);
    run(sim, 1);
    expect(at(sim, 1, 3)).toBe(Tile.Boulder);
    run(sim, 50);
    expect(at(sim, 1, 3)).toBe(Tile.Boulder);
  });

  it("leaves a boulder resting on earth", () => {
    const sim = level([":::", ":o:", ":::"]);
    run(sim, 50);
    expect(at(sim, 1, 1)).toBe(Tile.Boulder);
  });

  it("lets a blot hold a boulder up", () => {
    const sim = level([":::", ":o:", ":B:", ":::"]);
    run(sim, 50);
    expect(at(sim, 1, 1)).toBe(Tile.Boulder);
    expect(sim.blots[0].state).toBe(BlotState.Playing);
  });

  it("drops the boulder into the cell a blot moves out of, once the move finishes", () => {
    const sim = level([":::", ":o:", ":B.", ":::"]);
    run(sim, F, press("right"));
    expect(at(sim, 1, 1)).toBe(Tile.Boulder);
    run(sim, F + 1);
    expect(at(sim, 1, 2)).toBe(Tile.Boulder);
    expect(sim.blots[0]).toMatchObject({ x: 2, y: 2, state: BlotState.Playing });
  });
});

describe("pushing", () => {
  it("pushes a boulder sideways into an empty cell", () => {
    const sim = level([":::::", ":Bo.:", ":::::"]);
    run(sim, F + 1, press("right"));
    expect(at(sim, 3, 1)).toBe(Tile.Boulder);
    expect(sim.blots[0]).toMatchObject({ x: 2, y: 1 });
  });

  it("does not push a boulder into earth", () => {
    const sim = level([":::::", ":Bo::", ":::::"]);
    run(sim, F + 1, press("right"));
    expect(at(sim, 2, 1)).toBe(Tile.Boulder);
    expect(sim.blots[0]).toMatchObject({ x: 1, y: 1 });
  });

  it("lets a blot lift a single boulder", () => {
    const sim = level([":::", ":.:", ":o:", ":B:", ":::"]);
    run(sim, F + 1, press("up"));
    expect(at(sim, 1, 1)).toBe(Tile.Boulder);
    expect(sim.blots[0]).toMatchObject({ x: 1, y: 2 });
    run(sim, 50);
    expect(at(sim, 1, 1)).toBe(Tile.Boulder);
  });

  it("cannot lift a stack", () => {
    const sim = level([":::", ":o:", ":o:", ":B:", ":::"]);
    run(sim, F + 1, press("up"));
    expect(sim.blots[0]).toMatchObject({ x: 1, y: 3 });
  });

  it("stops two blots occupying the same cell", () => {
    const sim = level(["::::", ":BR:", "::::"]);
    run(sim, F + 1, press("right"), press("left"));
    expect(sim.blots[0]).toMatchObject({ x: 1, y: 1 });
    expect(sim.blots[1]).toMatchObject({ x: 2, y: 1 });
  });
});

describe("cooperative push", () => {
  const scene = [":::::", ":Bo.:", ":.R.:", ":###:"];

  it("keeps the boulder supported when Red moves on the same frame as Blue's push", () => {
    const sim = level(scene);
    run(sim, F + 1, press("right"), press("right"));
    expect(at(sim, 3, 1)).toBe(Tile.Boulder);
    expect(sim.blots[1]).toMatchObject({ x: 3, y: 2 });
    run(sim, 50);
    expect(at(sim, 3, 1)).toBe(Tile.Boulder);
  });

  it("still works if Red starts a few frames later, before the push finishes", () => {
    const sim = level(scene);
    run(sim, F - 3, press("right"));
    run(sim, 60, NO_INPUT, press("right"));
    expect(at(sim, 3, 1)).toBe(Tile.Boulder);
  });

  it("also works if Red moves first, as long as Blue pushes before Red's move finishes", () => {
    const sim = level(scene);
    run(sim, F - 1, NO_INPUT, press("right"));
    run(sim, 60, press("right"));
    expect(at(sim, 3, 1)).toBe(Tile.Boulder);
    expect(sim.blots[1]).toMatchObject({ x: 3, y: 2 });
  });

  it("lets the boulder fall if Blue pushes once Red's move has finished", () => {
    const sim = level(scene);
    run(sim, F, NO_INPUT, press("right"));
    run(sim, 60, press("right"));
    expect(at(sim, 2, 2)).toBe(Tile.Boulder);
  });

  it("lets the boulder fall if Red is too late", () => {
    const sim = level(scene);
    run(sim, F + 1, press("right"));
    run(sim, 60, NO_INPUT, press("right"));
    expect(at(sim, 3, 2)).toBe(Tile.Boulder);
    expect(sim.blots[1]).toMatchObject({ x: 2, y: 2 });
  });
});

describe("crushing and explosions", () => {
  it("crushes a blot under a falling boulder", () => {
    const sim = level([":::", ":o:", ":.:", ":B:", ":::"]);
    run(sim, F + 1);
    expect(sim.blots[0].state).toBe(BlotState.Dead);
    run(sim, F);
    expect(sim.blots[0]).toMatchObject({ x: -1, state: BlotState.Dead });
  });

  it("explodes a bomb in its own cell when it lands", () => {
    const sim = level(["#::::", "#:*::", "#:.::", "#::::", "#::::"]);
    run(sim, F + 1);
    expect(sim.explosions).toEqual([{ x: 2, y: 2, start: 0, end: E + T }]);
    expect(sim.freeze).toBe(E + T);
    for (let x = 1; x <= 3; x++) for (let y = 1; y <= 3; y++) expect(at(sim, x, y)).toBe(Tile.Empty);
    expect(at(sim, 2, 4)).toBe(Tile.Earth);
    expect(at(sim, 0, 2)).toBe(Tile.Metal);
  });

  it("kills a blot that a bomb lands on, by the blast", () => {
    const sim = level([":::", ":*:", ":.:", ":B:", ":::"]);
    run(sim, F + 1);
    expect(sim.explosions).toHaveLength(1);
    expect(sim.explosions[0]).toMatchObject({ x: 1, y: 2 });
    expect(sim.blots[0]).toMatchObject({ x: -1, state: BlotState.Dead });
  });

  it("sets off a bomb when a boulder lands on it", () => {
    const sim = level([":::", ":o:", ":.:", ":*:", ":::"]);
    run(sim, F + 1);
    expect(sim.explosions[0]).toMatchObject({ x: 1, y: 3 });
  });

  it("does not set off a bomb that is pushed sideways", () => {
    const sim = level([":::::", ":B*.:", ":::::"]);
    run(sim, 30, press("right"));
    expect(at(sim, 3, 1)).toBe(Tile.Bomb);
  });

  it("chains bombs depth first, in column order, freezing the game", () => {
    const rows = Array.from({ length: 10 }, () => "::::::::::");
    const sim = level(rows);
    const put = (x: number, y: number, v: number) => (sim.grid[x + y * W] = v);
    put(5, 5, Tile.Occupied);
    Object.assign(sim.blots[0], { x: 5, y: 5, state: BlotState.Playing });
    put(4, 6, Tile.Bomb);
    put(3, 7, Tile.Bomb);
    put(5, 4, Tile.Bomb);
    sim.step({ ...NO_INPUT, suicide: true }, NO_INPUT);
    expect(sim.explosions.map(({ x, y, start }) => [x, y, start])).toEqual([
      [5, 5, 0],
      [4, 6, E],
      [3, 7, 2 * E],
      [5, 4, 3 * E + T],
    ]);
    const freeze = 4 * E + 2 * T;
    expect(sim.freeze).toBe(freeze);
    expect(sim.blots[0].state).toBe(BlotState.Dead);

    const frozenGrid = Uint8Array.from(sim.grid);
    for (let i = 0; i < freeze; i++) expect(sim.step(NO_INPUT, NO_INPUT)).toBe(false);
    expect(sim.grid).toEqual(frozenGrid);
    expect(sim.step(NO_INPUT, NO_INPUT)).toBe(true);
  });
});

describe("the extra elements", () => {
  it("drops sand, gunpowder and a steel ball as it drops a boulder", () => {
    const sim = level([":::::", ":,%@:", ":...:", ":::::"]);
    run(sim, F + 1);
    expect([1, 2, 3].map((x) => at(sim, x, 2))).toEqual([Tile.Sand, Tile.Gunpowder, Tile.SteelBall]);
    expect([1, 2, 3].map((x) => at(sim, x, 1))).toEqual([Tile.Empty, Tile.Empty, Tile.Empty]);
    expect(sim.explosions).toEqual([]);
  });

  it("leaves clay, dynamite and a square EMP where they are", () => {
    const sim = level([":::::", ":;!E:", ":...:", ":::::"]);
    run(sim, 50);
    expect([1, 2, 3].map((x) => at(sim, x, 1))).toEqual([Tile.Clay, Tile.Dynamite, Tile.SquareEmp]);
  });

  it("crushes a blot under falling sand", () => {
    const sim = level([":::", ":,:", ":.:", ":B:", ":::"]);
    run(sim, F + 1);
    expect(sim.blots[0].state).toBe(BlotState.Dead);
  });

  it.each([
    ["gunpowder landing on gunpowder", "%"],
    ["a boulder landing on gunpowder", "o"],
  ])("does not set off %s", (_, top) => {
    const sim = level([":::", `:${top}:`, ":.:", ":%:", ":::"]);
    run(sim, F + 1);
    expect(sim.explosions).toEqual([]);
    expect(at(sim, 1, 3)).toBe(Tile.Gunpowder);
  });

  it.each([
    ["dynamite", "!", Tile.Empty],
    ["a square EMP", "E", Tile.SquareEmp],
  ])("sets off %s when something lands on it", (_, ch, after) => {
    const sim = level([":::", ":o:", ":.:", `:${ch}:`, ":::"]);
    run(sim, F + 1);
    expect(sim.explosions[0]).toMatchObject({ x: 1, y: 3 });
    expect(at(sim, 1, 3)).toBe(after);
    expect(at(sim, 1, 2)).toBe(Tile.Empty);
  });

  it("sets off a round EMP when it lands, and it survives", () => {
    const sim = level([":::", ":e:", ":.:", "###"]);
    run(sim, F + 1);
    expect(sim.explosions).toEqual([expect.objectContaining({ x: 1, y: 2 })]);
    expect(at(sim, 1, 2)).toBe(Tile.RoundEmp);
    expect([at(sim, 0, 2), at(sim, 2, 2), at(sim, 1, 3)]).toEqual([Tile.Empty, Tile.Empty, Tile.Metal]);
  });

  it.each([";", ",", "%"])("lets a blot dig %s", (ch) => {
    const sim = level(["::::", `:B${ch}:`, "::::"]);
    run(sim, F + 1, press("right"));
    expect(sim.blots[0]).toMatchObject({ x: 2, y: 1 });
  });

  it.each(["!", "E"])("stops a blot at %s", (ch) => {
    const sim = level(["::::", `:B${ch}.`, "::::"]);
    run(sim, F + 1, press("right"));
    expect(sim.blots[0]).toMatchObject({ x: 1, y: 1 });
  });

  it.each([
    ["a steel ball", "@", Tile.SteelBall],
    ["a round EMP", "e", Tile.RoundEmp],
  ])("pushes %s sideways without setting it off", (_, ch, tile) => {
    const sim = level([":::::", `:B${ch}.:`, ":::::"]);
    run(sim, 30, press("right"));
    expect(at(sim, 3, 1)).toBe(tile);
    expect(sim.explosions).toEqual([]);
  });

  it("leaves metal, clay and a steel ball in a blast, and sets off gunpowder and dynamite in turn", () => {
    const sim = level(["#####", "#;@%#", "#,B!#", "#:::#", "#####"]);
    run(sim, 1, { ...NO_INPUT, suicide: true });
    expect(sim.explosions.map(({ x, y }) => [x, y])).toEqual([
      [2, 2],
      [3, 1],
      [3, 2],
    ]);
    expect([at(sim, 1, 1), at(sim, 2, 1), at(sim, 0, 0)]).toEqual([Tile.Clay, Tile.SteelBall, Tile.Metal]);
    for (const [x, y] of [[1, 2], [3, 1], [3, 2], [1, 3], [2, 3], [3, 3]]) expect(at(sim, x, y)).toBe(Tile.Empty);
  });

  it("keeps the cells a falling steel ball holds through a blast, so that a blot cannot step into its path", () => {
    const sim = level(["##@##", "#R.##", "##.B#"]);
    run(sim, F + 2);
    run(sim, 1, NO_INPUT, { ...NO_INPUT, suicide: true });
    expect(sim.explosions).toEqual([expect.objectContaining({ x: 1, y: 1 })]);
    expect(sim.movers.some((m) => m?.tile === Tile.SteelBall)).toBe(true);
    run(sim, sim.freeze);
    run(sim, 20, press("left"));
    expect(at(sim, 2, 2)).toBe(Tile.SteelBall);
    expect(sim.blots[0]).toMatchObject({ x: 3, y: 2, state: BlotState.Playing });
  });

  it("shows what a chain removes until the chain reaches it, as the original draws it", () => {
    const sim = level([":::::", ":B**:", "::::R"]);
    run(sim, 1, { ...NO_INPUT, suicide: true });
    expect(sim.explosions.map(({ start }) => start)).toEqual([0, E, 2 * E]);
    const until = (x: number, y: number) => sim.remains.filter((r) => r.player < 0 && r.x === x * CELL && r.y === y * CELL).map((r) => r.until);
    expect(until(2, 1)).toEqual([E]);
    expect(until(3, 1)).toEqual([2 * E]);
    expect(until(1, 0)).toEqual([E]);
    expect(until(4, 0)).toEqual([3 * E]);
    expect(sim.remains.filter((r) => r.player >= 0).map(({ player, until }) => [player, until])).toEqual([
      [0, 0],
      [1, 3 * E],
    ]);
    expect(sim.blots.map((b) => b.state)).toEqual([BlotState.Dead, BlotState.Dead]);
  });

  it("sets off each EMP once in a chain, and leaves it there", () => {
    const sim = level(["#####", "#EE.#", "#.B.#", "#####"]);
    run(sim, 1, { ...NO_INPUT, suicide: true });
    expect(sim.explosions.map(({ x, y }) => [x, y])).toEqual([
      [2, 2],
      [1, 1],
      [2, 1],
    ]);
    expect([at(sim, 1, 1), at(sim, 2, 1)]).toEqual([Tile.SquareEmp, Tile.SquareEmp]);
    expect(sim.blots[0].state).toBe(BlotState.Dead);
  });
});

describe("exits, timer and completion", () => {
  it("escapes from an edge cell and finishes after the escape animation", () => {
    const sim = level(["B::"]);
    run(sim, 1, press("left"));
    expect(sim.blots[0].state).toBe(BlotState.Escaped);
    expect(sim.finished).toBe(false);
    run(sim, ANIMATION_CYCLE - 1);
    expect(sim.finished).toBe(true);
    expect(sim.succeeded).toBe(true);
  });

  it("lets the other blot play on after one dies, then fails the level", () => {
    const sim = level(["B:R"]);
    run(sim, 1, NO_INPUT, { ...NO_INPUT, suicide: true });
    expect(sim.blots[1].state).toBe(BlotState.Dead);
    run(sim, sim.freeze);
    run(sim, 1, press("left"));
    expect(sim.blots[0].state).toBe(BlotState.Escaped);
    run(sim, ANIMATION_CYCLE + 8);
    expect(sim.finished).toBe(true);
    expect(sim.succeeded).toBe(false);
  });

  it("counts the time limit down in seconds and fails at zero", () => {
    const sim = level(["B:R"], 2);
    run(sim, 1);
    expect(sim.time).toBe(2);
    run(sim, FRAMES_PER_SECOND);
    expect(sim.time).toBe(1);
    run(sim, FRAMES_PER_SECOND);
    expect(sim.finished).toBe(true);
    expect(sim.blots[0].state).toBe(BlotState.TimedOut);
  });

  it("saves and restores everything that affects later frames", () => {
    const sim = level([":::::", ":Bo.:", ":.R.:", ":###:"]);
    run(sim, 3, press("right"), press("right"));
    const saved = sim.save();
    run(sim, 40);
    const after = sim.save();
    sim.restore(saved);
    run(sim, 40);
    expect(sim.save()).toEqual(after);
  });
});
