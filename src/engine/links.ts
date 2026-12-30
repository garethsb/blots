import { type Level, levelProblem, levelToJson, MAX_TIME_LIMIT, parseLevel } from "./levels.ts";
import { H, W } from "./rules.ts";

/**
 * A level for a link, as bytes: the format version, the time limit (two bytes, low first), the
 * name's length and the name in UTF-8, then each cell's tile, row by row from the top. Keys
 * belong to collections, so a single level has none.
 */
const VERSION = 1;
const MAX_NAME_BYTES = 255;

const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function encodeLevel(level: Level): Uint8Array {
  const name = utf8Encode(level.name);
  if (name.length > MAX_NAME_BYTES) throw new Error(`${level.name}: the name is too long to share`);
  if (level.timeLimit > MAX_TIME_LIMIT) throw new Error(`${level.name}: the time is too long to share`);
  const bytes = new Uint8Array(4 + name.length + W * H);
  bytes[0] = VERSION;
  bytes[1] = level.timeLimit & 0xff;
  bytes[2] = level.timeLimit >> 8;
  bytes[3] = name.length;
  bytes.set(name, 4);
  bytes.set(level.grid, 4 + name.length);
  return bytes;
}

/** Reads a level written by `encodeLevel`, checking it as a collection's level would be checked. */
export function decodeLevel(bytes: Uint8Array): Level {
  if (bytes[0] !== VERSION) throw new Error("This level was shared by a different version of the game");
  const nameLength = bytes[3];
  if (bytes.length !== 4 + nameLength + W * H) throw new Error("This level is not complete");
  let name: string;
  try {
    name = utf8Decode(bytes.subarray(4, 4 + nameLength));
  } catch {
    throw new Error("This level's name is not readable");
  }
  const grid = bytes.slice(4 + nameLength);
  const level = parseLevel(levelToJson({ name, timeLimit: bytes[1] | (bytes[2] << 8), grid }));
  const problem = levelProblem(level);
  if (problem) throw new Error(`${name}: ${problem}`);
  return level;
}

/** A level as text for the address, in base64url. */
export function levelToLink(level: Level): string {
  return toBase64Url(encodeLevel(level));
}

export function levelFromLink(text: string): Level {
  return decodeLevel(fromBase64Url(text));
}

export function toBase64Url(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const chars = Math.min(4, Math.ceil(((bytes.length - i) * 8) / 6));
    for (let j = 0; j < chars; j++) text += BASE64URL[(n >> (18 - 6 * j)) & 63];
  }
  return text;
}

export function fromBase64Url(text: string): Uint8Array {
  if (text.length % 4 === 1) throw new Error("This link is not complete");
  const bytes = new Uint8Array(Math.floor((text.length * 6) / 8));
  let bits = 0;
  let value = 0;
  let out = 0;
  for (const ch of text) {
    const digit = BASE64URL.indexOf(ch);
    if (digit < 0) throw new Error("This link has been changed");
    value = ((value << 6) | digit) & 0xffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[out++] = value >> bits;
    }
  }
  return bytes;
}

/** UTF-8 by way of URI encoding, since the engine does without browser and Node APIs. */
function utf8Encode(text: string): Uint8Array {
  const parts = encodeURIComponent(text).match(/%..|./gs) ?? [];
  return Uint8Array.from(parts, (part) => (part.length === 3 ? parseInt(part.slice(1), 16) : part.charCodeAt(0)));
}

function utf8Decode(bytes: Uint8Array): string {
  return decodeURIComponent(Array.from(bytes, (b) => `%${b.toString(16).padStart(2, "0")}`).join(""));
}
