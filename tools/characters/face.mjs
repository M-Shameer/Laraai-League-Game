// What makes a head a face: eyes, teeth, brows, lashes and moustache.
// Everything follows the expressions of the skin it is planted on.
import { joint } from "./human.mjs";
import { SURFACES } from "./mesh.mjs";
import { add, cross, dot, len, lerp, mixp, mul, random, sub, unit } from "./math.mjs";
import { Surface } from "./surface.mjs";

export class Face {
  // head: from cutHead. at: the neck pivot on the body. size: neck pivot to crown.
  constructor(head, at, size) {
    this.head = head; this.at = at; this.size = size;
    const { human, rest, faces, toHead } = head;
    const place = (i) => toHead(rest, i);
    const used = [...new Set(faces.flatMap((f) => f.v))], index = new Map(used.map((v, i) => [v, i]));
    this.used = used;
    this.surface = new Surface(used.map(place), faces.flatMap((f) => { const [a, b, c, d] = f.v.map((v) => index.get(v)); return [[a, b, c], [a, c, d]]; }));
    // How far every point moves in each expression.
    this.moves = head.shapes.map((s) => used.map((v) => sub(toHead(s.points, v), place(v))));
    const marker = (name) => { const p = joint(human, rest, name); return [(p[0] - head.neck[0]) * head.k, (p[1] - head.neck[1]) * head.k, p[2] * head.k]; };
    this.group = (name) => human.faces.filter((f) => f.group === name);
    const eyePoints = [...new Set(this.group("helper-l-eye").flatMap((f) => f.v))].map(place);
    this.eye = marker("joint-l-eye");
    this.eyeRadius = eyePoints.reduce((sum, p) => sum + len(sub(p, this.eye)), 0) / eyePoints.length;
    const front = this.surface.points.filter((p) => Math.abs(p[2]) < 0.012 && p[0] > 0);
    this.nose = front.reduce((a, b) => (b[0] > a[0] ? b : a));
    this.places = head.shapes.map(() => []);
    this.marker = marker;
  }

  // The skin seen from the front, at a height and a distance to the left.
  front(up, left) { const hit = this.surface.shoot([this.size * 1.2, up, left], [-1, 0, 0], this.size * 2); if (!hit) throw new Error(`No skin at ${up}, ${left}`); return hit; }

  // How far a planted point moves in each expression.
  moved(hit) { return this.moves.map((list) => hit.weights.reduce((sum, [i, w]) => add(sum, mul(list[i], w)), [0, 0, 0])); }

  // Adds a point of the head to a mesh; by: the moves of the skin it belongs to.
  point(mesh, p, by, options, places) {
    const id = mesh.point(add(p, this.at), { surface: SURFACES.hair, bones: [["head", 1]], ...options });
    if (by) places.forEach((list, i) => { list[id] = add(add(p, by[i]), this.at); });
    return id;
  }
}

// A hair or a lock of hair: thick at the root, pointed at the end. path: its middle line.
export function addLock(mesh, path, { width, depth = width, tip = 0.12, root = 0.75, color, side = [0, 0, 1], sides = 5, make, spread = 0 }) {
  const rings = [];
  path.forEach((p, i) => {
    const t = i / (path.length - 1), way = unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
    const wanted = typeof side === "function" ? side(i) : side; let across = sub(wanted, mul(way, dot(wanted, way))); across = unit(across);
    const out = cross(across, way), thick = t < 0.35 ? lerp(root, 1, t / 0.35) : lerp(1, tip, ((t - 0.35) / 0.65) ** 1.4);
    const ring = [];
    for (let k = 0; k <= sides; k++) {
      const a = ((k % sides) / sides) * Math.PI * 2, u = Math.cos(a), v = Math.sin(a);
      ring.push(make(add(p, add(mul(across, u * width * 0.5 * thick), mul(out, v * depth * 0.5 * thick))), { t, k: k % sides, around: k / sides, color: color(t, u, v) }));
    }
    rings.push(ring);
  });
  for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < sides; k++) mesh.quad(rings[r][k], rings[r][k + 1], rings[r + 1][k + 1], rings[r + 1][k]);
  return rings;
}

