import type { Commands } from "./commands";

// Each action has a list of keys. These are key POSITIONS (event.code),
// so Shift or Caps Lock can't change what a key means.
export type KeyMap = Record<keyof Commands, string[]>;

export const PLAYER_1_KEYS: KeyMap = {
  left: ["KeyA"],
  right: ["KeyD"],
  jump: ["KeyW"],
  crouch: ["KeyS"],
  dash: ["ShiftLeft"],
};

export const PLAYER_2_KEYS: KeyMap = {
  left: ["ArrowLeft"],
  right: ["ArrowRight"],
  jump: ["ArrowUp"],
  crouch: ["ArrowDown"],
  dash: ["ControlRight", "Slash"], // "/" is a spare: many laptops have no right Ctrl
};

const GAME_KEYS = new Set(
  [PLAYER_1_KEYS, PLAYER_2_KEYS].flatMap((map) => Object.values(map).flat()),
);

export class Keyboard {
  private held = new Set<string>();
  // Keys pressed since the last logic update. Without this, a very quick tap
  // could start and end between two updates and be missed.
  private tapped = new Set<string>();

  constructor() {
    window.addEventListener("keydown", (event) => {
      if (!GAME_KEYS.has(event.code)) return;
      event.preventDefault(); // stop scrolling, Ctrl+S, Ctrl+D and so on
      if (event.repeat) return;
      this.held.add(event.code);
      this.tapped.add(event.code);
    });

    window.addEventListener("keyup", (event) => this.held.delete(event.code));

    // If the window loses focus we never see the "key up", so forget all keys.
    window.addEventListener("blur", () => this.clear());
    document.addEventListener("visibilitychange", () => this.clear());

    // Browsers don't let a page block Ctrl+W (close tab). If P2 holds Ctrl while
    // P1 presses W, this makes the browser ask before closing.
    window.addEventListener("beforeunload", (event) => {
      if (this.held.has("ControlRight")) event.preventDefault();
    });
  }

  read(keys: KeyMap): Commands {
    const isDown = (codes: string[]) =>
      codes.some((code) => this.held.has(code) || this.tapped.has(code));

    return {
      left: isDown(keys.left),
      right: isDown(keys.right),
      jump: isDown(keys.jump),
      crouch: isDown(keys.crouch),
      dash: isDown(keys.dash),
    };
  }

  // Call once after every logic update.
  endStep(): void {
    this.tapped.clear();
  }

  clear(): void {
    this.held.clear();
    this.tapped.clear();
  }
}
