import { type LevelStart, NO_INPUT, type PlayerInput, Simulation } from "./simulation.ts";

export type Player = "blue" | "red";

/** A player's input changing at the start of a tick. Ticks count every call to `step`, frozen or not. */
export interface InputChange {
  tick: number;
  player: Player;
  input: PlayerInput;
}

export interface LevelResult {
  succeeded: boolean;
  /** Seconds remaining when the level ended, which is the level's score if it succeeded. */
  timeRemaining: number;
  /** Ticks from the start of the level until both blots had gone and any explosion was over. */
  elapsedTicks: number;
}

const PLAYERS: readonly Player[] = ["blue", "red"];

/** Records one level attempt's inputs as the changes between ticks. */
export class InputRecorder {
  readonly changes: InputChange[] = [];
  private tick = 0;
  private readonly last: [PlayerInput, PlayerInput] = [NO_INPUT, NO_INPUT];

  record(blue: PlayerInput, red: PlayerInput): void {
    [blue, red].forEach((input, p) => {
      if (sameInput(input, this.last[p])) return;
      this.changes.push({ tick: this.tick, player: PLAYERS[p], input: { ...input } });
      this.last[p] = { ...input };
    });
    this.tick++;
  }

  get ticks(): number {
    return this.tick;
  }
}

/** Gives back each tick's inputs from a list of changes. */
export class InputPlayer {
  private tick = 0;
  private next = 0;
  private readonly current: [PlayerInput, PlayerInput] = [NO_INPUT, NO_INPUT];

  private readonly changes: readonly InputChange[];

  constructor(changes: readonly InputChange[]) {
    this.changes = changes;
  }

  read(): [PlayerInput, PlayerInput] {
    while (this.next < this.changes.length && this.changes[this.next].tick <= this.tick) {
      const change = this.changes[this.next++];
      this.current[change.player === "blue" ? 0 : 1] = change.input;
    }
    this.tick++;
    return [this.current[0], this.current[1]];
  }
}

/** Advances a level by one tick, and reports the result once it has ended, as the game does. */
export function stepLevel(sim: Simulation, blue: PlayerInput, red: PlayerInput): boolean {
  sim.step(blue, red);
  return sim.freeze === 0 && sim.finished;
}

/**
 * Plays a level attempt from its inputs. The timer guarantees an end, so the limit only
 * guards against a log that is not a real attempt.
 */
export function replayLevel(level: LevelStart, changes: readonly InputChange[], limit = 1_000_000): LevelResult {
  const sim = new Simulation(level);
  const player = new InputPlayer(changes);
  for (let tick = 1; tick <= limit; tick++) {
    const [blue, red] = player.read();
    if (stepLevel(sim, blue, red)) return { succeeded: sim.succeeded, timeRemaining: sim.time, elapsedTicks: tick };
  }
  throw new Error(`The level did not end within ${limit} ticks`);
}

function sameInput(a: PlayerInput, b: PlayerInput): boolean {
  return a.left === b.left && a.right === b.right && a.up === b.up && a.down === b.down && a.suicide === b.suicide;
}
