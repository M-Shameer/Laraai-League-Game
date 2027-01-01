// Fits the free human body to our skeleton, bends it into a pose, and measures how far any
// point in space is from its skin. Clothes are made on top of this body.
import { joint, toMetres, weightOf } from "./human.mjs";
import { apply, blend, chain, cross, dot, len, move, mul, scaling, sub, unit } from "./math.mjs";

// Which bones of MakeHuman belong to which of ours.
const GROUPS = [
  ["pelvis", /^(root|pelvis|spine05|spine04)/], ["torso", /^(spine0[123]|clavicle|breast|shoulder|neck01)/], ["head", /^(neck0[23]|head|jaw|levator|oculi|orbicularis|oris|risorius|special|temporalis|tongue|eye)/],
  ["leftShoulder", /^upperarm.*\.L/], ["leftElbow", /^lowerarm.*\.L/], ["leftWrist", /^(wrist|metacarpal|finger).*\.L/], ["leftHip", /^upperleg.*\.L/], ["leftKnee", /^lowerleg.*\.L/], ["leftAnkle", /^(foot|toe).*\.L/],
];
const frame = (a, b) => { const x = unit(a), y = unit(sub(b, mul(x, dot(b, x)))), z = cross(x, y); return [x, y, z]; };
// The turn that brings one frame of three directions onto another.
const turnBetween = (from, to) => { const m = []; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) m.push(from.reduce((sum, f, k) => sum + to[k][i] * f[j], 0)); m.push(0); } return m; };

// places: the pivots of our skeleton. girth: how much thicker than the free body, per part.
export function fitBody(human, places, girth) {
  const rest = toMetres(human), j = (name) => joint(human, rest, name);
  const hipsAt = [j("joint-l-upper-leg")[0], j("joint-l-upper-leg")[1], 0], neck = j("joint-neck"), maps = {};
  const tall = (places.head[1] - places.hips[1]) / (neck[1] - hipsAt[1]);
  maps.torso = chain(move(places.hips), scaling(girth.torso[0], tall, girth.torso[1]), move(mul(hipsAt, -1)));
  maps.pelvis = maps.torso;
  maps.head = maps.torso;
  // A limb: turned so that it hangs straight down, and stretched to the length of ours.
  const limb = (name, from, to, at, end, wide, front) => {
    const way = sub(j(to), j(from)), stretch = len(sub(end, at)) / len(way), a = frame(way, front), b = frame(sub(end, at), [1, 0, 0]);
    maps[name] = chain(move(at), turnBetween([[0, 1, 0], [1, 0, 0], [0, 0, -1]], b), scaling(wide, stretch, wide), turnBetween(a, [[0, 1, 0], [1, 0, 0], [0, 0, -1]]), move(mul(j(from), -1)));
  };
  const index = j("joint-l-finger-2-1"), little = j("joint-l-finger-5-1"), across = sub(index, little);
  const wrist = places.leftWrist, down = (p, d) => [p[0], p[1] - d, p[2]];
  limb("leftShoulder", "joint-l-shoulder", "joint-l-elbow", places.leftShoulder, places.leftElbow, girth.arm, across);
  limb("leftElbow", "joint-l-elbow", "joint-l-hand", places.leftElbow, wrist, girth.arm, across);
  limb("leftWrist", "joint-l-hand", "joint-l-finger-3-1", wrist, down(wrist, len(sub(j("joint-l-finger-3-1"), j("joint-l-hand"))) * girth.hand), girth.hand, across);
  limb("leftHip", "joint-l-upper-leg", "joint-l-knee", places.leftHip, places.leftKnee, girth.leg, [1, 0, 0]);
  limb("leftKnee", "joint-l-knee", "joint-l-ankle", places.leftKnee, places.leftAnkle, girth.leg, [1, 0, 0]);
  const foot = girth.foot, toes = j("joint-l-foot-2"), ankle = j("joint-l-ankle"), forward = unit([toes[0] - ankle[0], 0, toes[2] - ankle[2]]);
  maps.leftAnkle = chain(move(places.leftAnkle), turnBetween([[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, 1, 0], unit([1, 0, foot.out]), unit([-foot.out, 0, 1])]), scaling(foot.long, foot.high, foot.wide), turnBetween([[0, 1, 0], forward, cross(forward, [0, 1, 0]).map((x) => x)], [[0, 1, 0], [1, 0, 0], [0, 0, 1]]), move(mul(ankle, -1)));

  // Weights per point; the right side copies the left one, mirrored.
  const count = human.v.length / 3, weights = Array.from({ length: count }, () => []);
  for (const [bone, pattern] of GROUPS) {
    const left = weightOf(human, pattern);
    for (let i = 0; i < count; i++) if (left[i] > 0.003) weights[i].push([bone, left[i]]);
    if (bone.startsWith("left")) { const right = weightOf(human, new RegExp(pattern.source.replace("\\.L", "\\.R"))); for (let i = 0; i < count; i++) if (right[i] > 0.003) weights[i].push([bone.replace("left", "right"), right[i]]); }
  }
  const points = [];
  for (let i = 0; i < count; i++) {
    const p = [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]], total = weights[i].reduce((sum, [, w]) => sum + w, 0) || 1;
    weights[i] = weights[i].length ? weights[i].map(([b, w]) => [b, w / total]) : [["torso", 1]];
    const mirrored = [p[0], p[1], -p[2]], out = [0, 0, 0];
    for (const [bone, w] of weights[i]) {
      const right = bone.startsWith("right"), q = right ? apply(maps[bone.replace("right", "left")], mirrored) : apply(maps[bone], p);
      out[0] += q[0] * w; out[1] += q[1] * w; out[2] += (right ? -q[2] : q[2]) * w;
    }
    points.push(out);
  }
  return { points, weights, faces: human.faces.filter((f) => f.group === "body"), maps, joints: j };
}

