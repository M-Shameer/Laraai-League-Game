import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { SURFACE_ATTRIBUTE, SURFACES, type SurfaceName } from "./surfaces";

export type Point = [x: number, y: number, z: number];
export type BoneWeights = [bone: string, weight: number][];

// One cross-section of a loft: where its middle is and how far it reaches from there.
export interface Ring {
  at: Point;
  size: [forward: number, sideways: number];
  color: Color3;
  bones?: BoneWeights;
}

// One rounded lump of a sculpted shape. Lumps melt into each other; carved ones dig a hollow.
export interface Lump {
  at: Point;
  size: Point; // radius in each direction
  carve?: boolean;
}

// The side a sheet is seen from: one direction, or one for each place on it.
export type Facing = Point | ((at: Point) => Point);

interface Vertex {
  at: Point;
  uv: [number, number];
  color: Color3;
  bones?: BoneWeights;
  loose?: number; // metres the wind can move it, where the material has a WindPlugin
}

interface LoftOptions {
  surface?: SurfaceName;
  sides?: number;
  axis?: "up" | "forward" | "side"; // the direction the rings are stacked in
  // Places (0 to 1) where the colour changes at once instead of fading over.
  edges?: number[];
  // Changes the outline: angle 0 is the front, a quarter turn is the left. along goes 0 to 1.
  outline?: (angle: number, along: number) => number;
  paint?: (angle: number, along: number, color: Color3) => Color3;
  weigh?: (angle: number, along: number) => BoneWeights;
}

interface BlobOptions {
  surface?: SurfaceName;
  rows?: number;
  columns?: number;
  melt?: number; // metres over which lumps flow into each other
  front?: number; // 0 to 0.8: puts more detail at the front
  paint?: (at: Point, color: Color3) => Color3;
  bones?: BoneWeights;
}

// Collects many shapes into one mesh. The graphics card draws one big mesh far faster
// than a hundred small ones, so a whole fighter or building is only a single draw call.
// Colours are stored in the corners of the shapes, and so is what they are made of.
export class ShapeWriter {
  private positions: number[] = [];
  private normals: number[] = [];
  private uvs: number[] = [];
  private colors: number[] = [];
  private surfaces: number[] = [];
  private indices: number[] = [];
  private boneIndices: number[] = [];
  private boneWeights: number[] = [];

  constructor(
    readonly tile = 1, // metres that one copy of the texture covers
    private bones: string[] = [], // names, in the order of the skeleton
  ) {}

  // A closed skin around a stack of rings: limbs, clothes, domes, pots.
  loft(rings: Ring[], options: LoftOptions = {}): void {
    const { sides = 16, axis = "up", edges = [], outline, paint, weigh } = options;
    rings = addEdges(rings, edges);
    const lengths = measure(rings);
    const total = lengths[lengths.length - 1] || 1;
    const widest = Math.max(...rings.map(({ size }) => size[0] + size[1]));
    this.patch(rings.length, sides, options.surface ?? "cloth", (row, column) => {
      const ring = rings[row];
      const along = lengths[row] / total;
      const angle = (column / sides) * Math.PI * 2;
      const out = outline?.(angle, along) ?? 1;
      const a = Math.cos(angle) * ring.size[0] * out;
      const b = Math.sin(angle) * ring.size[1] * out;
      const [x, y, z] = ring.at;
      const at: Point = axis === "up" ? [x + a, y, z + b] : axis === "forward" ? [x, y + a, z + b] : [x + a, y + b, z];
      return {
        at,
        // Half the widest outline times the turn: no stretching around the shape.
        uv: [((column / sides) * widest * Math.PI) / this.tile, lengths[row] / this.tile],
        color: paint?.(angle, along, ring.color) ?? ring.color,
        bones: weigh?.(angle, along) ?? ring.bones,
      };
    });
  }

