import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "../src/web/app";
import { loadTheme } from "../src/web/theme";
import { decodePng } from "../tools/png";

export const readTheme = (folder: string) =>
  loadTheme(folder, async (path) => new Uint8Array(readFileSync(join("themes", path))), async (bytes) => decodePng(bytes));

/** Stands in for the browser window, to send the game key presses. */
export class FakeWindow extends EventTarget {
  key(type: "keydown" | "keyup", code: string, key = code, shiftKey = false): void {
    this.dispatchEvent(Object.assign(new Event(type), { code, key, shiftKey, repeat: false, preventDefault() {} }));
  }
}

export class FakeStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

/** Stands in for the page around the game, keeping what the editor saves and shares. */
export class FakePage implements Page {
  readonly downloads: { filename: string; text: string }[] = [];
  readonly links: string[] = [];
  /** The text of the next file the player chooses. */
  file: string | null = null;
  playedLocalLevels = false;

  download(filename: string, text: string): void {
    this.downloads.push({ filename, text });
  }
  async openFile(): Promise<string | null> {
    return this.file;
  }
  async shareLevel(link: string): Promise<boolean> {
    this.links.push(link);
    return true;
  }
  playLocalLevels(): void {
    this.playedLocalLevels = true;
  }
}
