import type { PlayerKeys } from "./PlayerKeys";

// Not used by the game, but easy to hit by accident: they scroll the page, open
// quick search or move the focus to the browser menu, which swallows later keys.
const BLOCKED_KEYS = new Set(["Space", "Quote", "AltLeft", "AltRight"]);

// Listens to the real keyboard and passes each key on to the player who uses it.
export class Keyboard {
  private isOn = false;

  constructor(private players: PlayerKeys[]) {
    window.addEventListener("keydown", (event) => {
      if (!this.isOn) return;
      const code = codeOf(event);
      const player = this.playerFor(code);
      if (player || BLOCKED_KEYS.has(code)) event.preventDefault(); // also Ctrl+S, Ctrl+D...
      if (event.repeat) player?.hold(code); // holding a key is still one press
      else player?.press(code);
    });

    window.addEventListener("keyup", (event) => {
      if (!this.isOn) return;
      const code = codeOf(event);
      if (BLOCKED_KEYS.has(code)) event.preventDefault();
      this.playerFor(code)?.release(code);
    });

    // Without focus we never see the "key up", so forget all keys.
    const clear = () => this.clear();
    window.addEventListener("blur", clear);
    window.addEventListener("pagehide", clear);
    document.addEventListener("visibilitychange", clear);
    // The right-click menu takes the keyboard without a blur event.
    window.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  // Only on during a fight. In the menus the same keys move the focus and press buttons.
  set enabled(isOn: boolean) {
    this.isOn = isOn;
    this.clear();
  }

  clear(): void {
    for (const player of this.players) player.clear();
  }

  private playerFor(code: string): PlayerKeys | undefined {
    return this.players.find((player) => player.uses(code));
  }
}

// A few keyboards and remote desktops leave event.code empty. Then work it out from the letter.
function codeOf({ code, key }: KeyboardEvent): string {
  if (code) return code;
  if (/^[a-z]$/i.test(key)) return `Key${key.toUpperCase()}`;
  return { "/": "Slash", " ": "Space", "'": "Quote", Shift: "ShiftLeft" }[key] ?? key; // arrows match
}
