import { Constants } from "@babylonjs/core/Engines/constants";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";

// Flat shapes for sparks, dust and shockwaves. Their edges fade out because the corners
// become see-through, so no pictures are needed. All have a radius of about 1.

type Rgb = [number, number, number];
const WHITE: Rgb = [1, 1, 1];

// Light is added to what is behind it; dust covers it.
export function makeEffectMaterial(name: string, scene: Scene, kind: "light" | "dust"): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.disableLighting = true;
  material.backFaceCulling = false;
  material.emissiveColor = Color3.White();
  material.fogEnabled = false;
  material.disableDepthWrite = true;
  if (kind === "light") material.alphaMode = Constants.ALPHA_ADD;
  // Dust is always on top; otherwise the floor would cut it off in a straight line.
  else material.depthFunction = Constants.ALWAYS;
  return material;
}

// A round glow. power: higher = smaller, hotter core. lumps: how uneven the edge is.
export function makeGlow(name: string, scene: Scene, power = 2, lumps = 0): Mesh {
  const steps = 6;
  return makeDisc(name, scene, steps, 20, (row, angle) => {
    const far = row / steps;
    const uneven = 1 + lumps * (Math.sin(angle * 3 + 1) * 0.6 + Math.sin(angle * 5) * 0.4) * far;
    return { far: far * uneven, alpha: (1 - far) ** power, color: WHITE };
  });
}

// A ring that is sharp on the outside and fades towards the middle, like a pressure wave.
export function makeWave(name: string, scene: Scene): Mesh {
  const profile: [far: number, alpha: number][] = [[0.55, 0], [0.8, 0.16], [0.93, 0.7], [0.97, 1], [1, 0]];
  return makeDisc(name, scene, profile.length - 1, 48, (row) => ({ far: profile[row][0], alpha: profile[row][1], color: WHITE }));
}

// Thin rays shooting out of one point, white in the middle and orange at the tips.
export function makeRays(name: string, scene: Scene, count: number): Mesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.sin(i * 12.9) * 0.16;
    const length = [1.25, 0.62, 0.95, 0.5][i % 4];
    const width = 0.055 + (i % 3) * 0.018;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const first = positions.length / 3;
    positions.push(0, 0, 0, c * 0.24 * length - s * width, s * 0.24 * length + c * width, 0, c * 0.24 * length + s * width, s * 0.24 * length - c * width, 0, c * length, s * length, 0);
    colors.push(1, 1, 1, 1, 1, 0.78, 0.4, 0.75, 1, 0.78, 0.4, 0.75, 1, 0.35, 0.06, 0);
    indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  return toMesh(name, scene, positions, colors, indices);
}

// A flying spark: a bright head on the right with a thin tail behind it.
export function makeStreak(name: string, scene: Scene): Mesh {
  const positions = [0.5, 0, 0, 0.32, 0.09, 0, 0.32, -0.09, 0, -0.5, 0, 0];
  const colors = [1, 1, 1, 1, 1, 1, 1, 0.9, 1, 1, 1, 0.9, 1, 1, 1, 0];
  return toMesh(name, scene, positions, colors, [0, 1, 2, 1, 3, 2]);
}

function makeDisc(
  name: string, scene: Scene, rows: number, columns: number,
  corner: (row: number, angle: number) => { far: number; alpha: number; color: Rgb },
): Mesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const angle = (column / columns) * Math.PI * 2;
      const { far, alpha, color } = corner(row, angle);
      positions.push(Math.cos(angle) * far, Math.sin(angle) * far, 0);
      colors.push(...color, alpha);
      if (row === rows || column === columns) continue;
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return toMesh(name, scene, positions, colors, indices);
}

function toMesh(name: string, scene: Scene, positions: number[], colors: number[], indices: number[]): Mesh {
  const data = new VertexData();
  data.positions = positions;
  data.colors = colors;
  data.indices = indices;
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  mesh.hasVertexAlpha = true;
  mesh.isPickable = false;
  return mesh;
}
