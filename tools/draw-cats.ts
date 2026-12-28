/** Draws the cats theme's sprite sheet into themes/cats/sprites.png. Run with `npm run draw-cats`. */
import { writeFileSync } from "node:fs";
import { catsSheet } from "./cats.ts";
import { encodePng } from "./png.ts";

const path = new URL("../themes/cats/sprites.png", import.meta.url);
writeFileSync(path, encodePng(catsSheet()));
console.log(`Wrote ${path.pathname}`);
