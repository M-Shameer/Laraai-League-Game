// Tailors clothes: wraps a loose surface around the body, cuts the openings, lets it fall
// with simple cloth physics so that real folds appear, and ties it to the bones.
import { apply, blend, clamp, invert, makeNoise, smooth } from "./math.mjs";

// A garment while it is being made. at: flat positions. zones: a number per triangle.
export class Garment {
  constructor(at, triangles) { this.at = at; this.triangles = triangles; this.zones = triangles.map(() => 0); this.values = {}; }
  get count() { return this.at.length / 3; }
  point(i) { return [this.at[i * 3], this.at[i * 3 + 1], this.at[i * 3 + 2]]; }

  // Cuts all triangles along the line where value(p) is 0. With drop, the negative side is
  // thrown away; otherwise its triangles get the given zone.
  cut(value, { drop = true, zone = 0, only = null } = {}) {
    const n = this.count, at = Array.from(this.at), v = new Float64Array(n);
    for (let i = 0; i < n; i++) v[i] = value(this.point(i), i);
    // Points that are almost on the line are moved onto it, so no slivers appear.
    const middle = new Map(), triangles = [], zones = [], values = Array.from(v);
    const cutEdge = (a, b) => {
      const key = a < b ? a * 4194304 + b : b * 4194304 + a;
      if (!middle.has(key)) { const t = values[a] / (values[a] - values[b]); for (let k = 0; k < 3; k++) at.push(at[a * 3 + k] + (at[b * 3 + k] - at[a * 3 + k]) * t); values.push(0); middle.set(key, values.length - 1); }
      return middle.get(key);
    };
    this.triangles.forEach((t, i) => {
      const own = this.zones[i];
      if (only && !only(own)) { triangles.push(t); zones.push(own); return; }
      const s = t.map((p) => (Math.abs(values[p]) < 1e-9 ? 0 : Math.sign(values[p])));
      const put = (list, side) => { if (side < 0 && drop) return; triangles.push(list); zones.push(side < 0 ? zone : own); };
      if (!s.includes(-1)) return put(t, 1);
      if (!s.includes(1)) return put(t, -1);
      const r = s.findIndex((x, k) => x !== 0 && !s.some((y, j) => j !== k && y === x)); // the corner that is alone on its side
      const [a, b, c] = [t[r], t[(r + 1) % 3], t[(r + 2) % 3]];
      if (values[b] === 0 || s[(r + 1) % 3] === 0) { const q = cutEdge(c, a); put([a, b, q], s[r]); put([b, c, q], -s[r]); return; }
      if (s[(r + 2) % 3] === 0) { const q = cutEdge(a, b); put([a, q, c], s[r]); put([q, b, c], -s[r]); return; }
      const p = cutEdge(a, b), q = cutEdge(c, a);
      put([a, p, q], s[r]); put([p, b, c], -s[r]); put([p, c, q], -s[r]);
    });
    this.at = Float64Array.from(at); this.triangles = triangles; this.zones = zones;
    return this.clean();
  }

