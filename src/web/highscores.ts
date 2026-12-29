export interface HighScore {
  name: string;
  score: number;
}

/** Somewhere to keep the table between visits, such as the browser's localStorage. */
export interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const ENTRIES = 10;

/** Where a collection of levels keeps its table, so that each collection has its own. */
export function highScoresKey(collection: string): string {
  return `blots.highscores.${collection}`;
}

/** The original's table, used until a score is saved. */
export function defaultHighScores(): HighScore[] {
  return Array.from({ length: ENTRIES }, (_, i) => ({ name: "AttoSoft", score: 2500 - 250 * i }));
}

export function loadHighScores(storage: Storage | null, key: string): HighScore[] {
  try {
    const saved: unknown = JSON.parse(storage?.getItem(key) ?? "null");
    if (Array.isArray(saved) && saved.length === ENTRIES && saved.every(isHighScore)) return saved;
  } catch {
    // Fall back to the original table.
  }
  return defaultHighScores();
}

/** Saves the table if it can: storage can be full, or turned off. */
export function saveHighScores(storage: Storage | null, key: string, scores: HighScore[]): void {
  try {
    storage?.setItem(key, JSON.stringify(scores));
  } catch {
    // The table lasts until the page is closed.
  }
}

export function qualifies(scores: HighScore[], score: number): boolean {
  return score > scores[scores.length - 1].score;
}

export function insertHighScore(scores: HighScore[], entry: HighScore): HighScore[] {
  const position = scores.findIndex((s) => entry.score > s.score);
  if (position < 0) return scores;
  return [...scores.slice(0, position), entry, ...scores.slice(position)].slice(0, scores.length);
}

function isHighScore(entry: unknown): entry is HighScore {
  const e = entry as HighScore;
  return typeof e?.name === "string" && Number.isInteger(e?.score);
}
