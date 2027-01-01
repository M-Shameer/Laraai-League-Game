// The Pakistan Monument in Islamabad in the blue hour: four large petals and three small ones,
// lit from below, with the black star pyramid between them, on a polished plaza.
// The proportions follow photos; the carved pictures inside the petals are only hinted at.
import { Shape } from "../geometry.mjs";
import * as kit from "../kit.mjs";
import { cloud, hash, makeRandom, mix, noise, repeat, step } from "../noise.mjs";

const GROUND = -0.3, FAR = 92; // the middle of the monument, metres behind the fighters

// ---- How everything is painted ----
const CREAM = kit.hex("#d9b98c"), VINE = kit.hex("#7c3527"), EDGE = kit.hex("#a56f4e"), granite = kit.masonry("#5b4038", { size: [1.6, 0.8], vary: 0.14, gap: 0.03, joint: 0.8, stains: 0.15, depth: 0 });
const tiles = kit.masonry("#75706e", { size: [1.5, 1.5], bond: 0, vary: 0.1, gap: 0.014, joint: 0.55, stains: 0.14, other: "#8b6f64", part: 0.18, depth: 0 });
export const paints = {
  granite,
  // The inner side of a petal. u: from -1 at one edge to 1 at the other, v: metres from its foot.
  petal: (s) => {
    const a = Math.abs(s.u), v = s.v; kit.colour(s, CREAM, 0.93 + 0.12 * cloud(s.x * 0.6, s.y * 0.6, 3));
    if (a > 0.95) kit.colour(s, EDGE);
    else if (a > 0.66) { // the border with its vine: a stem that winds, and leaves along it
      const t = (a - 0.8) / 0.15, wind = Math.sin(v * 1.7) * 0.55; if (Math.abs(a - 0.68) < 0.02 || Math.abs(a - 0.93) < 0.02 || Math.abs(t - wind) < 0.13 || (Math.abs(t + wind * 0.7) < 0.42 && Math.abs(repeat(v, 1.85) - 0.92) < 0.32)) kit.colour(s, VINE);
      else kit.colour(s, CREAM, 0.82);
    } else if (v > 21) { if (Math.abs(repeat(s.u * 6 + v * 0.55, 1) - 0.5) < 0.11 || Math.abs(repeat(s.u * 6 - v * 0.55, 1) - 0.5) < 0.11) kit.colour(s, VINE); } // a net of lines near the tip
    else { // carved pictures: soft hills, walls and domes in relief
      const h = carving(s.u * 9, v), k = carving(s.u * 9 + 0.12, v + 0.16); kit.colour(s, CREAM, 0.9 + (h - k) * 1.7);
    }
  },
  edge: kit.plain("#a87452", { vary: 0.08 }), marble: kit.plain("#cfc3ae", { vary: 0.08 }), wall: kit.masonry("#bfa78a", { size: [1.2, 0.5], vary: 0.08, gap: 0.015 }),
  black: (s) => { kit.colour(s, [0.012, 0.013, 0.016]); s.mirror = 0.12; }, gold: kit.shining([1.5, 0.95, 0.3]),
  plaza: (s) => { tiles(s); const c = 1.5 / Math.max(1.5, s.far); s.mirror = Math.min(0.8, 0.12 + 0.8 * (1 - c) ** 4) * (0.86 + 0.14 * hash(Math.floor(s.u / 1.5), Math.floor(s.v / 1.5), 6)); const r = Math.hypot(s.x, s.z - FAR); if (Math.abs(repeat(r, 14) - 7) < 0.3) kit.colour(s, VINE, 0.8); },
  lawn: kit.lawn("#33422a", "#66774a"), hill: (s) => kit.colour(s, kit.hex("#2b3626"), 0.6 + 0.8 * noise(s.x * 0.1, s.y * 0.1, s.z * 0.1)),
  city: (s) => { kit.colour(s, [0.05, 0.05, 0.05]); const n = hash(Math.floor(s.u / 5), Math.floor(s.v / 4), 3); if (n > 0.72) s.glow = n > 0.9 ? [2.2, 1.9, 1.5] : [1.7, 0.95, 0.35]; },
  tree: kit.leafy("#26361b", "#66773f"), palmLeaf: kit.leafy("#2f4a28", "#84964f", { thin: 0.5 }), box: kit.leafy("#31452a", "#7c8f52", { thin: 0.4 }), bark: kit.bark("#5c4c3f"), inner: kit.plain("#1b2415"),
  bougainvillea: (s) => { const n = Math.floor(s.u + 0.5); kit.colour(s, kit.hex(hash(n, 9) < 0.7 ? "#c22a72" : "#e0559a"), 0.8 + 0.4 * hash(n, 2)); s.thin = 0.6; }, iron: kit.plain("#2f3235", { metal: 0.3 }), globe: kit.shining([5, 3.2, 1.5]),
  cream: kit.plain("#d8d0bf"), blue: kit.plain("#40607a"), dark: kit.plain("#35343a"), rose: kit.plain("#a04a64"), skin: kit.plain("#7d5236"), hair: kit.plain("#15110e"),
};
const P = paints;
function carving(u, v) { const land = 6 + 2.4 * Math.sin(u * 0.9 + 1) + 1.6 * cloud(u * 0.8, 3, 1), towers = Math.abs(repeat(u, 2.7) - 1.35) < 0.45 ? 3.4 : 0, h = v < land ? 0.35 + 0.65 * cloud(u * 1.1, v * 0.7, 5) : v < land + towers ? 0.8 : 0.15 + 0.2 * cloud(u * 0.7, v * 0.5, 8); return h * 0.5; }