export { joint, random, mixp };

// Eyeballs: each is on its own pivot, so the game can turn them.
export function addEyes(mesh, face, toSheet, places) {
  const pivots = [];
  for (const [bone, z] of [["leftEye", 1], ["rightEye", -1]]) {
    const middle = [face.eye[0], face.eye[1], face.eye[2] * z], r = face.eyeRadius * 0.985;
    pivots.push({ name: bone, parent: "head", at: middle });
    mesh.newPart();
    const rows = 14, columns = 22, first = mesh.points.length;
    mesh.grid(rows, columns, true, (row, column, c) => {
      const angle = (row / (rows - 1)) * (100 / 180) * Math.PI, way = (c / columns) * Math.PI * 2;
      const bulge = 1 + 0.045 * Math.max(0, 1 - (angle / 0.62) ** 2); // the clear front stands out a little
      const u = Math.cos(way) * Math.sin(angle), v = Math.sin(way) * Math.sin(angle), at = add(add(middle, mul([Math.cos(angle), v, u], r * bulge)), face.at);
      const far = (row / (rows - 1)) * 0.5;
      return { at, uv: toSheet("eye", 0.5 + Math.cos(way) * far, 0.5 - Math.sin(way) * far), surface: SURFACES.eye, bones: [[bone, 1]] };
    }, z > 0 ? false : false);
    for (let i = first; i < mesh.points.length; i++) places.forEach((list) => { list[i] = mesh.points[i].at; });
  }
  return pivots;
}

// Teeth, tongue and lashes come with the free body and move with the mouth and the lids.
export function addMouth(mesh, face, toSheet, places) {
  const { head } = face, parts = [["helper-upper-teeth", "tooth", "tooth"], ["helper-lower-teeth", "tooth", "tooth"], ["helper-tongue", "tongue", "skin"]];
  for (const [group, area, surface] of parts) {
    mesh.newPart();
    const ids = new Map(), id = (v) => {
      if (!ids.has(v)) {
        const i = mesh.point(add(head.toHead(head.rest, v), face.at), { uv: toSheet(area, 0.5, 0.5), surface: surface === "tooth" ? [0.25, 0, 0] : [0.35, 0, 0], bones: [["head", 1]] });
        places.forEach((list, k) => { list[i] = add(head.toHead(head.shapes[k].points, v), face.at); });
        ids.set(v, i);
      }
      return ids.get(v);
    };
    for (const f of face.group(group)) mesh.quad(...f.v.map(id));
  }
}

export function addLashes(mesh, face, { color, places, lower = 0, uv }) {
  const { head } = face;
  for (const side of ["l", "r"]) for (const [row, dark] of [[2, 1], [1, lower]]) {
    if (!dark) continue;
    mesh.newPart();
    const ids = new Map(), id = (v) => {
      if (!ids.has(v)) {
        const i = mesh.point(add(head.toHead(head.rest, v), face.at), { color, uv, surface: SURFACES.hair, bones: [["head", 1]] });
        places.forEach((list, k) => { list[i] = add(head.toHead(head.shapes[k].points, v), face.at); });
        ids.set(v, i);
      }
      return ids.get(v);
    };
    for (const f of face.group(`helper-${side}-eyelashes-${row}`)) mesh.quad(...f.v.map(id));
  }
}

