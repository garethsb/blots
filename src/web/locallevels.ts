import { H, type Level, type LevelCollection, type LevelCollectionJson, levelProblem, levelToJson, parseLevel, Tile, W } from "../engine";
import type { Storage } from "./highscores";

/** The name `?levels=` gives to the levels made in the editor, which the browser keeps. */
export const LOCAL_LEVELS = "local";

/**
 * What the editor can draw with, in two pages: the original game's elements, then the extra
 * elements, each in the place of the original element it is most like.
 */
export const PALETTE: readonly (readonly number[])[] = [
  [Tile.Empty, Tile.Earth, Tile.Brick, Tile.Metal, Tile.Boulder, Tile.Bomb, Tile.BlueStart, Tile.RedStart],
  [Tile.Empty, Tile.Clay, Tile.Dynamite, Tile.SquareEmp, Tile.SteelBall, Tile.RoundEmp, Tile.Sand, Tile.Gunpowder],
];

/** The longest name, which fits the status bar. */
export const MAX_NAME = 30;

const STORAGE_KEY = "blots.levels.local";
const COLLECTION_NAME = "My levels";
const NEW_LEVEL_TIME = 120;
const UNDO_LIMIT = 100;
const KEY_LENGTH = 8;
const A = "A".charCodeAt(0);
const LETTERS = 26;

/** A new level: metal round the edge and earth inside, with the blots side by side. */
export function blankLevel(): Level {
  const grid = new Uint8Array(W * H).fill(Tile.Earth);
  for (let x = 0; x < W; x++) grid[x] = grid[x + (H - 1) * W] = Tile.Metal;
  for (let y = 0; y < H; y++) grid[y * W] = grid[W - 1 + y * W] = Tile.Metal;
  grid[9 + 7 * W] = Tile.BlueStart;
  grid[10 + 7 * W] = Tile.RedStart;
  return { name: "New level", timeLimit: NEW_LEVEL_TIME, grid };
}

function copyLevel(level: Level): Level {
  return { ...level, grid: Uint8Array.from(level.grid) };
}

/** Whether a name can be typed in the editor and shown in the game's font. */
export function validName(name: string): boolean {
  return name.length >= 1 && name.length <= MAX_NAME && /^[ -~]+$/.test(name);
}

/** Your levels as a collection file, the same as the files in `levels/`. */
export function localLevelsJson(levels: readonly Level[]): LevelCollectionJson {
  return { name: COLLECTION_NAME, levels: levels.map(levelToJson) };
}

/** Your levels to play as a game: those that can be played, in order. */
export function localCollection(levels: readonly Level[]): LevelCollection {
  const playable = levels.filter((level) => !levelProblem(level));
  if (playable.length === 0) throw new Error("None of your levels can be played yet");
  return { name: COLLECTION_NAME, levels: playable };
}

/** Your levels as they were, with the level being edited, for undo and redo. */
interface Snapshot {
  levels: Level[];
  index: number;
}

/**
 * The levels you are making, kept by the browser between visits. Each change is saved as it is
 * made, and can be undone until the page is closed.
 */
export class LocalLevels {
  levels: Level[];
  /** The level being edited, counting from 0: at first the last, so that new levels go at the end. */
  index: number;
  private readonly storage: Storage | null;
  private readonly undoStack: Snapshot[] = [];
  private readonly redoStack: Snapshot[] = [];

  constructor(storage: Storage | null) {
    this.storage = storage;
    this.levels = this.load();
    this.index = this.levels.length - 1;
  }

  get level(): Level {
    return this.levels[this.index];
  }

  select(index: number): void {
    this.index = Math.max(0, Math.min(this.levels.length - 1, index));
  }

  /**
   * Keeps the levels as they are, so that the change about to be made can be undone, and copies
   * the level being edited, so that the change does not alter what was kept.
   */
  beginChange(): void {
    this.undoStack.push({ levels: this.levels, index: this.index });
    if (this.undoStack.length > UNDO_LIMIT) this.undoStack.shift();
    this.redoStack.length = 0;
    this.levels = this.levels.slice();
    this.levels[this.index] = copyLevel(this.level);
  }

  /** Places a tile, as part of a change. A blot moves from wherever it was, since each blot starts in one place. */
  paint(x: number, y: number, tile: number): void {
    const { grid } = this.level;
    if (tile === Tile.BlueStart || tile === Tile.RedStart) {
      const old = grid.indexOf(tile);
      if (old >= 0) grid[old] = Tile.Empty;
    }
    grid[x + y * W] = tile;
  }

