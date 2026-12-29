import type { PlayerInput } from "../engine";

/** Keys the browser would otherwise use for scrolling, focus or navigation. */
const CAPTURED = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Tab", "Backspace", "Space"]);

/**
 * Tracks held keys by physical key code. A key pressed and released between two frames
 * still counts as held for the next frame, so very short taps are not lost.
 */
export class Keyboard {
  onPress: ((e: KeyboardEvent) => void) | null = null;
  private readonly held = new Set<string>();
  private readonly tapped = new Set<string>();

  constructor(target: Window) {
    target.addEventListener("keydown", (e) => {
      if (CAPTURED.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.held.add(e.code);
      this.tapped.add(e.code);
      this.onPress?.(e);
    });
    target.addEventListener("keyup", (e) => this.held.delete(e.code));
    target.addEventListener("blur", () => this.held.clear());
  }

  isDown(code: string): boolean {
    return this.held.has(code) || this.tapped.has(code);
  }

  endFrame(): void {
    this.tapped.clear();
  }

  /**
   * Blue uses the arrow keys and Red uses W A S D, as in the original. Keys are matched by
   * position, so the self-destruct keys are where they were on the Archimedes: Backspace with the
   * key beside it (Backslash), and Tab with the key above it (Backquote).
   */
  players(): [PlayerInput, PlayerInput] {
    const k = (code: string) => this.isDown(code);
    return [
      { left: k("ArrowLeft"), right: k("ArrowRight"), up: k("ArrowUp"), down: k("ArrowDown"), suicide: k("Backspace") && k("Backslash") },
      { left: k("KeyA"), right: k("KeyD"), up: k("KeyW"), down: k("KeyS"), suicide: k("Tab") && k("Backquote") },
    ];
  }
}

export const MODIFIERS = new Set(["ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight"]);

/** What the second key of each self-destruct combination is labelled on the player's keyboard. */
export interface SuicideKeyLabels {
  blue: string;
  red: string;
}

/** Used when the browser cannot report the keyboard layout: the US and UK keycaps. */
const FALLBACK_LABELS: SuicideKeyLabels = { blue: "\\ or #", red: "`" };

interface KeyboardLayoutApi {
  getLayoutMap(): Promise<Map<string, string>>;
}

/** Only some browsers can report the layout, and the font only has printable ASCII characters. */
export async function suicideKeyLabels(): Promise<SuicideKeyLabels> {
  const api = (navigator as Navigator & { keyboard?: KeyboardLayoutApi }).keyboard;
  try {
    const layout = await api?.getLayoutMap();
    const printable = (s: string | undefined): s is string => !!s && /^[!-~]$/.test(s);
    const blue = layout?.get("Backslash");
    const red = layout?.get("Backquote");
    return { blue: printable(blue) ? blue : FALLBACK_LABELS.blue, red: printable(red) ? red : FALLBACK_LABELS.red };
  } catch {
    return FALLBACK_LABELS;
  }
}
