// Takes points out of a garment where it is flat and keeps them in the folds.
// The classic way: always remove the point that changes the shape least.
import { Garment } from "./cloth.mjs";
import { cross, dot, sub, unit } from "./math.mjs";

export function simplify(garment, wanted) {
  const n = garment.count, at = garment.at, triangles = garment.triangles.map((t) => [...t]), zones = garment.zones, alive = new Uint8Array(triangles.length).fill(1);
  const point = (i) => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]], Q = new Float64Array(n * 10), users = Array.from({ length: n }, () => new Set()), stamp = new Int32Array(n), locked = new Uint8Array(n);
  triangles.forEach((t, id) => {
    const [a, b, c] = t.map(point), m = cross(sub(b, a), sub(c, a)), area = Math.hypot(...m) || 1e-12, [x, y, z] = m.map((v) => v / area), w = -dot([x, y, z], a);
    for (const i of t) { users[i].add(id); const q = i * 10; [x * x, x * y, x * z, x * w, y * y, y * z, y * w, z * z, z * w, w * w].forEach((v, k) => { Q[q + k] += v * area; }); }
  });
  // Edges of the cloth and of its borders stay as they are.
  for (const ring of garment.rims) for (const i of ring) locked[i] = 1;
  users.forEach((list, i) => { if (new Set([...list].map((id) => zones[id])).size > 1) locked[i] = 1; });
  const cost = (from, to) => { // the error of moving `from` onto `to`
    const [x, y, z] = point(to); let e = 0;
    for (const q of [from * 10, to * 10]) e += Q[q] * x * x + 2 * Q[q + 1] * x * y + 2 * Q[q + 2] * x * z + 2 * Q[q + 3] * x + Q[q + 4] * y * y + 2 * Q[q + 5] * y * z + 2 * Q[q + 6] * y + Q[q + 7] * z * z + 2 * Q[q + 8] * z + Q[q + 9];
    const [a, b] = [point(from), point(to)], far = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
    return e + far * 2.5e-7; // short edges first, so the triangles stay even
  };
  const heap = [], less = (i, j) => heap[i][0] < heap[j][0], swap = (i, j) => { [heap[i], heap[j]] = [heap[j], heap[i]]; };
  const push = (item) => { heap.push(item); let i = heap.length - 1; while (i && less(i, (i - 1) >> 1)) { swap(i, (i - 1) >> 1); i = (i - 1) >> 1; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let s = i; if (2 * i + 1 < heap.length && less(2 * i + 1, s)) s = 2 * i + 1; if (2 * i + 2 < heap.length && less(2 * i + 2, s)) s = 2 * i + 2; if (s === i) break; swap(i, s); i = s; } } return top; };
  const offer = (a, b) => { if (!locked[a]) push([cost(a, b), a, b, stamp[a], stamp[b]]); if (!locked[b]) push([cost(b, a), b, a, stamp[b], stamp[a]]); };
  for (const key of garment.edges.keys()) offer(Math.floor(key / 4194304), key % 4194304);
  let left = triangles.length;
  while (left > wanted && heap.length) {
    const [, a, b, sa, sb] = pop();
    if (stamp[a] !== sa || stamp[b] !== sb || !users[a].size) continue;
    // Not allowed: triangles that turn over, or a fold that closes onto itself.
    const around = (i) => { const s = new Set(); for (const id of users[i]) for (const j of triangles[id]) if (j !== i) s.add(j); return s; }, na = around(a), nb = around(b);
    let shared = 0; for (const j of na) if (nb.has(j)) shared++;
    if (shared !== 2) continue;
    let bad = false;
    for (const id of users[a]) { const t = triangles[id]; if (t.includes(b)) continue; const p = t.map(point), q = t.map((i) => point(i === a ? b : i)), m = unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))), k = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(m, k) < 0.55) { bad = true; break; } }
    if (bad) continue;
    for (const id of [...users[a]]) { const t = triangles[id]; users[a].delete(id); if (t.includes(b)) { alive[id] = 0; left--; for (const j of t) users[j].delete(id); } else { t[t.indexOf(a)] = b; users[b].add(id); } }
    for (let k = 0; k < 10; k++) Q[b * 10 + k] += Q[a * 10 + k];
    stamp[a]++; stamp[b]++;
    for (const j of around(b)) offer(b, j);
  }
  const id = new Int32Array(n).fill(-1), order = [], out = [], outZones = [];
  triangles.forEach((t, k) => { if (!alive[k]) return; out.push(t.map((i) => { if (id[i] < 0) { id[i] = order.length; order.push(i); } return id[i]; })); outZones.push(zones[k]); });
  garment.at = Float64Array.from(order.flatMap(point)); garment.bones = order.map((i) => garment.bones[i]); garment.triangles = out; garment.zones = outZones;
  return garment;
}

// Thins out finished parts of a mesh. parts: { part number: share of the triangles that stays }.
// places: lists that belong to the points, such as the shapes of the face.
export function thinParts(mesh, parts, places = []) {
  for (const [part, share] of Object.entries(parts)) {
    const own = [], rest = []; for (const t of mesh.triangles) (mesh.points[t[0]].part === +part ? own : rest).push(t);
    const used = [...new Set(own.flat())], id = new Map(used.map((v, i) => [v, i]));
    const piece = new Garment(Float64Array.from(used.flatMap((v) => mesh.points[v].at)), own.map((t) => t.map((v) => id.get(v)))); piece.bones = used;
    simplify(piece, Math.round(own.length * share));
    mesh.triangles = [...rest, ...piece.triangles.map((t) => t.map((i) => piece.bones[i]))];
  }
  // Points that nothing uses any more disappear from every list.
  const used = new Set(mesh.triangles.flat()), order = mesh.points.map((_, i) => i).filter((i) => used.has(i)), id = new Map(order.map((v, i) => [v, i]));
  mesh.triangles = mesh.triangles.map((t) => t.map((v) => id.get(v))); mesh.points = order.map((v) => mesh.points[v]);
  for (const list of places) { const kept = []; order.forEach((v, i) => { if (list[v]) kept[i] = list[v]; }); list.length = 0; kept.forEach((p, i) => { list[i] = p; }); }
}
