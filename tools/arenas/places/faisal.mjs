// The Faisal Mosque in Islamabad at dusk: the white tent-shaped hall between four slim
// minarets, the polished plaza in front and the Margalla Hills behind.
// The proportions follow photos and the known sizes; everything around it is simplified.
import { Shape, curve } from "../geometry.mjs";
import * as kit from "../kit.mjs";
import { cloud, hash, makeRandom, mix, noise, repeat, step } from "../noise.mjs";

const GROUND = -0.3, FAR = 296; // the middle of the hall, metres behind the fighters

// ---- How everything is painted ----
const white = kit.plain("#d9d6d0", { vary: 0.05, size: 6, streaks: 0.1 }), slabs = kit.masonry("#a9a7a5", { size: [1.2, 1.2], bond: 0, vary: 0.07, gap: 0.012, joint: 0.6, stains: 0.12, other: "#9a9a9c", part: 0.3, depth: 0 });
const [FOREST, SLOPE, ROCK] = ["#2c3b22", "#55603a", "#7d7466"].map(kit.hex);
export const paints = {
  white,
  roof: (s) => { white(s); if (repeat(s.u, 2.6) < 0.1 || repeat(s.v, 2.6) < 0.1) { s.r *= 0.82; s.g *= 0.82; s.b *= 0.84; } },
  // Four piers with narrow openings between them.
  minaret: (s) => { white(s); const u = Math.abs(s.u); if (u < 0.75 && s.v < 57 && repeat(s.v, 3.4) > 0.5) { const k = u < 0.4 ? 0.3 : 0.55; s.r *= k; s.g *= k; s.b *= k; if (u < 0.4) s.glow = [0.5, 0.3, 0.1]; } },
  glass: (s) => { kit.colour(s, [0.05, 0.05, 0.06]); const k = 0.35 + 0.65 * step(26, 2, s.y) , p = repeat(s.u, 1.5) < 0.12 || repeat(s.v, 3) < 0.14 ? 0.35 : 0.85 + 0.3 * hash(Math.floor(s.u / 1.5), Math.floor(s.v / 3)); s.glow = [2.5 * k * p, 1.42 * k * p, 0.52 * k * p]; },
  dark: kit.plain("#2c2f36"), gold: kit.plain("#a9792f", { metal: 0.8 }),
  window: (s) => { const lit = repeat(s.u, 4) > 0.5; kit.colour(s, [0.1, 0.1, 0.1]); if (lit) s.glow = [1.9, 1.15, 0.5]; },
  // The plaza is polished: the flatter one looks at it, the more it mirrors.
  plaza: (s) => { slabs(s); const c = 1.5 / Math.max(1.5, s.far); s.mirror = Math.min(0.72, 0.1 + 0.78 * (1 - c) ** 5) * (0.88 + 0.12 * hash(Math.floor(s.u / 1.2), Math.floor(s.v / 1.2), 6)); if (repeat(s.x + 6, 12) < 0.35 || repeat(s.z, 12) < 0.35) kit.colour(s, [0.6, 0.59, 0.57], 0.9); },
  lawn: kit.lawn("#38482a", "#6f7f48", { stripes: 6 }), curb: kit.plain("#c9c5bd", { vary: 0.08 }),
  hill: (s) => { const t = cloud(s.x * 0.012, s.z * 0.012, 3), k = 0.6 + 0.8 * noise(s.x * 0.16, s.y * 0.16, s.z * 0.16), rock = step(0.56, 0.7, cloud(s.x * 0.007 + 9, s.y * 0.02, s.z * 0.007)) * step(90, 190, s.y); for (const [n, i] of [["r", 0], ["g", 1], ["b", 2]]) s[n] = mix(mix(FOREST[i], SLOPE[i], t), ROCK[i], rock * 0.8) * k; },
  tree: kit.leafy("#2d3f1f", "#74864a"), autumn: kit.leafy("#6b4519", "#c08434"), box: kit.leafy("#31452a", "#7c8f52", { thin: 0.4 }), bark: kit.bark("#5c4c3f"), inner: kit.plain("#1b2415"),
  iron: kit.plain("#3b3d40", { metal: 0.4 }), globe: kit.shining([4.2, 2.9, 1.6]), petals: (s) => { const n = Math.floor(s.u + 0.5); kit.colour(s, kit.hex(hash(n, 9) < 0.5 ? "#e8e2dc" : hash(n, 9) < 0.8 ? "#c94a6e" : "#7a4aa0"), 0.9); s.thin = 0.5; },
};
const P = paints;

