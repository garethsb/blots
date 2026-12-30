import { H, Simulation, W } from "../engine";
import type { App } from "./app";
import { drawBoard, drawCentred, drawPanelRow, drawSprite, drawStatusBar, drawText, pad, SCREEN_H, SCREEN_W } from "./draw";
import type { Framebuffer } from "./framebuffer";
import { MODIFIERS } from "./keyboard";
import { SPRITE, Thing, THINGS_ROW } from "./sheet";
import type { Theme } from "./theme";
import { Title } from "./title";

/** A mouse or touch event, in screen pixels. */
export interface PointerInfo {
  type: "down" | "move" | "up";
  x: number;
  y: number;
  /** As in `PointerEvent.buttons`: 1 for the primary button, 2 for the secondary. */
  buttons: number;
}

export interface Screen {
  tick(): void;
  draw(fb: Framebuffer): void;
  press(e: KeyboardEvent): void;
  pointer?(e: PointerInfo): void;
}

/**
 * The title screen: H shows the high scores, K asks for a key, E opens the level editor, and any
 * other key starts at the first level.
 */
export class TitleScreen implements Screen {
  private readonly title: Title;

  constructor(private readonly app: App) {
    this.title = new Title(app.theme, app.scrolltext);
  }

  tick(): void {
    this.title.tick();
  }

  draw(fb: Framebuffer): void {
    this.title.draw(fb);
  }

  press(e: KeyboardEvent): void {
    if (MODIFIERS.has(e.code) || e.code === "Escape") return;
    if (e.code === "KeyH") this.app.show(new HighScoreScreen(this.app, () => this.app.toTitle()));
    else if (e.code === "KeyK") this.app.show(new KeyEntryScreen(this.app));
    else if (e.code === "KeyE") this.app.openEditor();
    else this.app.startGame(1);
  }
}

/** A metal frame round the screen, with a panel for text on every other row inside it. */
export function drawFramedPanels(fb: Framebuffer, theme: Theme): void {
  fb.clear();
  for (let y = 2 * SPRITE; y <= 14 * SPRITE; y += 2 * SPRITE) drawPanelRow(fb, theme, y);
  for (let i = 0; i < W; i++) {
    drawSprite(fb, theme, THINGS_ROW, Thing.Metal, i * SPRITE, 0);
    drawSprite(fb, theme, THINGS_ROW, Thing.Metal, i * SPRITE, SCREEN_H - SPRITE);
  }
  for (let j = 1; j < H; j++) {
    drawSprite(fb, theme, THINGS_ROW, Thing.Metal, 0, j * SPRITE);
    drawSprite(fb, theme, THINGS_ROW, Thing.Metal, SCREEN_W - SPRITE, j * SPRITE);
  }
}

/** The level's number, name, time limit and key, with the score and lives so far. */
export class PreLevelScreen implements Screen {
  constructor(private readonly app: App) {}

  tick(): void {}

  draw(fb: Framebuffer): void {
    const { app } = this;
    const { theme, game, level } = app;
    drawFramedPanels(fb, theme);
    drawText(fb, theme, `Screen ${pad(game.level, 3)}`, 108, 32);
    drawCentred(fb, theme, level.name, 64);
    drawText(fb, theme, `Time   ${pad(level.timeLimit, 3)}`, 108, 96);
    drawText(fb, theme, `Score  ${pad(game.score, 6)}`, 108, 128);
    drawText(fb, theme, `Lives  ${game.lives}`, 108, 160);
    if (level.key) drawText(fb, theme, `Key ${level.key}`, 108, 192);
    drawText(fb, theme, "Press any key...", 96, 224);
  }

  press(e: KeyboardEvent): void {
    if (MODIFIERS.has(e.code)) return;
    if (e.code === "Escape") this.app.toTitle();
    else this.app.show(new PlayScreen(this.app));
  }
}

export class PlayScreen implements Screen {
  private readonly sim: Simulation;

  constructor(private readonly app: App) {
    this.sim = new Simulation(app.level);
  }

  tick(): void {
    const [blue, red] = this.app.keyboard.players();
    this.sim.step(blue, red);
    if (this.sim.freeze === 0 && this.sim.finished) this.app.levelFinished(this.sim.succeeded, this.sim.time);
  }

  draw(fb: Framebuffer): void {
    drawBoard(fb, this.app.theme, this.sim);
    drawStatusBar(fb, this.app.theme, this.sim, this.app.level.name, this.app.game.score);
  }

  press(e: KeyboardEvent): void {
    if (e.code === "Escape") this.app.toTitle();
  }
}

export interface TextEntryOptions {
  initial?: string;
  /** Keeps letters as they are typed, rather than in capitals. */
  keepCase?: boolean;
  /** Which characters can be typed; any printable character, if not given. */
  accepts?: (ch: string) => boolean;
}

/** Typed text entry, as used for the level key, the high-score name and the editor's questions. */
abstract class TextEntryScreen implements Screen {
  protected text: string;

  constructor(
    protected readonly app: App,
    private readonly prompt: string,
    private readonly maxLength: number,
    private readonly options: TextEntryOptions = {},
  ) {
    this.text = options.initial ?? "";
  }

