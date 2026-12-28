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
   * Blue uses the arrow keys and Red uses W A S D, matched by position on the keyboard.
   * The self-destruct keys, Backspace for Blue and Tab for Red, are to be confirmed.
   */
  players(): [PlayerInput, PlayerInput] {
    const k = (code: string) => this.isDown(code);
    return [
      { left: k("ArrowLeft"), right: k("ArrowRight"), up: k("ArrowUp"), down: k("ArrowDown"), suicide: k("Backspace") },
      { left: k("KeyA"), right: k("KeyD"), up: k("KeyW"), down: k("KeyS"), suicide: k("Tab") },
    ];
  }
}

export const MODIFIERS = new Set(["ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight"]);
