// Clothes that cover a head and hang from the shoulders: hood, veil, cowl, wraps and cloak.
import { addTube } from "./dress.mjs";
import { lookAt } from "./hair.mjs";
import { add, lerp, makeNoise, mul, smooth, step } from "./math.mjs";
import { SURFACES } from "./mesh.mjs";

const TURN = Math.PI * 2, MIDDLE = [0.14, 0.6, 0]; // of the skull, in heads
const smoothLine = (line, x) => { let i = 0; while (i < line.length - 2 && line[i + 1][0] < x) i++; const [a, b] = [line[i], line[i + 1]]; return lerp(a[1], b[1], smooth((x - a[0]) / (b[0] - a[0]))); };

// A deep hood. line: its front edge as [turned, lifted] in degrees, from above the forehead round to
// below the chin. size: half axes of the cloth in heads. Real folds run from the brow to the nape.
export function addHood(mesh, face, { line, size: [sx, sy, sz], back = 0.1, peak = 0.05, color, edge, trim = null, tile, seed = 5, surface = SURFACES.wool }) {
  const s = face.size, bones = [["head", 1]], noise = makeNoise(seed), C = mul(MIDDLE, s), rows = 16, columns = 52;
  const place = (turned, lifted, more = 0) => {
    const way = lookAt(turned, lifted), ball = 1 / Math.hypot(way[0] / sx, way[1] / sy, way[2] / sz), behind = Math.max(0, -way[0]);
    const hit = face.surface.shoot(add(C, mul(way, s * 1.7)), mul(way, -1), s * 1.7), skin = hit ? Math.hypot(...hit.at.map((v, i) => v - C[i])) / s : 0;
    const t = Math.abs(turned) / 180, fold = 0.022 * Math.sin(lifted * 0.13 + t * 5 + 2.2 * noise(way[0] * 2, way[1] * 2, way[2] * 2)) * step(0.1, 0.35, t) + 0.01 * noise(way[0] * 4 + 3, way[1] * 4, way[2] * 4);
    const far = Math.max(ball + back * behind * step(20, 70, lifted) + peak * step(0.6, 1, way[1]) + fold, skin + 0.028) + more;
    return add(add(C, mul(way, far * s)), face.at);
  };
  const low = (turned) => smoothLine(line, Math.abs(turned));
  const sheet = (more, flip, dark, from = 0) => {
    mesh.newPart();
    mesh.grid(rows, columns, true, (r, _, c) => { const turned = (c / columns) * 360 - 180, t = lerp(from, 1, r / (rows - 1)), lifted = lerp(low(turned), 90, t); return { at: place(turned, lifted, more), color, dark, uv: [(turned / 360) * (2.2 * s) / tile, (lifted / 90) * s * 0.6 / tile], surface, bones }; }, flip);
  };
  sheet(0, false, 1); sheet(-0.022, true, 0.45); // outside and lining
  const rim = Array.from({ length: columns }, (_, c) => { const turned = (c / columns) * 360 - 180; return place(turned, low(turned), 0.0); });
  addTube(mesh, rim, 0.0052, { color: edge, surface: SURFACES.silk, bones, closed: true, sides: 6 });
  if (trim) { mesh.newPart(); trim.mesh.newPart(); trim.mesh.grid(2, columns, true, (r, _, c) => { const turned = (c / columns) * 360 - 180, up = r * trim.wide; return { at: place(turned, low(turned) + 1.5 + up, 0.006), color: [1, 1, 1], uv: [(c / columns) * trim.times, trim.at(r)], surface: [0.5, 0.15, 0], bones }; }, true); }
  return { place };
}

