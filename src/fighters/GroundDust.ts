import type { FighterBody } from "./FighterBody";
import type { Burst, ImpactParticles } from "./ImpactParticles";

const DUST: Omit<Burst, "count" | "speed"> = { shape: "puff", color: "#c9a684", lift: [0.1, 0.8], gravity: 0.6, size: 0.3, time: 0.55 };
const LANDING: Burst = { ...DUST, count: 8, speed: [-2.6, 2.6] };
const PUSH_OFF: Burst = { ...DUST, count: 5, speed: [-2.6, -0.4] }; // thrown back by a dash
const BRAKING: Burst = { ...DUST, count: 5, speed: [0.3, 2.4] }; // pushed ahead by the feet
const FALL: Burst = { ...DUST, count: 14, speed: [-3.2, 3.2], lift: [0.2, 1.4], size: 0.42, time: 0.8 };
const FALL_SHAKE = 6; // the ground shakes like a hit with this impact

// Dust where bodies meet the floor: landings, dashes and a knocked out fighter falling.
// It only watches, so the rules never depend on it.
export class GroundDust {
  private watched: { body: FighterBody; inAir: boolean; dashing: boolean; lying: boolean }[];

  constructor(
    private particles: ImpactParticles,
    private shake: (impact: number) => void,
    bodies: FighterBody[],
  ) {
    this.watched = bodies.map((body) => ({ body, inAir: false, dashing: false, lying: false }));
  }

  // Call after every logic update.
  step(): void {
    for (const seen of this.watched) {
      const { fighter: f, lying } = seen.body;
      const way = Math.sign(f.x - f.previousX) || f.facing;
      if (seen.inAir && f.onGround) this.puff(f.x, 1, LANDING);
      if (f.dashing && !seen.dashing) this.puff(f.x, way, PUSH_OFF);
      if (seen.dashing && !f.dashing && f.onGround) this.puff(f.x + way * 0.2, way, BRAKING);
      if (lying && !seen.lying) {
        this.puff(f.x - f.facing * f.stats.height * 0.5, 1, FALL);
        this.shake(FALL_SHAKE);
      }
      seen.inAir = !f.onGround;
      seen.dashing = f.dashing;
      seen.lying = lying;
    }
  }

  private puff(x: number, direction: number, burst: Burst): void {
    this.particles.burst(x, 0.08, direction, burst);
  }
}