export const camera = { height: 1.25, lookAt: 1.58, distance: 6.2 };
const PETALS = [[-78, 1], [-28, 1], [28, 1], [78, 1], [-52, 0.62], [0, 0.58], [52, 0.62]].map(([a, size]) => ({ a: (a * Math.PI) / 180, size }));
export const light = {
  hdr: "syferfontein_0d_clear_4k.hdr",
  sky: { turn: (-50 * Math.PI) / 180, strength: 0.85, roof: 8 },
  sun: { toSun: [0.3, 0.8, -0.4], light: [0, 0, 0], size: 0.1 },
  haze: { density: 0.0006, height: 90, most: 0.8, tint: [0.95, 0.95, 1.05] },
  lamps: [
    // Floodlights at the foot of every petal, and lights on the plaza.
    ...PETALS.flatMap(({ a, size }) => (size === 1 ? [-0.2, 0.2] : [0]).map((d) => ({ at: [Math.sin(a + d) * 25, 1.1, FAR + Math.cos(a + d) * 25], light: [270 * size, 158 * size, 62 * size], size: 0.8 }))),
    ...[-1, 1].flatMap((s) => [13, 34, 58].map((z) => ({ at: [s * 11.5, 3.6, z], light: [20, 12, 5.5], size: 0.3 }))),
    ...[-1, 1].flatMap((s) => [24, 38, 52, 66].map((z) => ({ at: [s * (41 - z * 0.06), 0.5, z], light: [60, 34, 13], size: 0.4 }))),
  ],
};

export const layers = [
  { name: "sky", sky: true, at: 900, up: 0.62, down: -0.02, density: 700, change: (c, a, b) => { const t = step(0, 0.42, b); c[0] *= mix(1, 0.32, t); c[1] *= mix(0.92, 0.46, t); c[2] *= mix(0.95, 0.85, t); } },
  { name: "ground", ground: GROUND, back: 12.2, near: -6, far: 420, reflects: FAR - 8 },
  { name: "far", density: 700, band: 0.4 },
  { name: "monument" },
  { name: "park", band: 0.1 },
  { name: "near", side: 1.3 },
];

// ---- The monument. All sizes in metres, from its middle. ----
const WIDE = 33, HIGH = 26.5;

// A petal stands on the ring, leans outwards and closes towards the middle.
function petal(out, { a, size }) {
  const up = [Math.sin(a), Math.cos(a)], side = [Math.cos(a), -Math.sin(a)], half = size === 1 ? 13.6 : 5.2, high = size === 1 ? HIGH : HIGH * size, tip = 0.87;
  const place = (t, u, thick) => { // t: 0 at the foot, 1 at the tip
    const e = t * 1.36, R = (size === 1 ? WIDE : WIDE + 1) * (1 - (1 - Math.cos(e)) * (size === 1 ? 1 : 0.5)) + thick * Math.cos(e * 0.8), y = (high / Math.sin(1.36)) * Math.sin(e) + thick * Math.sin(e * 0.8) * 0.9, w = half * (1 - t ** 1.5) * (1 + 0.1 * Math.sin(t * Math.PI)) * u, bend = (w * w) / (2 * 26);
    return [up[0] * (R - bend) + side[0] * w, y, up[1] * (R - bend) + side[1] * w];
  };
  const long = high * 1.12, inside = (t0, t1, u0, u1, n, m) => out.sheet(n, m, (r, c) => { const t = mix(t0, t1, r), u = mix(u0, u1, c); return [...place(t, u, 0), u, t * long * (size === 1 ? 1 : 1.5)]; }, P.petal);
  inside(0, tip, -1, 1, 34, 24); for (const s of [-1, 1]) inside(tip, 1, s, s * 0.6, 8, 3); inside(tip - 0.005, tip + 0.012, -1, 1, 1, 8);
  // The sky shows through the lattice of the tip.
  const lattice = (p, q, w) => kit.tube(out, [place(...p, 0.3), place(...q, 0.3)], w, P.edge, 5); lattice([tip, -0.7], [0.985, 0.4], 0.12); lattice([tip, 0.7], [0.985, -0.4], 0.12); lattice([tip, 0], [0.99, 0], 0.1); lattice([0.925, -0.7], [0.925, 0.7], 0.1);
  const T = 2.3 * size; out.sheet(34, 20, (r, c) => { const t = r * tip, u = c * 2 - 1; return [...place(t, u, T), u * half, t * long]; }, P.granite); for (const s of [-1, 1]) { out.sheet(8, 3, (r, c) => { const t = mix(tip, 1, r), u = mix(s, s * 0.6, c); return [...place(t, u, T), u * half, t * long]; }, P.granite); out.sheet(42, 1, (r, c) => [...place(r, s, c * T), c * T, r * long], P.granite); out.sheet(8, 1, (r, c) => [...place(mix(tip, 1, r), s * 0.6, c * T), c, r], P.edge); }
}

