import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** Folders of graphics and levels, which the game fetches at runtime rather than bundling. */
const CONTENT = ["themes", "levels"];

async function files(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(entries.map((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)])));
  return nested.flat();
}

/** Copies the themes and levels into the build, keeping their paths. Development serves them from the project folder. */
function copyContent(): Plugin {
  return {
    name: "copy-content",
    async generateBundle() {
      const root = import.meta.dirname;
      for (const folder of CONTENT) {
        for (const file of await files(resolve(root, folder))) {
          this.emitFile({ type: "asset", fileName: relative(root, file).replaceAll("\\", "/"), source: await readFile(file) });
        }
      }
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [copyContent()],
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});
