import type { SuicideKeyLabels } from "./keyboard";

const BLUE_KEYS = "<BACKSPACE>+\\";
const RED_KEYS = "<TAB>+~";

/** Names the self-destruct keys as they appear on the player's keyboard rather than on the Archimedes keyboard. */
export function localiseScrollText(text: string, labels: SuicideKeyLabels): string {
  return text.replace(BLUE_KEYS, `<BACKSPACE>+${labels.blue}`).replace(RED_KEYS, `<TAB>+${labels.red}`);
}
