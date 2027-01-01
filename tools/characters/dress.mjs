// Everything that is put on after sewing: collar, buttons, sash, turban, shoes, loose ends.
import { unbend } from "./cloth.mjs";
import { SURFACES } from "./mesh.mjs";
import { add, clamp, cross, dot, len, lerp, makeNoise, mixp, mul, random, smooth, step, sub, unit } from "./math.mjs";
import { Surface } from "./surface.mjs";

const TURN = Math.PI * 2;

// Finds places on a finished garment, in the pose it was sewn in.
export class Seat {
  constructor(garment, doll) {
    this.garment = garment; this.doll = doll;
    this.surface = new Surface(Array.from({ length: garment.count }, (_, i) => garment.point(i)), garment.triangles);
  }
  hit(from, way, longest = 1) {
    const hit = this.surface.shoot(from, way, longest); if (!hit) return null;
    const bones = new Map(); for (const [i, share] of hit.weights) for (const [b, w] of this.garment.bones[i]) bones.set(b, (bones.get(b) ?? 0) + w * share);
    return { ...hit, bones: [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4) };
  }
  // A point of the pose, brought back to standing straight.
  straight(p, bones) { return unbend(p, bones, this.doll.pose); }
}

// A closed band of cloth given by rings of points; rings: [[{ at, bones }...], ...]
function addRings(mesh, rings, closed, options, flip = false) {
  mesh.newPart();
  const ids = rings.map((ring, r) => ring.map((p, k) => mesh.point(p.at, { ...options(r, k, p), bones: p.bones })));
  for (let r = 0; r + 1 < ids.length; r++) for (let k = 0; k < ids[r].length - (closed ? 0 : 1); k++) {
    const n = (k + 1) % ids[r].length, q = [ids[r][k], ids[r][n], ids[r + 1][n], ids[r + 1][k]];
    if (flip) mesh.quad(q[3], q[2], q[1], q[0]); else mesh.quad(...q);
  }
  return ids;
}

// A stand-up collar on the neck opening, open in front.
// neck: a Surface of the head's skin, standing straight; the collar stays outside of it.
export function addCollar(mesh, garment, doll, { height, gap = [0.1, 0.36], color, edge, tile, neck = null, surface = SURFACES.cloth }) {
  const middle = (ring) => ring.reduce((sum, i) => add(sum, mul(garment.point(i), 1 / ring.length)), [0, 0, 0]);
  const ring = garment.rims.filter((r) => r.length > 14).reduce((a, b) => (doll.rest("torso", middle(b))[1] > doll.rest("torso", middle(a))[1] ? b : a));
  let line = ring.map((i) => garment.point(i));
  for (let t = 0; t < 12; t++) line = line.map((p, k) => mixp(p, mixp(line[(k + ring.length - 1) % ring.length], line[(k + 1) % ring.length], 0.5), 0.6));
  // The edge of the cloth moves to this smooth line too, or its corners would stick out.
  const near = garment.neighbours(), edgeOf = new Set(ring); let row = new Set(ring); const free = new Set();
  ring.forEach((i, k) => line[k].forEach((v, j) => { garment.at[i * 3 + j] = v; }));
  for (let r = 0; r < 4; r++) { row = new Set([...row].flatMap((i) => near[i]).filter((i) => !edgeOf.has(i))); for (const i of row) free.add(i); }
  garment.relax(6, 0.5, (i) => !free.has(i));
  const up = doll.along("torso"), way = [0, 0, 0], d = doll.distance;
  const openAt = line.map((p) => { const rest = doll.rest("torso", p); return step(gap[0], gap[1], Math.abs(Math.atan2(rest[2], rest[0] + 0.03))); });
  const profile = [[-0.006, 0.008], [0.3, 0.008], [0.7, 0.007], [0.97, 0.006], [1.04, 0.003], [0.97, 0], [0.5, -0.001], [0, 0]];
  const rings = profile.map(([h, out]) => line.map((p, k) => {
    const q = add(p, mul(up, h > 0 ? h * height * openAt[k] : h));
    const far = d.at(q[0], q[1], q[2], way), want = 0.0055 + out; const at = add(q, mul(way, (want - far) * (h > 0 ? 0.85 : 0.5)));
    let straight = unbend(at, garment.bones[ring[k]], doll.pose);
    if (neck && h > 0) {
      const from = [doll.places.head[0] - 0.01, straight[1], 0], to = sub([straight[0], straight[1], straight[2]], from), hit = neck.shoot(from, to, 0.2);
      if (hit && len(to) < hit.far + 0.006 + out) straight = add(from, mul(unit(to), hit.far + 0.006 + out));
    }
    return { at: straight, bones: garment.bones[ring[k]] };
  }));
  addRings(mesh, rings, true, (r, k) => ({ color: (r === 3 || r === 4) && openAt[k % ring.length] > 0.5 ? edge : color, uv: [(k * 0.016) / tile, (r * 0.01) / tile], surface, dark: r > 5 ? 0.6 : 1 }), true);
}

