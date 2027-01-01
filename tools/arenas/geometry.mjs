// Builds things out of triangles, in metres: x to the right, y up, z away from the player.
// Every point also has u and v: its place on the surface in metres, for the paint.

// paint: a function (s) that decides how a place on the surface looks. See trace.mjs.
export class Shape {
  constructor() { this.at = []; this.uv = []; this.normals = []; this.triangles = []; this.paints = []; this.list = []; }

  paint(fn) { let i = this.list.indexOf(fn); if (i < 0) { i = this.list.length; this.list.push(fn); } return i; }

  point(x, y, z, u = 0, v = 0, nx = 0, ny = 0, nz = 0) { this.at.push(x, y, z); this.uv.push(u, v); this.normals.push(nx, ny, nz); return this.at.length / 3 - 1; }
  triangle(a, b, c, paint) { this.triangles.push(a, b, c); this.paints.push(this.paint(paint)); }

  // A flat piece. a to b is the direction of u, a to d the direction of v.
  quad(a, b, c, d, paint, [u, v] = [0, 0]) {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const w2 = Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]);
    const ids = [this.point(...a, u, v), this.point(...b, u + w, v), this.point(...c, u + (w + w2) / 2, v + h), this.point(...d, u + (w - w2) / 2, v + h)];
    this.triangle(ids[0], ids[1], ids[2], paint); this.triangle(ids[0], ids[2], ids[3], paint);
  }

  // at: the middle of the bottom. size: [wide, high, deep]. turn: radians around the middle.
  box([x, y, z], [w, h, d], paint, { turn = 0, top = paint } = {}) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)], p = (a, b, e) => [x + (a * w * c) / 2 + (e * d * s) / 2, y + b * h, z - (a * w * s) / 2 + (e * d * c) / 2];
    this.quad(p(-1, 0, -1), p(1, 0, -1), p(1, 1, -1), p(-1, 1, -1), paint, [x - w / 2, y]);
    this.quad(p(1, 0, 1), p(-1, 0, 1), p(-1, 1, 1), p(1, 1, 1), paint, [x - w / 2, y]);
    this.quad(p(-1, 0, 1), p(-1, 0, -1), p(-1, 1, -1), p(-1, 1, 1), paint, [z - d / 2, y]);
    this.quad(p(1, 0, -1), p(1, 0, 1), p(1, 1, 1), p(1, 1, -1), paint, [z - d / 2, y]);
    this.quad(p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1), top, [x - w / 2, z - d / 2]);
  }

  // A bent sheet of rows x columns pieces. place(r, c) gives [x, y, z, u, v] for r and c from 0 to 1.
  sheet(rows, columns, place, paint, { smooth = true } = {}) {
    if (!smooth) { // every piece with its own corners, so it stays flat
      for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
        const ids = [[r, c], [r, c + 1], [r + 1, c + 1], [r + 1, c]].map(([i, j]) => this.point(...place(i / rows, j / columns)));
        this.triangle(ids[0], ids[1], ids[2], paint); this.triangle(ids[0], ids[2], ids[3], paint);
      }
      return;
    }
    const first = this.at.length / 3, wide = columns + 1, P = [];
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) { const p = place(r / rows, c / columns); P.push(p); }
    const add = (n, a, b, c) => { const [e, f] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]]; n[0] += e[1] * f[2] - e[2] * f[1]; n[1] += e[2] * f[0] - e[0] * f[2]; n[2] += e[0] * f[1] - e[1] * f[0]; };
    // The first and the last column of a closed shape are the same place and share a normal.
    const N = P.map(() => [0, 0, 0]), closed = Array.from({ length: rows + 1 }, (_, r) => { const [a, b] = [P[r * wide], P[r * wide + columns]]; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6; }).every(Boolean);
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      const [a, b, d, e] = [r * wide + c, r * wide + c + 1, (r + 1) * wide + c + 1, (r + 1) * wide + c];
      for (const [i, j, k] of [[a, b, d], [a, d, e]]) { const n = [0, 0, 0]; add(n, P[i], P[j], P[k]); for (const q of [i, j, k]) for (let m = 0; m < 3; m++) N[q][m] += n[m]; }
    }
    if (closed) for (let r = 0; r <= rows; r++) { const [a, b] = [N[r * wide], N[r * wide + columns]]; for (let m = 0; m < 3; m++) a[m] = b[m] = a[m] + b[m]; }
    P.forEach((p, i) => { const l = Math.hypot(...N[i]) || 1; this.point(...p, N[i][0] / l, N[i][1] / l, N[i][2] / l); });
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      const [a, b, d, e] = [first + r * wide + c, first + r * wide + c + 1, first + (r + 1) * wide + c + 1, first + (r + 1) * wide + c];
      this.triangle(a, b, d, paint); this.triangle(a, d, e, paint);
    }
  }

  // Turns an outline around a vertical axis. profile: [[radius, height], ...] from bottom to top.
  // u is the angle times `wide`, v the length along the outline. sides: a number for a shape
  // with flat sides, such as an octagonal tower. bulge(angle): makes ribs or petals.
  lathe([x, y, z], profile, paint, { around = 48, sides = 0, from = 0, to = Math.PI * 2, wide = 1, bulge = null, turn = 0 } = {}) {
    const lengths = [0]; for (let i = 1; i < profile.length; i++) lengths.push(lengths[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
    if (sides) {
      const part = (Math.PI * 2) / sides, out = 1 / Math.cos(part / 2);
      for (let s = 0; s < sides; s++) for (let i = 0; i + 1 < profile.length; i++) {
        const corner = (k, [r, h]) => { const a = (k - 0.5) * part + turn; return [x + Math.sin(a) * r * out, y + h, z - Math.cos(a) * r * out]; }, [p, q] = [profile[i], profile[i + 1]];
        const [a, b, c, d] = [corner(s, p), corner(s + 1, p), corner(s + 1, q), corner(s, q)], half = Math.tan(part / 2), v = [lengths[i], lengths[i + 1]];
        const ids = [this.point(...a, -half * p[0], v[0]), this.point(...b, half * p[0], v[0]), this.point(...c, half * q[0], v[1]), this.point(...d, -half * q[0], v[1])];
        if (p[0] > 1e-6) this.triangle(ids[0], ids[1], ids[2], paint); if (q[0] > 1e-6) this.triangle(ids[0], ids[2], ids[3], paint);
      }
      return;
    }
    // Sharp corners of the outline stay sharp: the sheet is split there.
    let start = 0;
    const flush = (end) => {
      if (end <= start) return;
      const part = profile.slice(start, end + 1), l0 = lengths.slice(start, end + 1);
      this.sheet(part.length - 1, around, (r, c) => {
        const i = Math.round(r * (part.length - 1)), a = from + (to - from) * c + turn, [radius, h] = part[i], k = bulge ? bulge(from + (to - from) * c, h) : 1;
        return [x + Math.sin(a) * radius * k, y + h, z - Math.cos(a) * radius * k, (from + (to - from) * c) * wide, l0[i]];
      }, paint);
      start = end;
    };
    for (let i = 1; i + 1 < profile.length; i++) {
      const [a, b, c] = [profile[i - 1], profile[i], profile[i + 1]], e = [b[0] - a[0], b[1] - a[1]], f = [c[0] - b[0], c[1] - b[1]];
      if ((e[0] * f[0] + e[1] * f[1]) / (Math.hypot(...e) * Math.hypot(...f) || 1) < 0.72) flush(i);
    }
    flush(profile.length - 1);
  }

  // Everything of another shape once more, moved, turned around the vertical axis and scaled.
  add(other, { at = [0, 0, 0], turn = 0, scale = 1, mirror = false } = {}) {
    const first = this.at.length / 3, [c, s] = [Math.cos(turn), Math.sin(turn)], size = Array.isArray(scale) ? scale : [scale, scale, scale], m = mirror ? -1 : 1;
    for (let i = 0; i < other.at.length; i += 3) {
      const [x, y, z] = [other.at[i] * size[0] * m, other.at[i + 1] * size[1], other.at[i + 2] * size[2]], [nx, ny, nz] = [other.normals[i] * m, other.normals[i + 1], other.normals[i + 2]];
      this.at.push(at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c); this.normals.push(nx * c + nz * s, ny, -nx * s + nz * c); this.uv.push(other.uv[(i / 3) * 2], other.uv[(i / 3) * 2 + 1]);
    }
    for (let i = 0; i < other.triangles.length; i++) this.triangles.push(first + other.triangles[i]);
    const map = other.list.map((fn) => this.paint(fn)); for (const p of other.paints) this.paints.push(map[p]);
    return this;
  }
}

// Points on a smooth line through the given ones: for outlines of domes and towers.
export function curve(points, pieces = 6) {
  const out = [], n = points.length;
  for (let i = 0; i + 1 < n; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(n - 1, i + 2)]];
    for (let k = 0; k < pieces; k++) { const t = k / pieces, t2 = t * t, t3 = t2 * t; out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); }
  }
  out.push(points[n - 1]); return out;
}
