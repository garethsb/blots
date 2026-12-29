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
    for (let row = 0; row < h; row++) {
      const ty = y + row;
      if (ty < 0 || ty >= this.height) continue;
      for (let col = 0; col < w; col++) {
        const tx = x + col;
        if (tx < 0 || tx >= this.width) continue;
        const pixel = src.pixels[(sy + row) * src.width + sx + col];
        if (!over || !isTransparent(pixel)) this.pixels[ty * this.width + tx] = pixel;
      }
    }
  }

  present(image: ImageData): void {
    new Uint32Array(image.data.buffer).set(this.pixels);
  }
}
