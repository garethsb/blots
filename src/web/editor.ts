import { H, type Level, levelProblem, levelToLink, MAX_TIME_LIMIT, Simulation, stepLevel, Tile, W } from "../engine";
import type { App } from "./app";
import { drawBoard, drawCentred, drawLevel, drawLevelTile, drawPanelRow, drawStatusBar, drawText, pad, SCREEN_W } from "./draw";
import type { Framebuffer } from "./framebuffer";
import { rgba } from "./image";
import { blankLevel, MAX_NAME, localLevelsJson, PALETTE, readLevelsFile, validName } from "./locallevels";
import { drawFramedPanels, MessageScreen, type PointerInfo, PromptScreen, type Screen, type TextEntryOptions } from "./screens";
import { GLYPH_W, SPRITE } from "./sheet";

const STATUS_Y = H * SPRITE;
const HIGHLIGHT = rgba(255, 255, 255);
const LEVELS_FILE = "levels.json";

const HELP = [
  "Level editor",
  "Click to draw, right-click to clear",
  "1-8 or click below: what to draw",
  "Tab more things to draw",
  "Left, Right: previous or next level",
  "Shift+Left, Right: move this level",
  "N new   D duplicate   X delete",
  "R rename   L time limit   K key",
  "U undo   Y redo   T try this level",
  "S share a link to this level",
  "E save your levels to a file",
  "I add levels from a file",
  "P play your levels",
  "Esc title screen",
];

/** The level editor: your levels, one at a time, with what to draw with below. */
export class EditorScreen implements Screen {
  /** The palette page shown, and what is selected on it. */
  private page = 0;
  private selected = 1;
  private hover = -1;
  /** The tile being drawn while a button is held, or null. */
  private drawing: number | null = null;

  constructor(private readonly app: App) {}

  private get local() {
    return this.app.localLevels;
  }

  tick(): void {}

  draw(fb: Framebuffer): void {
    const { theme } = this.app;
    const { level, index, levels } = this.local;
    drawLevel(fb, theme, level.grid);
    if (this.hover >= 0) outline(fb, (this.hover % W) * SPRITE, Math.floor(this.hover / W) * SPRITE);
    drawPanelRow(fb, theme, STATUS_Y);
    const palette = PALETTE[this.page];
    palette.forEach((tile, i) => drawLevelTile(fb, theme, tile, i * SPRITE, STATUS_Y));
    outline(fb, this.selected * SPRITE, STATUS_Y);
    drawText(fb, theme, `${index + 1}/${levels.length} Time ${level.timeLimit}`, palette.length * SPRITE + 8, STATUS_Y);
    drawText(fb, theme, "H help", SCREEN_W - 6 * GLYPH_W, STATUS_Y);
  }

  pointer(e: PointerInfo): void {
    const onBoard = e.x >= 0 && e.x < W * SPRITE && e.y >= 0 && e.y < STATUS_Y;
    const cell = onBoard ? Math.floor(e.x / SPRITE) + Math.floor(e.y / SPRITE) * W : -1;
    this.hover = cell;
    if (e.type === "up") {
      if (this.drawing !== null) this.local.save();
      this.drawing = null;
      return;
    }
    if (e.type === "down" && !onBoard) {
      const i = Math.floor(e.x / SPRITE);
      if (e.y >= STATUS_Y && i < PALETTE[this.page].length) this.selected = i;
      return;
    }
    if (cell < 0 || !e.buttons) return;
    if (e.type === "down" || this.drawing === null) {
      this.local.beginChange();
      this.drawing = e.buttons & 2 ? Tile.Empty : PALETTE[this.page][this.selected];
    }
    this.local.paint(cell % W, Math.floor(cell / W), this.drawing);
  }

  press(e: KeyboardEvent): void {
    const { app, local } = this;
    const digit = /^Digit([1-9])$/.exec(e.code);
    if (digit && Number(digit[1]) <= PALETTE[this.page].length) {
      this.selected = Number(digit[1]) - 1;
      return;
    }
    switch (e.code) {
      case "Tab":
        this.page = (this.page + 1) % PALETTE.length;
        this.selected = Math.min(this.selected, PALETTE[this.page].length - 1);
        break;
      case "Escape":
        app.toTitle();
        break;
      case "KeyH":
        this.message(HELP);
        break;
      case "ArrowLeft":
      case "ArrowRight": {
        const by = e.code === "ArrowLeft" ? -1 : 1;
        if (e.shiftKey) local.move(by);
        else local.select(local.index + by);
        break;
      }
      case "KeyN":
        local.add([blankLevelLike(local.level)]);
        break;
      case "KeyD":
        local.duplicate();
        break;
      case "KeyX":
        local.remove();
        break;
      case "KeyU":
        local.undo();
        break;
      case "KeyY":
        local.redo();
        break;
      case "KeyR":
        this.ask("Level name:", MAX_NAME, { initial: local.level.name, keepCase: true }, (name) => {
          if (validName(name)) local.update({ name });
          return null;
        });
        break;
      case "KeyL":
        this.ask("Time limit in seconds:", 3, { initial: String(local.level.timeLimit), accepts: isDigit }, (text) => {
          const timeLimit = Number(text);
          if (timeLimit < 1 || timeLimit > MAX_TIME_LIMIT) return `The time must be 1 to ${MAX_TIME_LIMIT}`;
          local.update({ timeLimit });
          return null;
        });
        break;
      case "KeyK":
        this.ask("Key (8 letters):", 8, { initial: local.level.key ?? "", accepts: isLetter }, (key) => {
          if (key.length !== 8) return "A key must be eight letters";
          else if (local.keyUsed(key)) return "Another level has that key";
          else local.update({ key });
          return null;
        });
        break;
      case "KeyT":
        if (this.playable()) app.show(new TryScreen(app, local.level, () => app.show(this)));
        break;
      case "KeyS":
        if (this.playable()) this.share();
        break;
      case "KeyE":
        app.page?.download(LEVELS_FILE, `${JSON.stringify(localLevelsJson(local.levels), null, 2)}\n`);
        break;
      case "KeyI":
        this.importFile();
        break;
      case "KeyP":
        app.page?.playLocalLevels();
        break;
    }
  }