  tick(): void {}

  draw(fb: Framebuffer): void {
    const { theme } = this.app;
    fb.clear();
    drawPanelRow(fb, theme, 32);
    drawPanelRow(fb, theme, 64);
    drawText(fb, theme, this.prompt, 48, 32);
    drawText(fb, theme, this.text + "_", 48, 64);
  }

  press(e: KeyboardEvent): void {
    if (e.code === "Enter" || e.code === "NumpadEnter") {
      this.submit();
    } else if (e.code === "Backspace" || e.code === "Delete") {
      this.text = this.text.slice(0, -1);
    } else if (e.key.length === 1 && e.key >= " " && e.key <= "~" && this.text.length < this.maxLength) {
      const ch = this.options.keepCase ? e.key : e.key.toUpperCase();
      if (this.options.accepts?.(ch) ?? true) this.text += ch;
    }
  }

  protected abstract submit(): void;
}

/** Asks a question, giving the answer, or null if Escape is pressed. */
export class PromptScreen extends TextEntryScreen {
  constructor(
    app: App,
    prompt: string,
    maxLength: number,
    options: TextEntryOptions,
    private readonly done: (text: string | null) => void,
  ) {
    super(app, prompt, maxLength, options);
  }

  press(e: KeyboardEvent): void {
    if (e.code === "Escape") this.done(null);
    else super.press(e);
  }

  protected submit(): void {
    this.done(this.text);
  }
}

class KeyEntryScreen extends TextEntryScreen {
  constructor(app: App) {
    super(app, "Enter key: ", 8);
  }

  protected submit(): void {
    if (this.text.length !== 8) return;
    if (!this.app.startAtKey(this.text)) this.app.show(new MessageScreen(this.app, "Key not found", () => this.app.toTitle()));
  }
}

export class NameEntryScreen extends TextEntryScreen {
  constructor(
    app: App,
    private readonly done: (name: string) => void,
  ) {
    super(app, "Please type your name: ", 16);
  }

  protected submit(): void {
    this.done(this.text);
  }
}

/** A line of text, or a list of lines, until a key is pressed. */
export class MessageScreen implements Screen {
  constructor(
    private readonly app: App,
    private readonly message: string | readonly string[],
    private readonly done: () => void,
  ) {}

  tick(): void {}

  draw(fb: Framebuffer): void {
    const { theme } = this.app;
    fb.clear();
    if (typeof this.message === "string") {
      drawPanelRow(fb, theme, 32);
      drawText(fb, theme, this.message, 48, 32);
      return;
    }
    this.message.forEach((line, i) => {
      const y = (i + 1) * SPRITE;
      drawPanelRow(fb, theme, y);
      drawText(fb, theme, line, 8, y);
    });
  }

  press(e: KeyboardEvent): void {
    if (!MODIFIERS.has(e.code)) this.done();
  }
}

export class HighScoreScreen implements Screen {
  constructor(
    private readonly app: App,
    private readonly done: () => void,
  ) {}

  tick(): void {}

  draw(fb: Framebuffer): void {
    const { theme } = this.app;
    fb.clear();
    drawPanelRow(fb, theme, 16);
    drawText(fb, theme, "High Scores", 116, 16);
    this.app.highScores.forEach((entry, i) => {
      const y = 48 + i * 16;
      drawPanelRow(fb, theme, y);
      drawText(fb, theme, entry.name, 32, y);
      drawText(fb, theme, pad(entry.score, 6), 240, y);
    });
  }

  press(e: KeyboardEvent): void {
    if (!MODIFIERS.has(e.code)) this.done();
  }
}

/** "Continue (Y / N)", drawn over whatever was on the screen before. */
export class ContinueScreen implements Screen {
  constructor(
    private readonly app: App,
    private readonly behind: Screen,
  ) {}

  tick(): void {}

  draw(fb: Framebuffer): void {
    this.behind.draw(fb);
    drawPanelRow(fb, this.app.theme, 128);
    drawText(fb, this.app.theme, "Continue (Y / N)", 96, 128);
  }

  press(e: KeyboardEvent): void {
    if (e.code === "KeyY") this.app.continueGame();
    else if (e.code === "KeyN") this.app.toTitle();
  }
}

/** The congratulations picture, revealed from the centre outwards after the last level. */
export class CongratsScreen implements Screen {
  private frames = 0;

  constructor(
    private readonly app: App,
    private readonly done: () => void,
  ) {}

  tick(): void {
    this.frames++;
  }

  draw(fb: Framebuffer): void {
    fb.clear();
    const step = Math.min(16, Math.floor(this.frames / 2) + 1);
    const a = step * 10;
    const b = step * 8;
    const x = (SCREEN_W >> 1) - a;
    const y = (SCREEN_H >> 1) - b;
    fb.blit(this.app.theme.congrats, x, y, a * 2, b * 2, x, y);
  }

  press(e: KeyboardEvent): void {
    if (this.frames >= 32 && !MODIFIERS.has(e.code)) this.done();
  }
}