  /** Ends a change, saving the levels. */
  save(): void {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(localLevelsJson(this.levels)));
    } catch {
      // Storage can be full, or turned off; the levels last until the page is closed.
    }
  }

  undo(): boolean {
    return this.restore(this.undoStack, this.redoStack);
  }

  /** Makes a change again that was undone, unless another change has been made since. */
  redo(): boolean {
    return this.restore(this.redoStack, this.undoStack);
  }

  /** Goes back to the levels as they were kept in one stack, keeping them as they are in the other. */
  private restore(from: Snapshot[], to: Snapshot[]): boolean {
    const snapshot = from.pop();
    if (!snapshot) return false;
    to.push({ levels: this.levels, index: this.index });
    this.levels = snapshot.levels;
    this.index = snapshot.index;
    this.save();
    return true;
  }

  /** Changes the level being edited, such as its name, time limit or key. */
  update(change: Partial<Level>): void {
    this.beginChange();
    this.levels[this.index] = { ...this.level, ...change };
    this.save();
  }

  /** Whether another of your levels already has this key. */
  keyUsed(key: string): boolean {
    return this.levels.some((level, i) => i !== this.index && level.key === key);
  }

  /** Which of your levels has this name, time limit and map, whatever its key, or -1 if none does. */
  find(level: Level): number {
    return this.levels.findIndex((l) => l.name === level.name && l.timeLimit === level.timeLimit && l.grid.every((v, i) => v === level.grid[i]));
  }

  /** Adds levels after the one being edited, and edits the first of them. */
  add(levels: readonly Level[]): void {
    this.beginChange();
    this.levels.splice(this.index + 1, 0, ...withKeys(levels, this.levels));
    this.index++;
    this.save();
  }

  /** Adds a copy of the level being edited after it, with a key of its own. */
  duplicate(): void {
    const { key: _, ...level } = this.level;
    this.add([level]);
  }

  /** Removes the level being edited. Removing the last one leaves a new level in its place. */
  remove(): void {
    this.beginChange();
    this.levels.splice(this.index, 1);
    if (this.levels.length === 0) this.levels.push(...withKeys([blankLevel()], []));
    this.select(this.index);
    this.save();
  }

  /** Moves the level being edited earlier or later in the collection. */
  move(by: number): void {
    const to = this.index + by;
    if (to < 0 || to >= this.levels.length) return;
    this.beginChange();
    const [level] = this.levels.splice(this.index, 1);
    this.levels.splice(to, 0, level);
    this.index = to;
    this.save();
  }

  /** Reads the saved levels, giving keys to any without, or starts with a new level. */
  private load(): Level[] {
    const levels = this.read();
    const keyed = withKeys(levels, []);
    if (keyed.some((level, i) => level.key !== levels[i].key)) {
      this.levels = keyed;
      this.save();
    }
    return keyed;
  }

  /** Reads the saved levels, skipping any that cannot be read, or starts with a new level. */
  private read(): Level[] {
    let levels: Level[] = [];
    try {
      const json = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? "null") as LevelCollectionJson | null;
      if (Array.isArray(json?.levels)) {
        levels = json.levels.flatMap((level) => {
          try {
            return [parseLevel(level)];
          } catch {
            return [];
          }
        });
      }
    } catch {
      // Start again with a new level.
    }
    return levels.length > 0 ? levels : [blankLevel()];
  }
}

/**
 * Copies levels to go among others, giving a new key to each that has none, or one that is
 * already used. Keys are random, and can be changed in the editor.
 */
function withKeys(levels: readonly Level[], others: readonly Level[]): Level[] {
  const used = new Set(others.flatMap((level) => level.key ?? []));
  return levels.map((level) => {
    const copy = copyLevel(level);
    while (copy.key === undefined || used.has(copy.key)) copy.key = randomKey();
    used.add(copy.key);
    return copy;
  });
}

function randomKey(): string {
  return Array.from({ length: KEY_LENGTH }, () => String.fromCharCode(A + Math.floor(Math.random() * LETTERS))).join("");
}

/**
 * Reads the levels in a collection file, as the editor adds them: each must be readable, but
 * need not yet be playable, so that a file saved from the editor can always be opened again.
 */
export function readLevelsFile(text: string): Level[] {
  const json = JSON.parse(text) as LevelCollectionJson;
  if (!Array.isArray(json?.levels) || json.levels.length === 0) throw new Error("There are no levels in this file");
  return json.levels.map(parseLevel);
}
