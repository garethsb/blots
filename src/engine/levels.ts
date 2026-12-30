import { H, W } from "./rules.ts";
import { LEVEL_TILES, Tile, tileChar } from "./tiles.ts";

/** The longest time limit, in seconds, since the screens show it in three digits. */
export const MAX_TIME_LIMIT = 999;

export interface Level {
  name: string;
  /** Seconds allowed. */
  timeLimit: number;
  /** W × H cells, row by row from the top. */
  grid: Uint8Array;
  /** The password that starts a game at this level, if it has one. */
  key?: string;
}

export interface LevelCollection {
  name: string;
  levels: Level[];
}

/** A level as it is written in a collection's JSON file, with the board as rows of characters. */
export interface LevelJson {
  name: string;
  key?: string;
  time: number;
  map: string[];
}

export interface LevelCollectionJson {
  name: string;
  levels: LevelJson[];
}

/** Reads a row of a level map, in which each character's code is the tile it shows. */
export function parseRow(row: string): number[] {
  return Array.from(row, (ch) => (ch.length === 1 && LEVEL_TILES.has(ch.charCodeAt(0)) ? ch.charCodeAt(0) : -1));
}

export function parseLevel(json: LevelJson): Level {
  const { name, key, time, map } = json;
  if (typeof name !== "string" || !name) throw new Error("A level needs a name");
  if (key !== undefined && (typeof key !== "string" || !/^[A-Z]{8}$/.test(key))) throw new Error(`${name}: the key must be eight capital letters`);
  if (!Number.isInteger(time) || time < 1 || time > MAX_TIME_LIMIT) {
    throw new Error(`${name}: the time must be a whole number of seconds, from 1 to ${MAX_TIME_LIMIT}`);
  }
  if (!Array.isArray(map) || map.length !== H) throw new Error(`${name}: the map must have ${H} rows`);
  const grid = new Uint8Array(W * H);
  map.forEach((row, y) => {
    const cells = parseRow(row);
    if (cells.length !== W) throw new Error(`${name}: row ${y} must have ${W} cells`);
    cells.forEach((tile, x) => {
      if (tile < 0) throw new Error(`${name}: unknown character "${[...row][x]}" at ${x},${y}`);
      grid[x + y * W] = tile;
    });
  });
  return key === undefined ? { name, timeLimit: time, grid } : { name, timeLimit: time, grid, key };
}

export function levelToJson(level: Level): LevelJson {
  const map = [];
  for (let y = 0; y < H; y++) {
    map.push(Array.from(level.grid.subarray(y * W, (y + 1) * W), (tile) => (LEVEL_TILES.has(tile) ? tileChar(tile) : "?")).join(""));
  }
  const { name, key, timeLimit: time } = level;
  return key === undefined ? { name, time, map } : { name, key, time, map };
}

/**
 * What stops a level being played, or null if nothing does. A map can be read without being
 * playable, as a level being edited often is.
 */
export function levelProblem(level: Level): string | null {
  const count = (tile: number) => level.grid.filter((v) => v === tile).length;
  const blue = count(Tile.BlueStart);
  const red = count(Tile.RedStart);
  if (blue + red === 0) return "there must be at least one blot";
  if (blue > 1) return "there can only be one blue blot";
  if (red > 1) return "there can only be one red blot";
  return null;
}

export function parseCollection(json: LevelCollectionJson): LevelCollection {
  if (!Array.isArray(json.levels) || json.levels.length === 0) throw new Error("A collection needs at least one level");
  const levels = json.levels.map(parseLevel);
  const keys = new Set<string>();
  for (const level of levels) {
    const { name, key } = level;
    const problem = levelProblem(level);
    if (problem) throw new Error(`${name}: ${problem}`);
    if (key === undefined) continue;
    if (keys.has(key)) throw new Error(`${name}: the key ${key} is already used by another level`);
    keys.add(key);
  }
  return { name: json.name, levels };
}

/** The level a key starts at, as an index into the collection, or -1 if no level has that key. */
export function findKey(collection: LevelCollection, key: string): number {
  return collection.levels.findIndex((level) => level.key === key.toUpperCase());
}