  /** Whether the level can be played, saying why not if it cannot. */
  private playable(): boolean {
    const problem = levelProblem(this.local.level);
    if (problem) this.message(["This level cannot be played yet:", problem]);
    return !problem;
  }

  private async share(): Promise<void> {
    const copied = await this.app.page?.shareLevel(levelToLink(this.local.level));
    this.message(copied ? "Link copied" : "The link is in the address bar");
  }

  private async importFile(): Promise<void> {
    const text = await this.app.page?.openFile();
    if (!text) return;
    try {
      const levels = readLevelsFile(text);
      this.local.add(levels);
      this.message(levels.length === 1 ? "Added 1 level" : `Added ${levels.length} levels`);
    } catch (error) {
      this.message(["This is not a levels file:", (error as Error).message.slice(0, 38)]);
    }
  }

  /** Asks a question, then comes back here, unless the answer gets a message in reply. */
  private ask(prompt: string, maxLength: number, options: TextEntryOptions, answer: (text: string) => string | null): void {
    this.app.show(
      new PromptScreen(this.app, prompt, maxLength, options, (text) => {
        const reply = text === null ? null : answer(text);
        if (reply) this.message(reply);
        else this.app.show(this);
      }),
    );
  }

  private message(text: string | readonly string[]): void {
    this.app.show(new MessageScreen(this.app, text, () => this.app.show(this)));
  }
}

/** A new level with the same time limit as the one before it. */
function blankLevelLike(level: Level): Level {
  return { ...blankLevel(), timeLimit: level.timeLimit };
}

/** Plays a level once, then says how it went and goes back. */
export class TryScreen implements Screen {
  private readonly sim: Simulation;

  constructor(
    private readonly app: App,
    private readonly level: Level,
    private readonly back: () => void,
  ) {
    this.sim = new Simulation(level);
  }

  tick(): void {
    const [blue, red] = this.app.keyboard.players();
    if (!stepLevel(this.sim, blue, red)) return;
    const result = this.sim.succeeded ? `Solved, with ${this.sim.time} seconds left` : "Not solved";
    this.app.show(new MessageScreen(this.app, result, this.back));
  }

  draw(fb: Framebuffer): void {
    drawBoard(fb, this.app.theme, this.sim);
    drawStatusBar(fb, this.app.theme, this.sim, this.level.name, 0);
  }

  press(e: KeyboardEvent): void {
    if (e.code === "Escape") this.back();
  }
}

/** A level from a link: try it, and add it to your levels, or edit it if you already have it. */
export class SharedLevelScreen implements Screen {
  /** Which of your levels this is, or -1 if you do not have it. */
  private readonly yours: number;

  constructor(
    private readonly app: App,
    private readonly level: Level,
  ) {
    this.yours = app.localLevels.find(level);
  }

  tick(): void {}

  draw(fb: Framebuffer): void {
    const { theme } = this.app;
    drawFramedPanels(fb, theme);
    drawCentred(fb, theme, "A level for you", 32);
    drawCentred(fb, theme, this.level.name, 64);
    drawCentred(fb, theme, `Time ${pad(this.level.timeLimit, 3)}`, 96);
    drawCentred(fb, theme, "T  Try it", 160);
    drawCentred(fb, theme, this.yours < 0 ? "A  Add it to your levels" : "E  Edit it in your levels", 192);
    drawCentred(fb, theme, "Esc  Title screen", 224);
  }

  press(e: KeyboardEvent): void {
    const { app } = this;
    if (e.code === "Escape") app.toTitle();
    else if (e.code === "KeyT") app.show(new TryScreen(app, this.level, () => app.show(this)));
    else if (e.code === "KeyA" && this.yours < 0) {
      app.localLevels.add([this.level]);
      app.openEditor();
    } else if (e.code === "KeyE" && this.yours >= 0) {
      app.localLevels.select(this.yours);
      app.openEditor();
    }
  }
}

function outline(fb: Framebuffer, x: number, y: number): void {
  fb.fill(x, y, SPRITE, 1, HIGHLIGHT);
  fb.fill(x, y + SPRITE - 1, SPRITE, 1, HIGHLIGHT);
  fb.fill(x, y, 1, SPRITE, HIGHLIGHT);
  fb.fill(x + SPRITE - 1, y, 1, SPRITE, HIGHLIGHT);
}

const isDigit = (ch: string) => ch >= "0" && ch <= "9";
const isLetter = (ch: string) => ch >= "A" && ch <= "Z";