export const bend = (points, weights, pose) => points.map((p, i) => apply(blend(weights[i].map(([bone, w]) => [pose[bone], w])), p));

// The distance to a closed surface, stored on a grid: negative inside.
export class Distance {
  // like: another Distance whose grid is used. normals: for open cloth, tells its outer side.
  constructor(points, triangles, { cell = 0.013, reach = 0.16, box, like = null, normals = null } = {}) {
    const lo = [0, 1, 2].map((k) => Math.max(box?.[0][k] ?? -9, Math.min(...minMax(points, k)) - reach)), hi = [0, 1, 2].map((k) => Math.min(box?.[1][k] ?? 9, Math.max(...minMax(points, k)) + reach));
    if (like) { cell = like.cell; for (let k = 0; k < 3; k++) lo[k] = like.lo[k]; }
    this.lo = lo; this.cell = cell; this.n = like ? like.n : lo.map((v, k) => Math.ceil((hi[k] - v) / cell) + 1);
    const [nx, ny, nz] = this.n, D = new Float32Array(nx * ny * nz).fill(1e3), near = new Int32Array(nx * ny * nz).fill(-1);
    const T = new Float64Array(triangles.length * 9);
    triangles.forEach((t, i) => t.forEach((v, c) => { for (let k = 0; k < 3; k++) T[i * 9 + c * 3 + k] = points[v][k]; }));
    const test = (cellId, x, y, z, t) => { const d = far(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell, T, t * 9); if (d < D[cellId]) { D[cellId] = d; near[cellId] = t; } };
    triangles.forEach((_, t) => {
      const a = [0, 0, 0], b = [0, 0, 0];
      for (let k = 0; k < 3; k++) { const p = T[t * 9 + k], q = T[t * 9 + 3 + k], r = T[t * 9 + 6 + k]; a[k] = Math.max(0, Math.floor((Math.min(p, q, r) - lo[k]) / cell)); b[k] = Math.min(this.n[k] - 1, Math.ceil((Math.max(p, q, r) - lo[k]) / cell)); }
      for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) test((x * ny + y) * nz + z, x, y, z, t);
    });
    // Neighbours tell each other which triangle is close, forwards and backwards.
    for (let pass = 0; pass < 2; pass++) for (const s of [1, -1]) {
      for (let x = s > 0 ? 0 : nx - 1; x >= 0 && x < nx; x += s) for (let y = s > 0 ? 0 : ny - 1; y >= 0 && y < ny; y += s) for (let z = s > 0 ? 0 : nz - 1; z >= 0 && z < nz; z += s) {
        const id = (x * ny + y) * nz + z;
        if (x - s >= 0 && x - s < nx) { const t = near[id - s * ny * nz]; if (t >= 0 && t !== near[id]) test(id, x, y, z, t); }
        if (y - s >= 0 && y - s < ny) { const t = near[id - s * nz]; if (t >= 0 && t !== near[id]) test(id, x, y, z, t); }
        if (z - s >= 0 && z - s < nz) { const t = near[id - s]; if (t >= 0 && t !== near[id]) test(id, x, y, z, t); }
      }
    }
    for (let i = 0; i < D.length; i++) D[i] = Math.sqrt(D[i]);
    if (normals) {
      for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) {
        const id = (x * ny + y) * nz + z, t = near[id]; if (t < 0) continue;
        const [a, b, c] = triangles[t], m = [0, 1, 2].map((k) => normals[a][k] + normals[b][k] + normals[c][k]), i = t * 9;
        const p = [lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell], side = [0, 1, 2].reduce((s, k) => s + (p[k] - (T[i + k] + T[i + 3 + k] + T[i + 6 + k]) / 3) * m[k], 0);
        if (side < 0) D[id] = -D[id];
      }
      this.values = D; this.near = near; return;
    }
    // Everything that can be reached from the outside without touching the skin is outside.
    const out = new Uint8Array(D.length), stack = [0], limit = cell * 0.87;
    out[0] = 1;
    while (stack.length) {
      const id = stack.pop(), z = id % nz, y = ((id - z) / nz) % ny, x = ((id - z) / nz - y) / ny;
      const go = (n) => { if (!out[n] && D[n] > limit) { out[n] = 1; stack.push(n); } else if (!out[n]) out[n] = 2; };
      if (x > 0) go(id - ny * nz); if (x < nx - 1) go(id + ny * nz); if (y > 0) go(id - nz); if (y < ny - 1) go(id + nz); if (z > 0) go(id - 1); if (z < nz - 1) go(id + 1);
    }
    for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) {
      const id = (x * ny + y) * nz + z;
      if (out[id] === 1) continue;
      if (D[id] > limit * 1.5) { D[id] = -D[id]; continue; }
      const t = near[id] * 9, ux = T[t + 3] - T[t], uy = T[t + 4] - T[t + 1], uz = T[t + 5] - T[t + 2], vx = T[t + 6] - T[t], vy = T[t + 7] - T[t + 1], vz = T[t + 8] - T[t + 2];
      const nx2 = uy * vz - uz * vy, ny2 = uz * vx - ux * vz, nz2 = ux * vy - uy * vx;
      const side = (lo[0] + x * cell - T[t]) * nx2 + (lo[1] + y * cell - T[t + 1]) * ny2 + (lo[2] + z * cell - T[t + 2]) * nz2;
      if (side * this.turnedOut(T, triangles) < 0) D[id] = -D[id];
    }
    this.values = D; this.near = near;
  }

  // Are the triangles listed so that their normals point outwards? (+1 or -1)
  turnedOut(T, triangles) {
    if (this.sign) return this.sign;
    let volume = 0;
    for (let t = 0; t < triangles.length; t++) { const i = t * 9; volume += T[i] * (T[i + 4] * T[i + 8] - T[i + 5] * T[i + 7]) - T[i + 1] * (T[i + 3] * T[i + 8] - T[i + 5] * T[i + 6]) + T[i + 2] * (T[i + 3] * T[i + 7] - T[i + 4] * T[i + 6]); }
    return (this.sign = Math.sign(volume));
  }

  // The distance at a point, and in which direction it grows (written into way).
  at(px, py, pz, way) {
    const { lo, cell, n, values: D } = this, fx = clampTo((px - lo[0]) / cell, n[0]), fy = clampTo((py - lo[1]) / cell, n[1]), fz = clampTo((pz - lo[2]) / cell, n[2]);
    const x = Math.floor(fx), y = Math.floor(fy), z = Math.floor(fz), u = fx - x, v = fy - y, w = fz - z, i = (x * n[1] + y) * n[2] + z, a = n[1] * n[2], b = n[2];
    const c000 = D[i], c001 = D[i + 1], c010 = D[i + b], c011 = D[i + b + 1], c100 = D[i + a], c101 = D[i + a + 1], c110 = D[i + a + b], c111 = D[i + a + b + 1];
    const x00 = c000 + (c100 - c000) * u, x01 = c001 + (c101 - c001) * u, x10 = c010 + (c110 - c010) * u, x11 = c011 + (c111 - c011) * u, y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
    if (way) {
      way[0] = ((c100 - c000) * (1 - v) + (c110 - c010) * v) * (1 - w) + ((c101 - c001) * (1 - v) + (c111 - c011) * v) * w;
      way[1] = (x10 - x00) * (1 - w) + (x11 - x01) * w; way[2] = y1 - y0;
      const l = Math.hypot(way[0], way[1], way[2]) || 1; way[0] /= l; way[1] /= l; way[2] /= l;
    }
    return y0 + (y1 - y0) * w;
  }
}
const minMax = (points, k) => { let a = Infinity, b = -Infinity; for (const p of points) { if (p[k] < a) a = p[k]; if (p[k] > b) b = p[k]; } return [a, b]; };
const clampTo = (v, n) => (v < 0 ? 0 : v > n - 1.001 ? n - 1.001 : v);

