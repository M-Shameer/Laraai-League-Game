import type { Commands } from "./commands";

// Each action has a list of keys. These are key POSITIONS (event.code), so Shift,
// Caps Lock or another keyboard language can't change what a key means.
// A map belongs to a player, not to a fighter: any fighter works with any map.
export type KeyAction = keyof Commands;
export type KeyMap = Record<KeyAction, string[]>;

// Avoid Ctrl, Alt and Windows keys: browsers keep shortcuts such as Ctrl+W
// (close tab) for themselves, so one player could close the game for both.
// Shift is left out too: after five quick presses Windows opens its Sticky Keys window.
export const PLAYER_1_KEYS: KeyMap = {
  left: ["KeyA"],
  right: ["KeyD"],
  jump: ["KeyW"],
  crouch: ["KeyS"],
  dash: ["KeyE"],
  block: ["KeyQ", "Space"],
  light: ["KeyF"],
  heavy: ["KeyG"],
  kick: ["KeyV"],
  low: ["KeyB"],
  special: ["KeyH"],
};

export const PLAYER_2_KEYS: KeyMap = {
  left: ["ArrowLeft"],
  right: ["ArrowRight"],
  jump: ["ArrowUp"],
  crouch: ["ArrowDown"],
  dash: ["KeyJ", "Slash"],
  block: ["KeyU"],
  light: ["KeyI"],
  heavy: ["KeyO"],
  kick: ["KeyK"],
  low: ["KeyL"],
  special: ["KeyP"],
};