function monument() {
  const out = new Shape(); for (const p of PETALS) petal(out, p);
  // The low round wall with its gallery, open to the front.
  const from = -2.15, to = 2.15, turned = { from, to, turn: Math.PI, around: 90 }; out.lathe([0, 0, 0], [[27, 0], [27, 1.1], [31.5, 1.1]], P.marble, { ...turned, wide: 27 }); out.lathe([0, 1.1, 0], [[30.4, 0], [30.4, 1.5], [30.8, 1.5]], P.wall, { ...turned, wide: 30 });
  for (let i = 0; i <= 60; i++) { const a = Math.PI + mix(from, to, i / 60); out.box([Math.sin(a) * 27.1, 1.1, -Math.cos(a) * 27.1], [0.07, 0.95, 0.07], P.iron, { turn: a }); } out.lathe([0, 2, 0], [[27.05, 0], [27.17, 0], [27.17, 0.08], [27.05, 0.08], [27.05, 0]], P.iron, turned);
  // The star: a slim black pyramid with five arms and golden stars.
  const z = -9, H = 8.6, corner = (i) => { const a = (i / 10) * kit.TURN, r = i % 2 ? 1.35 : 2.7; return [Math.sin(a) * r, 0.7, z - Math.cos(a) * r]; }; out.lathe([0, 0, z], [[5.2, 0], [5.2, 0.35], [4.4, 0.35], [4.4, 0.7], [0, 0.7]], P.marble, { around: 50 });
  for (let i = 0; i < 10; i++) { const ids = [out.point(...corner(i)), out.point(...corner(i + 1)), out.point(0, H, z)]; out.triangle(ids[0], ids[1], ids[2], P.black); }
  const random = makeRandom(4); for (let i = 0; i < 26; i++) { const arm = Math.floor(random() * 10), t = 0.08 + random() * 0.7, k = 0.2 + random() * 0.6, a = corner(arm), b = corner(arm + 1), p = [0, 1, 2].map((m) => mix(mix(a[m], b[m], k), m === 1 ? H : m === 2 ? z : 0, t)); const c = [p[0] * 1.03, p[1], z + (p[2] - z) * 1.05]; const r = 0.2 * (1 - t * 0.5); for (let n = 0; n < 5; n++) { const q = (n / 5) * kit.TURN, w = 0.32, dot = (f, l) => out.point(c[0] + Math.sin(f) * l, c[1] + Math.cos(f) * l, c[2]); const ids = [dot(q, r), dot(q + 0.63, r * w), dot(q + Math.PI, 0.02), dot(q - 0.63, r * w)]; out.triangle(ids[0], ids[1], ids[2], P.gold); out.triangle(ids[0], ids[2], ids[3], P.gold); } }
  return out;
}

// One arch of the walk that surrounds the plaza.
function walkArch() {
  const out = new Shape(), W = 6.2, line = kit.arch(2.45, 3.2, 5.9); kit.archWall(out, [0, 0, 0], { wide: W, high: 6.6, outline: line, deep: 1.1, paint: P.wall, inside: P.marble, back: null });
  out.quad([W / 2, 0, 1.1], [W / 2, 6.6, 1.1], [W / 2, 6.6, 0], [W / 2, 0, 0], P.wall); out.quad([-W / 2, 6.6, 0], [W / 2, 6.6, 0], [W / 2, 6.6, 1.1], [-W / 2, 6.6, 1.1], P.marble); for (const s of [-1, 1]) out.box([s * W / 2, 0, 0.5], [1.5, 1.2, 1.6], P.granite); return out;
}

