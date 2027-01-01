import type { Commands } from "./commands";
import type { KeyMap } from "./keyMaps";

// The keys of one player, kept apart from the other player's.
// It has no browser code, so touch buttons or a gamepad could feed it too.
export class PlayerKeys {
  private codes = new Set<string>();
  private down = new Set<string>();
  // Key changes the game hasn't seen yet, in order: true = pressed, false = released.
  private changes = new Map<string, boolean[]>();
  private lastDirection: "left" | "right" = "right";

  constructor(private map: KeyMap) {
    this.useMap(map);
  }

  // Also works in the middle of a fight. Keys that are down count as released.
  useMap(map: KeyMap): void {
    this.map = map;
    this.codes = new Set(Object.values(map).flat());
    this.clear();
  }

  // The keys that are down right now, for the input display.
  get held(): string[] {
    return [...this.down];
  }

  uses(code: string): boolean {
    return this.codes.has(code);
  }

  press(code: string): void {
    // Still down? Then the browser never told us about the release.
    if (this.willBeDown(code)) this.add(code, false);
    this.add(code, true);
  }

  // The keyboard says this key is being held. If we lost track of it, for example while
  // another window was in front, walking, crouching and blocking carry on. The other actions
  // need a new press, or they would happen by themselves.
  hold(code: string): void {
    const { left, right, crouch, block } = this.map;
    const canResume = [left, right, crouch, block].some((codes) => codes.includes(code));
    if (canResume && !this.willBeDown(code)) this.add(code, true);
  }

  release(code: string): void {
    if (this.willBeDown(code)) this.add(code, false);
  }

  clear(): void {
    this.down.clear();
    this.changes.clear();
  }

  // Call once per logic update. Each key moves on by one change per update, so even
  // a tap, or a release and new press, that happens between two updates is seen.
  read(): Commands {
    for (const [code, waiting] of this.changes) {
      if (waiting.shift()) {
        this.down.add(code);
        if (this.map.left.includes(code)) this.lastDirection = "left";
        if (this.map.right.includes(code)) this.lastDirection = "right";
      } else {
        this.down.delete(code);
      }
      if (waiting.length === 0) this.changes.delete(code);
    }

    const { map } = this;
    const isDown = (codes: string[]) => codes.some((code) => this.down.has(code));
    const left = isDown(map.left);
    const right = isDown(map.right);
    return {
      // When turning quickly both are held for a moment: the newest one wins.
      left: left && !(right && this.lastDirection === "right"),
      right: right && !(left && this.lastDirection === "left"),
      jump: isDown(map.jump),
      crouch: isDown(map.crouch),
      dash: isDown(map.dash),
      block: isDown(map.block),
      light: isDown(map.light),
      heavy: isDown(map.heavy),
      kick: isDown(map.kick),
      low: isDown(map.low),
      special: isDown(map.special),
    };
  }

  private willBeDown(code: string): boolean {
    return this.changes.get(code)?.at(-1) ?? this.down.has(code);
  }

  private add(code: string, isPress: boolean): void {
    const waiting = this.changes.get(code);
    if (waiting) waiting.push(isPress);
    else this.changes.set(code, [isPress]);
  }
}