// Squared distance from a point to triangle number i / 9 in the flat list T.
function far(px, py, pz, T, i) {
  const ax = T[i], ay = T[i + 1], az = T[i + 2], ux = T[i + 3] - ax, uy = T[i + 4] - ay, uz = T[i + 5] - az, vx = T[i + 6] - ax, vy = T[i + 7] - ay, vz = T[i + 8] - az, wx = px - ax, wy = py - ay, wz = pz - az;
  const d1 = ux * wx + uy * wy + uz * wz, d2 = vx * wx + vy * wy + vz * wz, uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz;
  let s, t;
  if (d1 <= 0 && d2 <= 0) { s = 0; t = 0; } else {
    const d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv, vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (d3 >= 0 && d4 <= d3) { s = 1; t = 0; } else if (vc <= 0 && d1 >= 0 && d3 <= 0) { s = d1 / (d1 - d3); t = 0; } else if (d6 >= 0 && d5 <= d6) { s = 0; t = 1; }
    else if (vb <= 0 && d2 >= 0 && d6 <= 0) { s = 0; t = d2 / (d2 - d6); } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { t = (d4 - d3) / (d4 - d3 + (d5 - d6)); s = 1 - t; } else { const k = 1 / (va + vb + vc); s = vb * k; t = vc * k; }
  }
  const x = wx - ux * s - vx * t, y = wy - uy * s - vy * t, z = wz - uz * s - vz * t;
  return x * x + y * y + z * z;
}