// Single hairs along a line on the forehead. line: [[up, left], ...] in heads, inner end first.
export function addBrows(mesh, face, { line, thickness, count = 90, length, color, places, uv, seed = 5, lift = 0.0035 }) {
  const s = face.size, r = random(seed);
  const along = (t) => { const x = t * (line.length - 1), i = Math.min(line.length - 2, Math.floor(x)); const f = x - i; const g = (k) => line[Math.max(0, Math.min(line.length - 1, k))]; return [0, 1].map((k) => { const [a, b, c, d] = [g(i - 1)[k], g(i)[k], g(i + 1)[k], g(i + 2)[k]]; return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3); }); };
  for (let n = 0; n < count; n++) {
    const t = Math.min(0.985, (n + r()) / count), across = r() * 2 - 1, thick = thickness * (t < 0.12 ? 0.75 + t * 2 : 1 - 0.72 * ((t - 0.12) / 0.88) ** 1.5);
    const [up, left] = along(t), [up2, left2] = along(Math.min(1, t + 0.05)), slope = Math.atan2(up2 - up, left2 - left);
    const way = slope + (1 - t) ** 2 * 0.55 * (0.5 - across * 0.7) - across * 0.3 * (0.3 + t) + (r() - 0.5) * 0.2, long = length * (0.75 + r() * 0.5) * (1 - 0.35 * t);
    const wide = 0.0055 * (0.8 + r() * 0.5), shade = 0.7 + r() * 0.6;
    for (const z of [1, -1]) {
      mesh.newPart();
      const path = [], moves = [];
      for (let k = 0; k <= 3; k++) {
        const f = k / 3, a = way - f * across * 0.35, hit = face.front((up + (across * thick) / 2 + Math.sin(a) * long * f) * s, (left + Math.cos(a) * long * f) * s * z);
        path.push(add(hit.at, mul(hit.normal, s * lift * (0.4 + 1.6 * Math.sin(f * 2.2))))); moves.push(face.moved(hit));
      }
      addLock(mesh, path, { width: wide * s, depth: wide * s * 0.7, sides: 3, side: [0, 1, 0], color: () => color.map((c) => c * shade), make: (p, { t: f, color: c }) => face.point(mesh, p, moves[Math.round(f * 3)], { color: c, uv }, places) });
    }
  }
}

// A big moustache: locks that start on the lip, flow outwards and curl up at the ends.
export function addMoustache(mesh, face, { curve, height, depth, locks = 16, color, places, uv, seed = 9 }) {
  const s = face.size, r = random(seed);
  const at = (t) => { const x = Math.min(0.99999, Math.max(0, t)) * (curve.length - 1), i = Math.floor(x), f = x - i, g = (k) => curve[Math.max(0, Math.min(curve.length - 1, k))]; return [0, 1, 2].map((k) => { const [a, b, c, d] = [g(i - 1)[k], g(i)[k], g(i + 1)[k], g(i + 2)[k]]; return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3); }); };
  const lip = face.front(curve[1][1] * s, curve[1][2] * s), corner = face.moved(lip);
  for (let n = 0; n < locks; n++) {
    const start = (n / locks) * 0.42, a = (n * 2.4) % (Math.PI * 2), far = 0.35 + 0.6 * r(), end = 1 - r() * 0.16, shade = 0.75 + r() * 0.6, bend = (r() - 0.5) * 0.02;
    for (const z of [1, -1]) {
      mesh.newPart();
      const path = [];
      for (let k = 0; k <= 11; k++) {
        const f = k / 11, t = start + (end - start) * f, open = Math.sin(Math.min(1, 0.25 + f * 1.6) * Math.PI * 0.5) * (1 - f) ** 0.75, p = at(t);
        path.push([(p[0] + Math.cos(a) * far * depth * open + 0.006) * s, (p[1] + Math.sin(a) * far * height * open + bend * Math.sin(f * 6)) * s, p[2] * s * z]);
      }
      addLock(mesh, path, { width: height * s * 0.5, depth: depth * s * 0.5, tip: 0.05, root: 0.55, sides: 6, side: [0, 1, 0], color: (t, u) => color.map((c) => c * shade * (1 + 0.25 * u)), make: (p, { t, color: c, around }) => face.point(mesh, p, corner.map((m) => mul(m, 1 - 0.3 * t)), { color: c, uv: uv((around * 0.24 + n * 0.17) % 1, t) }, places) });
    }
  }
}