export function addBall(mesh, at, [x, y, z], { rows = 6, columns = 10, bump = () => 0, turn = (p) => p, ...options }) {
  mesh.newPart();
  mesh.grid(rows, columns, true, (r, c) => { const a = (r / (rows - 1)) * Math.PI, b = (c / columns) * TURN, way = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)], k = 1 + bump(way); return { at: add(at, turn([way[0] * x * k, way[1] * y * k, way[2] * z * k])), uv: [c / columns, r / rows], ...options }; }, true);
}

// Buttons down the front. from, to: heights in the chest's own frame.
export function addButtons(mesh, seat, { from, to, count, size, color, surface }) {
  for (let i = 0; i < count; i++) {
    const y = lerp(from, to, i / (count - 1)), hit = seat.hit(seat.doll.posed("torso", [0.5, y, 0]), sub([0, 0, 0], [seat.doll.pose.torso[0], seat.doll.pose.torso[4], seat.doll.pose.torso[8]]));
    if (!hit) continue;
    const at = seat.straight(add(hit.at, mul(hit.normal, 0.003)), hit.bones);
    addBall(mesh, at, [size * 0.6, size, size], { rows: 5, columns: 8, color, surface, bones: hit.bones });
  }
}

// A long cloth wound around the waist. Returns where the knot is.
export function addSash(mesh, seat, { up, half, thick = 0.017, color, dark, knot, tile, seed = 4 }) {
  const { doll, garment } = seat, columns = 48, rows = 9, noise = makeNoise(seed), center = doll.posed("pelvis", [0, doll.places.hips[1] + up, 0]);
  // The widest place of the shirt in every direction, evened out.
  let far = new Array(columns).fill(0); const share = Array.from({ length: columns }, () => [0, 0]);
  for (let i = 0; i < garment.count; i++) {
    const p = garment.point(i), arm = garment.bones[i].reduce((s, [b, w]) => s + (/Shoulder|Elbow|Wrist/.test(b) ? w : 0), 0); if (Math.abs(p[1] - center[1]) > half * 0.8 || arm > 0.2) continue;
    const c = Math.round((Math.atan2(p[2] - center[2], p[0] - center[0]) / TURN) * columns + columns) % columns;
    far[c] = Math.max(far[c], Math.hypot(p[0] - center[0], p[2] - center[2]));
    for (const [b, w] of garment.bones[i]) if (b === "torso") share[c][1] += w; else if (b === "pelvis") share[c][0] += w;
  }
  const even = (list, times) => { for (let t = 0; t < times; t++) list = list.map((v, i) => (list[(i + columns - 1) % columns] + v * 2 + list[(i + 1) % columns]) / 4); return list; };
  far = even(far.map((v, i) => v || (far[(i + 1) % columns] || far[(i + columns - 1) % columns])), 8);
  const chest = even(share.map(([p, t]) => t / (p + t || 1)), 14);
  const place = (c, t, more = 0) => {
    const k = (c + columns) % columns, a = (k / columns) * TURN, way = [Math.cos(a), 0, Math.sin(a)], bones = [["pelvis", 1 - chest[k]], ["torso", chest[k]]];
    const wrap = t * 8 + Math.sin(a - knot) * 1.6 + noise(Math.cos(a) * 1.6, Math.sin(a) * 1.6, t) * 1.1, round = Math.max(0, 1 - t * t);
    const out = far[k] + 0.002 + thick * round ** 0.5 + 0.0045 * Math.sin(wrap) * round + more, tilt = -0.022 * Math.cos(a - knot);
    return { at: add(center, [way[0] * out, t * half * (1 + 0.1 * noise(Math.cos(a) * 1.7 + 9, Math.sin(a) * 1.7, 2)) + tilt, way[2] * out]), bones, groove: Math.sin(wrap), way };
  };
  const rings = Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => { const p = place(c, 1 - (2 * r) / (rows - 1)); return { ...p, at: seat.straight(p.at, p.bones) }; }));
  addRings(mesh, rings, true, (r, k, p) => ({ color: p.groove < -0.6 ? dark : color, surface: SURFACES.silk, uv: [(k * 0.02) / tile, (r * 0.01) / tile] }), true);
  const spot = place(Math.round((knot / TURN) * columns), -0.1, 0.012);
  return { at: spot.at, straight: seat.straight(spot.at, spot.bones), bones: spot.bones, way: spot.way };
}

