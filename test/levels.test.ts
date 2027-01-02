import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findKey, levelToJson, parseCollection, parseLevel, replayLevel, Simulation, Tile, W } from "../src/engine";
import { Driver, showGrid } from "./driver";

const sample = parseCollection(JSON.parse(readFileSync("levels/sample/levels.json", "utf8")));

describe("level collections", () => {
  it("reads the sample collection", () => {
    expect(sample.name).toBe("Sample");
    expect(sample.levels[0]).toMatchObject({ name: "Meow, purr, hiss, yowl", timeLimit: 120 });
    expect(sample.levels[0].grid[2 + 2 * W]).toBe(Tile.BlueStart);
  });

  it("writes a level back as it was read", () => {
    const level = sample.levels[0];
    expect(parseLevel(levelToJson(level))).toEqual(level);
  });

  it("reads and writes the extra elements", () => {
    const json = levelToJson(sample.levels[0]);
    const map = [json.map[0], "#@;,%!Ee:::::::::::#", ...json.map.slice(2)];
    const level = parseLevel({ ...json, map });
    expect(Array.from(level.grid.subarray(W + 1, W + 8))).toEqual([Tile.SteelBall, Tile.Clay, Tile.Sand, Tile.Gunpowder, Tile.Dynamite, Tile.SquareEmp, Tile.RoundEmp]);
    expect(levelToJson(level).map).toEqual(map);
  });

  it("explains what is wrong with a map", () => {
    const json = levelToJson(sample.levels[0]);
    expect(() => parseLevel({ ...json, map: json.map.slice(1) })).toThrow("15 rows");
    expect(() => parseLevel({ ...json, map: [json.map[0].replace("#", "?"), ...json.map.slice(1)] })).toThrow('unknown character "?"');
  });

  it("finds levels by key, which must each be different", () => {
    const json = levelToJson(sample.levels[0]);
    const collection = parseCollection({ name: "Keys", levels: [json, { ...json, key: "ABCDEFGH" }] });
    expect(findKey(collection, "abcdefgh")).toBe(1);
    expect(findKey(collection, "ZZZZZZZZ")).toBe(-1);
    expect(parseLevel(levelToJson(collection.levels[1]))).toEqual(collection.levels[1]);
    expect(() => parseLevel({ ...json, key: "short" })).toThrow("eight capital letters");
    expect(() => parseCollection({ name: "Keys", levels: [{ ...json, key: "ABCDEFGH" }, { ...json, key: "ABCDEFGH" }] })).toThrow("already used");
  });
});

describe("the sample level", () => {
  const level = sample.levels[0];
  const bombs = (sim: Simulation) => sim.grid.filter((v) => v === Tile.Bomb).length;

  it("loses the bomb if one blot pushes it off its ledge alone", () => {
    const d = new Driver(new Simulation(level));
    d.goto(0, 2, 4).run();
    d.move(0, "R").run().settle();
    // It falls into the chasm and explodes on the metal floor, leaving the bottom wall whole.
    expect(bombs(d.sim)).toBe(0);
    expect(Array.from(d.sim.grid.subarray(15 + 14 * W, 18 + 14 * W))).toEqual([Tile.Brick, Tile.Brick, Tile.Brick]);
  });

  it("can be solved by carrying the bomb across the chasm, and the solution replays from its input log", () => {
    const d = new Driver(new Simulation(level));
    // Blue gets behind the bomb. Red pushes the boulder off the top of the right-hand column into
    // the chasm, digs a shaft down that column to the boxes, then goes back up and across to dig in
    // underneath the bomb. (Digging down under the boulder would bring it down on top of Red.)
    d.goto(0, 2, 4).run();
    d.goto(1, 17, 4).run();
    d.move(1, "L").run().settle();
    d.move(1, "DDDDDDDDD UUUUUUUU LLLLLLLLLLLL L").run();
    // Blue pushes the bomb while Red carries it, one cell at a time, across the chasm.
    for (let x = 3; x < 15; x++) d.move(0, "R").move(1, "R").run();
    expect(d.sim.grid[15 + 4 * W], showGrid(d.sim)).toBe(Tile.Bomb);
    // Blue pushes it on, over the shaft; it falls and blows a hole in the bottom wall.
    d.move(0, "R").run().settle();
    // Both blots go down through the hole.
    d.goto(0, 16, 14).move(0, "D");
    d.goto(1, 17, 14).move(1, "D").run().finish();
    expect(d.sim.succeeded, showGrid(d.sim)).toBe(true);
    expect(replayLevel(level, d.recorder.changes)).toEqual({
      succeeded: true,
      timeRemaining: d.sim.time,
      elapsedTicks: d.recorder.ticks,
    });
  });
});
