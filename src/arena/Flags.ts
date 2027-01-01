import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { prefersReducedMotion } from "../core/reducedMotion";
import { linear, type Point, ShapeWriter } from "../graphics/ShapeWriter";
import { finishMesh } from "./Floor";

const PICTURE = new URL("../assets/arenas/flag.webp", import.meta.url).href;
const [LONG, HIGH] = [1.62, 1.08]; // metres
const [COLUMNS, ROWS] = [18, 6];

interface Flag {
  mesh: Mesh;
  positions: Float32Array;
  normals: Float32Array;
  indices: number[];
  start: number; // seconds; so that two flags don't move alike
}

// Flags of Pakistan that wave on their poles.
export class Flags {
  readonly meshes: Mesh[];
  private flags: Flag[];
  private time = 0;

  // poles: where they stand. high: metres.
  constructor(scene: Scene, poles: Point[], high = 5.2) {
    const cloth = new PBRMaterial("flag", scene);
    cloth.albedoTexture = new Texture(PICTURE, scene);
    cloth.metallic = 0;
    cloth.roughness = 0.85;
    cloth.backFaceCulling = false;
    cloth.twoSidedLighting = true;
    cloth.emissiveTexture = cloth.albedoTexture; // a little light shines through
    cloth.emissiveColor = new Color3(0.22, 0.22, 0.22);

    const metal = new PBRMaterial("poles", scene);
    metal.metallic = 0.6;
    metal.roughness = 0.42;
    const pole = new ShapeWriter(1);
    const [steel, stone, gold] = ["#cfd2cf", "#cbb793", "#d8a53a"].map(linear);
    for (const [x, y, z] of poles) {
      pole.tube([[x, y, z], [x, y + 0.22, z]], [0.24, 0.2], stone, { surface: "wood", sides: 12 });
      pole.tube([[x, y, z], [x, y + high, z]], [0.045, 0.03], steel, { surface: "wood", sides: 8 });
      pole.tube([[x, y + high, z], [x, y + high + 0.05, z], [x, y + high + 0.11, z], [x, y + high + 0.15, z]], [0.02, 0.06, 0.05, 0.004], gold, { surface: "wood", sides: 8 });
    }

    this.flags = poles.map((at, i) => makeFlag(scene, cloth, [at[0], at[1] + high - 0.12, at[2]], i * 1.37));
    this.meshes = [finishMesh(pole, metal, scene), ...this.flags.map(({ mesh }) => mesh)];
    this.update(0);
  }

  update(frameSeconds: number): void {
    if (this.time > 0 && prefersReducedMotion()) return;
    this.time += frameSeconds + 1e-6;
    for (const flag of this.flags) {
      wave(flag.positions, this.time + flag.start);
      VertexData.ComputeNormals(flag.positions, flag.indices, flag.normals);
      flag.mesh.updateVerticesData(VertexBuffer.PositionKind, flag.positions);
      flag.mesh.updateVerticesData(VertexBuffer.NormalKind, flag.normals);
    }
  }
}

function makeFlag(scene: Scene, material: PBRMaterial, at: Point, start: number): Flag {
  const out = new ShapeWriter(1);
  out.sheet(ROWS + 1, COLUMNS, [0, 0, -1], "cloth", (row, column) => ({
    at: [(column / COLUMNS) * LONG, (row / ROWS - 1) * HIGH, 0], uv: [column / COLUMNS, row / ROWS], color: Color3.White(),
  }));
  const mesh = out.build("flag", scene, true);
  mesh.material = material;
  mesh.position.set(...at);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true; // it moves, so its size isn't known in advance
  const read = (kind: string) => new Float32Array(mesh.getVerticesData(kind)!);
  return { mesh, positions: read(VertexBuffer.PositionKind), normals: read(VertexBuffer.NormalKind), indices: [...mesh.getIndices()!], start };
}

// Waves run from the pole to the loose end and grow on the way. The cloth keeps its length,
// so it is drawn in where it bends.
function wave(positions: Float32Array, time: number): void {
  const count = positions.length / 3;
  const across = COLUMNS + 1;
  const gust = 0.75 + 0.25 * Math.sin(time * 0.7) + 0.12 * Math.sin(time * 1.9);
  for (let i = 0; i < count; i++) {
    const far = (i % across) / COLUMNS;
    const low = 1 - Math.floor(i / across) / ROWS; // 0 = upper edge
    const loose = far ** 0.6;
    const phase = far * 6.2 - time * 6.4 + low * 0.9;
    const x = far * LONG * (0.95 - 0.05 * gust);
    positions[i * 3] = x - 0.07 * loose * Math.cos(phase * 2);
    positions[i * 3 + 1] = -low * HIGH - loose * loose * (0.22 - 0.13 * gust) + 0.05 * loose * Math.sin(phase * 0.8);
    positions[i * 3 + 2] = (0.22 * Math.sin(phase) + 0.06 * Math.sin(phase * 1.9 + low * 2.2)) * loose * gust;
  }
}