// A strip of cloth that swings: it hangs straight down from a place, on a chain of bones.
// over(y): how far forward the clothes under it reach at that height, so it lies on them.
export function addTail(mesh, { at, bones, length, width, side = [1, 0, 0], color, trim, trimFrom = 0.86, pleats = 3, depth = 0.012, fringe, tile, top = 0.35, lean = 0, seed = 1, surface = SURFACES.silk, over = null }) {
  const rows = 15, columns = 10, out = unit(cross(side, [0, 1, 0])), noise = makeNoise(seed);
  const place = (t, u) => { const wide = width * lerp(top, 1, smooth(t * 2.2)), wave = (Math.sin(u * pleats * TURN + t * 2) * depth * (1.2 - 0.5 * t) + 0.012 * noise(u * 2, t * 4, 3)) * (over ? smooth(clamp(t * 4)) : 1); return add(at, add(add(mul(side, (u - 0.5) * wide + lean * t * length), [over ? Math.max(0, over(at[1] - t * length) - at[0]) : 0, -t * length, 0]), mul(out, wave))); };
  const share = (t) => { const x = Math.min(0.9999, t) * bones.length, i = Math.floor(x), f = x - i; if (i > 0 && f < 0.3) return [[bones[i], 0.5 + f / 0.6], [bones[i - 1], 0.5 - f / 0.6]]; if (i + 1 < bones.length && f > 0.7) return [[bones[i], 0.5 + (1 - f) / 0.6], [bones[i + 1], 0.5 - (1 - f) / 0.6]]; return [[bones[i], 1]]; };
  // Every strip has a front and a back, because the game draws the inside of clothes darker.
  const strip = (from, to, count, paint, lift) => { mesh.newPart(); mesh.grid(count, columns, false, (r, c) => { const t = lerp(from, to, r / (count - 1)), u = c / columns; return { at: add(place(t, u), mul(out, lift)), uv: [(u * width) / tile, (t * length) / tile], color: paint, surface, bones: share(t) }; }, lift < 0); };
  for (const side of [1, -1]) { strip(0, 1, rows, color, side * 0.0006); if (trim) strip(trimFrom, 1, 4, trim, side * 0.0018); }
  if (fringe) { const count = Math.round(width / 0.008); for (let i = 0; i < count; i++) { mesh.newPart(); const u = (i + 0.5) / count, p = place(1, u), long = fringe.length * (0.85 + 0.3 * Math.abs(noise(i * 3.1, 0.5, 1))), w = (width / count) * 0.42; const ids = [[-w, 0], [w, 0], [w * 0.8, -long], [-w * 0.8, -long]].map(([x, y]) => mesh.point(add(p, add(mul(side, x), [0, y, 0])), { color: fringe.color, surface: SURFACES.thread, uv: [x / tile, y / tile], bones: share(1) })); mesh.quad(...ids); } }
}

