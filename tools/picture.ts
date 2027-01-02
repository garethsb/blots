import { rgba, TRANSPARENT } from "../src/web/image.ts";

/** Helpers for drawing a theme's pictures, 16 × 16 pixels each; what is left unpainted is transparent. */

export const rgb = (r: number, g: number, b: number): number => rgba(r, g, b);

export type View = "front" | "side" | "back";

export class Picture {
  readonly px = new Uint32Array(16 * 16).fill(TRANSPARENT);

  set(x: number, y: number, c: number): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && x < 16 && y >= 0 && y < 16) this.px[x + y * 16] = c;
  }

  get(x: number, y: number): number {
    return x >= 0 && x < 16 && y >= 0 && y < 16 ? this.px[x + y * 16] : TRANSPARENT;
  }

  /** Colours each pixel by `colour(x, y)`, unless it returns null. */
  paint(colour: (x: number, y: number) => number | null): void {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const c = colour(x, y);
        if (c !== null) this.px[x + y * 16] = c;
      }
    }
  }

  /** Fills the pixels whose centres lie within the circle, coloured by `colour(dx, dy)` in radii. */
  disc(cx: number, cy: number, r: number, colour: (dx: number, dy: number) => number): void {
    this.ellipse(cx, cy, r, r, colour);
  }

  /** Fills the pixels whose centres lie within the ellipse, coloured by `colour(dx, dy)` in radii. */
  ellipse(cx: number, cy: number, rx: number, ry: number, colour: (dx: number, dy: number) => number): void {
    this.paint((x, y) => {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      return dx * dx + dy * dy <= 1 ? colour(dx, dy) : null;
    });
  }

  /** Fills a rectangle, from (x0, y0) to (x1, y1) inclusive. */
  rect(x0: number, y0: number, x1: number, y1: number, colour: number | ((x: number, y: number) => number)): void {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) this.set(x, y, typeof colour === "number" ? colour : colour(x, y));
    }
  }

  mirror(): Picture {
    const p = new Picture();
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px[15 - x + y * 16] = this.px[x + y * 16];
    return p;
  }
}

/**
 * How brightly a sphere is lit at (dx, dy), measured from its centre in radii, by a light from the
 * top left and in front: from 1, facing the light, to -1, facing away.
 */
export function sphereLight(dx: number, dy: number): number {
  const dz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
  return -0.5 * dx - 0.55 * dy + 0.67 * dz;
}

/** A shading for a sphere centred at (cx, cy) with radii (rx, ry), in three tones. */
export function shaded(cx: number, cy: number, rx: number, ry: number, light: number, main: number, dark: number): (x: number, y: number) => number {
  return (x, y) => {
    const l = sphereLight((x - cx) / rx, (y - cy) / ry);
    return l > 0.55 ? light : l > -0.2 ? main : dark;
  };
}

/** Draws a 16 × 16 map, one character per pixel, coloured by `key`; "." is left as it is. */
export function draw(p: Picture, rows: readonly string[], key: Record<string, (x: number, y: number) => number>): void {
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && p.set(x, y, key[ch](x, y))));
}
