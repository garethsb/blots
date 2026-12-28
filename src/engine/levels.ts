import { H, W } from "./rules.ts";
import { LEVEL_TILES, tileChar } from "./tiles.ts";

export interface Level {
  name: string;
  /** Seconds allowed. */
  timeLimit: number;
  /** W × H cells, row by row from the top. */
  grid: Uint8Array;
}

export interface LevelCollection {
  name: string;
  levels: Level[];
}

/** A level as it is written in a collection's JSON file, with the board as rows of characters. */
export interface LevelJson {
  name: string;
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
  const { name, time, map } = json;
  if (typeof name !== "string" || !name) throw new Error("A level needs a name");
  if (!Number.isInteger(time) || time < 1) throw new Error(`${name}: the time must be a whole number of seconds`);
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
  return { name, timeLimit: time, grid };
}

export function levelToJson(level: Level): LevelJson {
  const map = [];
  for (let y = 0; y < H; y++) {
    map.push(Array.from(level.grid.subarray(y * W, (y + 1) * W), (tile) => (LEVEL_TILES.has(tile) ? tileChar(tile) : "?")).join(""));
  }
  return { name: level.name, time: level.timeLimit, map };
}

export function parseCollection(json: LevelCollectionJson): LevelCollection {
  if (!Array.isArray(json.levels) || json.levels.length === 0) throw new Error("A collection needs at least one level");
  return { name: json.name, levels: json.levels.map(parseLevel) };
}