// A turban: bands of cloth wound around the head, crossing in front.
// All sizes are in heads, measured from the neck pivot. head: { at, size }.
export function addTurban(mesh, { at, size }, { center, radius, front, back, wraps = 8, step: rise = 0.058, band = 0.17, cross: slope = 0.085, swell = 0.05, color, dark, seed = 6, tile }) {
  const noise = makeNoise(seed), bones = [["head", 1]], place = (x, y, z) => add(at, mul([x, y, z], size));
  const columns = 36, rows = 6;
  for (let w = 0; w < wraps; w++) {
    const sign = w % 2 ? -1 : 1, height = w * rise, k = w / (wraps - 1), wide = 1 + swell + 0.2 * Math.sin((0.18 + 0.62 * k) * Math.PI) - 0.42 * Math.max(0, k - 0.62) ** 1.2 * 2.2;
    mesh.newPart();
    mesh.grid(rows, columns, true, (r, c) => {
      const a = (c / columns) * TURN, t = 1 - (2 * r) / (rows - 1), f = Math.cos(a), tilt = lerp(back, front, 0.5 + 0.5 * f), wave = noise(Math.cos(a) * 2.2 + w * 7, Math.sin(a) * 2.2, w);
      const pleat = Math.sin(t * 8.6 + a * sign * 0.8 + wave * 1.6), bulge = 0.052 * Math.max(0, 1 - t * t) ** 0.6 + 0.0085 * pleat * (1 - t * t * 0.6) + 0.01 * wave;
      const y = tilt + height + sign * slope * Math.sin(a) * (0.55 + 0.45 * f) + t * band * 0.5 * (1 + 0.15 * wave) + 0.02 * Math.sin(a * 2 + w), out = wide + bulge + 0.006 * w * (k < 0.6 ? 1 : 0.4) - 0.05 * Math.max(0, t) ** 2 * (0.4 + k);
      return { at: place(center + f * radius[0] * out, y, Math.sin(a) * radius[1] * out), color: pleat < -0.62 ? dark : color, uv: [(a * size * 0.3) / tile, (t * band * size * 0.5) / tile], surface: SURFACES.cotton, bones };
    }, true);
  }
  // The gathered cloth on top.
  const top = (front + back) / 2 + wraps * rise - 0.02;
  mesh.newPart();
  mesh.grid(8, columns, true, (r, c) => {
    const a = (c / columns) * TURN, t = r / 7, f = Math.cos(a), pleat = Math.sin(a * 11 + t * 3), out = (0.05 + 0.82 * Math.sin(t * 1.5708)) * (1 + 0.02 * pleat * t);
    return { at: place(center - 0.03 + f * radius[0] * out, top + 0.1 * Math.cos(t * 1.5708) + (front - back) * 0.5 * f * out * 0.8 + 0.012 * pleat * (0.4 + t) - 0.035 * t, Math.sin(a) * radius[1] * out), color: pleat < -0.5 ? dark : color, uv: [(a * size * 0.2) / tile, (t * size * 0.3) / tile], surface: SURFACES.cotton, bones };
  }, true);
}

// A stiff pleated fan of cloth, like the "turra" on a festive turban.
export function addFan(mesh, { at, size }, { foot, height, open, lean = 0, back = 0, folds = 9, color, trim, tile }) {
  const columns = folds * 2, bones = [["head", 1]];
  const place = (t, u) => { const a = (u - 0.5) * open + lean, z = (Math.round(u * columns) % 2 ? 1 : -1) * 0.026 * (0.25 + t); return add(at, mul([foot[0] + Math.sin(a) * height * t, foot[1] + Math.cos(a) * height * t, foot[2] + z + back * t], size)); };
  for (const [from, to, paint, lift] of [[0, 1, color, 0], [0.84, 0.95, trim, 0.0018], [0.84, 0.95, trim, -0.0018]]) {
    mesh.newPart();
    const rows = lift ? 2 : 6;
    for (let c = 0; c < columns; c++) { mesh.newPart(); mesh.grid(rows, 1, false, (r, k) => { const t = lerp(from, to, r / (rows - 1)), u = (c + k) / columns; return { at: add(place(t, u), [0, 0, lift]), color: paint, uv: [(u * height * size) / tile, (t * height * size) / tile], surface: SURFACES.silk, bones, dark: c % 2 ? 0.88 : 1 }; }); }
  }
}

