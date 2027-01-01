// Finds points on a triangle surface: used to plant hair, clothes and jewellery on the body.
import { add, cross, dot, len, mul, sub, unit } from "./math.mjs";

const CELL = 0.02;
const keyOf = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512;

export class Surface {
  // points: list of [x, y, z]; triangles: list of [a, b, c]
  constructor(points, triangles) {
    this.points = points; this.triangles = triangles; this.cells = new Map();
    triangles.forEach((t, id) => {
      const lo = [0, 1, 2].map((k) => Math.floor(Math.min(...t.map((i) => points[i][k])) / CELL)), hi = [0, 1, 2].map((k) => Math.floor(Math.max(...t.map((i) => points[i][k])) / CELL));
      for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const key = keyOf(x, y, z); if (!this.cells.has(key)) this.cells.set(key, []); this.cells.get(key).push(id); }
    });
  }

  // Shoots a line and returns the first triangle it meets: { at, far, weights: [[point, share]], normal }
  shoot(from, way, longest = 1) {
    const d = unit(way);
    let best = null, last = -1;
    const seen = new Set(), check = (id) => {
      if (seen.has(id)) return; seen.add(id);
      const [a, b, c] = this.triangles[id].map((i) => this.points[i]), e1 = sub(b, a), e2 = sub(c, a), p = cross(d, e2), det = dot(e1, p);
      if (Math.abs(det) < 1e-14) return;
      const s = sub(from, a), u = dot(s, p) / det; if (u < -1e-6 || u > 1 + 1e-6) return;
      const q = cross(s, e1), v = dot(d, q) / det; if (v < -1e-6 || u + v > 1 + 1e-6) return;
      const far = dot(e2, q) / det;
      if (far > 1e-6 && far < (best?.far ?? longest)) best = { id, far, u, v };
    };
    // Walk through the cells along the line, a third of a cell at a time.
    for (let far = 0; far < (best ? best.far + CELL : longest); far += CELL / 3) {
      const key = keyOf(Math.floor((from[0] + d[0] * far) / CELL), Math.floor((from[1] + d[1] * far) / CELL), Math.floor((from[2] + d[2] * far) / CELL));
      if (key === last) continue;
      last = key;
      const list = this.cells.get(key);
      if (list) for (const id of list) check(id);
    }
    if (!best) return null;
    const t = this.triangles[best.id], [a, b, c] = t.map((i) => this.points[i]);
    let normal = unit(cross(sub(b, a), sub(c, a))); if (dot(normal, d) > 0) normal = mul(normal, -1);
    return { at: add(from, mul(d, best.far)), far: best.far, normal, weights: [[t[0], 1 - best.u - best.v], [t[1], best.u], [t[2], best.v]] };
  }

  blocked(from, way, longest) { return this.shoot(from, way, longest) !== null; }

  // The closest triangle point within reach (a few cells).
  nearest(p, reach = 0.06) {
    let best = null;
    const n = Math.ceil(reach / CELL), base = p.map((x) => Math.floor(x / CELL)), seen = new Set();
    for (let ring = 0; ring <= n && (!best || best.far > (ring - 1) * CELL); ring++) {
      for (let x = -ring; x <= ring; x++) for (let y = -ring; y <= ring; y++) for (let z = -ring; z <= ring; z++) {
        if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) !== ring) continue;
        for (const id of this.cells.get(keyOf(base[0] + x, base[1] + y, base[2] + z)) ?? []) {
          if (seen.has(id)) continue; seen.add(id);
          const t = this.triangles[id], w = closest(p, ...t.map((i) => this.points[i]));
          const at = t.reduce((sum, i, k) => add(sum, mul(this.points[i], w[k])), [0, 0, 0]), far = len(sub(p, at));
          if (!best || far < best.far) best = { id, far, at, w };
        }
      }
    }
    if (!best) return null;
    const t = this.triangles[best.id], [a, b, c] = t.map((i) => this.points[i]);
    return { at: best.at, far: best.far, normal: unit(cross(sub(a, b), sub(c, b))), weights: t.map((i, k) => [i, best.w[k]]) };
  }
}

// The shares of the three corners that give the point of a triangle closest to p.
function closest(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return [0, 1 - w, w]; }
  const k = 1 / (va + vb + vc), v = vb * k, w = vc * k; return [1 - v - w, v, w];
}
