import type { Image } from "./image";
import { SHEET_COLUMNS, SHEET_ROWS, SPRITE } from "./sheet";

/** A set of graphics for the game: see `sheet.ts` for the layout of its sprite sheet. */
export interface Theme {
  name: string;
  sprites: Image;
}

/** A theme's `theme.json`. */
interface ThemeJson {
  name: string;
  sprites: string;
}

/** Turns the bytes of an image file into pixels. */
export type DecodeImage = (bytes: Uint8Array) => Promise<Image>;

/** Loads the theme in a folder, given a way to read each file by its path within the folder. */
export async function loadTheme(read: (path: string) => Promise<Uint8Array>, decode: DecodeImage): Promise<Theme> {
  const json: ThemeJson = JSON.parse(new TextDecoder().decode(await read("theme.json")));
  const sprites = await decode(await read(json.sprites));
  if (sprites.width !== SHEET_COLUMNS * SPRITE || sprites.height !== SHEET_ROWS * SPRITE) {
    throw new Error(`${json.sprites} must be ${SHEET_COLUMNS * SPRITE} × ${SHEET_ROWS * SPRITE} pixels`);
  }
  return { name: json.name, sprites };
}
