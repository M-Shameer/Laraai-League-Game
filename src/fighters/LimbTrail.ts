import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { makeEffectMaterial } from "./effectShapes";

const MAX_POINTS = 14;
const FADE_TIME = 0.13; // seconds

// The bright sweep left behind by a punching arm or kicking leg. It is one small
// strip that is reused, and it is only drawn while there is something to show.
export class LimbTrail {
  private mesh: Mesh;
  private points: { inner: Vector3; outer: Vector3; age: number }[] = [];
  private positions = new Float32Array(MAX_POINTS * 2 * 3);
  private colors = new Float32Array(MAX_POINTS * 2 * 4).fill(1);

  constructor(scene: Scene) {
    const data = new VertexData();
    data.positions = this.positions;
    data.colors = this.colors;
    data.indices = [];
    for (let i = 0; i < MAX_POINTS - 1; i++) {
      const a = i * 2;
      data.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.mesh = new Mesh("limbTrail", scene);
    data.applyToMesh(this.mesh, true);
    this.mesh.hasVertexAlpha = true;
    this.mesh.alwaysSelectAsActiveMesh = true; // its shape changes, so its bounds are unknown
    const material = makeEffectMaterial("limbTrail", scene, "light");
    material.emissiveColor = Color3.FromHexString("#ffe0b0");
    this.mesh.material = material;
    this.mesh.setEnabled(false);
  }

  dispose(): void {
    this.mesh.dispose(false, true);
  }

  // Remembers where the limb is now: from the elbow or knee out to the tip.
  add(inner: Vector3, outer: Vector3): void {
    this.points.unshift({ inner, outer, age: 0 });
    if (this.points.length > MAX_POINTS) this.points.pop();
  }

  update(frameSeconds: number): void {
    for (const point of this.points) point.age += frameSeconds;
    this.points = this.points.filter((point) => point.age < FADE_TIME);
    this.mesh.setEnabled(this.points.length > 1);
    if (this.points.length < 2) return;

    for (let i = 0; i < MAX_POINTS; i++) {
      // Unused places collapse into the last point, so they draw nothing.
      const { inner, outer, age } = this.points[Math.min(i, this.points.length - 1)];
      inner.toArray(this.positions, i * 6);
      outer.toArray(this.positions, i * 6 + 3);
      this.colors[i * 8 + 3] = 0; // see-through at the joint, bright at the tip
      this.colors[i * 8 + 7] = 0.6 * (1 - age / FADE_TIME) ** 1.5;
    }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.positions);
    this.mesh.updateVerticesData(VertexBuffer.ColorKind, this.colors);
  }
}
