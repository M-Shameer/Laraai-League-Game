import { Ray } from "@babylonjs/core/Culling/ray";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { ARENA_HALF_WIDTH } from "../config";

const FROM = 1.5; // metres above the floor where a ray starts
const LENGTH = 3;
const FLAT = 0.003; // metres; smaller bumps don't count
const COLUMNS = 37; // rays along the arena in the first check
const ROWS = [-0.35, 0, 0.35]; // the fighters never leave this strip

// Finds how high the ground is under a foot by shooting a ray straight down. The whole strip
// is checked once when the arena is loaded: on a flat floor, which every arena has so far, no
// more rays are needed.
export class GroundProbe {
  readonly isFlat: boolean;
  private ray = new Ray(Vector3.Zero(), Vector3.Down(), LENGTH);

  constructor(private ground: Mesh[]) {
    let highest = 0;
    for (let i = 0; i < COLUMNS; i++) {
      const x = ((i / (COLUMNS - 1)) * 2 - 1) * (ARENA_HALF_WIDTH - 0.05);
      for (const z of ROWS) highest = Math.max(highest, Math.abs(this.shoot(x, z)));
    }
    this.isFlat = highest < FLAT;
  }

  heightAt(x: number, z = 0): number {
    return this.isFlat ? 0 : this.shoot(x, z);
  }

  private shoot(x: number, z: number): number {
    this.ray.origin.set(x, FROM, z);
    let height = -Infinity;
    for (const mesh of this.ground) {
      const { hit, pickedPoint } = this.ray.intersectsMesh(mesh);
      if (hit && pickedPoint) height = Math.max(height, pickedPoint.y);
    }
    return height === -Infinity ? 0 : height; // beside the floor
  }
}
