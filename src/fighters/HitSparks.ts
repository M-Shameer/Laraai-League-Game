import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { HitEvent } from "../combat/stepFight";
import { prefersReducedMotion } from "../core/reducedMotion";
import { makeEffectMaterial, makeGlow, makeRays, makeWave } from "./effectShapes";
import type { Burst, ImpactParticles } from "./ImpactParticles";

const HIT_COLOR = "#ffb03a";
const HIT_GLOW = new Color3(1.25, 0.72, 0.3);
const BLOCK_COLOR = "#7fd0ff";
const BLOCK_GLOW = new Color3(0.35, 0.85, 1.35);
const SPARK_TIME = 0.24; // seconds
const HEAVY_IMPACT = 7; // from here on a hit also kicks up dust
const IN_FRONT = -0.45; // metres towards the camera, so bodies don't cover it

// Thrown up by the feet of a fighter who is knocked back.
const SLIDE_DUST: Burst = {
  shape: "puff",
  color: "#c9a684",
  count: 7,
  speed: [-0.5, 2.4],
  lift: [0.15, 1],
  gravity: 0.6,
  size: 0.34,
  time: 0.6,
};

interface Spark {
  glow: Mesh; // the flash itself
  rays: Mesh; // shown for a hit
  wave: Mesh; // shown for a block, like a shield, and behind heavy hits
  materials: Record<"glow" | "rays" | "wave", StandardMaterial>;
  size: number;
  blocked: boolean;
  timeLeft: number;
}

// The flash where an attack lands, plus flying sparks. Hits and blocks differ in shape
// as well as colour: thin rays with a hot core, or a blue wave like a shield.
export class HitSparks {
  private sparks: Spark[] = [];
  private next = 0;

  constructor(
    scene: Scene,
    private particles: ImpactParticles,
  ) {
    // Both players can land an attack at once, so two are enough.
    for (let i = 0; i < 2; i++) {
      const glow = makeGlow("hitGlow", scene, 2.6);
      const rays = makeRays("hitRays", scene, 13);
      const wave = makeWave("hitWave", scene);
      const materials = {
        glow: makeEffectMaterial("hitGlow", scene, "light"),
        rays: makeEffectMaterial("hitRays", scene, "light"),
        wave: makeEffectMaterial("hitWave", scene, "light"),
      };
      glow.material = materials.glow;
      rays.material = materials.rays;
      wave.material = materials.wave;
      for (const mesh of [glow, rays, wave]) mesh.setEnabled(false);
      this.sparks.push({ glow, rays, wave, materials, size: 0, blocked: false, timeLeft: 0 });
    }
  }

  show(hit: HitEvent): void {
    const spark = this.sparks[this.next];
    this.next = (this.next + 1) % this.sparks.length;
    spark.timeLeft = SPARK_TIME;
    spark.blocked = hit.blocked;
    spark.size = hit.blocked ? 0.24 + hit.impact * 0.018 : 0.26 + hit.impact * 0.03; // heavier = bigger
    const color = hit.blocked ? BLOCK_GLOW : HIT_GLOW;
    spark.materials.glow.emissiveColor = color;
    spark.materials.wave.emissiveColor = color;
    spark.materials.rays.emissiveColor = new Color3(1.5, 1.4, 1.2);
    spark.rays.rotation.z = Math.random() * Math.PI; // no two hits look the same
    spark.glow.setEnabled(true);
    spark.rays.setEnabled(!hit.blocked);
    spark.wave.setEnabled(hit.blocked || hit.impact >= HEAVY_IMPACT);
    for (const mesh of [spark.glow, spark.rays, spark.wave]) mesh.position.set(hit.x, hit.y, IN_FRONT);

    this.particles.burst(hit.x, hit.y, hit.direction, {
      shape: "chip",
      color: hit.blocked ? BLOCK_COLOR : HIT_COLOR,
      count: Math.min(16, 5 + hit.impact), // heavier attacks throw more
      // A hit sprays onwards; a block bounces back at the attacker.
      speed: hit.blocked ? [-5, -0.5] : [0.5, 6],
      lift: [-1.5, 3.6],
      gravity: 11,
      size: 0.2,
      time: 0.4,
    });
    if (!hit.blocked && hit.impact >= HEAVY_IMPACT) {
      this.particles.burst(hit.defender.x, 0.1, hit.direction, SLIDE_DUST);
    }
  }

  update(frameSeconds: number): void {
    const still = prefersReducedMotion(); // then it only fades
    for (const spark of this.sparks) {
      if (spark.timeLeft <= 0) continue;
      spark.timeLeft -= frameSeconds;
      const left = Math.max(0, spark.timeLeft / SPARK_TIME); // 1 to 0
      const grown = still ? 1 : 1 - left ** 3; // pops out fast
      spark.materials.glow.alpha = left ** 1.5;
      spark.materials.rays.alpha = left;
      spark.materials.wave.alpha = left * (spark.blocked ? 1 : 0.4);
      spark.glow.scaling.setAll(spark.size * (1.5 - left * 0.5));
      spark.rays.scaling.setAll(spark.size * (0.55 + grown * 0.85));
      spark.wave.scaling.setAll(spark.size * (spark.blocked ? 0.7 + grown * 0.75 : 0.4 + grown * 0.95));
      if (left === 0) for (const mesh of [spark.glow, spark.rays, spark.wave]) mesh.setEnabled(false);
    }
  }
}
