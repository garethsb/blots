import { BLACK, type Image, isTransparent } from "./image";

/** The screen, drawn a pixel at a time and then shown on a canvas. */
export class Framebuffer {
  readonly pixels: Uint32Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.pixels = new Uint32Array(width * height);
  }

  clear(colour = BLACK): void {
    this.pixels.fill(colour);
  }

  fill(x: number, y: number, w: number, h: number, colour: number): void {
    for (let row = Math.max(0, y); row < Math.min(this.height, y + h); row++) {
      const start = row * this.width;
      this.pixels.fill(colour, start + Math.max(0, x), start + Math.min(this.width, x + w));
    }
  }

  /** Copies the w × h block of `src` at (sx, sy) to (x, y). With `over`, transparent pixels are skipped. */
  blit(src: Image, sx: number, sy: number, w: number, h: number, x: number, y: number, over = false): void {
    const left = Math.max(0, -x);
    const right = Math.min(w, this.width - x);
    const top = Math.max(0, -y);
    const bottom = Math.min(h, this.height - y);
    if (left >= right) return;
    const from = src.pixels;
    const to = this.pixels;
    for (let row = top; row < bottom; row++) {
      const s = (sy + row) * src.width + sx;
      const t = (y + row) * this.width + x;
      if (!over) {
        to.set(from.subarray(s + left, s + right), t + left);
        continue;
      }
      for (let col = left; col < right; col++) {
        const pixel = from[s + col];
        if (!isTransparent(pixel)) to[t + col] = pixel;
      }
    }
  }

  present(image: ImageData): void {
    new Uint32Array(image.data.buffer).set(this.pixels);
  }
}
