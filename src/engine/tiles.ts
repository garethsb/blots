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
  SteelBall: code("@"),
  Clay: code(";"),
  Sand: code(","),
  Gunpowder: code("%"),
  Dynamite: code("!"),
  SquareEmp: code("E"),
  RoundEmp: code("e"),
  BlueStart: code("B"),
  RedStart: code("R"),
  /** A blot, or a cell reserved by a move in progress. */
  Occupied: code("+"),
  BlueEscaping: code("b"),
  RedEscaping: code("r"),
  /** A cell being vacated downwards or entered upwards. */
  Vacating: code("v"),
  /** `Occupied` and `Vacating`, for a move by something that is not explodable, so that explosions leave its cells reserved. */
  OccupiedNotExplodable: code("&"),
  VacatingNotExplodable: code("~"),
} as const;

/** The tiles a level can be made of. */
export const LEVEL_TILES: ReadonlySet<number> = new Set([
  Tile.Empty,
  Tile.Earth,
  Tile.Brick,
  Tile.Metal,
  Tile.Boulder,
  Tile.Bomb,
  Tile.SteelBall,
  Tile.Clay,
  Tile.Sand,
  Tile.Gunpowder,
  Tile.Dynamite,
  Tile.SquareEmp,
  Tile.RoundEmp,
  Tile.BlueStart,
  Tile.RedStart,
]);

/** The character that shows a tile in a level map. */
export function tileChar(tile: number): string {
  return String.fromCharCode(tile);
}

/** The four properties that describe an element. */
interface Properties {
  /** A neighbouring explosion sets it off. */
  explosive: boolean;
  /** Explosions remove it, whether its own or a neighbour's. */
  explodable: boolean;
  /** A blot can move into it, removing it. */
  diggable: boolean;
  /** It falls whenever the cell beneath it is empty. */
  falls: boolean;
}

const element = (explosive: boolean, explodable: boolean, diggable: boolean, falls: boolean): Properties => ({ explosive, explodable, diggable, falls });

const PROPERTIES: Partial<Record<number, Properties>> = {
  [Tile.Metal]: element(false, false, false, false),
  [Tile.SteelBall]: element(false, false, false, true),
  [Tile.Clay]: element(false, false, true, false),
  [Tile.Brick]: element(false, true, false, false),
  [Tile.Boulder]: element(false, true, false, true),
  [Tile.Earth]: element(false, true, true, false),
  [Tile.Sand]: element(false, true, true, true),
  [Tile.SquareEmp]: element(true, false, false, false),
  [Tile.RoundEmp]: element(true, false, false, true),
  [Tile.Dynamite]: element(true, true, false, false),
  [Tile.Bomb]: element(true, true, false, true),
  [Tile.Gunpowder]: element(true, true, true, true),
};

/** Whether a tile is an object that falls when nothing holds it up. */
export function falls(tile: number): boolean {
  return PROPERTIES[tile]?.falls ?? false;
}

export function diggable(tile: number): boolean {
  return PROPERTIES[tile]?.diggable ?? false;
}

export function explosive(tile: number): boolean {
  return PROPERTIES[tile]?.explosive ?? false;
}

/**
 * Anything that is not an element, such as a blot or a cell reserved by a move, is explodable,
 * unless it is reserved by a move of something that is not.
 */
export function explodable(tile: number): boolean {
  if (tile === Tile.OccupiedNotExplodable || tile === Tile.VacatingNotExplodable) return false;
  return PROPERTIES[tile]?.explodable ?? true;
}

/** Whether a blot can push it: it falls and cannot be dug. */
export function pushable(tile: number): boolean {
  return falls(tile) && !diggable(tile);
}

/** Whether it goes off when something lands on it, or when it lands: it is explosive and cannot be dug. */
export function explodesOnImpact(tile: number): boolean {
  return explosive(tile) && !diggable(tile);
}

/** What marks a cell entered by a move, for what the mover becomes when it stops: an element, or `Occupied` for a blot. */
export function occupiedBy(tile: number): number {
  return explodable(tile) ? Tile.Occupied : Tile.OccupiedNotExplodable;
}

/** What marks a cell being vacated downwards or entered upwards, for what the mover becomes when it stops. */
export function vacatingBy(tile: number): number {
  return explodable(tile) ? Tile.Vacating : Tile.VacatingNotExplodable;
}

export function isVacating(tile: number): boolean {
  return tile === Tile.Vacating || tile === Tile.VacatingNotExplodable;
}
