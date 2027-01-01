import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { HitEvent } from "../combat/stepFight";
import { prefersReducedMotion } from "../core/reducedMotion";
import type { Effect, FighterConfig, RingEffect } from "../data/fighterConfig";
import { effectsOf } from "../data/moves";
import { makeEffectMaterial, makeWave } from "./effectShapes";
import type { Fighter } from "./Fighter";
import type { ImpactParticles } from "./ImpactParticles";

const MAX_RINGS = 6; // the oldest is reused

interface Ring {
  mesh: Mesh;
  material: StandardMaterial;
  effect: RingEffect | null;
  timeLeft: number;
}

interface Watched {
  fighter: Fighter;
  config: FighterConfig;
  wasActive: boolean;
}

// Plays the extra effects listed in each fighter's data (look.effects and its moves). It only
// watches the fight and never changes it, and knows nothing about single fighters.
export class AttackEffects {
  private rings: Ring[] = [];
  private next = 0;
  private watched: Watched[];

  constructor(
    scene: Scene,
    private particles: ImpactParticles,
    private shake: (impact: number) => void,
    fighters: { fighter: Fighter; config: FighterConfig }[],
  ) {
    this.watched = fighters.map((entry) => ({ ...entry, wasActive: false }));
    for (let i = 0; i < MAX_RINGS; i++) {
      const mesh = makeWave("effectRing", scene);
      const material = makeEffectMaterial("effectRing", scene, "light");
      mesh.material = material;
      mesh.setEnabled(false);
      this.rings.push({ mesh, material, effect: null, timeLeft: 0 });
    }
  }

  dispose(): void {
    for (const { mesh } of this.rings) mesh.dispose(false, true);
  }

  // Call after every logic update, so a short attack is never missed.
  step(hits: HitEvent[]): void {
    for (const entry of this.watched) {
      const { fighter: f, config } = entry;
      const { attackName, attackIsActive, attackFrame, freezeLeft } = f.combat;
      if (attackName && attackFrame === 0 && freezeLeft === 0) this.play(effectsOf(config, attackName)?.onStart, f.x, f.y, f.facing);
      if (attackName && attackIsActive && !entry.wasActive) {
        this.play(effectsOf(config, attackName)?.onActive, f.x, f.y, f.facing);
      }
      entry.wasActive = attackIsActive;

      for (const hit of hits) {
        if (hit.attacker !== f || hit.blocked || hit.countered) continue;
        this.play(effectsOf(config, hit.attackName)?.onHit, hit.x, hit.y, hit.direction);
      }
    }
  }

  // Call once per drawn frame.
  update(frameSeconds: number): void {
    for (const ring of this.rings) {
      const { effect, mesh } = ring;
      if (!effect) continue;
      ring.timeLeft -= frameSeconds;
      if (ring.timeLeft <= 0) {
        ring.effect = null;
        mesh.setEnabled(false);
        continue;
      }
      const left = ring.timeLeft / effect.time; // 1 to 0
      const grown = prefersReducedMotion() ? 1 : 1 - left ** 2; // then it only fades
      mesh.scaling.setAll(effect.from + (effect.to - effect.from) * grown);
      ring.material.alpha = left;
    }
  }

  private play(effects: Effect[] = [], x: number, y: number, direction: number): void {
    for (const effect of effects) {
      if (effect.kind === "shake") {
        this.shake(effect.impact);
        continue;
      }
      const atX = x + direction * (effect.forward ?? 0);
      const atY = y + (effect.up ?? 0);
      if (effect.kind === "burst") this.particles.burst(atX, atY, direction, effect);
      else this.showRing(atX, atY, effect);
    }
  }

  private showRing(x: number, y: number, effect: RingEffect): void {
    const ring = this.rings[this.next];
    this.next = (this.next + 1) % MAX_RINGS;
    ring.effect = effect;
    ring.timeLeft = effect.time;
    ring.material.emissiveColor = Color3.FromHexString(effect.color).scale(1.35); // bright enough to glow
    ring.mesh.rotation.x = effect.upright ? 0 : Math.PI / 2;
    ring.mesh.position.set(x, y, effect.upright ? -0.4 : 0);
    ring.mesh.scaling.setAll(effect.from);
    ring.mesh.setEnabled(true);
  }
}
