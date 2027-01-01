import type { Engine } from "@babylonjs/core/Engines/engine";
import { guessQuality, PROFILES, readChoice, storeChoice } from "./quality";
import type { QualityChoice, QualityName, QualityProfile } from "./quality";

const SETTLE_TIME = 3; // seconds to ignore after a change: the graphics card prepares things
const MEASURE_TIME = 4; // seconds of play for one measurement
const SLOWEST = 1 / 48; // seconds per frame that are still smooth enough
const FAR_TOO_SLOW = 1 / 30; // then don't wait for the whole measurement...
const QUICK_TIME = 1.2; // ...but only this long, because keys feel late as well

// Remembers which level the player wants. On "auto" it starts with a guess and steps
// down when the picture doesn't stay smooth.
export class QualityControl {
  choice: QualityChoice = readChoice();
  level: QualityName = "medium";
  private frames = 0;
  private seconds = -SETTLE_TIME;
  private before: { level: QualityName; frame: number } | null = null;
  private settled = false;
  private longFrames = 0;

  constructor(
    private engine: Engine,
    private apply: (profile: QualityProfile) => void,
  ) {
    this.start();
  }

  choose(choice: QualityChoice): void {
    this.choice = choice;
    storeChoice(choice);
    this.start();
  }

  get profile(): QualityProfile {
    return PROFILES[this.level];
  }

  // Call once per drawn frame.
  watch(frameSeconds: number): void {
    if (this.choice !== "auto" || this.settled) return;
    // One very long frame: the tab was hidden. Several in a row: the computer really is slow.
    this.longFrames = frameSeconds >= 0.1 ? this.longFrames + 1 : 0;
    if (this.longFrames === 1) return this.restart();
    this.seconds += frameSeconds;
    if (this.seconds < 0) return;
    this.frames++;
    const frame = this.seconds / this.frames;
    if (this.seconds < (frame > FAR_TOO_SLOW ? QUICK_TIME : MEASURE_TIME)) return;

    if (this.before && frame > this.before.frame * 0.9) {
      // Stepping down didn't help, so something else is the limit, such as a 30 Hz screen.
      this.settled = true;
      this.setLevel(this.before.level);
    } else if (frame > SLOWEST && this.level !== "low") {
      this.before = { level: this.level, frame };
      this.setLevel(this.level === "high" ? "medium" : "low");
    } else {
      this.before = null;
      this.restart();
    }
  }

  private start(): void {
    this.before = null;
    this.settled = false;
    this.setLevel(this.choice === "auto" ? guessQuality(this.engine.getGlInfo().renderer) : this.choice);
  }

  private setLevel(level: QualityName): void {
    this.level = level;
    this.apply(PROFILES[level]);
    this.restart();
  }

  private restart(): void {
    this.frames = 0;
    this.seconds = -SETTLE_TIME;
  }
}
