import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FRAMES_PER_SECOND, type Level, parseCollection, replayLevel, Simulation } from "../src/engine";
import { drawBoard, drawStatusBar, SCREEN_H, SCREEN_W } from "../src/web/draw";
import { Framebuffer } from "../src/web/framebuffer";
import { loadTheme } from "../src/web/theme";
import { decodePng } from "../tools/png";
import { Driver, showGrid } from "./driver";
import { GifEncoder } from "./gif";

/** Set BLOTS_VIDEOS to a folder to save an animated GIF of each solution, in the original theme. */
const VIDEOS = process.env.BLOTS_VIDEOS;

const original = parseCollection(JSON.parse(readFileSync("levels/original/levels.json", "utf8")));

/** A driver for a level's simulation that records each frame into an animated GIF if `BLOTS_VIDEOS` is set. */
async function recorder(level: Level, file: string): Promise<{ driver: Driver; done: () => void }> {
  const sim = new Simulation(level);
  if (!VIDEOS) return { driver: new Driver(sim), done: () => {} };
  const theme = await loadTheme("original", async (path) => new Uint8Array(readFileSync(join("themes", path))), async (bytes) => decodePng(bytes));
  const fb = new Framebuffer(SCREEN_W, SCREEN_H);
  const gif = new GifEncoder(SCREEN_W, SCREEN_H, 2);
  const delay = 100 / FRAMES_PER_SECOND;
  const draw = () => {
    drawBoard(fb, theme, sim);
    drawStatusBar(fb, theme, sim, level.name, 0);
  };
  draw();
  gif.add(fb.pixels, 100);
  let held: Uint32Array | null = null;
  const driver = new Driver(sim, () => {
    if (held) gif.add(held, delay);
    draw();
    held = Uint32Array.from(fb.pixels);
  });
  const done = () => {
    if (held) gif.add(held, 100);
    mkdirSync(VIDEOS, { recursive: true });
    writeFileSync(join(VIDEOS, file), gif.finish());
  };
  return { driver, done };
}

describe("the original levels", () => {
  it("are all 100 screens, each with its own key", () => {
    expect(original.name).toBe("Original");
    expect(original.levels).toHaveLength(100);
    expect(original.levels[0]).toMatchObject({ name: "A simple starter", key: "PREENING", timeLimit: 120 });
    expect(new Set(original.levels.map((level) => level.key)).size).toBe(100);
  });

  it("solves level 1, and replays the solution from its input log", async () => {
    const level = original.levels[0];
    const { driver: d, done } = await recorder(level, "original-level1.gif");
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
    done();
    expect(d.sim.succeeded, showGrid(d.sim)).toBe(true);
    expect(replayLevel(level, d.recorder.changes)).toEqual({
      succeeded: true,
      timeRemaining: d.sim.time,
      elapsedTicks: d.recorder.ticks,
    });
  });
});