  // Leaves out points that no triangle uses, and pieces smaller than a palm.
  clean(least = 60) {
    const n = this.count, up = Int32Array.from({ length: n }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (const [a, b, c] of this.triangles) { up[find(a)] = find(b); up[find(b)] = find(c); }
    const sizes = new Map(); for (const [a] of this.triangles) sizes.set(find(a), (sizes.get(find(a)) ?? 0) + 1);
    const keep = this.triangles.map(([a]) => sizes.get(find(a)) >= least);
    this.zones = this.zones.filter((_, i) => keep[i]); this.triangles = this.triangles.filter((_, i) => keep[i]);
    const id = new Int32Array(n).fill(-1), at = [];
    for (const t of this.triangles) for (let k = 0; k < 3; k++) { if (id[t[k]] < 0) { id[t[k]] = at.length / 3; at.push(this.at[t[k] * 3], this.at[t[k] * 3 + 1], this.at[t[k] * 3 + 2]); } }
    this.triangles = this.triangles.map((t) => t.map((i) => id[i])); this.at = Float64Array.from(at);
    return this;
  }

  // Keeps only the biggest connected piece.
  biggest() {
    let least = 0; const n = this.count, up = Int32Array.from({ length: n }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (const [a, b, c] of this.triangles) { up[find(a)] = find(b); up[find(b)] = find(c); }
    const sizes = new Map(); for (const [a] of this.triangles) sizes.set(find(a), (sizes.get(find(a)) ?? 0) + 1);
    for (const size of sizes.values()) least = Math.max(least, size);
    return this.clean(least);
  }

  get edges() {
    const seen = new Map();
    this.triangles.forEach((t) => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = a < b ? a * 4194304 + b : b * 4194304 + a; if (!seen.has(key)) seen.set(key, []); seen.get(key).push(t[(k + 2) % 3]); } });
    return seen;
  }

  // The open edges as rings of points, longest first. Each: [i, i, ...] in the order of the triangles.
  get rims() {
    const next = new Map();
    for (const t of this.triangles) for (let k = 0; k < 3; k++) next.set(t[k] * 4194304 + t[(k + 1) % 3], [t[k], t[(k + 1) % 3]]);
    const open = new Map();
    for (const [a, b] of next.values()) if (!next.has(b * 4194304 + a)) open.set(a, b);
    const rings = [];
    while (open.size) { const first = open.keys().next().value, ring = []; let i = first; while (open.has(i)) { ring.push(i); const j = open.get(i); open.delete(i); i = j; } rings.push(ring); }
    return rings.sort((a, b) => b.length - a.length);
  }

  // Numbers the points from top to bottom. Neighbours in space are then neighbours in memory.
  sortDown() {
    const order = Array.from({ length: this.count }, (_, i) => i).sort((i, j) => this.at[j * 3 + 1] - this.at[i * 3 + 1]), id = new Int32Array(this.count), at = new Float64Array(this.at.length);
    order.forEach((from, to) => { id[from] = to; for (let k = 0; k < 3; k++) at[to * 3 + k] = this.at[from * 3 + k]; });
    this.at = at; this.triangles = this.triangles.map((t) => t.map((i) => id[i]));
    return this;
  }

  neighbours() { const list = Array.from({ length: this.count }, () => []); for (const key of this.edges.keys()) { const a = Math.floor(key / 4194304), b = key % 4194304; list[a].push(b); list[b].push(a); } return list; }

  // Straightens the lines between two zones, where a border is sewn on.
  smoothSeams(times) {
    const owner = new Map(), near = new Map(), link = (a, b) => { if (!near.has(a)) near.set(a, []); near.get(a).push(b); };
    this.triangles.forEach((t, n) => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = a < b ? a * 4194304 + b : b * 4194304 + a, zone = owner.get(key); if (zone === undefined) owner.set(key, this.zones[n]); else if (zone !== this.zones[n]) { link(a, b); link(b, a); } } });
    for (let r = 0; r < times; r++) {
      const from = this.at.slice();
      for (const [i, list] of near) if (list.length === 2) for (let k = 0; k < 3; k++) this.at[i * 3 + k] += ((from[list[0] * 3 + k] + from[list[1] * 3 + k]) / 2 - from[i * 3 + k]) * 0.6;
    }
    return this;
  }

  // Makes the open edges run smoothly. rows: how many rows of points behind an edge go along.
  smoothRims(times, rows = 4) {
    const near = this.neighbours(), soft = new Set(this.rims.flat());
    for (let r = 0, last = [...soft]; r < rows; r++) { last = last.flatMap((i) => near[i]).filter((i) => !soft.has(i)); for (const i of last) soft.add(i); }
    return this.relax(times, 0.5, (i) => !soft.has(i));
  }

  // Evens out the points. amount: 0 to 1, times: how often. Open edges only slide along themselves.
  relax(times, amount = 0.5, hold = null) {
    const near = this.neighbours(), rim = new Map(); for (const ring of this.rims) ring.forEach((p, i) => rim.set(p, [ring[(i + ring.length - 1) % ring.length], ring[(i + 1) % ring.length]]));
    for (let t = 0; t < times; t++) {
      const from = this.at.slice();
      for (let i = 0; i < near.length; i++) {
        if (hold?.(i)) continue;
        const list = rim.get(i) ?? near[i]; if (!list.length) continue;
        for (let k = 0; k < 3; k++) { let s = 0; for (const j of list) s += from[j * 3 + k]; this.at[i * 3 + k] += (s / list.length - from[i * 3 + k]) * amount; }
      }
    }
    return this;
  }
}

