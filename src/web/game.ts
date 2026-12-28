import { type Level, Simulation } from "../engine";
import { drawBoard } from "./draw";
import type { Framebuffer } from "./framebuffer";
import { type Keyboard, MODIFIERS } from "./keyboard";
import type { Theme } from "./theme";

/** What the page shows around the board. */
export interface Status {
  name: string;
  time: number;
  /** A message over the board, such as the result of the level, or null while playing. */
  message: string | null;
}

/** Plays one level over and over: when it ends, the result is shown until a key is pressed. */
export class Game {
  private sim: Simulation;
  private result: string | null = null;

  constructor(
    private readonly theme: Theme,
    private readonly keyboard: Keyboard,
    private readonly level: Level,
  ) {
    this.sim = new Simulation(level);
    keyboard.onPress = (e) => this.press(e);
  }

  get status(): Status {
    return { name: this.level.name, time: Math.max(0, this.sim.time), message: this.result };
  }

  tick(): void {
    if (this.result) return;
    const [blue, red] = this.keyboard.players();
    this.sim.step(blue, red);
    if (this.sim.freeze > 0 || !this.sim.finished) return;
    this.result = this.sim.succeeded
      ? `Both out, with ${this.sim.time} seconds to spare! Press a key to play again.`
      : "Not this time. Press a key to try again.";
  }

  draw(fb: Framebuffer): void {
    drawBoard(fb, this.theme, this.sim);
  }

  private press(e: KeyboardEvent): void {
    if (!this.result || MODIFIERS.has(e.code)) return;
    this.result = null;
    this.sim = new Simulation(this.level);
  }
}
