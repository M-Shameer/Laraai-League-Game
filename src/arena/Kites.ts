import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { prefersReducedMotion } from "../core/reducedMotion";
import { linear, type Point, ShapeWriter } from "../graphics/ShapeWriter";

const KITES: { at: Point; size: number; color: string }[] = [
  { at: [-9, 13, 34], size: 0.95, color: "#a8322c" },
  { at: [-3.5, 17, 44], size: 1.1, color: "#d9a12f" },
  { at: [6, 14.5, 38], size: 1, color: "#1f6f78" },
  { at: [13, 17.5, 46], size: 1.1, color: "#a8322c" },
  { at: [-18, 18, 48], size: 1.1, color: "#1f6f78" },
  { at: [21, 15, 40], size: 1, color: "#d9a12f" },
];

// Paper kites over the rooftops, as on a spring evening in Lahore. They are one mesh each
// so they can sway on their own; far away and slow, they never compete with the fight.
export class Kites {
  private kites: { mesh: Mesh; at: Point }[];
  private time = 0;

  constructor(scene: Scene) {
    const material = new PBRMaterial("kite", scene);
    material.unlit = true; // the light shines through the paper
    material.backFaceCulling = false;
    this.kites = KITES.map(({ at, size, color }) => {
      const out = new ShapeWriter(1);
      const [light, dark] = [linear(color).scale(0.9), linear(color).scale(0.5)];
      const corners: Point[] = [[0, size, 0], [size * 0.8, 0.15 * size, 0], [0, -size * 0.8, 0], [-size * 0.8, 0.15 * size, 0]];
      out.sheet(2, 4, [0, 0, -1], "cloth", (row, column) => ({
        at: row === 0 ? [0, 0, 0] : corners[column % 4], uv: [0, 0], color: column === 1 ? dark : light,
      }));
      out.sheet(2, 2, [0, 0, -1], "cloth", (row, column) => ({
        at: [(column - 1) * size * 0.28 * row, -size * (0.75 + row * 0.35), 0], uv: [0, 0], color: dark,
      }));
      const mesh = out.build("kite", scene);
      mesh.material = material;
      mesh.position.set(...at);
      mesh.isPickable = false;
      return { mesh, at };
    });
  }

  update(frameSeconds: number): void {
    if (prefersReducedMotion()) return;
    this.time += frameSeconds;
    this.kites.forEach(({ mesh, at }, i) => {
      const t = this.time * 0.35 + i * 1.9;
      mesh.position.x = at[0] + Math.sin(t) * 1.3;
      mesh.position.y = at[1] + Math.sin(t * 1.7) * 0.5;
      mesh.rotation.z = Math.sin(t * 1.3) * 0.35;
    });
  }
}