// The surface where field(id, x, y, z) is 0 on the grid of a Distance, as evenly sized pieces.
export function wrap(distance, field) {
  const { n: [nx, ny, nz], lo, cell } = distance, F = new Float32Array(nx * ny * nz), id = (x, y, z) => (x * ny + y) * nz + z;
  for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) F[id(x, y, z)] = field(id(x, y, z), lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  const spot = new Int32Array(F.length).fill(-1), at = [], triangles = [];
  for (let x = 0; x < nx - 1; x++) for (let y = 0; y < ny - 1; y++) for (let z = 0; z < nz - 1; z++) {
    let sum = [0, 0, 0], count = 0;
    const v = [];
    for (let c = 0; c < 8; c++) v.push(F[id(x + (c & 1), y + ((c >> 1) & 1), z + (c >> 2))]);
    for (let c = 0; c < 8; c++) for (let k = 0; k < 3; k++) {
      const d = c | (1 << k); if (d === c || v[c] < 0 === v[d] < 0) continue;
      const t = v[c] / (v[c] - v[d]), p = [c & 1, (c >> 1) & 1, c >> 2]; p[k] += t; for (let j = 0; j < 3; j++) sum[j] += p[j]; count++;
    }
    if (!count) continue;
    spot[id(x, y, z)] = at.length / 3; at.push(lo[0] + (x + sum[0] / count) * cell, lo[1] + (y + sum[1] / count) * cell, lo[2] + (z + sum[2] / count) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) triangles.push([a, b, c], [a, c, d]); else triangles.push([a, c, b], [a, d, c]); };
  for (let x = 1; x < nx - 1; x++) for (let y = 1; y < ny - 1; y++) for (let z = 1; z < nz - 1; z++) {
    const f = F[id(x, y, z)] < 0;
    if (f !== F[id(x + 1, y, z)] < 0) quad(spot[id(x, y - 1, z - 1)], spot[id(x, y, z - 1)], spot[id(x, y, z)], spot[id(x, y - 1, z)], !f);
    if (f !== F[id(x, y + 1, z)] < 0) quad(spot[id(x - 1, y, z - 1)], spot[id(x, y, z - 1)], spot[id(x, y, z)], spot[id(x - 1, y, z)], f);
    if (f !== F[id(x, y, z + 1)] < 0) quad(spot[id(x - 1, y - 1, z)], spot[id(x, y - 1, z)], spot[id(x, y, z)], spot[id(x - 1, y, z)], !f);
  }
  return new Garment(Float64Array.from(at), triangles);
}