export const camera = { height: 1.25, lookAt: 1.58, distance: 6.2 };
export const light = {
  hdr: "qwantani_dusk_2_4k.hdr",
  sky: { turn: 0, strength: 0.6, roof: 8 },
  sun: { toSun: [-0.75, 0.22, -0.55], light: [1.3, 0.75, 0.62], size: 0.12 },
  haze: { density: 0.00034, height: 200, most: 0.75, tint: [1, 0.96, 1.02] },
  // Warm lights at the foot of the hall and of the minarets.
  lamps: [
    ...[-34, -17, 0, 17, 34].map((x) => ({ at: [x, 5, FAR - 58], light: [420, 250, 100], size: 1 })),
    ...[[-49, -49], [49, -49], [-49, 49], [49, 49]].flatMap(([x, z]) => [-1, 1].map((s) => ({ at: [x + s * 7, 6, FAR + z - 9], light: [900, 600, 300], size: 1 }))),
    ...[-1, 1].flatMap((s) => [16, 44, 76, 112].map((z) => ({ at: [s * 13, 4.2, z], light: [15, 9.5, 5], size: 0.3 }))),
  ],
};

export const layers = [
  { name: "sky", sky: true, at: 900, up: 0.62, down: -0.02, density: 700, change: (c, a, b) => { const t = step(0.02, 0.5, b); c[0] *= mix(1.12, 0.5, t); c[1] *= mix(0.86, 0.56, t); c[2] *= mix(0.8, 0.86, t); } }, // pink low down, blue above
  { name: "ground", ground: GROUND, back: 12.2, near: -6, far: 420, reflects: FAR },
  { name: "hills", density: 700 },
  { name: "mosque", band: 0.5 },
  { name: "park", band: 0.1 },
  { name: "near", side: 1.3 },
];

// ---- The mosque. All sizes in metres, from the middle of the hall. ----
const CORNER = 44, GABLE = [40.5, 27], PEAK = 38, FLOOR = 4;

function hall() {
  const out = new Shape(), turned = (k, [x, y, z]) => { for (let i = 0; i < k; i++) [x, z] = [-z, x]; return [x, y + FLOOR, z]; };
  const top = [0, PEAK, 0], sum = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  for (let k = 0; k < 4; k++) {
    const T = (p) => turned(k, p), left = [-CORNER, 0, -CORNER], right = [CORNER, 0, -CORNER], front = [0, GABLE[1], -GABLE[0]];
    // Two sheets of the roof meet over every gable. They bend in a little, like cloth.
    for (const [corner, s] of [[left, -1], [right, 1]]) {
      const surface = (r, c) => { const a = sum(corner, front, c), p = sum(a, top, r), dip = Math.sin(r * Math.PI) * Math.sin((1 - c) * Math.PI * 0.5) * 2.2; return [...T([p[0], p[1] - dip, p[2]]), c * 48, r * 48]; };
      out.sheet(14, 10, surface, P.roof); out.sheet(14, 1, (r, c) => { const p = surface(r, 0); return [p[0], p[1] - c * 1.4, p[2], r, c]; }, P.dark);
      beam(out, T(corner), T(front), 1.5, 2.1, P.white); beam(out, T(sum(front, corner, 0.02)), T([0, PEAK + 0.4, 0]), 1.1, 1.3, P.white);
      beam(out, T(sum(corner, front, 0.04)), T([s * 1.5, PEAK, -1.5]), 0.9, 1.2, P.white);
    }
    // The gable: upright fins in front of lit glass.
    const line = (x) => GABLE[1] * (1 - Math.abs(x) / CORNER), deep = (y) => -CORNER + ((CORNER - GABLE[0]) * y) / GABLE[1];
    const g = [T([-CORNER + 3, 0, -CORNER + 3.4]), T([CORNER - 3, 0, -CORNER + 3.4]), T([0, GABLE[1] - 1.6, -GABLE[0] + 3.4])], ids = [out.point(...g[0], 0, 0), out.point(...g[1], 82, 0), out.point(...g[2], 41, 26)]; out.triangle(ids[0], ids[1], ids[2], P.glass);
    for (let i = -11; i <= 11; i++) { const x = i * 3.4, h = line(x) - 1.1; if (h < 1) continue; for (const d of [-0.38, 0.38]) { const a = T([x + d, 0, deep(0) + 0.3]), b = T([x + d, h, deep(h) + 0.3]), c = T([x + d * 0.4, h, deep(h) + 3]), e = T([x + d * 0.4, 0, deep(0) + 3]); out.quad(a, e, c, b, P.white); } const a = T([x - 0.38, 0, deep(0) + 0.3]), b = T([x + 0.38, 0, deep(0) + 0.3]), c = T([x + 0.38, h, deep(h) + 0.3]), e = T([x - 0.38, h, deep(h) + 0.3]); out.quad(a, b, c, e, P.white); }
  }
  // Four fins hold the golden crescent.
  for (let k = 0; k < 4; k++) { const T = (p) => turned(k, p); for (const s of [-1, 1]) { const q = [[s * 0.5, PEAK - 3, -4.6], [s * 0.5, PEAK - 1, -1], [s * 0.4, PEAK + 5.6, -1.4], [s * 0.4, PEAK + 5.9, -2.5]].map(T); out.quad(...q, P.white); } const q = [[-0.5, PEAK - 3, -4.6], [0.5, PEAK - 3, -4.6], [0.4, PEAK + 5.9, -2.5], [-0.4, PEAK + 5.9, -2.5]].map(T); out.quad(...q, P.white); }
  out.lathe([0, FLOOR + PEAK, 0], [[0.35, 0], [0.3, 6], [0.8, 6.8], [0.3, 7.6], [0.55, 8.2], [0.15, 8.8], [0.12, 10.5]], P.gold, { around: 12 });
  crescent(out, [0, FLOOR + PEAK + 12.4, 0], 2);
  return out;
}
function crescent(out, [x, y, z], r) { const n = 28; for (const d of [-0.2, 0.2]) out.sheet(n, 1, (i, c) => { const a = -Math.PI / 2 + (i - 0.5) * 5, w = Math.sin(i * Math.PI) * r * 0.42, R = r - (c ? w : 0); return [x + Math.cos(a) * R, y + Math.sin(a) * R, z + d, i, c]; }, P.gold); }
function beam(out, a, b, wide, high, paint) {
  const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), w = d.map((v) => v / l), h = Math.hypot(w[0], w[2]) || 1, side = [-w[2] / h, 0, w[0] / h].map((v) => (v * wide) / 2), up = [0, high / 2, 0], p = (q, s, u) => q.map((v, i) => v + side[i] * s + up[i] * u);
  for (const [s, u, t, v] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) out.quad(p(a, s, u), p(b, s, u), p(b, t, v), p(a, t, v), paint);
}

