import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { levelFromLink, parseCollection, Tile, W } from "../src/engine";
import { App } from "../src/web/app";
import { SCREEN_H, SCREEN_W } from "../src/web/draw";
import { Framebuffer } from "../src/web/framebuffer";
import { Keyboard } from "../src/web/keyboard";
import { blankLevel, LOCAL_LEVELS, localCollection, LocalLevels, readLevelsFile } from "../src/web/locallevels";
import type { Screen } from "../src/web/screens";
import { SPRITE } from "../src/web/sheet";
import { encodePng } from "../tools/png";
import { FakePage, FakeStorage, FakeWindow, readTheme } from "./helpers";

/** Set BLOTS_SNAPSHOTS to a folder to save pictures of the screens this test visits. */
const SNAPSHOTS = process.env.BLOTS_SNAPSHOTS;

const sample = parseCollection(JSON.parse(readFileSync("levels/sample/levels.json", "utf8")));
const settle = () => new Promise((resolve) => setTimeout(resolve));

async function start(collection = "sample", storage = new FakeStorage()) {
  const window = new FakeWindow();
  const keyboard = new Keyboard(window as unknown as Window);
  const page = new FakePage();
  const levels = collection === LOCAL_LEVELS ? localCollection(new LocalLevels(storage).levels) : sample;
  const app = new App(await readTheme("original"), levels, keyboard, { storage, collection, page });
  const shown: Screen[] = [];
  const show = app.show.bind(app);
  app.show = (screen) => {
    shown.push(screen);
    show(screen);
  };
  const fb = new Framebuffer(SCREEN_W, SCREEN_H);
  if (SNAPSHOTS) mkdirSync(SNAPSHOTS, { recursive: true });
  const tap = (code: string, key = code, shift = false) => {
    window.key("keydown", code, key, shift);
    window.key("keyup", code, key, shift);
  };
  return {
    app,
    page,
    storage,
    window,
    /** The screen being shown, as the test last saw it set. */
    screen: () => shown.at(-1),
    snap(name: string) {
      app.draw(fb);
      if (SNAPSHOTS) writeFileSync(join(SNAPSHOTS, `${name}.png`), encodePng({ width: fb.width, height: fb.height, pixels: fb.pixels }, 2));
    },
    run(frames: number) {
      for (let i = 0; i < frames; i++) {
        app.tick();
        keyboard.endFrame();
      }
    },
    tap,
    /** Clears what is already typed, then types the text. */
    answer(text: string, clear: number) {
      for (let i = 0; i < clear; i++) tap("Backspace");
      for (const ch of text) tap(ch === " " ? "Space" : /\d/.test(ch) ? `Digit${ch}` : `Key${ch.toUpperCase()}`, ch);
      tap("Enter");
    },
    /** Clicks, or drags along a row, in cells. */
    drag(y: number, fromX: number, toX = fromX, buttons = 1) {
      const at = (x: number) => ({ x: x * SPRITE + 8, y: y * SPRITE + 8 });
      app.pointer({ type: "down", ...at(fromX), buttons });
      for (let x = fromX + 1; x <= toX; x++) app.pointer({ type: "move", ...at(x), buttons });
      app.pointer({ type: "up", ...at(toX), buttons: 0 });
    },
  };
}

