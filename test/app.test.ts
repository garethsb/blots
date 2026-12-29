import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCollection } from "../src/engine";
import { App } from "../src/web/app";
import { SCREEN_H, SCREEN_W } from "../src/web/draw";
import { Framebuffer } from "../src/web/framebuffer";
import { Keyboard } from "../src/web/keyboard";
import { localiseScrollText } from "../src/web/scrolltext";
import { encodePng } from "../tools/png";
import { readTheme } from "./themes.test";

/** Set BLOTS_SNAPSHOTS to a folder to save pictures of the screens this test visits. */
const SNAPSHOTS = process.env.BLOTS_SNAPSHOTS;

const readLevels = (collection: string) => parseCollection(JSON.parse(readFileSync(`levels/${collection}/levels.json`, "utf8")));

class FakeWindow extends EventTarget {
  key(type: "keydown" | "keyup", code: string, key = code): void {
    this.dispatchEvent(Object.assign(new Event(type), { code, key, repeat: false, preventDefault() {} }));
  }
}

class FakeStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

async function start(theme = "original", collection = "original", storage = new FakeStorage()) {
  const window = new FakeWindow();
  const keyboard = new Keyboard(window as unknown as Window);
  const keys: (string | null)[] = [];
  const app = new App(await readTheme(theme), readLevels(collection), keyboard, { storage, collection, onKey: (key) => keys.push(key) });
  const fb = new Framebuffer(SCREEN_W, SCREEN_H);
  if (SNAPSHOTS) mkdirSync(SNAPSHOTS, { recursive: true });
  const tap = (code: string, key = code) => {
    window.key("keydown", code, key);
    window.key("keyup", code, key);
  };
  return {
    app,
    storage,
    keys,
    window,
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
    type(text: string) {
      for (const ch of text) tap(`Key${ch.toUpperCase()}`, ch);
    },
  };
}

describe("the game", () => {
  it("names the self-destruct keys in the scroll text as they appear on the player's keyboard", async () => {
    const { scrolltext } = await readTheme("original");
    expect(scrolltext).toContain("press <BACKSPACE>+\\, and to blow up Red Blot use <TAB>+~");
    expect(localiseScrollText(scrolltext, { blue: "#", red: "`" })).toContain("press <BACKSPACE>+#, and to blow up Red Blot use <TAB>+`");
  });

  it("runs from the title screen into level 1 and back, telling the page each level's key", async () => {
    const { app, keys, window, snap, run, tap } = await start();
    run(1500);
    snap("title");
    tap("KeyH");
    snap("highscores");
    tap("Space", " ");
    run(1);
    tap("Space", " ");
    snap("prelevel");
    expect(app.game).toEqual({ level: 1, score: 0, lives: 5 });
    expect(keys).toEqual([null, "PREENING"]);
    tap("Enter");
    run(2);
    snap("level1");
    window.key("keydown", "ArrowRight");
    run(40);
    window.key("keyup", "ArrowRight");
    run(4);
    snap("level1-moved");
    tap("Escape");
    run(100);
    expect(keys).toEqual([null, "PREENING", null]);
  });

  it("starts at the level whose key is typed", async () => {
    const { app, keys, tap, type } = await start();
    tap("KeyK");
    type("turnoffs");
    tap("Enter");
    expect(app.game.level).toBe(2);
    expect(keys).toEqual(["TURNOFFS"]);
    expect(app.startAtKey("NOTAKEY!")).toBe(false);
  });

  it("saves a high score at the end of the game, then offers to continue from the same level", async () => {
    const { app, storage, window, snap, run, tap, type } = await start("cats");
    run(500);
    snap("cats-title");
    tap("Space", " ");
    app.game.score = 2600;
    for (let life = 5; life > 0; life--) {
      expect(app.game.lives).toBe(life);
      tap("Space", " ");
      run(1);
      if (life === 5) snap("cats-playing");
      for (const code of ["Backspace", "Backslash", "Tab", "Backquote"]) window.key("keydown", code);
      run(50);
      for (const code of ["Backspace", "Backslash", "Tab", "Backquote"]) window.key("keyup", code);
    }
    type("gareth");
    tap("Enter");
    snap("cats-highscores");
    expect(JSON.parse(storage.getItem("blots.highscores.original")!)[0]).toEqual({ name: "GARETH", score: 2600 });
    expect(app.highScores[0].name).toBe("GARETH");
    tap("Space", " ");
    snap("cats-continue");
    tap("KeyY");
    expect(app.game).toEqual({ level: 1, score: 0, lives: 5 });
  });

  it("plays another collection, such as the sample level, with its own high-score table", async () => {
    const storage = new FakeStorage();
    storage.setItem("blots.highscores.original", JSON.stringify(Array.from({ length: 10 }, () => ({ name: "GARETH", score: 9999 }))));
    const { app, keys, snap, tap } = await start("cats", "sample", storage);
    expect(app.highScores[0]).toEqual({ name: "AttoSoft", score: 2500 });
    tap("Space", " ");
    snap("sample-prelevel");
    expect(app.level.name).toBe("Meow, purr, hiss, yowl");
    expect(keys).toEqual([null]);
  });
});
