import { FRAMES_PER_SECOND, H, parseCollection, W } from "../engine";
import { Framebuffer } from "./framebuffer";
import { Game } from "./game";
import type { Image } from "./image";
import { Keyboard } from "./keyboard";
import { SPRITE } from "./sheet";
import { loadTheme } from "./theme";

const FRAME_MS = 1000 / FRAMES_PER_SECOND;
const MAX_CATCH_UP_FRAMES = 10;
const SCREEN_W = W * SPRITE;
const SCREEN_H = H * SPRITE;

const canvas = document.querySelector<HTMLCanvasElement>("#screen")!;
const nameText = document.querySelector<HTMLElement>("#name")!;
const timeText = document.querySelector<HTMLElement>("#time")!;
const message = document.querySelector<HTMLElement>("#message")!;
canvas.width = SCREEN_W;
canvas.height = SCREEN_H;
const context = canvas.getContext("2d")!;
const image = context.createImageData(SCREEN_W, SCREEN_H);

async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  return new Uint8Array(await response.arrayBuffer());
}

async function decodeImage(bytes: Uint8Array): Promise<Image> {
  const bitmap = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>]));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext("2d")!;
  context.drawImage(bitmap, 0, 0);
  const data = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
  return { width: bitmap.width, height: bitmap.height, pixels: new Uint32Array(data.buffer) };
}

/** Scales the canvas by the largest whole number that fits, keeping pixels crisp. */
function fit(): void {
  const scale = Math.max(1, Math.floor(Math.min(innerWidth / SCREEN_W, (innerHeight - 64) / SCREEN_H)));
  canvas.style.width = `${SCREEN_W * scale}px`;
  canvas.style.height = `${SCREEN_H * scale}px`;
}

async function start(): Promise<void> {
  fit();
  addEventListener("resize", fit);

  const keyboard = new Keyboard(window);
  let game: Game;
  try {
    const theme = await loadTheme((path) => fetchBytes(`themes/cats/${path}`), decodeImage);
    const collection = parseCollection(JSON.parse(new TextDecoder().decode(await fetchBytes("levels/sample/levels.json"))));
    game = new Game(theme, keyboard, collection.levels[0]);
  } catch (error) {
    message.textContent = (error as Error).message;
    return;
  }

  const fb = new Framebuffer(SCREEN_W, SCREEN_H);
  let last = performance.now();
  let pending = 0;
  const frame = (now: number) => {
    pending += now - last;
    last = now;
    if (pending > FRAME_MS * MAX_CATCH_UP_FRAMES) pending = FRAME_MS;
    while (pending >= FRAME_MS) {
      game.tick();
      keyboard.endFrame();
      pending -= FRAME_MS;
    }
    game.draw(fb);
    fb.present(image);
    context.putImageData(image, 0, 0);
    const status = game.status;
    nameText.textContent = status.name;
    timeText.textContent = String(status.time);
    message.textContent = status.message ?? "";
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

start();