  // A tube along a path: moustaches, eyebrows, ropes, frames. It gets thinner with radii.
  tube(path: Point[], radii: number[], color: Color3, options: { surface?: SurfaceName; sides?: number; bones?: BoneWeights } = {}): void {
    const { sides = 6, surface = "cloth", bones } = options;
    this.patch(path.length, sides, surface, (row, column) => {
      const before = path[Math.max(0, row - 1)];
      const after = path[Math.min(path.length - 1, row + 1)];
      const along = normalize(subtract(after, before));
      const side = normalize(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      const up = cross(side, along);
      const angle = (column / sides) * Math.PI * 2;
      const [s, u] = [Math.cos(angle) * radii[row], Math.sin(angle) * radii[row]];
      const at = path[row].map((value, i) => value + side[i] * s + up[i] * u) as Point;
      return { at, uv: [column / sides / this.tile, row / path.length / this.tile], color, bones };
    });
  }

  // A sculpted shape: rays go out from the middle until they leave the melted lumps.
  blob(middle: Point, lumps: Lump[], color: Color3, options: BlobOptions = {}): void {
    const { rows = 16, columns = 20, melt = 0.01, front = 0, paint, bones, surface = "skin" } = options;
    const reach = Math.max(...lumps.map(({ at, size }) => distance(at, middle) + Math.max(...size)));
    this.patch(rows + 1, columns, surface, (row, column) => {
      const turn = (column / columns) * Math.PI * 2;
      const angle = turn - front * Math.sin(turn);
      const tilt = (row / rows) * Math.PI;
      const way: Point = [Math.sin(tilt) * Math.cos(angle), Math.cos(tilt), Math.sin(tilt) * Math.sin(angle)];
      let far = reach;
      for (let step = 0; step < 40; step++) {
        const gap = lumpDistance(along(middle, way, far), lumps, melt);
        if (gap < 0.0003 || far <= 0) break;
        far -= gap * 0.8;
      }
      const at = along(middle, way, Math.max(0, far));
      return { at, uv: [(angle * reach) / this.tile, (tilt * reach) / this.tile], color: paint?.(at, color) ?? color, bones };
    });
  }

  // turn: radians around the upright axis.
  box(middle: Point, size: Point, color: Color3, options: { surface?: SurfaceName; bones?: BoneWeights; turn?: number; shade?: number } = {}): void {
    const { surface = "wood", bones, turn = 0, shade = 1 } = options;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const dark = color.scale(shade); // the bottom edge, where less light arrives
    for (let axis = 0; axis < 3; axis++) {
      const [u, v] = axis === 0 ? [2, 1] : axis === 1 ? [0, 2] : [0, 1];
      for (const side of [-1, 1]) {
        const facing: Point = [0, 0, 0];
        facing[axis] = side;
        this.patch(2, 1, surface, (row, column) => {
          const p: Point = [0, 0, 0];
          p[axis] = (side * size[axis]) / 2;
          p[u] = (column - 0.5) * size[u];
          p[v] = (row - 0.5) * size[v];
          const at: Point = [middle[0] + p[0] * cos + p[2] * sin, middle[1] + p[1], middle[2] - p[0] * sin + p[2] * cos];
          const uv: [number, number] = [(middle[u] + p[u]) / this.tile, (middle[v] + p[v]) / this.tile];
          return { at, uv, color: p[1] < 0 ? dark : color, bones };
        }, [facing[0] * cos + facing[2] * sin, facing[1], -facing[0] * sin + facing[2] * cos]);
      }
    }
  }

  // A sheet of rows and columns, seen from the side that facing points to.
  sheet(rows: number, columns: number, facing: Facing, surface: SurfaceName, vertex: (row: number, column: number) => Vertex): void {
    this.patch(rows, columns, surface, vertex, facing);
  }

  // canChange: its points can be moved later, as in a waving flag.
  build(name: string, scene: Scene, canChange = false): Mesh {
    const data = new VertexData();
    data.positions = this.positions;
    data.normals = this.normals;
    data.uvs = this.uvs;
    data.colors = this.colors;
    data.indices = this.indices;
    if (this.bones.length > 0) {
      data.matricesIndices = this.boneIndices;
      data.matricesWeights = this.boneWeights;
    }
    const mesh = new Mesh(name, scene);
    data.applyToMesh(mesh, canChange);
    mesh.setVerticesData(SURFACE_ATTRIBUTE, new Float32Array(this.surfaces), false, 3);
    return mesh;
  }

  // Everything above ends up here: a grid of points, two triangles for each square.
  // Without a facing direction the shape is closed, and the outside is found by itself.
  private patch(rows: number, columns: number, surface: SurfaceName, vertex: (row: number, column: number) => Vertex, facing?: Facing): void {
    const first = this.positions.length / 3;
    const points: Point[] = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const { at, uv, color, bones, loose = 0 } = vertex(row, column);
        points.push(at);
        this.positions.push(...at);
        this.uvs.push(...uv);
        this.colors.push(color.r, color.g, color.b, 1 - loose);
        this.surfaces.push(...SURFACES[surface]);
        if (this.bones.length > 0) this.pushBones(bones);
      }
    }