// A closed leather shoe with a curled tip, for the left foot; the right one is its mirror image.
export function addShoe(mesh, places, { long, wide, high, curl = 0.05, out = 0.12, color, sole, edge, stitch, tile }) {
  const { leftAnkle } = places, turnOut = ([x, y, z]) => [x * Math.cos(out) - z * Math.sin(out), y, x * Math.sin(out) + z * Math.cos(out)];
  const shape = [ // how far along, half width, height, and how far round the leather goes (1 = closed)
    [-0.32, 0.12, 0.3, 0.66], [-0.31, 0.27, 0.66, 0.66], [-0.27, 0.36, 0.8, 0.68], [-0.18, 0.41, 0.78, 0.69], [-0.06, 0.4, 0.7, 0.7], [0.06, 0.42, 0.68, 0.72], [0.17, 0.46, 0.72, 0.78], [0.25, 0.49, 0.78, 0.9], [0.31, 0.5, 0.76, 1], [0.4, 0.49, 0.66, 1], [0.5, 0.43, 0.54, 1], [0.58, 0.33, 0.43, 1], [0.645, 0.21, 0.32, 1], [0.685, 0.12, 0.23, 1], [0.7, 0.06, 0.14, 1], [0.69, 0.03, 0.08, 1],
  ];
  for (const mirror of [1, -1]) {
    const side = mirror > 0 ? "left" : "right", bones = [[`${side}Ankle`, 1]], columns = 18;
    const place = (r, c, grow = 0) => {
      const [x, w, h, round] = shape[r], a = ((c / columns) * 2 - 1) * Math.PI * round, lift = curl * smooth((x - 0.5) / 0.2) * (x >= 0.69 ? 1.25 : 1), s = Math.sin(a), k = -Math.cos(a);
      const flat = k < -0.55 ? -0.55 - (k + 0.55) * 0.12 : k; // the sole is flat
      const p = turnOut([(x - (x >= 0.69 ? 0.02 : 0)) * long, lift + ((flat + 0.6) / 1.6) * h * high + 0.004 + grow * 0.5, s * w * wide * (k > 0.2 ? 1 - 0.18 * (k - 0.2) : 1) + Math.sign(s) * grow]);
      return [leftAnkle[0] + p[0], p[1], (leftAnkle[2] + p[2]) * mirror];
    };
    mesh.newPart();
    const paint = (r, c) => { const a = Math.abs((c / columns) * 2 - 1) * shape[r][3]; if (a < 0.3) return sole; if (r > 7 && r < 13 && Math.abs(a - 1) < 0.06) return stitch; return color; };
    mesh.grid(shape.length, columns, false, (r, c) => ({ at: place(r, c), color: paint(r, c), uv: [(r * 0.02) / tile, (c * 0.01) / tile], surface: paint(r, c) === stitch ? SURFACES.thread : SURFACES.leather, bones }), mirror < 0);
    // Piping along the opening.
    const rim = []; for (let r = 0; r <= 7; r++) rim.push(place(r, 0, 0.001)); for (let r = 7; r >= 0; r--) rim.push(place(r, columns, 0.001));
    addTube(mesh, rim, 0.0042, { color: edge, surface: SURFACES.thread, bones, closed: true });
    // Heel and sole edge.
    const outline = []; for (let r = 0; r < shape.length - 2; r++) outline.push(add(place(r, 4), [0, 0.001, 0])); for (let r = shape.length - 3; r >= 0; r--) outline.push(add(place(r, columns - 4), [0, 0.001, 0]));
    addTube(mesh, outline, 0.005, { color: sole, surface: SURFACES.leather, bones, closed: true, flat: 0.8 });
  }
}

