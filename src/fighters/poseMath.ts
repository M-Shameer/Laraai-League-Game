import type { FullBodyPose } from "../data/fighterConfig";

// Small helpers for blending poses. No game rules and no 3D code.

export function mix(a: FullBodyPose, b: FullBodyPose, amount: number): FullBodyPose {
  const result = { ...a };
  for (const key in result) {
    const part = key as keyof FullBodyPose;
    result[part] = lerp(a[part], b[part], amount);
  }
  return result;
}

export function lerp(a: number, b: number, amount: number): number {
  return a + (b - a) * amount;
}

export function clamp(amount: number): number {
  return Math.max(0, Math.min(1, amount));
}

// Starts and ends gently, from 0 to 1.
export function smooth(amount: number): number {
  const t = clamp(amount);
  return t * t * (3 - 2 * t);
}

// Up from 0 to 1 and back down again, while amount goes from 0 to 1.
export function arc(amount: number): number {
  return Math.sin(clamp(amount) * Math.PI);
}

// Keeps a cycle between 0 and 1, also when it runs backwards.
export function wrap(cycle: number): number {
  return cycle - Math.floor(cycle);
}

const SPRING_STEP = 1 / 240; // small steps, so it behaves the same at any frame rate

// Follows a target, swings a little past it and settles, like anything with weight.
export class Spring {
  value = 0;
  private speed = 0;

  // stiffness: how quickly it follows. damping: 1 = no swinging, 0 = never stops.
  constructor(
    private stiffness: number,
    private damping: number,
  ) {}

  // A sudden push, in units per second. The spring brings it back by itself.
  kick(speed: number): void {
    this.speed += speed;
  }

  update(target: number, seconds: number): void {
    for (let left = seconds; left > 1e-6; left -= SPRING_STEP) {
      const step = Math.min(left, SPRING_STEP);
      const pull = this.stiffness ** 2 * (target - this.value);
      this.speed += (pull - 2 * this.damping * this.stiffness * this.speed) * step;
      this.value += this.speed * step;
    }
  }
}