// Lets the garment fall onto the body.
// grow(p, way): how much longer the cloth is than the surface it starts on, in the direction way.
// gap(p): how far it must stay away from the skin; tight(p): how far it may be from it at most.
export function drape(garment, distance, { steps = 90, rounds = 8, grow, gap = () => 0.006, tight = null, gravity = 1.5, stiff = 0.9, bending = 0.12, rub = 0.5, seed = 3, pin = null, press = null } = {}) {
  garment.sortDown();
  const n = garment.count, X = garment.at, V = new Float64Array(n * 3), noise = makeNoise(seed), P = X.slice();
  const A = [], B = [], L = [], S = [], near = (i, j) => Math.hypot(X[i * 3] - X[j * 3], X[i * 3 + 1] - X[j * 3 + 1], X[i * 3 + 2] - X[j * 3 + 2]);
  const add = (a, b, k) => {
    const l = near(a, b), way = [0, 1, 2].map((j) => (X[b * 3 + j] - X[a * 3 + j]) / (l || 1)), p = [0, 1, 2].map((j) => (X[a * 3 + j] + X[b * 3 + j]) / 2);
    A.push(a); B.push(b); L.push(l * (1 + grow(p, way) * (1 + 0.5 * noise(p[0] * 9, p[1] * 9, p[2] * 9)))); S.push(k);
  };
  for (const [key, others] of garment.edges) { const a = Math.floor(key / 4194304), b = key % 4194304; add(a, b, stiff); if (others.length === 2) add(others[0], others[1], bending); }
  // From top to bottom, so that the shoulders carry the whole weight within one round.
  const order = A.map((_, i) => i).sort((i, j) => Math.min(A[i], B[i]) - Math.min(A[j], B[j]));
  const a = Int32Array.from(order, (i) => A[i]), b = Int32Array.from(order, (i) => B[i]), l = Float64Array.from(order, (i) => L[i]), k = Float64Array.from(order, (i) => S[i]);
  const gaps = new Float64Array(n), most = new Float64Array(n), fixed = new Uint8Array(n), touching = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const p = garment.point(i); gaps[i] = gap(p); most[i] = tight?.(p) ?? 1e3; fixed[i] = pin?.(p) ? 1 : 0; }
  // Real cloth hardly stretches: no point may be further from its shoulder seam than the
  // cloth between them is long.
  const held = tether(n, a, b, l, k, fixed), slack = 1.02;
  const way = [0, 0, 0], dt = 1 / 60;
  for (let step = 0; step < steps; step++) {
    const calm = step > steps * 0.7 ? 0.8 : 0.97;
    P.set(X);
    for (let i = 0; i < n; i++) {
      if (fixed[i]) continue;
      V[i * 3 + 1] -= gravity * dt;
      if (press) { const f = press(step / steps); if (f) { distance.at(X[i * 3], X[i * 3 + 1], X[i * 3 + 2], way); for (let j = 0; j < 3; j++) V[i * 3 + j] += way[j] * f * dt; } }
      for (let j = 0; j < 3; j++) X[i * 3 + j] += V[i * 3 + j] * dt;
    }
    for (let round = 0; round < rounds; round++) {
      for (let q = 0; q < a.length; q++) {
        const e = round & 1 ? a.length - 1 - q : q, i = a[e] * 3, j = b[e] * 3, x = X[j] - X[i], y = X[j + 1] - X[i + 1], z = X[j + 2] - X[i + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-9;
        const wi = fixed[a[e]] ? 0 : 1, wj = fixed[b[e]] ? 0 : 1; if (!(wi + wj)) continue;
        const f = ((d - l[e]) / d) * k[e] / (wi + wj);
        X[i] += x * f * wi; X[i + 1] += y * f * wi; X[i + 2] += z * f * wi; X[j] -= x * f * wj; X[j + 1] -= y * f * wj; X[j + 2] -= z * f * wj;
      }
      // The body holds the cloth up in every round, or the weight below would pull it through.
      for (let i = 0; i < n; i++) {
        if (fixed[i]) continue;
        if (held.to[i] >= 0) {
          const j = held.to[i] * 3, x = X[i * 3] - X[j], y = X[i * 3 + 1] - X[j + 1], z = X[i * 3 + 2] - X[j + 2], far = Math.sqrt(x * x + y * y + z * z), limit = held.far[i] * slack;
          if (far > limit) { const f = limit / far - 1; X[i * 3] += x * f; X[i * 3 + 1] += y * f; X[i * 3 + 2] += z * f; }
        }
        const q = i * 3, d = distance.at(X[q], X[q + 1], X[q + 2], way), f = d < gaps[i] ? gaps[i] - d : d > most[i] ? (most[i] - d) * 0.35 : 0;
        touching[i] = d < gaps[i] + 0.002 ? 1 : 0;
        if (f) { X[q] += way[0] * f; X[q + 1] += way[1] * f; X[q + 2] += way[2] * f; }
      }
    }
    for (let i = 0; i < n; i++) {
      if (fixed[i]) continue;
      const slow = touching[i] ? 1 - rub : 1;
      for (let j = i * 3; j < i * 3 + 3; j++) { const v = ((X[j] - P[j]) / dt) * calm * slow; V[j] = v > 3 ? 3 : v < -3 ? -3 : v; }
    }
  }
  return garment;
}