    const wide = columns + 1;
    const triangles: Point[] = [];
    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < columns; column++) {
        const a = row * wide + column;
        triangles.push([a, a + 1, a + wide], [a + 1, a + wide + 1, a + wide]);
      }
    }

    const normals = points.map((): Point => [0, 0, 0]);
    const middle = points.reduce((sum, p) => add(sum, p), [0, 0, 0] as Point).map((value) => value / points.length) as Point;
    let outside = 0; // above 0 when the triangles already look the right way
    for (const [a, b, c] of triangles) {
      const normal = cross(subtract(points[a], points[b]), subtract(points[c], points[b]));
      outside += dot(normal, typeof facing === "function" ? facing(points[a]) : (facing ?? subtract(points[a], middle)));
      for (const corner of [a, b, c]) normals[corner] = add(normals[corner], normal);
    }
    const flip = outside < 0;
    for (const [a, b, c] of triangles) this.indices.push(first + a, first + (flip ? c : b), first + (flip ? b : c));

    // The first and last column of a closed shape are the same place: hide that seam.
    if (!facing) {
      for (let row = 0; row < rows; row++) {
        const [start, end] = [row * wide, row * wide + columns];
        normals[start] = normals[end] = add(normals[start], normals[end]);
        // A ring that is closed to a single point looks along the shape.
        if (distance(points[start], points[start + (columns >> 1)]) < 1e-6) {
          let sum: Point = [0, 0, 0];
          for (let i = start; i <= end; i++) sum = add(sum, normals[i]);
          for (let i = start; i <= end; i++) normals[i] = sum;
        }
      }
    }
    for (const normal of normals) this.normals.push(...(normalize(normal).map((value) => (flip ? -value : value)) as Point));
  }

  // The graphics card takes at most four bones for each point; the strongest ones stay.
  private pushBones(bones: BoneWeights = []): void {
    const strongest = bones.filter(([, weight]) => weight > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = strongest.reduce((sum, [, weight]) => sum + weight, 0) || 1;
    for (let i = 0; i < 4; i++) {
      const [bone, weight] = strongest[i] ?? [this.bones[0], 0];
      const index = this.bones.indexOf(bone);
      if (index < 0) throw new Error(`No bone called ${bone}`);
      this.boneIndices.push(index);
      this.boneWeights.push(weight / total);
    }
  }
}

// The distance from the first ring to each of the others.
function measure(rings: Ring[]): number[] {
  const lengths = [0];
  for (let i = 1; i < rings.length; i++) lengths.push(lengths[i - 1] + distance(rings[i].at, rings[i - 1].at));
  return lengths;
}

// Colours fade from ring to ring, so a sharp edge needs two rings right next to each other.
function addEdges(rings: Ring[], edges: number[]): Ring[] {
  const lengths = measure(rings);
  const total = lengths[lengths.length - 1];
  const extra = edges.flatMap((edge) => [edge - 0.0015, edge + 0.0015]).map((edge) => {
    const place = edge * total;
    const i = Math.max(1, lengths.findIndex((length) => length >= place));
    const t = (place - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return { place, ring: blendRings(rings[i - 1], rings[i], t) };
  });
  return [...rings.map((ring, i) => ({ place: lengths[i], ring })), ...extra].sort((a, b) => a.place - b.place).map(({ ring }) => ring);
}

function blendRings(a: Ring, b: Ring, t: number): Ring {
  const between = (from: number, to: number) => from + (to - from) * t;
  return {
    at: [between(a.at[0], b.at[0]), between(a.at[1], b.at[1]), between(a.at[2], b.at[2])],
    size: [between(a.size[0], b.size[0]), between(a.size[1], b.size[1])],
    color: Color3.Lerp(a.color, b.color, t),
    bones: blendBones(a.bones, b.bones, t),
  };
}

function blendBones(a: BoneWeights = [], b: BoneWeights = [], t: number): BoneWeights {
  const bones = new Map<string, number>();
  for (const [list, part] of [[a, 1 - t], [b, t]] as const) {
    for (const [bone, weight] of list) bones.set(bone, (bones.get(bone) ?? 0) + weight * part);
  }
  return [...bones];
}

// Lights are calculated in linear colours, so "#rrggbb" has to be converted once.
export function linear(hex: string): Color3 {
  return Color3.FromHexString(hex).toLinearSpace();
}

// How far a place is from the surface of all lumps together; below 0 is inside.
function lumpDistance(p: Point, lumps: Lump[], melt: number): number {
  let result = Infinity;
  for (const { at, size, carve } of lumps) {
    const q = [(p[0] - at[0]) / size[0], (p[1] - at[1]) / size[1], (p[2] - at[2]) / size[2]] as Point;
    const near = Math.hypot(...q);
    const slope = Math.hypot(q[0] / size[0], q[1] / size[1], q[2] / size[2]) || 1;
    const gap = (near * (near - 1)) / slope;
    if (result === Infinity) result = gap;
    else if (carve) result = -softMin(-result, gap, melt);
    else result = softMin(result, gap, melt);
  }
  return result;
}

function softMin(a: number, b: number, melt: number): number {
  const h = Math.max(melt - Math.abs(a - b), 0) / melt;
  return Math.min(a, b) - (h * h * melt) / 4;
}

function add(a: Point, b: Point): Point {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function subtract(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function along(from: Point, way: Point, far: number): Point {
  return [from[0] + way[0] * far, from[1] + way[1] * far, from[2] + way[2] * far];
}

function cross(a: Point, b: Point): Point {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: Point, b: Point): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function normalize(a: Point): Point {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
}