// A round cord along a line of points.
export function addTube(mesh, line, thick, { closed = false, sides = 6, flat = 1, ...options }) {
  mesh.newPart();
  const n = line.length; let across = null; const rings = [];
  for (let i = 0; i < n + (closed ? 1 : 0); i++) {
    const p = line[i % n], way = unit(sub(line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], line[closed ? (i + n - 1) % n : Math.max(0, i - 1)]));
    across = unit(cross(way, across ? cross(across, way) : Math.abs(way[1]) < 0.9 ? cross([0, 1, 0], way) : cross([1, 0, 0], way))); const other = cross(way, across), ring = [];
    const size = typeof thick === "function" ? thick(i / (n - 1)) : thick;
    for (let k = 0; k <= sides; k++) { const a = ((k % sides) / sides) * TURN; ring.push(mesh.point(add(p, add(mul(across, Math.cos(a) * size), mul(other, Math.sin(a) * size * flat))), { uv: [k / sides, i * 0.01], ...options, bones: typeof options.bones === "function" ? options.bones(i / (n - 1)) : options.bones })); }
    rings.push(ring);
  }
  for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < sides; k++) mesh.quad(rings[r][k], rings[r + 1][k], rings[r + 1][k + 1], rings[r][k + 1]);
}
export { random, len, dot };

// A ring around a line, for bangles and frames. at: middle, a and b: two half axes.
export function addRing(mesh, at, a, b, thick, options) {
  const count = options.count ?? 24, line = Array.from({ length: count }, (_, i) => { const w = (i / count) * TURN; return add(at, add(mul(a, Math.cos(w)), mul(b, Math.sin(w)))); });
  addTube(mesh, line, thick, { sides: 5, ...options, closed: true });
}

// Bangles on both forearms. list: [{ up, color, surface, thick }] with up in metres above the wrist.
export function addBangles(mesh, doll, list) {
  const wrist = doll.places.leftWrist;
  for (const { up, color, surface = SURFACES.gold, thick = 0.0032, gap = 0.006 } of list) {
    const near = doll.body.points.filter((p, i) => Math.abs(p[1] - wrist[1] - up) < 0.022 && p[2] > 0 && doll.body.weights[i].some(([b, w]) => /leftElbow|leftWrist/.test(b) && w > 0.4));
    const x = near.map((p) => p[0]), z = near.map((p) => p[2]), [x0, x1, z0, z1] = [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)];
    for (const m of [1, -1]) addRing(mesh, [(x0 + x1) / 2, wrist[1] + up, ((z0 + z1) / 2) * m], [(x1 - x0) / 2 + gap, 0, 0], [0, 0, (z1 - z0) / 2 + gap], thick, { color, surface, bones: [[m > 0 ? "leftElbow" : "rightElbow", 1]], count: 20 });
  }
}

// Round glasses. All sizes in heads. Returns a mesh part for the lenses through lens(mesh).
export function addGlasses(mesh, glass, face, { at: [fx, up, out], radius, turned = 0.16, thick = 0.0085, color, surface = SURFACES.gold, side = 0.62 }) {
  const s = face.size, bones = [["head", 1]], world = (p) => add(mul(p, s), face.at), options = { color, surface, bones };
  for (const z of [1, -1]) {
    const middle = [fx, up, out * z], across = [-Math.sin(turned), 0, Math.cos(turned) * z], lift = [0.06, 1, 0];
    addRing(mesh, world(middle), mul(across, radius * s), mul(unit(lift), radius * s), thick * s, { ...options, count: 28 });
    const outer = add(middle, mul(across, radius)), hinge = add(outer, [0.004, 0.012, 0.006 * z]), wall = (x, y) => { const hit = face.surface.shoot([x * s, y * s, z * s], [0, 0, -z], s); return hit ? hit.at[2] / s + 0.012 * z : hinge[2]; };
    const line = [hinge, [hinge[0] - 0.05, side, hinge[2] + 0.022 * z], ...[0.32, 0.2, 0.12].map((x) => [x, side + 0.005, (z > 0 ? Math.max : Math.min)(wall(x, side + 0.03), hinge[2] + 0.024 * z)]), [0.05, side - 0.03, wall(0.05, side - 0.06)]];
    addTube(mesh, line.map(world), thick * 0.8 * s, options);
    glass.newPart(); glass.grid(5, 24, true, (r, c) => { const k = r / 4, a = (c / 24) * TURN, p = add(middle, add(mul(across, Math.cos(a) * radius * k), mul(unit(lift), Math.sin(a) * radius * k))); return { at: world(add(p, [0.018 * (1 - k * k), 0, 0])), color: [1, 1, 1], surface: [0.05, 0, 0], bones }; }, z < 0);
  }
  const inner = out - radius * Math.cos(turned); // over the nose
  addTube(mesh, [-1, -0.5, 0, 0.5, 1].map((k) => world([fx + radius * Math.sin(turned) * (0.5 + 0.5 * k * k) + 0.012 * (1 - k * k), up + 0.028 + 0.02 * (1 - k * k), inner * k])), thick * s, options);
}

