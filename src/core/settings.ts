import { ROUND_SECONDS, ROUNDS_TO_WIN } from "../config";

// What the players chose in the menus, kept in the browser. The graphics level and the keys
// are stored by quality.ts and bindings.ts.
export interface Settings {
  roundSeconds: number;
  roundsToWin: number;
  cameraShake: boolean;
  showFps: boolean;
  showKeys: boolean; // the panel with the held keys, for checking a keyboard
  fighters: [string, string]; // ids; the last choice of both players
  arena: string; // id
  volumes: { master: number; music: number; sfx: number }; // 0 to 1
}

export const ROUND_TIMES = [30, 60, 99];
export const ROUND_COUNTS = [1, 2, 3];
export const VOLUMES = [0, 0.25, 0.5, 0.75, 1];
const STORED_AS = "settings";

const NORMAL: Settings = {
  roundSeconds: ROUND_SECONDS,
  roundsToWin: ROUNDS_TO_WIN,
  cameraShake: true,
  showFps: false,
  showKeys: false,
  fighters: ["ustaad-bijli", "dadi-dhamaka"],
  arena: "",
  volumes: { master: 0.75, music: 0.75, sfx: 1 },
};

export function loadSettings(): Settings {
  let stored: Partial<Settings> = {};
  try {
    stored = JSON.parse(localStorage.getItem(STORED_AS) ?? "{}") ?? {};
  } catch {
    // Nothing useful is stored, or storage is switched off: use the normal settings.
  }
  const { roundSeconds, roundsToWin, fighters, arena } = stored;
  return {
    roundSeconds: ROUND_TIMES.includes(roundSeconds!) ? roundSeconds! : NORMAL.roundSeconds,
    roundsToWin: ROUND_COUNTS.includes(roundsToWin!) ? roundsToWin! : NORMAL.roundsToWin,
    cameraShake: stored.cameraShake !== false,
    showFps: stored.showFps === true,
    showKeys: stored.showKeys === true,
    fighters: Array.isArray(fighters) && fighters.length === 2 ? [String(fighters[0]), String(fighters[1])] : [...NORMAL.fighters],
    volumes: readVolumes(stored.volumes),
    arena: typeof arena === "string" ? arena : NORMAL.arena,
  };
}

function readVolumes(stored: Partial<Settings["volumes"]> | undefined): Settings["volumes"] {
  const read = (name: keyof Settings["volumes"]) => (VOLUMES.includes(stored?.[name]!) ? stored![name]! : NORMAL.volumes[name]);
  return { master: read("master"), music: read("music"), sfx: read("sfx") };
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORED_AS, JSON.stringify(settings));
  } catch {
    // The settings still work until the page is closed.
  }
}