// For every point: the closest fixed point, measured along the threads.
function tether(n, a, b, l, k, fixed) {
  const near = Array.from({ length: n }, () => []), far = new Float64Array(n).fill(Infinity), to = new Int32Array(n).fill(-1);
  for (let e = 0; e < a.length; e++) if (k[e] > 0.5) { near[a[e]].push(b[e], l[e]); near[b[e]].push(a[e], l[e]); }
  let line = []; for (let i = 0; i < n; i++) if (fixed[i]) { far[i] = 0; to[i] = i; line.push(i); }
  // Rings of points around the fixed ones, corrected until nothing gets shorter.
  while (line.length) {
    const next = new Set();
    for (const i of line) for (let q = 0; q < near[i].length; q += 2) { const j = near[i][q], d = far[i] + near[i][q + 1]; if (d < far[j] - 1e-6) { far[j] = d; to[j] = to[i]; next.add(j); } }
    line = [...next];
  }
  return { far, to };
}

// Which bones each point follows: those of the skin below it, spread out softly.
// change(p, weights): may give other bones, for a skirt for example.
export function tie(garment, distance, bodyWeights, triangles, { spread = 10, change = null } = {}) {
  const near = garment.neighbours(), names = [], index = new Map(), idOf = (b) => { if (!index.has(b)) { index.set(b, names.length); names.push(b); } return index.get(b); };
  const { lo, cell, n } = distance, rows = [];
  for (let i = 0; i < garment.count; i++) {
    const p = garment.point(i), g = p.map((x, k) => Math.max(0, Math.min(n[k] - 1, Math.round((x - lo[k]) / cell)))), t = triangles[distance.near[(g[0] * n[1] + g[1]) * n[2] + g[2]]], row = new Map();
    for (const v of t) for (const [b, w] of bodyWeights[v]) row.set(b, (row.get(b) ?? 0) + w / 3);
    const list = change ? change(p, row) : row;
    rows.push([...list].map(([b, w]) => [idOf(b), w]));
  }
  let W = new Float32Array(garment.count * names.length);
  rows.forEach((row, i) => row.forEach(([b, w]) => { W[i * names.length + b] += w; }));
  for (let s = 0; s < spread; s++) {
    const next = new Float32Array(W.length);
    for (let i = 0; i < near.length; i++) for (let b = 0; b < names.length; b++) { let sum = W[i * names.length + b]; for (const j of near[i]) sum += W[j * names.length + b]; next[i * names.length + b] = sum / (near[i].length + 1); }
    W = next;
  }
  return Array.from({ length: garment.count }, (_, i) => {
    const row = []; for (let b = 0; b < names.length; b++) if (W[i * names.length + b] > 0.01) row.push([names[b], W[i * names.length + b]]);
    row.sort((x, y) => y[1] - x[1]); row.length = Math.min(4, row.length); const total = row.reduce((s, [, w]) => s + w, 0); return row.map(([b, w]) => [b, w / total]);
  });
}

// Back from the pose the clothes were made in to standing straight.
export const unbend = (p, weights, pose) => apply(invert(blend(weights.map(([bone, w]) => [pose[bone], w]))), p);
export { clamp, smooth };
