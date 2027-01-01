// Soft shadows in corners and folds, worked out once and stored in the colours of the points.
// Written with flat lists of numbers, because it asks millions of times "is something in the way?"

// around: every mesh that can throw a shadow. reach: how far away something still darkens.
export function bakeShade(meshes, around, { reach = 0.1, rays = 40, strength = 0.75, only = () => true } = {}) {
  const scene = new Blockers(around, Math.max(0.008, reach / 6));
  // Evenly spread directions, more of them straight up.
  const ways = Array.from({ length: rays }, (_, i) => { const u = (i + 0.5) / rays, a = i * 2.39996, r = Math.sqrt(u); return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)]; });
  for (const mesh of meshes) {
    const normals = mesh.normals(), done = new Map();
    mesh.points.forEach((point, i) => {
      if (!only(point)) return;
      const [nx, ny, nz] = normals[i], key = `${point.part}|${Math.round(point.at[0] * 5e3)},${Math.round(point.at[1] * 5e3)},${Math.round(point.at[2] * 5e3)}`;
      let open = done.get(key);
      if (open === undefined) {
        // Two directions along the surface: s = n x up (or n x forward), t = n x s
        let sx, sy, sz;
        if (Math.abs(ny) < 0.9) { sx = -nz; sy = 0; sz = nx; } else { sx = 0; sy = nz; sz = -ny; }
        const l = Math.hypot(sx, sy, sz); sx /= l; sy /= l; sz /= l;
        const tx = ny * sz - nz * sy, ty = nz * sx - nx * sz, tz = nx * sy - ny * sx;
        const x = point.at[0] + nx * 0.0012, y = point.at[1] + ny * 0.0012, z = point.at[2] + nz * 0.0012;
        let dark = 0;
        for (const [a, b, c] of ways) dark += scene.dark(x, y, z, sx * a + tx * b + nx * c, sy * a + ty * b + ny * c, sz * a + tz * b + nz * c, reach);
        open = 1 - strength * Math.min(1, (dark / rays) * 1.25);
        done.set(key, open);
      }
      point.open = open;
    });
  }
  for (const mesh of meshes) for (const point of mesh.points) if (point.open !== undefined && !point.shaded) { point.shaded = true; point.color = point.color.map((c) => c * point.open); }
}

class Blockers {
  constructor(meshes, cell) {
    this.cell = cell;
    const corners = [];
    for (const mesh of meshes) for (const t of mesh.triangles) for (const i of t) corners.push(...mesh.points[i].at);
    const T = (this.T = Float64Array.from(corners)), n = (this.n = T.length / 9);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < T.length; i++) { const k = i % 3; if (T[i] < lo[k]) lo[k] = T[i]; if (T[i] > hi[k]) hi[k] = T[i]; }
    this.lo = lo.map((v) => v - cell); this.size = hi.map((v, k) => Math.ceil((v - this.lo[k]) / cell) + 2);
    const [sx, sy, sz] = this.size, starts = new Uint32Array(sx * sy * sz + 1);
    const each = (visit) => {
      for (let i = 0; i < n; i++) {
        const from = [0, 0, 0], to = [0, 0, 0];
        for (let k = 0; k < 3; k++) { const a = T[i * 9 + k], b = T[i * 9 + 3 + k], c = T[i * 9 + 6 + k]; from[k] = Math.floor((Math.min(a, b, c) - this.lo[k]) / cell); to[k] = Math.floor((Math.max(a, b, c) - this.lo[k]) / cell); }
        for (let x = from[0]; x <= to[0]; x++) for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) visit((x * sy + y) * sz + z, i);
      }
    };
    each((c) => starts[c + 1]++);
    for (let i = 1; i < starts.length; i++) starts[i] += starts[i - 1];
    const fill = starts.slice(), list = new Uint32Array(starts[starts.length - 1]);
    each((c, i) => { list[fill[c]++] = i; });
    this.starts = starts; this.list = list; this.seen = new Uint32Array(n); this.turn = 0;
  }

  // 0 when nothing is in the way, up to 1 when something is very close.
  dark(ox, oy, oz, dx, dy, dz, reach) {
    const { cell, lo, size, starts, list, T, seen } = this, turn = ++this.turn;
    let best = reach, last = -1;
    for (let far = 0; far < best + cell; far += cell * 0.45) {
      const x = Math.floor((ox + dx * far - lo[0]) / cell), y = Math.floor((oy + dy * far - lo[1]) / cell), z = Math.floor((oz + dz * far - lo[2]) / cell);
      if (x < 0 || y < 0 || z < 0 || x >= size[0] || y >= size[1] || z >= size[2]) break;
      const c = (x * size[1] + y) * size[2] + z;
      if (c === last) continue;
      last = c;
      for (let k = starts[c]; k < starts[c + 1]; k++) {
        const i = list[k];
        if (seen[i] === turn) continue;
        seen[i] = turn;
        const j = i * 9, ax = T[j], ay = T[j + 1], az = T[j + 2], ux = T[j + 3] - ax, uy = T[j + 4] - ay, uz = T[j + 5] - az, vx = T[j + 6] - ax, vy = T[j + 7] - ay, vz = T[j + 8] - az;
        const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
        if (det > -1e-14 && det < 1e-14) continue;
        const wx = ox - ax, wy = oy - ay, wz = oz - az, u = (wx * px + wy * py + wz * pz) / det;
        if (u < 0 || u > 1) continue;
        const qx = wy * uz - wz * uy, qy = wz * ux - wx * uz, qz = wx * uy - wy * ux, v = (dx * qx + dy * qy + dz * qz) / det;
        if (v < 0 || u + v > 1) continue;
        const t = (vx * qx + vy * qy + vz * qz) / det;
        if (t > 1e-5 && t < best) best = t;
      }
    }
    return best >= reach ? 0 : (1 - best / reach) ** 0.7;
  }
}
