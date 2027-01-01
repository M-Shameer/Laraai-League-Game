import type { FighterConfig } from "../fighterConfig";
import { DADI_DHAMAKA } from "./dadiDhamaka.ts";
import { SIYAH_SAAYA } from "./siyahSaaya.ts";
import { USTAAD_BIJLI } from "./ustaadBijli.ts";

export { DADI_DHAMAKA, SIYAH_SAAYA, USTAAD_BIJLI };

// Everyone who can be chosen, in the order of the menu. A fighter is only data: write a new
// file in this folder, make the model with tools/characters, and add it to this list.
// docs/new-fighter.md explains it step by step.
export const FIGHTERS: FighterConfig[] = [USTAAD_BIJLI, DADI_DHAMAKA, SIYAH_SAAYA];

// Planned for later. They have no model or attacks yet, so nobody can choose them.
export const PLANNED_FIGHTERS = [
  { name: "Patang Rani", urduName: "پتنگ رانی" },
  { name: "Chai Toofan", urduName: "چائے طوفان" },
];

export function findFighter(id: string | null | undefined): FighterConfig {
  return FIGHTERS.find((fighter) => fighter.id === id) ?? FIGHTERS[0];
}
