import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("the engine", () => {
  it("runs in Node.js as it is, without building", () => {
    const script = `
      import { parseCollection, replayLevel } from "./src/engine/index.ts";
      import { readFileSync } from "node:fs";
      const level = parseCollection(JSON.parse(readFileSync("levels/sample/levels.json", "utf8"))).levels[0];
      console.log(JSON.stringify(replayLevel(level, [])));
    `;
    const output = execFileSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8" });
    expect(JSON.parse(output)).toMatchObject({ succeeded: false, timeRemaining: 0 });
  });
});
