// Collects points and triangles. Triangles are listed so that turning around them points
// outwards the way the game (and the GLB file) expects it: see normalOf.
import { cross, sub, unit } from "./math.mjs";

export const normalOf = (a, b, c) => cross(sub(a, b), sub(c, b));

// What things are made of: roughness, metal, and how much of the weave shows. In the mesh
// with the painted picture the last number is 1 for skin.
export const SURFACES = {
  cloth: [0.88, 0, 1], cotton: [0.92, 0, 1], silk: [0.55, 0, 0.75], wool: [0.95, 0, 1], skin: [0.55, 0, 1], hair: [0.5, 0, 0], leather: [0.45, 0, 0],
  wood: [0.6, 0, 0], eye: [0.08, 0, 0], steel: [0.3, 1, 0], gold: [0.28, 1, 0], nail: [0.3, 0, 0], thread: [0.62, 0, 0.35],
};

export class Mesh {
  // attack: for things that only show during that attack, such as a weapon.
  constructor(name, attack = null) {
    this.name = name;
    this.attack = attack;
    this.points = []; // { at, uv, color, surface, bones: [[name, weight]], part }
    this.triangles = [];
    this.part = 0; // points of different parts never share a normal
  }

  newPart() { this.part++; return this; }

  point(at, { uv = [0, 0], color = [1, 1, 1], surface = SURFACES.cloth, bones, dark = 1 } = {}) {
    this.points.push({ at, uv, color: color.map((c) => c * dark), surface: typeof surface === "string" ? SURFACES[surface] : surface, bones, part: this.part });
    return this.points.length - 1;
  }

  triangle(a, b, c) { this.triangles.push([a, b, c]); }
  quad(a, b, c, d) { this.triangle(a, b, c); this.triangle(a, c, d); }

  // A grid of points. closed: the last column meets the first one again.
  grid(rows, columns, closed, make, flip = false) {
    const first = this.points.length, wide = columns + 1;
    for (let r = 0; r < rows; r++) for (let c = 0; c <= columns; c++) { const p = make(r, closed && c === columns ? 0 : c, c); this.point(p.at, p); }
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < columns; c++) {
      const [a, b, d, e] = [first + r * wide + c, first + r * wide + c + 1, first + (r + 1) * wide + c, first + (r + 1) * wide + c + 1];
      if (flip) { this.triangle(a, d, b); this.triangle(b, d, e); } else { this.triangle(a, b, d); this.triangle(b, e, d); }
    }
    return first;
  }

  // Smooth normals. Points of the same part at the same place are treated as one, so seams
  // in the picture coordinates don't show.
  normals(places = this.points.map((p) => p.at)) {
    const key = (i) => `${this.points[i].part}|${places[i].map((x) => Math.round(x * 2e4)).join()}`;
    const sums = new Map();
    const ids = this.points.map((_, i) => key(i));
    for (const [a, b, c] of this.triangles) {
      const n = normalOf(places[a], places[b], places[c]);
      for (const i of [a, b, c]) { const s = sums.get(ids[i]) ?? [0, 0, 0]; s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; sums.set(ids[i], s); }
    }
    return ids.map((id) => unit(sums.get(id) ?? [0, 1, 0]));
  }
}
