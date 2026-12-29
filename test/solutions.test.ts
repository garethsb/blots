import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCollection, replayLevel, Simulation } from "../src/engine";
import { Driver, showGrid } from "./driver";

const original = parseCollection(JSON.parse(readFileSync("levels/original/levels.json", "utf8")));

describe("the original levels", () => {
  it("are all 100 screens, each with its own key", () => {
    expect(original.name).toBe("Original");
    expect(original.levels).toHaveLength(100);
    expect(original.levels[0]).toMatchObject({ name: "A simple starter", key: "PREENING", timeLimit: 120 });
    expect(new Set(original.levels.map((level) => level.key)).size).toBe(100);
  });

  it("solves level 1, and replays the solution from its input log", () => {
    const level = original.levels[0];
    const d = new Driver(new Simulation(level));
    // Blue digs round its bomb, pushes it under the boulder, then drops the boulder on it.
    d.move(0, "D LLLLL D L RR U RR D LLL U L RR").run().settle();
    // Blue clears the chute in column 5 and pushes the top-left boulder down it onto the bomb at (5,9).
    d.goto(0, 6, 6).run();
    d.move(0, "L UUUUU LL D R").run().settle();
    // Red climbs out through the hole, and goes round under the bomb in the bottom-left room.
    d.goto(0, 3, 8).goto(1, 3, 13).run();
    // Red digs out the bomb's support and runs; it falls to the floor and blows a hole in it.
    d.move(1, "U LL").run().settle();
    d.goto(1, 2, 14).goto(0, 3, 14).move(1, "D").move(0, "D").run().finish();
    expect(d.sim.succeeded, showGrid(d.sim)).toBe(true);
    expect(replayLevel(level, d.recorder.changes)).toEqual({
      succeeded: true,
      timeRemaining: d.sim.time,
      elapsedTicks: d.recorder.ticks,
    });
  });
});
