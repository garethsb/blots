import { FRAMES_PER_SECOND, parseCollection } from "../engine";
import { App } from "./app";
import { SCREEN_H, SCREEN_W } from "./draw";
import { Framebuffer } from "./framebuffer";
import type { Image } from "./image";
import { Keyboard, suicideKeyLabels } from "./keyboard";
import { localiseScrollText } from "./scrolltext";
import { loadTheme } from "./theme";

const FRAME_MS = 1000 / FRAMES_PER_SECOND;
const MAX_CATCH_UP_FRAMES = 10;
const DEFAULT_FOLDER = "original";
const KEY_PARAM = "key=";

const canvas = document.querySelector<HTMLCanvasElement>("#screen")!;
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
  const scale = Math.max(1, Math.floor(Math.min(innerWidth / SCREEN_W, innerHeight / SCREEN_H)));
  canvas.style.width = `${SCREEN_W * scale}px`;
  canvas.style.height = `${SCREEN_H * scale}px`;
}

/** The level key in the page's link, such as `#key=PREENING`, so that a link can start a game at a level. */
function linkedKey(): string | null {
  const hash = location.hash.slice(1);
  return hash.startsWith(KEY_PARAM) ? hash.slice(KEY_PARAM.length) : null;
}

function showKey(key: string | null): void {
  history.replaceState(null, "", key ? `#${KEY_PARAM}${key}` : location.pathname + location.search);
}

/** The folder a query parameter names, such as `?theme=cats` or `?levels=sample`, or "original" if it names none. */
function folderParam(params: URLSearchParams, name: string): string {
  const folder = params.get(name);
  return folder && /^[a-z0-9-]+$/.test(folder) ? folder : DEFAULT_FOLDER;
}

function localStorageIfAllowed(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function start(): Promise<void> {
  fit();
  addEventListener("resize", fit);

  const params = new URLSearchParams(location.search);
  const themeFolder = folderParam(params, "theme");
  const collection = folderParam(params, "levels");
  const keyboard = new Keyboard(window);
  let app: App;
  try {
    const [theme, levels, labels] = await Promise.all([
      loadTheme(themeFolder, (path) => fetchBytes(`themes/${path}`), decodeImage),
      fetchBytes(`levels/${collection}/levels.json`).then((bytes) => parseCollection(JSON.parse(new TextDecoder().decode(bytes)))),
      suicideKeyLabels(),
    ]);
    app = new App(theme, levels, keyboard, {
      storage: localStorageIfAllowed(),
      collection,
      scrolltext: localiseScrollText(theme.scrolltext, labels),
      onKey: showKey,
    });
  } catch (error) {
    message.textContent = (error as Error).message;
    return;
  }
  message.remove();

  const key = linkedKey();
  if (key && !app.startAtKey(key)) showKey(null);
  addEventListener("hashchange", () => {
    const key = linkedKey();
    if (key) app.startAtKey(key);
  });

  const fb = new Framebuffer(SCREEN_W, SCREEN_H);
  let last = performance.now();
  let pending = 0;
  const frame = (now: number) => {
    pending += now - last;
    last = now;
    if (pending > FRAME_MS * MAX_CATCH_UP_FRAMES) pending = FRAME_MS;
    while (pending >= FRAME_MS) {
      app.tick();
      keyboard.endFrame();
      pending -= FRAME_MS;
    }
    app.draw(fb);
    fb.present(image);
    context.putImageData(image, 0, 0);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

start();
