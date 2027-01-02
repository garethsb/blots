/** An image as 32-bit pixels, row by row, each the bytes R, G, B, A in memory order. */
export interface Image {
  width: number;
  height: number;
  pixels: Uint32Array;
}

/** Opaque black, in the platform's byte order. */
export const BLACK = rgba(0, 0, 0);
export const TRANSPARENT = rgba(0, 0, 0, 0);

/** A colour as a pixel, in the platform's byte order. */
export function rgba(r: number, g: number, b: number, a = 255): number {
  const pixel = new Uint32Array(1);
  new Uint8Array(pixel.buffer).set([r, g, b, a]);
  return pixel[0];
}

const ALPHA = rgba(0, 0, 0, 255);

/** Whether a pixel is fully transparent: pictures are either opaque or transparent, with nothing between. */
export function isTransparent(pixel: number): boolean {
  return (pixel & ALPHA) === 0;
}

export function newImage(width: number, height: number, fill = BLACK): Image {
  return { width, height, pixels: new Uint32Array(width * height).fill(fill) };
}