describe("the level editor", () => {
  it("opens from the title screen, draws a way out, tries the level and undoes the drawing", async () => {
    const { app, storage, window, screen, snap, run, tap, drag } = await start();
    tap("KeyE");
    const local = app.localLevels;
    expect(local.levels).toHaveLength(1);
    expect(local.level.grid[9 + 7 * W]).toBe(Tile.BlueStart);

    // Choose empty, below the board, then drag along row 7 from beside Red out through the right-hand wall.
    drag(15, 0);
    drag(7, 11, W - 1);
    for (let x = 11; x < W; x++) expect(local.level.grid[x + 7 * W]).toBe(Tile.Empty);
    // Right-dragging clears too, whatever is chosen.
    tap("Digit3");
    drag(3, 2, 4, 2);
    expect(local.level.grid[3 + 3 * W]).toBe(Tile.Empty);
    snap("editor");
    expect(JSON.parse(storage.getItem("blots.levels.local")!).levels[0].map[7]).toBe("#::::::::BR.........");

    tap("KeyT");
    window.key("keydown", "KeyD");
    window.key("keydown", "ArrowRight");
    run(400);
    window.key("keyup", "KeyD");
    window.key("keyup", "ArrowRight");
    expect(screen()).toMatchObject({ message: expect.stringMatching(/^Solved, with \d+ seconds left$/) });

    tap("Space", " ");
    tap("KeyU");
    tap("KeyU");
    expect(local.level.grid[W - 1 + 7 * W]).toBe(Tile.Metal);
    expect(JSON.parse(storage.getItem("blots.levels.local")!).levels[0].map[7]).toBe("#::::::::BR::::::::#");
  });

  it("names a level, gives it a time and a key, shares it, and saves and adds levels as files", async () => {
    const { app, page, screen, snap, tap, answer } = await start();
    tap("KeyE");
    const local = app.localLevels;
    expect(local.level.key).toMatch(/^[A-Z]{8}$/);
    tap("KeyR");
    answer("Cat's cradle", "New level".length);
    tap("KeyL");
    answer("90", 3);
    tap("KeyK");
    answer("cradling", 8);
    expect(local.level).toMatchObject({ name: "Cat's cradle", timeLimit: 90, key: "CRADLING" });
    snap("editor-named");

    tap("KeyL");
    answer("0", 2);
    expect(screen()).toMatchObject({ message: "The time must be 1 to 999" });
    tap("Space", " ");
    expect(local.level.timeLimit).toBe(90);

    tap("KeyS");
    await settle();
    const { key: _, ...unkeyed } = local.level;
    expect(levelFromLink(page.links[0])).toEqual(unkeyed);
    tap("Space", " ");

    tap("KeyE");
    expect(page.downloads[0].filename).toBe("levels.json");
    expect(readLevelsFile(page.downloads[0].text)).toEqual(local.levels);

    // Adding the same file again gives the level a new key, since its own is already used.
    page.file = page.downloads[0].text;
    tap("KeyI");
    await settle();
    expect(screen()).toMatchObject({ message: "Added 1 level" });
    expect(local.levels[0].key).toBe("CRADLING");
    expect(local.levels[1].key).toMatch(/^(?!CRADLING)[A-Z]{8}$/);
    expect(local.index).toBe(1);

    tap("Space", " ");
    tap("KeyK");
    answer("cradling", 8);
    expect(screen()).toMatchObject({ message: "Another level has that key" });
    tap("Space", " ");
    tap("KeyK");
    answer("", 8);
    expect(screen()).toMatchObject({ message: "A key must be eight letters" });

    tap("Space", " ");
    tap("KeyN");
    tap("ArrowLeft", "ArrowLeft", true);
    expect(local.levels.map((level) => level.name)).toEqual(["Cat's cradle", "New level", "Cat's cradle"]);
    expect(new Set(local.levels.map((level) => level.key)).size).toBe(3);
    expect(local.index).toBe(1);
    tap("KeyD");
    expect(local.level).toMatchObject({ name: "New level", key: expect.not.stringMatching(local.levels[1].key!) });
    tap("KeyU");
    tap("KeyX");
    expect(local.levels).toHaveLength(2);
    tap("KeyU");
    expect(local.levels).toHaveLength(3);
    tap("KeyY");
    expect(local.levels).toHaveLength(2);
    tap("KeyU");
    // A new change forgets what could be redone.
    tap("KeyN");
    tap("KeyY");
    expect(local.levels).toHaveLength(4);

    tap("KeyP");
    expect(page.playedLocalLevels).toBe(true);
  });

  it("draws the extra elements from a second page of the palette, which Tab shows", async () => {
    const { app, storage, snap, tap, drag } = await start();
    tap("KeyE");
    const local = app.localLevels;
    tap("Tab");
    for (let i = 2; i <= 8; i++) {
      tap(`Digit${i}`);
      drag(3, i);
    }
    // The selection stays in the same place when the page changes, and clicking chooses from the page shown.
    tap("Digit3");
    tap("Tab");
    drag(4, 2);
    tap("Tab");
    drag(15, 4);
    drag(5, 2);
    snap("editor-extra");
    const map = JSON.parse(storage.getItem("blots.levels.local")!).levels[0].map;
    expect(map.slice(3, 6)).toEqual(["#:;!E@e,%::::::::::#", "#:=::::::::::::::::#", "#:@::::::::::::::::#"]);
    expect(local.level.grid[2 + 4 * W]).toBe(Tile.Brick);
  });

  it("will not try or share a level without a blot", async () => {
    const { app, page, screen, tap, drag } = await start();
    tap("KeyE");
    tap("Digit2");
    drag(7, 9, 10);
    tap("KeyS");
    expect(screen()).toMatchObject({ message: ["This level cannot be played yet:", "there must be at least one blot"] });
    expect(page.links).toEqual([]);
    expect(app.localLevels.levels).toHaveLength(1);
  });

  it("offers a level from a link, to try or to add to your levels, or to edit if you have it already", async () => {
    const { app, screen, snap, run, tap } = await start("original");
    const [level] = sample.levels;
    app.openSharedLevel(level);
    snap("shared-level");
    tap("KeyT");
    expect(screen()?.constructor.name).toBe("TryScreen");
    run(10);
    tap("Escape");
    tap("KeyE");
    expect(screen()?.constructor.name).toBe("SharedLevelScreen");
    tap("KeyA");
    expect(app.localLevels.levels).toHaveLength(2);
    expect(app.localLevels.level).toMatchObject({ ...level, key: expect.stringMatching(/^[A-Z]{8}$/) });
    expect(screen()?.constructor.name).toBe("EditorScreen");

    // The same level again, from the start of your levels, can only be edited.
    app.localLevels.select(0);
    app.openSharedLevel(level);
    snap("shared-level-yours");
    tap("KeyA");
    expect(app.localLevels.levels).toHaveLength(2);
    tap("KeyE");
    expect(screen()?.constructor.name).toBe("EditorScreen");
    expect(app.localLevels.index).toBe(1);
  });

  it("opens on the last of your levels, so that a level from a link goes at the end", async () => {
    const storage = new FakeStorage();
    const before = new LocalLevels(storage);
    before.add([blankLevel(), blankLevel()]);
    const { app, tap } = await start("original", storage);
    expect(app.localLevels.index).toBe(2);
    app.openSharedLevel(sample.levels[0]);
    tap("KeyA");
    expect(app.localLevels.levels.map((level) => level.name)).toEqual(["New level", "New level", "New level", sample.levels[0].name]);
    expect(app.localLevels.index).toBe(3);
  });

  it("plays your levels as a game, with any changes from the editor", async () => {
    const storage = new FakeStorage();
    const { app, tap, answer } = await start(LOCAL_LEVELS, storage);
    expect(app.levels.levels.map((level) => level.name)).toEqual(["New level"]);
    tap("KeyE");
    tap("KeyR");
    answer("Mine", "New level".length);
    tap("Escape");
    expect(app.levels.levels.map((level) => level.name)).toEqual(["Mine"]);
    expect(new LocalLevels(storage).level.name).toBe("Mine");
  });
});
