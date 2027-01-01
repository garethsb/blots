import type { Image } from "./image";
import { FONT_COLUMNS, GLYPH_H, GLYPH_W, GLYPHS, ORIGINAL_SHEET_ROWS, SHEET_COLUMNS, SHEET_ROWS, SPRITE } from "./sheet";

export const CONGRATS_W = 320;
export const CONGRATS_H = 256;

/** A set of graphics for the game: see `sheet.ts` for the layout of its sprite sheet and font. */
export interface Theme {
  name: string;
  /** The sprite sheet, which can stop after `ORIGINAL_SHEET_ROWS`. */
  sprites: Image;
  font: Image;
  /** The picture shown after the last level. */
  congrats: Image;
  /** The text that scrolls along the bottom of the title screen. */
  scrolltext: string;
}

/**
 * A theme's `theme.json`, which names the theme's files. A theme can take any files it does not
 * have from the theme it extends.
 */
interface ThemeJson {
  name: string;
  extends?: string;
  sprites?: string;
  font?: string;
  congrats?: string;
  scrolltext?: string;
}

/** Turns the bytes of an image file into pixels. */
export type DecodeImage = (bytes: Uint8Array) => Promise<Image>;

/** Reads a file by its path in the themes folder, such as `original/theme.json`. */
export type ReadFile = (path: string) => Promise<Uint8Array>;

/** Loads a theme by the name of its folder in the themes folder. */
export async function loadTheme(folder: string, read: ReadFile, decode: DecodeImage): Promise<Theme> {
  const json: ThemeJson = JSON.parse(new TextDecoder().decode(await read(`${folder}/theme.json`)));
  const base = json.extends ? await loadTheme(json.extends, read, decode) : undefined;
  const image = async (file: string | undefined, what: keyof Theme, width: number, ...heights: number[]) => {
    if (!file) {
      if (!base) throw new Error(`The ${json.name} theme has no ${what}`);
      return base[what] as Image;
    }
    const image = await decode(await read(`${folder}/${file}`));
    if (image.width !== width || !heights.includes(image.height)) {
      throw new Error(`${folder}/${file} must be ${heights.map((height) => `${width} × ${height}`).join(" or ")} pixels`);
    }
    return image;
  };
  const text = async (file: string | undefined) => (file ? new TextDecoder().decode(await read(`${folder}/${file}`)).trim() : base?.scrolltext ?? "");
  return {
    name: json.name,
    sprites: await image(json.sprites, "sprites", SHEET_COLUMNS * SPRITE, SHEET_ROWS * SPRITE, ORIGINAL_SHEET_ROWS * SPRITE),
    font: await image(json.font, "font", FONT_COLUMNS * GLYPH_W, (GLYPHS / FONT_COLUMNS) * GLYPH_H),
    congrats: await image(json.congrats, "congrats", CONGRATS_W, CONGRATS_H),
    scrolltext: await text(json.scrolltext),
  };
}