// ---- The whole place ----
export function build() {
  const things = [], put = (shape, layer, x, z, more = {}) => things.push({ shape, layer, at: [x, GROUND, z], ...more }), random = makeRandom(33), between = (a, b) => a + (b - a) * random();
  const ground = new Shape(), flat = (x0, z0, x1, z1, paint) => ground.quad([x0, GROUND, z0], [x1, GROUND, z0], [x1, GROUND, z1], [x0, GROUND, z1], paint, [x0, z0]);
  flat(-45, -30, 45, 700, P.plaza); for (const s of [-1, 1]) flat(s < 0 ? -700 : 45, -30, s < 0 ? -45 : 700, 700, P.lawn); things.push({ shape: ground, layer: "ground" });
  const stage = new Shape(); stage.box([0, GROUND, 0], [18.7, 0.3, 7.7], P.wall); things.push({ shape: stage, layer: "stage" });
  put(monument(), "monument", 0, FAR, { card: FAR - 4 });

  // The hills and the lights of the city below.
  const hills = new Shape(), high = (x, z) => step(560, 900, z) * (55 + 110 * (1 - Math.abs(cloud(x * 0.0026 + 5, z * 0.003, 4) * 2 - 1)) + 26 * cloud(x * 0.013, z * 0.013, 2)); hills.sheet(20, 200, (r, c) => { const z = 560 + 500 * r, x = (c * 2 - 1) * 1.35 * z; return [x, high(x, z) - 3, z, x, z]; }, P.hill); put(hills, "far", 0, 0, { card: 760 });
  for (let i = 0; i < 130; i++) { const z = between(330, 520), x = between(-560, 560), h = new Shape(); h.box([0, 0, 0], [between(8, 20), between(5, 13) + (random() < 0.12 ? 9 : 0), 10], P.city); put(h, "far", x, z, { card: 430 }); }

  const arch = walkArch(); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const z = 20 + i * 7.2, x = s * (44.5 - i * 0.35 - (i > 5 ? (i - 5) * 0.7 : 0)); put(arch, "park", x, z, { turn: s * 1.5, card: z }); }
  const trees = [1, 2].map((seed) => kit.broadTree({ seed, height: 10, wide: 10, leaves: 17000, size: 0.3, leafPaint: P.tree, barkPaint: P.bark })); for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const z = between(30, 190), x = s * between(56 + z * 0.12, 74 + z * 0.75); put(trees[i % 2], "park", x, z, { turn: between(0, 6), scale: between(0.85, 1.4), seed: i }); }
  const palms = [1, 2].map((seed) => kit.palm({ seed, height: 7.5, leafPaint: P.palmLeaf, barkPaint: P.bark })); for (const [x, z, k] of [[-21, 21, 0], [22, 23, 1], [-27, 36, 1], [28, 39, 0], [-33, 56, 0], [34, 58, 1]]) put(palms[k], z < 25 ? "near" : "park", x, z, { turn: x, scale: 1 + (x % 5) * 0.02 });

  const lamp = kit.parkLamp({ high: 3.6, iron: P.iron, light: P.globe }); for (const s of [-1, 1]) for (const z of [13, 34, 58]) put(lamp, z < 20 ? "near" : "park", s * 11.5, z);
  // Bougainvillea spills over low round beds beside the platform.
  const bush = [6, 7].map((seed) => { const b = new Shape(), r = makeRandom(seed); b.lathe([0, 0, 0], [[1.7, 0], [1.78, 0.38], [1.55, 0.42], [1.5, 0.36], [0, 0.36]], P.wall, { around: 40, wide: 1.7 }); for (let i = 0; i < 9; i++) { const a = r() * 6.3, d = r() * 1.05, h = 0.6 + r() * 0.45; kit.leafCloud(b, [Math.sin(a) * d, h, Math.cos(a) * d], [0.62, 0.42, 0.62], 900, 0.1, P.box, r); kit.leafCloud(b, [Math.sin(a) * d, h + 0.07, Math.cos(a) * d - 0.06], [0.64, 0.42, 0.66], 1100, 0.085, P.bougainvillea, r); } return b; });
  for (const s of [-1, 1]) { put(bush[0], "near", s * 9.4, 10.2, { turn: s }); put(bush[1], "near", s * 14.8, 11, { turn: 2 * s }); put(bush[0], "near", s * 20.4, 11.6, { turn: 4 * s }); put(bush[1], "park", s * 14.5, 30, { turn: 5 }); }
  const people = [[P.cream, P.cream], [P.blue, P.cream], [P.dark, P.dark], [P.rose, P.cream]].map(([kameez, shalwar], i) => kit.person({ kameez, shalwar, skin: P.skin, hair: i === 3 ? P.rose : P.hair, tall: 1.6 + i * 0.04 }));
  for (const [x, z] of [[-9, 71], [-8.2, 71.5], [10, 68], [15, 74], [15.8, 73.6], [-16, 63], [3.4, 75], [-3, 77], [21, 61]]) put(people[Math.floor(random() * 4)], "park", x, z, { turn: between(0, 6) });
  return things;
}
