const code = (ch: string): number => ch.charCodeAt(0);

/**
 * What a cell holds, as the character code of the character that shows it in a level map. The
 * first values are the elements a level is made of; the rest are states that cells pass through
 * while the game runs.
 */
export const Tile = {
  Empty: code("."),
  Earth: code(":"),
  Brick: code("="),
  Metal: code("#"),
  Boulder: code("o"),
  Bomb: code("*"),
  BlueStart: code("B"),
  RedStart: code("R"),
  /** A blot, or a cell reserved by a move in progress. */
  Occupied: code("+"),
  BlueEscaping: code("b"),
  RedEscaping: code("r"),
  /** A cell being vacated downwards or entered upwards. */
  Vacating: code("v"),
} as const;

/** The tiles a level can be made of. */
export const LEVEL_TILES: ReadonlySet<number> = new Set([
  Tile.Empty,
  Tile.Earth,
  Tile.Brick,
  Tile.Metal,
  Tile.Boulder,
  Tile.Bomb,
  Tile.BlueStart,
  Tile.RedStart,
]);

/** The character that shows a tile in a level map. */
export function tileChar(tile: number): string {
  return String.fromCharCode(tile);
}

/** Whether a tile is an object that falls when nothing holds it up. */
export function falls(tile: number): boolean {
  return tile === Tile.Bomb || tile === Tile.Boulder;
}