// A veil over nose and mouth: it lies on the bridge of the nose and hangs straight down from the
// widest place above. top and bottom: heights in heads at the middle and at the sides.
export function addVeil(mesh, face, { top, bottom, wide = 74, color, edge, tile, trim = null, seed = 9, surface = SURFACES.silk }) {
  const s = face.size, noise = makeNoise(seed), rows = 18, columns = 34, axis = [0.14, 0];
  const topAt = (k) => lerp(top[0], top[1], smooth(Math.abs(k) * 1.15)), endAt = (k) => lerp(bottom[0], bottom[1], Math.abs(k) ** 1.3);
  const probe = (a, y) => { const way = [Math.cos(a), 0, Math.sin(a)], hit = face.surface.shoot([axis[0] * s + way[0] * s, y * s, way[2] * s], mul(way, -1), s); return hit ? Math.hypot(hit.at[0] - axis[0] * s, hit.at[2]) / s : 0; };
  // The furthest skin close by, so not even the tip of the nose comes through between two points.
  const wall = (a, y) => { let far = 0; for (const da of [-0.1, -0.05, 0, 0.05, 0.1]) for (const dy of [-0.02, 0, 0.02]) far = Math.max(far, probe(a + da, y + dy)); return far; };
  const table = Array.from({ length: columns + 1 }, (_, c) => {
    const k = (c / columns) * 2 - 1, a = (k * wide * Math.PI) / 180, list = []; let far = 0;
    for (let r = 0; r < rows; r++) { const t = r / (rows - 1), y = lerp(topAt(k), endAt(k), t), w = y > 0.22 ? wall(a, y) : 0; far = r ? Math.max(far - 0.004, w) : w; list.push(far); }
    return { k, a, list };
  });
  // The nose must not leave a sharp ridge below it: even out sideways, more further down.
  for (let r = 0; r < rows; r++) for (let n = 0; n < 1 + r; n++) { const from = table.map((t) => t.list[r]), least = r < 9 ? 0.004 : 0.012; table.forEach((t, c) => { const l = from[Math.max(0, c - 1)], m = from[c], q = from[Math.min(columns, c + 1)]; t.list[r] = Math.max(m - least / (1 + r), (l + 2 * m + q) / 4); }); }
  const place = (r, c, more) => {
    const { k, a, list } = table[c], t = r / (rows - 1), y = lerp(topAt(k), endAt(k), t), fold = t ** 0.8 * (0.02 * Math.sin(k * 13 + 1.5 * noise(k * 2, t * 2, 1)) + 0.014 * noise(k * 5, t * 3, 4)), far = list[r] + 0.014 + 0.05 * t * t + fold + more;
    return add(mul([axis[0] + Math.cos(a) * far, y, Math.sin(a) * far], s), face.at);
  };
  const bones = (r) => { const t = step(0.45, 1, r / (rows - 1)); return [["head", 1 - 0.55 * t], ["torso", 0.55 * t]]; };
  for (const [more, flip, dark] of [[0, false, 1], [-0.012, true, 0.4]]) { mesh.newPart(); mesh.grid(rows, columns, false, (r, c) => ({ at: place(r, c, more), color, dark, uv: [(c / columns) * 0.4 / tile, (r / rows) * 0.25 / tile], surface, bones: bones(r) }), !flip); }
  addTube(mesh, Array.from({ length: columns + 1 }, (_, c) => place(0, c, 0.001)), 0.0032, { color: edge, surface: SURFACES.thread, bones: bones(0) });
  if (trim) { trim.mesh.newPart(); trim.mesh.grid(3, columns, false, (r, c) => { const last = rows - 1, t = [1, 0.95, 0.9][r], i = t * last, a = place(Math.floor(i), c, 0.007), b = place(Math.min(last, Math.ceil(i)), c, 0.007), p = a.map((v, j) => lerp(v, b[j], i - Math.floor(i))); return { at: p, color: [1, 1, 1], uv: [(c / columns) * trim.times, trim.at(r / 2)], surface: [0.5, 0.15, 0], bones: bones(last * t) }; }, false); }
}

// Bands of cloth wound around a forearm or a shin, over what is worn there. points: that garment,
// standing straight. axis: [x, z] of the left limb. from, to: heights in metres.
export function addWraps(mesh, points, { axis, from, to, bands, bone, color, dark, thick = 0.005, tile, reach = 0.11 }) {
  const columns = 18, high = (to - from) / bands;
  for (const m of [1, -1]) for (let n = 0; n < bands; n++) {
    const y = lerp(from, to, (n + 0.5) / bands), slope = high * 0.42 * (n % 2 ? 1 : -1);
    let far = new Array(columns).fill(0);
    for (const p of points) { const x = p[0] - axis[0], z = p[2] * m - axis[1], d = Math.hypot(x, z); if (Math.abs(p[1] - y) > high * 0.75 || d > reach) continue; const c = Math.round((Math.atan2(z, x) / TURN) * columns + columns) % columns; far[c] = Math.max(far[c], d); }
    const some = far.filter((v) => v); if (!some.length) continue;
    const mean = some.reduce((a, b) => a + b) / some.length; far = far.map((v) => v || mean);
    for (let t = 0; t < 3; t++) far = far.map((v, i) => Math.max(v * 0.985, (far[(i + columns - 1) % columns] + 2 * v + far[(i + 1) % columns]) / 4));
    mesh.newPart();
    const shape = [[-0.62, -0.001], [-0.5, 1], [0, 1.25], [0.5, 1], [0.62, -0.001]];
    mesh.grid(shape.length, columns, true, (r, c) => { const a = (c / columns) * TURN, [h, out] = shape[r], d = far[c] + 0.002 + out * thick + 0.001 * n; return { at: [axis[0] + Math.cos(a) * d, y + h * high + slope * Math.sin(a), (axis[1] + Math.sin(a) * d) * m], color: r === 0 || r === 4 ? dark : color, uv: [(a * 0.05) / tile, (h * high) / tile], surface: SURFACES.cotton, bones: [[`${m > 0 ? "left" : "right"}${bone}`, 1]] }; }, m < 0);
  }
}

// A long cloak as a plain sheet of cloth. The game moves it with real cloth physics, so here it
// only gets its cut: rows from the shoulders to the hem, columns from the left arm round the back.
// The rest shape tells how long every thread is.
export function addCloak(mesh, { at, length, rows, columns, top, hem, open, color, lining, trim, tile }) {
  mesh.sheet = { rows, columns, joint: "torso" };
  const place = (r, c) => { const t = r / (rows - 1), u = c / (columns - 1), a = lerp(open, TURN - open, u), wide = lerp(top[1], hem[1], t ** 0.5), deep = lerp(top[0], hem[0], t ** 0.7), sag = 0.03 * Math.cos(a) * (1 - t); return [at[0] + Math.cos(a) * deep, at[1] - t * length + sag, Math.sin(a) * wide]; };
  mesh.newPart();
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
    const isTrim = r > rows - 2 || c < 1 || c > columns - 2;
    mesh.point(place(r, c), { color: isTrim ? trim : color, uv: [(c / (columns - 1)) * 1.6 / tile, ((r / (rows - 1)) * length) / tile], surface: SURFACES.wool, bones: [["torso", 1]] });
  }
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < columns - 1; c++) { const a = r * columns + c; mesh.quad(a, a + 1, a + columns + 1, a + columns); }
  mesh.lining = lining;
}
