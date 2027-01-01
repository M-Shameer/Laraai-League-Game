import { PLAYER_1_KEYS, PLAYER_2_KEYS, type KeyAction, type KeyMap } from "./keyMaps";

// The keys both players chose, kept in the browser. No screen code here.

const STORED_AS = "keys";
export const ACTIONS = Object.keys(PLAYER_1_KEYS) as KeyAction[];

export const ACTION_NAMES: Record<KeyAction, string> = {
  left: "Move left",
  right: "Move right",
  jump: "Jump",
  crouch: "Crouch",
  dash: "Dash",
  block: "Block",
  light: "Light punch",
  heavy: "Heavy punch",
  kick: "Kick",
  low: "Low attack",
  special: "Special",
};

// Keys the game or Windows needs for something else.
const NOT_ALLOWED: [RegExp, string][] = [
  [/^Escape$/, "Esc pauses the fight"],
  [/^Shift/, "Shift opens the Sticky Keys window of Windows"],
  [/^(Control|Alt|Meta|ContextMenu|OS)/, "Ctrl, Alt and Windows keys belong to the browser"],
  [/^(F\d+|Tab|CapsLock|NumLock|ScrollLock|PrintScreen|Pause)$/, "this key belongs to the browser or keyboard"],
];

export function defaultMaps(): KeyMap[] {
  return [copy(PLAYER_1_KEYS), copy(PLAYER_2_KEYS)];
}

export function loadMaps(): KeyMap[] {
  try {
    const maps: unknown = JSON.parse(localStorage.getItem(STORED_AS) ?? "");
    if (areValid(maps)) return maps;
  } catch {
    // Nothing stored yet, or storage is switched off: play with the normal keys.
  }
  return defaultMaps();
}

export function saveMaps(maps: KeyMap[]): void {
  try {
    localStorage.setItem(STORED_AS, JSON.stringify(maps));
  } catch {
    // The keys still work until the page is closed.
  }
}

// Why a key can't be used, or null if it can.
export function whyNotAllowed(code: string): string | null {
  return NOT_ALLOWED.find(([pattern]) => pattern.test(code))?.[1] ?? null;
}

// Who uses a key already.
export function findUser(maps: KeyMap[], code: string): { player: number; action: KeyAction } | null {
  for (const [player, map] of maps.entries()) {
    const action = ACTIONS.find((name) => map[name].includes(code));
    if (action) return { player, action };
  }
  return null;
}

// Gives an action a new key. If the key was already in use, the two swap, so no key ever
// does two things and no action is left without one. Returns new maps and who swapped.
export function rebind(maps: KeyMap[], player: number, action: KeyAction, code: string) {
  const changed = maps.map(copy);
  const swapped = findUser(maps, code);
  const isSame = swapped?.player === player && swapped.action === action;
  if (swapped && !isSame) {
    const theirs = changed[swapped.player];
    const rest = theirs[swapped.action].filter((key) => key !== code);
    theirs[swapped.action] = rest.length ? rest : [maps[player][action][0]];
  }
  changed[player][action] = [code];
  return { maps: changed, swapped: isSame ? null : swapped };
}

// What is printed on the key.
export function keyName(code: string): string {
  const special: Record<string, string> = {
    ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Space: "Space", Slash: "/", Backslash: "\\",
    Comma: ",", Period: ".", Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=",
    Backquote: "`", Enter: "Enter", Backspace: "Backspace",
  };
  return special[code] ?? code.replace(/^Key|^Digit/, "").replace(/^Numpad/, "Num ");
}

function areValid(maps: unknown): maps is KeyMap[] {
  if (!Array.isArray(maps) || maps.length !== 2) return false;
  const used = new Set<string>();
  return maps.every((map) =>
    ACTIONS.every((action) => {
      const codes: unknown = map?.[action];
      if (!Array.isArray(codes) || codes.length === 0) return false;
      return codes.every((code) => {
        if (typeof code !== "string" || used.has(code) || whyNotAllowed(code)) return false;
        used.add(code);
        return true;
      });
    }),
  );
}

function copy(map: KeyMap): KeyMap {
  return Object.fromEntries(ACTIONS.map((action) => [action, [...map[action]]])) as KeyMap;
}