function minaret() {
  const out = new Shape(); out.lathe([0, 0, 0], [[3.1, 0], [2.95, 2], [2.35, 58], [2.9, 59], [2.9, 62.4], [2.2, 62.6]], P.minaret, { sides: 4 });
  out.lathe([0, 60, 0], [[2.94, 0], [2.94, 1.5]], P.dark, { sides: 4 });
  out.lathe([0, 62.6, 0], curve([[2.2, 0], [1.75, 7], [1.1, 15], [0.3, 22.5], [0.05, 24]], 4), P.white, { sides: 4 }); out.lathe([0, 86.2, 0], [[0.1, 0], [0.42, 0.5], [0.1, 1], [0.06, 2.6], [0, 2.7]], P.gold, { around: 8 });
  return out;
}

// The raised terrace with its covered walks and the wide stairs.
function terrace() {
  const out = new Shape(), z = -66; out.box([0, 0, 0], [190, FLOOR, 130], P.white, { top: P.curb });
  for (const s of [-1, 1]) {
    out.box([s * 62, 1.2, z + 0.9], [66, 2, 0.1], P.window); out.box([s * 62, FLOOR - 0.5, z - 1.6], [70, 0.9, 7], P.white); for (let i = 0; i < 15; i++) out.box([s * (30 + i * 4.6), 0, z - 4.4], [0.6, FLOOR - 0.5, 0.8], P.white);
    out.box([s * 62, FLOOR + 0.4, z + 6], [66, 1, 0.3], P.white); out.box([s * 80, FLOOR, z + 20], [26, 4.2, 12], P.white); out.box([s * 80, FLOOR + 1.2, z + 13.9], [24, 1.9, 0.1], P.window); out.box([s * 80, FLOOR + 4.2, z + 18], [32, 0.7, 20], P.white);
  }
  for (let i = 0; i < 14; i++) out.box([0, 0, z - 9 + i * 0.7], [50, (FLOOR * (i + 1)) / 14, 0.75], P.curb);
  return out;
}

function hills() {
  const out = new Shape(), COLS = 260, ROWS = 46;
  const high = (x, z) => { const side = step(120, 900, Math.abs(x + 40)), far = step(620, 1250, z), ridge = 1 - Math.abs(cloud(x * 0.0024 + 3, z * 0.003, 2) * 2 - 1), rough = cloud(x * 0.011, z * 0.011, 7); return far * (70 + 150 * side + 170 * ridge * (0.5 + 0.5 * side) + 46 * (rough - 0.5)); };
  out.sheet(ROWS, COLS, (r, c) => { const z = 600 + 800 * r, x = (c * 2 - 1) * 1.35 * z; return [x, high(x, z) - 4, z, x, z]; }, P.hill); return out;
}

