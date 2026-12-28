import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { H, NO_INPUT, parseCollection, Simulation, W } from "../src/engine";
import { drawBoard } from "../src/web/draw";
import { Framebuffer } from "../src/web/framebuffer";
import { SPRITE } from "../src/web/sheet";
import { loadTheme } from "../src/web/theme";
import { catsSheet } from "../tools/cats";
import { decodePng, encodePng } from "../tools/png";

/** Set BLOTS_SNAPSHOTS to a folder to save pictures of the themes and levels. */
const SNAPSHOTS = process.env.BLOTS_SNAPSHOTS;

const readTheme = (folder: string) =>
  loadTheme(async (path) => new Uint8Array(readFileSync(join("themes", folder, path))), async (bytes) => decodePng(bytes));

describe("the cats theme", () => {
  it("is what tools/draw-cats.ts draws", async () => {
    const theme = await readTheme("cats");
    expect(theme.name).toBe("Cats");
    expect(Array.from(theme.sprites.pixels)).toEqual(Array.from(catsSheet().pixels));
  });

  it.skipIf(!SNAPSHOTS)("draws the sprite sheet and the sample level", async () => {
    const theme = await readTheme("cats");
    mkdirSync(SNAPSHOTS!, { recursive: true });
    writeFileSync(join(SNAPSHOTS!, "cats-sheet.png"), encodePng(theme.sprites, 5));

    const level = parseCollection(JSON.parse(readFileSync("levels/sample/levels.json", "utf8"))).levels[0];
    const sim = new Simulation(level);
    sim.step(NO_INPUT, NO_INPUT);
    const fb = new Framebuffer(W * SPRITE, H * SPRITE);
    drawBoard(fb, theme, sim);
    writeFileSync(join(SNAPSHOTS!, "cats-sample.png"), encodePng({ width: fb.width, height: fb.height, pixels: fb.pixels }, 2));
  });
});
