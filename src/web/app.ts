import { findKey, type Level, type LevelCollection } from "../engine";
import { EditorScreen, SharedLevelScreen } from "./editor";
import type { Framebuffer } from "./framebuffer";
import { type HighScore, highScoresKey, insertHighScore, loadHighScores, qualifies, saveHighScores, type Storage } from "./highscores";
import type { Keyboard } from "./keyboard";
import { LOCAL_LEVELS, localCollection, LocalLevels } from "./locallevels";
import {
  CongratsScreen,
  ContinueScreen,
  HighScoreScreen,
  NameEntryScreen,
  type PointerInfo,
  PreLevelScreen,
  type Screen,
  TitleScreen,
} from "./screens";
import type { Theme } from "./theme";

export interface GameState {
  /** The current level, counting from 1. */
  level: number;
  score: number;
  lives: number;
}

export interface AppOptions {
  /** Where to keep the high scores, or null to keep them only until the page is closed. */
  storage: Storage | null;
  /** The name of the levels' folder, such as "original", which has its own high-score table. */
  collection: string;
  /** The title screen's text, if it should differ from the theme's. */
  scrolltext?: string;
  /** Told the key of each level as it is about to be played, and null on returning to the title screen. */
  onKey?: (key: string | null) => void;
  /** What the editor needs from the page, without which it cannot save files or share links. */
  page?: Page;
}

/** What the level editor needs from the page around the game. */
export interface Page {
  /** Saves a file to the player's computer. */
  download(filename: string, text: string): void;
  /** Asks the player for a file, and gives its text, or null if they choose none. */
  openFile(): Promise<string | null>;
  /** Copies a link to a level, or puts it in the address bar if it cannot, giving whether it copied it. */
  shareLevel(link: string): Promise<boolean>;
  /** Opens the game with your levels instead. */
  playLocalLevels(): void;
}

const STARTING_LIVES = 5;
const POINTS_PER_LIFE = 1000;

/**
 * The game as the original played it: the title screen, then levels in order, scoring the time
 * left on each, with a life lost for each failure, a life gained every 1000 points, high scores,
 * and the choice to carry on from the same level after the game is over.
 */
export class App {
  game: GameState = { level: 1, score: 0, lives: STARTING_LIVES };
  highScores: HighScore[];
  readonly scrolltext: string;
  private screen: Screen;
  private local: LocalLevels | null = null;

  constructor(
    readonly theme: Theme,
    public levels: LevelCollection,
    readonly keyboard: Keyboard,
    private readonly options: AppOptions,
  ) {
    this.highScores = loadHighScores(options.storage, highScoresKey(options.collection));
    this.scrolltext = options.scrolltext ?? theme.scrolltext;
    this.screen = new TitleScreen(this);
    keyboard.onPress = (e) => this.screen.press(e);
  }

  get page(): Page | undefined {
    return this.options.page;
  }

  /** The levels made in the editor, read when first needed. */
  get localLevels(): LocalLevels {
    this.local ??= new LocalLevels(this.options.storage);
    return this.local;
  }

  get level(): Level {
    return this.levels.levels[this.game.level - 1];
  }

  tick(): void {
    this.screen.tick();
  }

  draw(fb: Framebuffer): void {
    this.screen.draw(fb);
  }

  pointer(e: PointerInfo): void {
    this.screen.pointer?.(e);
  }

  show(screen: Screen): void {
    this.screen = screen;
  }

  /** Returns to the title screen. A game of your levels picks up any changes made in the editor. */
  toTitle(): void {
    this.options.onKey?.(null);
    if (this.options.collection === LOCAL_LEVELS && this.local) {
      try {
        this.levels = localCollection(this.local.levels);
      } catch {
        // Keep the levels that could be played before.
      }
    }
    this.show(new TitleScreen(this));
  }

  openEditor(): void {
    this.options.onKey?.(null);
    this.show(new EditorScreen(this));
  }

  /** Offers to try a level from a link, or to add it to your levels. */
  openSharedLevel(level: Level): void {
    this.show(new SharedLevelScreen(this, level));
  }

  startGame(level: number): void {
    this.game = { level, score: 0, lives: STARTING_LIVES };
    this.nextLevel();
  }

  /** Starts a game at the level with this key, if there is one. */
  startAtKey(key: string): boolean {
    const index = findKey(this.levels, key);
    if (index < 0) return false;
    this.startGame(index + 1);
    return true;
  }

  /** Continuing after the game is over keeps the level but resets the score and lives. */
  continueGame(): void {
    this.startGame(this.game.level);
  }

  levelFinished(succeeded: boolean, timeLeft: number): void {
    const game = this.game;
    if (succeeded) {
      const before = game.score;
      game.score += timeLeft;
      game.level++;
      if (Math.floor(game.score / POINTS_PER_LIFE) !== Math.floor(before / POINTS_PER_LIFE)) game.lives++;
    } else {
      game.lives--;
    }

    if (game.level > this.levels.levels.length) this.show(new CongratsScreen(this, () => this.gameOver()));
    else if (game.lives === 0) this.gameOver();
    else this.nextLevel();
  }

  private nextLevel(): void {
    this.options.onKey?.(this.level.key ?? null);
    this.show(new PreLevelScreen(this));
  }

  private gameOver(): void {
    const offerContinue = (behind: Screen) => {
      if (this.game.level > this.levels.levels.length) this.toTitle();
      else this.show(new ContinueScreen(this, behind));
    };
    if (!qualifies(this.highScores, this.game.score)) {
      offerContinue(this.screen);
      return;
    }
    this.show(
      new NameEntryScreen(this, (name) => {
        this.highScores = insertHighScore(this.highScores, { name, score: this.game.score });
        saveHighScores(this.options.storage, highScoresKey(this.options.collection), this.highScores);
        const table: Screen = new HighScoreScreen(this, () => offerContinue(table));
        this.show(table);
      }),
    );
  }
}
