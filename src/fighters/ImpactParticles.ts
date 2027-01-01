import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import "@babylonjs/core/Meshes/instancedMesh"; // turns createInstance on
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { prefersReducedMotion } from "../core/reducedMotion";
import type { BurstEffect } from "../data/fighterConfig";
import { makeEffectMaterial, makeGlow, makeStreak } from "./effectShapes";

const MAX_PARTICLES = 48; // of each shape; the oldest are reused
const IN_FRONT = -0.4; // metres towards the camera, so bodies don't cover them

export type Burst = Omit<BurstEffect, "kind" | "forward" | "up">;

interface Particle {
  mesh: InstancedMesh;
  speedX: number;
  speedY: number;
  gravity: number;
  color: Color4;
  strength: number; // how solid it is at first
  size: number;
  time: number;
  timeLeft: number;
}

// Small pieces thrown out by impacts. All of them are made once at the start and
// reused, and each shape is a single draw call, so a hit costs almost nothing.
export class ImpactParticles {
  private pools: Record<Burst["shape"], Particle[]>;
  private next = { chip: 0, puff: 0 };

  constructor(scene: Scene) {
    this.pools = {
      chip: makeParticles(scene, makeStreak("chip", scene), "light"),
      puff: makeParticles(scene, makeGlow("puff", scene, 1.1, 0.16), "dust"),
    };
  }

  // direction: which way is "front", -1 or 1.
  burst(x: number, y: number, direction: number, burst: Burst): void {
    if (prefersReducedMotion()) return;
    const pool = this.pools[burst.shape];
    const color = Color3.FromHexString(burst.color).scale(burst.shape === "chip" ? 1.6 : 1); // sparks glow
    for (let i = 0; i < burst.count; i++) {
      const particle = pool[this.next[burst.shape]];
      this.next[burst.shape] = (this.next[burst.shape] + 1) % MAX_PARTICLES;
      particle.speedX = direction * randomBetween(...burst.speed);
      particle.speedY = randomBetween(...burst.lift);
      particle.gravity = burst.gravity;
      particle.size = burst.size * randomBetween(0.45, 1);
      particle.time = burst.time;
      particle.timeLeft = burst.time * randomBetween(0.6, 1);
      particle.color.set(color.r, color.g, color.b, 1);
      particle.strength = burst.shape === "chip" ? 1 : randomBetween(0.3, 0.6);
      particle.mesh.position.set(x + (burst.shape === "puff" ? randomBetween(-0.15, 0.15) : 0), y, IN_FRONT);
      particle.mesh.rotation.z = burst.shape === "puff" ? randomBetween(0, 6) : 0;
      particle.mesh.setEnabled(true);
    }
  }

  update(frameSeconds: number): void {
    for (const shape of ["chip", "puff"] as const) {
      for (const particle of this.pools[shape]) {
        if (particle.timeLeft <= 0) continue;
        particle.timeLeft -= frameSeconds;
        if (particle.timeLeft <= 0) {
          particle.mesh.setEnabled(false);
          continue;
        }
        particle.speedY -= particle.gravity * frameSeconds;
        particle.mesh.position.x += particle.speedX * frameSeconds;
        particle.mesh.position.y += particle.speedY * frameSeconds;
        const left = particle.timeLeft / particle.time; // 1 to 0
        const { mesh, size, speedX, speedY } = particle;
        if (shape === "chip") {
          // A spark is drawn out along its way: the faster it flies, the longer it is.
          mesh.rotation.z = Math.atan2(speedY, speedX);
          mesh.scaling.set(size * (0.5 + Math.hypot(speedX, speedY) * 0.26), size * 0.42, 1);
          particle.color.a = Math.sqrt(left);
        } else {
          // Dust slows down in the air, spreads out and thins.
          const drag = Math.exp(-3.2 * frameSeconds);
          particle.speedX *= drag;
          particle.speedY *= drag;
          mesh.scaling.setAll(size * (1.5 - left * 0.9));
          particle.color.a = particle.strength * Math.min(1, (1 - left) * 9) * left;
        }
        mesh.instancedBuffers.color = particle.color;
      }
    }
  }
}

function makeParticles(scene: Scene, source: Mesh, kind: "light" | "dust"): Particle[] {
  const material = makeEffectMaterial(source.name, scene, kind);
  source.material = material;
  source.isVisible = false; // only its copies are drawn
  source.registerInstancedBuffer("color", 4);
  source.instancedBuffers.color = new Color4(1, 1, 1, 1);
  // Prepare it now, so the first hit of the fight doesn't stutter.
  material.forceCompilation(source, undefined, { useInstances: true });

  return Array.from({ length: MAX_PARTICLES }, () => {
    const mesh = source.createInstance(source.name);
    mesh.setEnabled(false);
    return { mesh, speedX: 0, speedY: 0, gravity: 0, color: new Color4(1, 1, 1, 0), strength: 1, size: 0, time: 1, timeLeft: 0 };
  });
}

function randomBetween(from: number, to: number): number {
  return from + Math.random() * (to - from);
}