// ---- The whole place ----
export function build() {
  const things = [], put = (shape, layer, x, z, more = {}) => things.push({ shape, layer, at: [x, GROUND, z], ...more }), random = makeRandom(21), between = (a, b) => a + (b - a) * random();
  const ground = new Shape(), flat = (x0, z0, x1, z1, paint) => ground.quad([x0, GROUND, z0], [x1, GROUND, z0], [x1, GROUND, z1], [x0, GROUND, z1], paint, [x0, z0]);
  flat(-70, -30, 70, 700, P.plaza); for (const s of [-1, 1]) flat(s < 0 ? -700 : 70, -30, s < 0 ? -70 : 700, 700, P.lawn); things.push({ shape: ground, layer: "ground" });
  const stage = new Shape(); stage.box([0, GROUND, 0], [18.7, 0.3, 7.7], P.curb); things.push({ shape: stage, layer: "stage" });

  put(hills(), "hills", 0, 0, { card: 850 });
  put(hall(), "mosque", 0, FAR, { card: FAR }); put(terrace(), "mosque", 0, FAR, { card: FAR }); const tall = minaret(); for (const [x, z] of [[-49, -49], [49, -49], [-49, 49], [49, 49]]) put(tall, "mosque", x, FAR + z, { card: FAR });

  // Trees along the plaza and behind the mosque.
  const green = [1, 2].map((seed) => kit.broadTree({ seed, height: 9.5, wide: 9, leaves: 17000, size: 0.28, leafPaint: P.tree, barkPaint: P.bark })), warm = [5, 6].map((seed) => kit.broadTree({ seed, height: 8.5, wide: 8, leaves: 15000, size: 0.28, leafPaint: P.autumn, barkPaint: P.bark }));
  for (const s of [-1, 1]) { for (const [x, z, k] of [[24, 27, 0], [34, 33, 2], [29, 44, 1], [42, 56, 0], [36, 70, 3], [52, 84, 1], [46, 100, 2]]) put(k > 1 ? warm[k - 2] : green[k], "park", s * (x + (s > 0 ? 2 : 0)), z + (s > 0 ? 3 : 0), { turn: between(0, 6), scale: between(0.85, 1.15), seed: z }); for (let i = 0; i < 26; i++) { const z = between(110, 330); put(random() < 0.25 ? warm[i % 2] : green[i % 2], "park", s * between(66 + z * 0.12, 90 + z * 0.75), z, { turn: between(0, 6), scale: between(0.9, 1.5), seed: i }); } }

  // Lamps and long planters lead the eye to the mosque.
  const lamp = kit.parkLamp({ high: 4.2, iron: P.iron, light: P.globe }); for (const s of [-1, 1]) for (const z of [16, 44, 76, 112]) put(lamp, z < 40 ? "near" : "park", s * 13, z);
  const box = new Shape(); box.box([0, 0, 0], [6, 0.5, 1.5], P.curb); box.box([0, 0.5, 0], [5.7, 0.02, 1.2], P.inner);
  const hedges = [1, 2].map((seed) => kit.hedge({ seed, high: 0.5, deep: 0.7, leafPaint: P.box, inside: P.inner })), beds = [3, 4].map((seed) => kit.flowers({ seed, high: 0.34, deep: 0.5, count: 1700, leafPaint: P.box, flowerPaint: P.petals }));
  const planter = new Shape().add(box); [-1, 0, 1].forEach((i) => { planter.add(hedges[(i + 2) % 2], { at: [i * 1.9, 0.5, 0.28], scale: [0.95, 1, 1] }); planter.add(beds[(i + 2) % 2], { at: [i * 1.9, 0.5, -0.36], scale: [0.95, 1, 1] }); });
  const ball = new Shape(), r = makeRandom(8); kit.leafCloud(ball, [0, 0.75, 0], [0.62, 0.62, 0.62], 6500, 0.085, P.box, r); ball.lathe([0, 0.75, 0], [[0, -0.5], [0.5, 0], [0, 0.5]], P.inner, { around: 10 }); ball.box([0, 0, 0], [0.12, 0.4, 0.12], P.inner);
  for (const s of [-1, 1]) { for (const x of [9.2, 16.4, 23.6]) put(planter, "near", s * x, 9.6); for (const x of [12.8, 20]) put(ball, "near", s * x, 9.7); for (const z of [22, 34, 58, 92]) put(planter, z < 30 ? "near" : "park", s * 17, z, { turn: Math.PI / 2, card: z }); }
  return things;
}
