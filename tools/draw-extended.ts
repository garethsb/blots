/** Draws the extended theme's sprite sheet into themes/extended/sprites.png. Run with `npm run draw-extended`. */
import { readFileSync, writeFileSync } from "node:fs";
import { extendedSheet } from "./extended.ts";
import { decodePng, encodePng } from "./png.ts";

const original = decodePng(readFileSync(new URL("../themes/original/sprites.png", import.meta.url)));
const path = new URL("../themes/extended/sprites.png", import.meta.url);
writeFileSync(path, encodePng(extendedSheet(original)));
console.log(`Wrote ${path.pathname}`);
