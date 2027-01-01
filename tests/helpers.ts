import { stepFight, type HitEvent } from "../src/combat/stepFight";
import { DADI_DHAMAKA, USTAAD_BIJLI } from "../src/data/fighters";
import type { FighterConfig } from "../src/data/fighterConfig";
import { Fighter } from "../src/fighters/Fighter";
import { Keyboard } from "../src/input/Keyboard";
import { PLAYER_1_KEYS, PLAYER_2_KEYS, type KeyAction } from "../src/input/keyMaps";
import { PlayerKeys } from "../src/input/PlayerKeys";

export const MAPS = [PLAYER_1_KEYS, PLAYER_2_KEYS];
export const CONFIGS: FighterConfig[] = [USTAAD_BIJLI, DADI_DHAMAKA];
export type Direction = "left" | "right";

export const result = { passed: 0, failed: 0 };

export function check(isRight: boolean, what: string): void {
  if (isRight) result.passed++;
  else {
    result.failed++;
    console.log(`FAILED: ${what}`);
  }
}

// Two fighters and a pretend browser window. It uses the real keyboard and fight code.
export class Duel {
  page = new EventTarget(); // stands in for window and document
  fighters: Fighter[];
  keys = MAPS.map((map) => new PlayerKeys(map));

  // side: 1 = player 1 starts on the left, -1 = on the right.
  constructor(side: 1 | -1, distance: number, configs = CONFIGS) {
    Object.assign(globalThis, { window: this.page, document: this.page });
    new Keyboard(this.keys).enabled = true; // as during a fight
    this.fighters = configs.map((config, i) => new Fighter(config, ((i ? 1 : -1) * side * distance) / 2));
  }

  send(type: string, code = "", repeat = false): void {
    this.page.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, key: "", repeat }));
  }

  press(player: number, ...actions: KeyAction[]): void {
    for (const action of actions) this.send("keydown", MAPS[player][action][0]);
  }

  release(player: number, ...actions: KeyAction[]): void {
    for (const action of actions) this.send("keyup", MAPS[player][action][0]);
  }

  // Runs updates until isDone is true. Returns how many it took, or -1 if it never was.
  until(isDone: () => boolean, updates = 60): number {
    for (let i = 1; i <= updates; i++) {
      this.run(1);
      if (isDone()) return i;
    }
    return -1;
  }

  run(updates: number): HitEvent[] {
    const hits: HitEvent[] = [];
    for (let i = 0; i < updates; i++) {
      hits.push(...stepFight(this.fighters[0], this.fighters[1], this.keys[0].read(), this.keys[1].read()));
    }
    return hits;
  }
}

// Runs a test for both players on both sides.
export function forEverySide(
  distance: number,
  test: (duel: Duel, player: number, name: string, ways: { toward: Direction; away: Direction }) => void,
  configs = CONFIGS,
): void {
  for (const side of [1, -1] as const) {
    for (const player of [0, 1]) {
      const duel = new Duel(side, distance, configs);
      const [me, other] = [duel.fighters[player], duel.fighters[1 - player]];
      const toward: Direction = me.x < other.x ? "right" : "left";
      const away: Direction = toward === "right" ? "left" : "right";
      test(duel, player, `player ${player + 1} on the ${me.x < 0 ? "left" : "right"}`, { toward, away });
    }
  }
}