// Bell-shaped earrings with little balls. at: where they hang, in heads.
export function addEarrings(mesh, face, { at, size = 0.05, color }) {
  const s = face.size, bones = [["head", 1]], options = { color, surface: SURFACES.gold, bones };
  for (const z of [1, -1]) {
    const top = add(mul([at[0], at[1], at[2] * z], s), face.at), r = size * s;
    addBall(mesh, top, [r * 0.42, r * 0.42, r * 0.25], { rows: 5, columns: 8, ...options });
    mesh.newPart(); // the bell
    const shape = [[0.05, -0.45], [0.35, -0.6], [0.72, -0.95], [0.92, -1.35], [1, -1.7], [0.9, -1.74]];
    mesh.grid(shape.length, 12, true, (k, c) => { const a = (c / 12) * TURN, [w, y] = shape[k]; return { at: add(top, [Math.cos(a) * w * r, y * r, Math.sin(a) * w * r]), ...options, dark: k === 3 ? 0.6 : 1 }; }, true);
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TURN; addBall(mesh, add(top, [Math.cos(a) * r * 0.9, -1.92 * r, Math.sin(a) * r * 0.9]), [r * 0.17, r * 0.17, r * 0.17], { rows: 4, columns: 5, ...options }); }
  }
}

// Open sandals: a sole in the shape of the foot, and a wide band over it. lift: how much the foot was raised.
export function addSandals(mesh, foot, places, { thick = 0.015, band = [0.5, 0.78], color, edge, sole, tile, heel = 0.006 }) {
  // foot: a Surface of the bare left foot, already raised by the sole.
  const P = foot.points, x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), rows = 16, outline = [];
  for (let r = 0; r <= rows; r++) { const x = lerp(x0, x1, r / rows), near = P.filter((p) => Math.abs(p[0] - x) < (x1 - x0) / 16 && p[1] < thick + 0.045), z = near.map((p) => p[2]); outline.push([x, Math.min(...z), Math.max(...z)]); }
  for (let t = 0; t < 2; t++) for (let r = 1; r < rows; r++) for (const k of [1, 2]) outline[r][k] = (outline[r - 1][k] + outline[r][k] * 2 + outline[r + 1][k]) / 4;
  const edgeAt = (r) => { const [x, a, b] = outline[r], end = r === 0 || r === rows ? 0.55 : 1, m = (a + b) / 2, h = ((b - a) / 2 + 0.008) * end; return [r === 0 ? x - 0.008 : r === rows ? x + 0.01 : x, m - h, m + h]; };
  for (const mirror of [1, -1]) {
    const bones = [[mirror > 0 ? "leftAnkle" : "rightAnkle", 1]], put = ([x, y, z], options) => ({ at: [x, y, z * mirror], bones, ...options });
    mesh.newPart(); // the sole: across the top, around the edge, across the bottom
    const cross_ = [[0, 1, 0], [0.5, 1, 0], [1, 1, 0], [1.02, 0.5, 1], [1, 0, 1], [0.5, 0, 1], [0, 0, 1], [-0.02, 0.5, 1]];
    mesh.grid(rows + 1, 8, true, (r, c) => { const [x, a, b] = edgeAt(r), [k, h, low] = cross_[c], rise = heel * (1 - smooth(r / 7)); return put([x, 0.001 + h * (thick + rise - 0.001), lerp(a, b, k)], { color: low ? sole : mul(sole, 1.5), surface: SURFACES.leather, uv: [x / tile, k * 0.1] }); }, mirror < 0);
    const over = (x, z) => { const hit = foot.shoot([x, 0.3, z], [0, -1, 0], 0.3); return hit ? hit.at[1] : thick; };
    const strip = (from, to, lift, paint, surface, count) => { mesh.newPart(); mesh.grid(count, 14, false, (r, c) => { const t = lerp(from, to, r / (count - 1)) * rows, i = Math.min(rows - 1, Math.floor(t)), f = t - i, A = edgeAt(i), B = edgeAt(i + 1), k = c / 14, x = lerp(A[0], B[0], f) - 0.012 * Math.sin(k * Math.PI), z = lerp(lerp(A[1], B[1], f), lerp(A[2], B[2], f), k), side = Math.min(k, 1 - k) * 14; return put([x, side < 0.5 ? thick * 0.4 : Math.max(over(x, z), thick + 0.006 * Math.min(2, side)) + 0.004 + lift, z + (side < 0.5 ? (k < 0.5 ? -1 : 1) * (0.003 + lift) : 0)], { color: paint, surface, uv: [(r * 0.02) / tile, (k * 0.12) / tile] }); }, mirror < 0); };
    strip(band[0], band[1], 0, color, SURFACES.leather, 5);
    for (const [a, b] of [[band[0], band[0] + 0.035], [band[1] - 0.035, band[1]]]) strip(a, b, 0.0016, edge, SURFACES.gold, 2);
  }
}

