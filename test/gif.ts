/**
 * A minimal animated GIF encoder. Frames are 32-bit pixels, which share one palette of at most
 * 256 colours. Each frame after the first is cropped to the rectangle that changed.
 */
export class GifEncoder {
  private readonly frames: Uint8Array[] = [];
  private readonly colours = new Map<number, number>();
  private previous: Uint32Array | null = null;
  readonly width: number;
  readonly height: number;
  private readonly scale: number;

  /** Frames are `width` × `height` pixels, and are written `scale` times as large. */
  constructor(width: number, height: number, scale = 1) {
    this.width = width * scale;
    this.height = height * scale;
    this.scale = scale;
  }

  /** Adds a frame shown for `delay` hundredths of a second. */
  add(frame: Uint32Array, delay: number): void {
    const { width: w, height: h, scale } = this;
    const pixels = scale === 1 ? frame : new Uint32Array(w * h);
    if (scale > 1) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) pixels[y * w + x] = frame[Math.floor(y / scale) * (w / scale) + Math.floor(x / scale)];
      }
    }
    let [x0, y0, x1, y1] = [0, 0, w - 1, h - 1];
    const prev = this.previous;
    if (prev) {
      [x0, y0, x1, y1] = [w, h, -1, -1];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (pixels[y * w + x] === prev[y * w + x]) continue;
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
      }
      if (x1 < 0) [x0, y0, x1, y1] = [0, 0, 0, 0];
    }
    this.previous = Uint32Array.from(pixels);

    const cw = x1 - x0 + 1;
    const ch = y1 - y0 + 1;
    const indices = new Uint8Array(cw * ch);
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) indices[y * cw + x] = this.index(pixels[(y0 + y) * w + x0 + x]);
    }
    this.frames.push(
      Uint8Array.from([0x21, 0xf9, 0x04, 0x04, delay & 0xff, delay >> 8, 0, 0]),
      Uint8Array.from([0x2c, ...u16(x0), ...u16(y0), ...u16(cw), ...u16(ch), 0]),
      Uint8Array.from([8]),
      subBlocks(lzw(indices)),
    );
  }

  finish(): Uint8Array {
    const header = Uint8Array.from([...Array.from("GIF89a", (c) => c.charCodeAt(0)), ...u16(this.width), ...u16(this.height), 0xf7, 0, 0]);
    const palette = new Uint8Array(256 * 3);
    for (const [pixel, i] of this.colours) palette.set([pixel & 0xff, (pixel >>> 8) & 0xff, (pixel >>> 16) & 0xff], i * 3);
    const loop = Uint8Array.from([0x21, 0xff, 0x0b, ...Array.from("NETSCAPE2.0", (c) => c.charCodeAt(0)), 3, 1, 0, 0, 0]);
    return concat([header, palette, loop, ...this.frames, Uint8Array.from([0x3b])]);
  }

  private index(pixel: number): number {
    let i = this.colours.get(pixel);
    if (i === undefined) {
      if (this.colours.size === 256) throw new Error("A GIF can have at most 256 colours");
      i = this.colours.size;
      this.colours.set(pixel, i);
    }
    return i;
  }
}

const u16 = (n: number) => [n & 0xff, n >> 8];

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function lzw(indices: Uint8Array): Uint8Array {
  const CLEAR = 256;
  const END = 257;
  const out: number[] = [];
  let bits = 0;
  let acc = 0;
  let size = 9;
  const emit = (code: number) => {
    acc |= code << bits;
    bits += size;
    while (bits >= 8) {
      out.push(acc & 0xff);
      acc >>>= 8;
      bits -= 8;
    }
  };
  let dict = new Map<number, number>();
  let next = 258;
  emit(CLEAR);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const code = dict.get(key);
    if (code !== undefined) {
      prefix = code;
      continue;
    }
    emit(prefix);
    if (next < 4096) {
      dict.set(key, next++);
      if (next > 1 << size && size < 12) size++;
    } else {
      emit(CLEAR);
      dict = new Map();
      next = 258;
      size = 9;
    }
    prefix = k;
  }
  emit(prefix);
  emit(END);
  if (bits > 0) out.push(acc & 0xff);
  return Uint8Array.from(out);
}

function subBlocks(data: Uint8Array): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < data.length; i += 255) {
    const block = data.subarray(i, i + 255);
    out.push(block.length, ...block);
  }
  out.push(0);
  return Uint8Array.from(out);
}
