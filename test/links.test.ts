import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeLevel, encodeLevel, fromBase64Url, type Level, type LevelJson, levelFromLink, levelToLink, parseCollection, Tile, toBase64Url } from "../src/engine";

const readLevels = (collection: string) => parseCollection(JSON.parse(readFileSync(`levels/${collection}/levels.json`, "utf8"))).levels;

/** A level as a link carries it: without a key. */
const unkeyed = ({ key: _, ...level }: Level): Level => level;

describe("links to levels", () => {
  it("carry every level exactly, apart from its key", () => {
    for (const level of [...readLevels("sample"), ...readLevels("original")]) {
      expect(levelFromLink(levelToLink(level))).toEqual(unkeyed(level));
    }
  });

  it("are a version, the time, the name and a byte for each cell, in base64url", () => {
    const [level] = readLevels("original");
    const bytes = encodeLevel(level);
    expect(Array.from(bytes.subarray(0, 4))).toEqual([1, level.timeLimit & 0xff, level.timeLimit >> 8, level.name.length]);
    expect(new TextDecoder().decode(bytes.subarray(4, 4 + level.name.length))).toBe(level.name);
    expect(bytes.subarray(4 + level.name.length)).toEqual(level.grid);
    expect(levelToLink(level)).toBe(Buffer.from(bytes).toString("base64url"));
  });

  it("encode base64url as Node does, for every length of padding", () => {
    for (let length = 0; length < 10; length++) {
      const bytes = Uint8Array.from({ length }, (_, i) => (i * 97 + 200) & 0xff);
      const text = Buffer.from(bytes).toString("base64url");
      expect(toBase64Url(bytes)).toBe(text);
      expect(fromBase64Url(text)).toEqual(bytes);
    }
  });

  it("keep names in any language", () => {
    const level = { ...unkeyed(readLevels("sample")[0]), name: "Miaou, ronron 🐈" };
    expect(levelFromLink(levelToLink(level))).toEqual(level);
  });

  it("explain what is wrong with a link that does not work", () => {
    const level = unkeyed(readLevels("sample")[0]);
    const bytes = encodeLevel(level);
    const changed = (change: (bytes: Uint8Array) => void) => {
      const copy = bytes.slice();
      change(copy);
      return copy;
    };
    expect(() => levelFromLink(levelToLink(level).slice(0, -10))).toThrow("not complete");
    expect(() => levelFromLink(`${levelToLink(level)}!`)).toThrow("changed");
    expect(() => decodeLevel(changed((b) => (b[0] = 2)))).toThrow("different version");
    expect(() => decodeLevel(changed((b) => (b[4 + level.name.length] = 0)))).toThrow('unknown character "?" at 0,0');
    expect(() => decodeLevel(changed((b) => (b[1] = b[2] = 0)))).toThrow("from 1 to 999");
    const noBlots = changed((b) => b.forEach((v, i) => v === Tile.BlueStart || v === Tile.RedStart ? (b[i] = Tile.Earth) : 0));
    expect(() => decodeLevel(noBlots)).toThrow("at least one blot");
  });
});

describe("playable levels", () => {
  it("need a blot, and at most one of each", () => {
    const sample: LevelJson = JSON.parse(readFileSync("levels/sample/levels.json", "utf8")).levels[0];
    const map = (change: (row: string, y: number) => string) => ({ ...sample, map: sample.map.map(change) });
    const collection = (level: LevelJson) => parseCollection({ name: "Blots", levels: [level] });
    expect(collection(map((row) => row.replace("R", ":"))).levels).toHaveLength(1);
    expect(() => collection(map((row) => row.replace(/[BR]/g, ":")))).toThrow("at least one blot");
    expect(() => collection(map((row, y) => (y === 1 ? row.replace(":", "B") : row)))).toThrow("only be one blue blot");
  });
});