// Small embroidered flowers that lie on a garment as real, slightly raised shapes.
// list: [{ up, left, back }] with heights in the chest's own frame; size: metres from the middle to the tip.
export function addFlowers(mesh, seat, { list, size = 0.02, petals = 5, color, middle, leaf = null, lift = 0.0013, frame = "torso", surface = SURFACES.thread }) {
  const { doll } = seat, pose = doll.pose[frame], forward = [pose[0], pose[4], pose[8]];
  for (const { up, left, back = false, turn = 0, scale = 1 } of list) {
    const way = back ? forward : mul(forward, -1), R = size * scale;
    const spot = (a, b, more) => { const hit = seat.hit(doll.posed(frame, [back ? -0.6 : 0.6, up + b, left + a]), way); return hit && { at: seat.straight(add(hit.at, mul(hit.normal, lift + more)), hit.bones), bones: hit.bones }; };
    const shape = (outline, paint, more) => {
      const points = outline.map(([a, b]) => spot(a * Math.cos(turn) - b * Math.sin(turn), a * Math.sin(turn) + b * Math.cos(turn), more)); if (points.some((p) => !p)) return;
      mesh.newPart(); const ids = points.map((p, i) => mesh.point(p.at, { bones: p.bones, color: paint, surface, uv: [outline[i][0], outline[i][1]], dark: i ? 0.86 : 1.1 }));
      for (let i = 1; i < ids.length; i++) { const next = i + 1 < ids.length ? i + 1 : 1; if (back) mesh.triangle(ids[0], ids[i], ids[next]); else mesh.triangle(ids[0], ids[next], ids[i]); }
    };
    // A pointed oval that starts at a place and points somewhere.
    const oval = (x, y, angle, long, wide) => [[0.5, 0], [0, 0], [0.25, 0.8], [0.6, 1], [1, 0], [0.6, -1], [0.25, -0.8]].map(([t, w]) => [x + Math.cos(angle) * t * long - Math.sin(angle) * w * wide, y + Math.sin(angle) * t * long + Math.cos(angle) * w * wide]);
    if (leaf) for (const s of [-1, 1]) shape(oval(0, -R * 0.7, -Math.PI / 2 + s * 0.95, R * 1.15, R * 0.24), leaf, -0.0003);
    for (let k = 0; k < petals; k++) { const a = Math.PI / 2 + (k / petals) * TURN; shape(oval(Math.cos(a) * R * 0.16, Math.sin(a) * R * 0.16, a, R * 0.84, R * 0.34), color, 0); }
    shape([[0, 0], ...Array.from({ length: 7 }, (_, k) => [Math.cos((k / 7) * TURN) * R * 0.25, Math.sin((k / 7) * TURN) * R * 0.25])], middle, 0.0008);
  }
}
