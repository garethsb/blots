import { FRAMES_PER_SECOND, levelFromLink, parseCollection } from "../engine";
import { App, type Page } from "./app";
import { SCREEN_H, SCREEN_W } from "./draw";
import { Framebuffer } from "./framebuffer";
import type { Image } from "./image";
import { Keyboard, suicideKeyLabels } from "./keyboard";
import { LOCAL_LEVELS, localCollection, LocalLevels } from "./locallevels";
import { MessageScreen, type PointerInfo } from "./screens";
import { localiseScrollText } from "./scrolltext";
import { loadTheme } from "./theme";

const FRAME_MS = 1000 / FRAMES_PER_SECOND;
const MAX_CATCH_UP_FRAMES = 10;
const DEFAULT_FOLDER = "original";
const KEY_PARAM = "key=";
const LEVEL_PARAM = "level=";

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

/** A value in the page's link, such as the key in `#key=PREENING`, which starts a game at a level. */
function hashParam(name: string): string | null {
  const hash = location.hash.slice(1);
  return hash.startsWith(name) ? hash.slice(name.length) : null;
}

function showKey(key: string | null): void {
  history.replaceState(null, "", key ? `#${KEY_PARAM}${key}` : location.pathname + location.search);
}

/** Acts on the page's link: starting at a level's key, or offering a shared level. */
function followLink(app: App): void {
  const key = hashParam(KEY_PARAM);
  if (key && !app.startAtKey(key)) showKey(null);
  const link = hashParam(LEVEL_PARAM);
  if (link === null) return;
  try {
    app.openSharedLevel(levelFromLink(link));
  } catch (error) {
    app.show(new MessageScreen(app, ["This link to a level does not work:", (error as Error).message.slice(0, 38)], () => app.toTitle()));
  }
}

/** Mouse and touch on the canvas, in screen pixels. */
function trackPointer(app: App): void {
  const send = (type: PointerInfo["type"], e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) * SCREEN_W) / rect.width);
    const y = Math.floor(((e.clientY - rect.top) * SCREEN_H) / rect.height);
    app.pointer({ type, x, y, buttons: e.buttons });
  };
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    send("down", e);
  });
  canvas.addEventListener("pointermove", (e) => send("move", e));
  canvas.addEventListener("pointerup", (e) => send("up", e));
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
}

const page: Page = {
  download(filename, text) {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  openFile() {
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,application/json";
      input.addEventListener("change", async () => resolve((await input.files?.[0]?.text()) ?? null));
      input.addEventListener("cancel", () => resolve(null));
      input.click();
    });
  },
  /** The clipboard needs a secure page, which a local network address is not. */
  async shareLevel(link) {
    const hash = `#${LEVEL_PARAM}${link}`;
    try {
      await navigator.clipboard.writeText(location.href.replace(/#.*$/, "") + hash);
      return true;
    } catch {
      history.replaceState(null, "", hash);
      return false;
    }
  },
  playLocalLevels() {
    const params = new URLSearchParams(location.search);
    params.set("levels", LOCAL_LEVELS);
    location.assign(`${location.pathname}?${params}`);
  },
};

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
  const storage = localStorageIfAllowed();
  const keyboard = new Keyboard(window);
  let app: App;
  try {
    const [theme, levels, labels] = await Promise.all([
      loadTheme(themeFolder, (path) => fetchBytes(`themes/${path}`), decodeImage),
      collection === LOCAL_LEVELS
        ? localCollection(new LocalLevels(storage).levels)
        : fetchBytes(`levels/${collection}/levels.json`).then((bytes) => parseCollection(JSON.parse(new TextDecoder().decode(bytes)))),
      suicideKeyLabels(),
    ]);
    app = new App(theme, levels, keyboard, {
      storage,
      collection,
      scrolltext: localiseScrollText(theme.scrolltext, labels),
      onKey: showKey,
      page,
    });
  } catch (error) {
    message.textContent = (error as Error).message;
    return;
  }
  message.remove();

  followLink(app);
  addEventListener("hashchange", () => followLink(app));
  trackPointer(app);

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
