// The Badshahi Mosque in Lahore on a clear day: the prayer hall of red sandstone with its three
// marble domes, seen across the great courtyard.
// The proportions follow photos and the known sizes; carvings and inlay are simplified.
import { Shape, curve } from "../geometry.mjs";
import * as kit from "../kit.mjs";
import { hash, makeRandom, repeat } from "../noise.mjs";

const GROUND = -0.3, HALL = 118, SIDE = 80; // metres behind the fighters, and to each side

// ---- How everything is painted ----
const RED = "#a05643", ROSE = "#b98170", PALE = kit.hex("#e3c3ab");
const stone = kit.masonry(RED, { size: [1.3, 0.55], vary: 0.13, gap: 0.02, joint: 0.75, stains: 0.2, streaks: 0.18, other: "#ad6551", part: 0.4 });
// Lines of pale stone on the red wall: a frame [left, right, bottom, top] around the place u, v.
const frame = (u, v, [l, r, b, t], w = 0.13) => u > l - w && u < r + w && v > b - w && v < t + w && !(u > l && u < r && v > b && v < t);
export const paints = {
  stone,
  // The front of the hall: framed panels above the arches, narrow ones between them.
  front: (s) => { stone(s); const u = repeat(s.u + 60, 3), v = s.v; if (v > 13.2 && v < 13.4 || v > 9 && v < 9.15 || v > 11.1 && v < 11.2 || frame(u, v, [0.35, 2.65, 9.6, 10.7]) || frame(u, v, [0.35, 2.65, 11.6, 12.8]) || (hash(Math.floor(u / 0.3), Math.floor(v / 0.3), 2) > 0.72 && (v > 9.8 && v < 10.5 || v > 11.8 && v < 12.6) && u > 0.55 && u < 2.45)) kit.colour(s, PALE, 0.9); },
  // The portal: rows of panels up both sides and a wide band of flowers around the arch.
  portal: (s) => { stone(s); const u = Math.abs(s.u), v = s.v, side = u > 6.9, w = repeat(v, 3.1); if (side ? frame(u, w, [7.25, 8.6, 0.5, 2.7]) || (u > 7.5 && u < 8.35 && w > 0.8 && w < 2.4 && hash(Math.floor(u / 0.26), Math.floor(v / 0.26)) > 0.6) : v > 19.6 ? frame(repeat(u, 2.3), v, [0.25, 2.05, 20, 21]) : hash(Math.floor(u / 0.3), Math.floor(v / 0.3), 1) > 0.78) kit.colour(s, PALE, 0.85); if (Math.abs(u - 6.85) < 0.1 || Math.abs(v - 19.5) < 0.1) kit.colour(s, PALE); },
  bright: (s) => { stone(s); kit.colour(s, kit.hex(ROSE), 0.9 + 0.2 * hash(Math.floor(s.u * 2), Math.floor(s.v * 2))); },
  edge: kit.plain("#dcb7a0", { vary: 0.08 }),
  inside: kit.plain("#6d4636", { vary: 0.2 }), deep: kit.plain("#241712", { vary: 0.2 }),
  marble: kit.masonry("#cfc4ae", { size: [1.7, 1.05], vary: 0.07, gap: 0.03, joint: 0.86, stains: 0.16, streaks: 0.14, depth: 0 }),
  white: kit.plain("#d3cbb9", { vary: 0.08, streaks: 0.1 }), gold: kit.plain("#7a5a2c", { metal: 0.6 }),
  court: (s) => { courtyard(s); const z = repeat(s.z, 6.2), x = repeat(s.x + 3.1, 12.4); if (z < 0.22 || x < 0.22) kit.colour(s, PALE, 0.62 + 0.1 * hash(Math.floor(s.x * 2), Math.floor(s.z * 2))); },
  jali: kit.plain("#b8654c", { vary: 0.12, size: 0.6 }), water: kit.water("#31525c"),
  tree: kit.leafy("#34481f", "#7f8f45"), bark: kit.bark(), dark: kit.plain("#1a2114"),
  pigeon: kit.plain("#7d8590", { vary: 0.3, size: 0.1 }), neck: kit.plain("#3a4448"),
  skin: kit.plain("#8a5a3c"), hair: kit.plain("#17120f"), cream: kit.plain("#e6dfcd"), sky: kit.plain("#7fa3b8"), green: kit.plain("#3f6b52"), grey: kit.plain("#70695f"), rose: kit.plain("#b5506a"),
};
const P = paints, courtyard = kit.masonry("#b5725a", { size: [0.62, 0.31], vary: 0.12, gap: 0.008, stains: 0.24, other: "#a8604a", part: 0.4 });

export const camera = { height: 1.25, lookAt: 1.58, distance: 6.2 };
export const light = {
  hdr: "table_mountain_2_4k.hdr",
  sky: { turn: (-65 * Math.PI) / 180, strength: 1.55, roof: 10 },
  sun: { toSun: [0.62, 0.72, -0.6], light: [9.6, 8.3, 6.5], size: 0.012 },
  haze: { density: 0.00055, height: 60, most: 0.85, tint: [1.05, 0.98, 0.92] },
};

export const layers = [
  { name: "sky", sky: true, at: 900, up: 0.62, down: -0.02, density: 700 },
  { name: "ground", ground: GROUND, back: 12.2, near: -6, far: 420 },
  { name: "city", density: 800, band: 0.3 },
  { name: "minarets" },
  { name: "sides", side: 1.2, boxes: [-1, 1].map((s) => [s * (SIDE + 2.5), 92, 5, 82, 8.6]) },
  { name: "hall" },
  { name: "court", band: 0.12 },
  { name: "fence", side: 1.3 },
];

// ---- The buildings. All sizes in metres; the front of the hall is at z = 0. ----
function hall() {
  const out = new Shape(), base = 0.9; out.box([0, 0, 0.5], [90, base, 6], P.stone, { top: P.bright }); out.box([0, 0, -1.8], [26, 0.45, 4], P.bright);
  const at = (x) => [x, base, 0], small = kit.arch(2.15, 3.7, 6.9, { cusps: 9, bite: 0.09 });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = s * (12 + i * 6); kit.archWall(out, at(x), { wide: 6, high: 13.4, outline: small, deep: 3.2, paint: P.front, inside: P.inside, back: null });
    rim(out, [x, base, -0.08], small, 0.32, P.edge); box2(out, x - 2.6, x + 2.6, base + 0.2, base + 7.7, 0.16, P.edge);
    // Inside: a second, darker row of arches.
    kit.archWall(out, [x, base, 3.2], { wide: 6, high: 13.4, outline: kit.arch(1.5, 3, 5.4, { cusps: 7 }), deep: 3, paint: P.inside, inside: P.deep, back: P.deep });
  }
  for (const s of [-1, 1]) { kit.battlements(out, [s * 24.2, base + 13.4, -0.3], 30.5, { wide: 1.05, high: 1.35, paint: P.bright }); out.box([s * 24, base + 13.1, 0], [30, 0.35, 1], P.edge); }
  // The portal in the middle, with a deep arch and slim turrets at its corners.
  const big = kit.arch(5.6, 9.4, 17.2, { cusps: 15, bite: 0.05, pieces: 90 }), z = -2.6;
  kit.archWall(out, [0, base, z], { wide: 18, high: 21.4, outline: big, deep: 5.5, paint: P.portal, inside: P.bright, back: null }); rim(out, [0, base, z - 0.1], big, 0.4, P.edge);
  kit.archWall(out, [0, base, z + 5.5], { wide: 12, high: 19, outline: kit.arch(2.6, 5.2, 8.6, { cusps: 9 }), deep: 6, paint: P.portal, inside: P.deep, back: P.deep });
  for (const s of [-1, 1]) out.quad([s * 9, base, z], [s * 9, base, z + 12], [s * 9, base + 21.4, z + 12], [s * 9, base + 21.4, z], P.stone);
  out.box([0, base + 21.2, z + 6], [18.4, 0.4, 12.4], P.edge); kit.battlements(out, [0, base + 21.6, z - 0.1], 16.4, { wide: 1.05, high: 1.4, paint: P.bright });
  for (const s of [-1, 1]) { out.lathe([s * 9, base, z + 0.2], [[1, 0], [0.95, 22], [1.25, 22.4], [1.25, 23]], P.bright, { sides: 8 }); kit.chhatri(out, [s * 9, base + 23, z + 0.2], 1.05, T); }
  // The body of the hall and its corner towers.
  out.quad([-42, base + 13.4, 0], [42, base + 13.4, 0], [42, base + 13.4, 27], [-42, base + 13.4, 27], P.stone);
  for (const s of [-1, 1]) { out.quad([s * 42, 0, 0], [s * 42, 0, 27], [s * 42, base + 13.4, 27], [s * 42, base + 13.4, 0], P.stone); for (const d of [0, 27]) tower(out, [s * 41.5, 0, d], 2.5, 19.5); }
  // The domes on their drums.
  for (const [x, r, foot, top] of [[0, 11, 19, 38.5], [-25.5, 8.1, 14.3, 27.6], [25.5, 8.1, 14.3, 27.6]]) dome(out, [x, 0, x ? 13.5 : 12.5], r, foot, top);
  return out;
}
const T = { stone: paints.bright, dome: paints.white, metal: paints.gold };

// A flat line along an arch, just in front of the wall.
function rim(out, [x, y, z], outline, w, paint) { const n = outline.length - 1; out.sheet(n, 1, (r, c) => { const [a, b] = outline[Math.round(r * n)], k = c ? 1 + w / 2.6 : 1; return [x + a * (c ? 1 + w / Math.abs(outline[0][0]) : 1), y + (b > 0 ? b * (1 + (k - 1) * 0.35) : 0), z, r, c]; }, paint); }
function box2(out, l, r, b, t, w, paint) { for (const x of [l, r]) out.box([x, b, -0.06], [w, t - b, 0.16], paint); out.box([(l + r) / 2, t, -0.06], [r - l + w, w, 0.16], paint); }

function dome(out, [x, y, z], r, foot, top) {
  const h = top - foot - 2.4, line = curve([[0.86, 0], [0.97, 0.13], [1, 0.32], [0.95, 0.52], [0.8, 0.71], [0.55, 0.87], [0.3, 0.965], [0.16, 1.02]], 6).map(([a, b]) => [a * r, b * h]);
  out.lathe([x, y + foot - 3, z], [[r * 0.9, 0], [r * 0.9, 4.9], [r * 0.95, 5], [r * 0.95, 5.4], [r * 0.87, 5.4]], P.white, { around: 72, wide: r });
  out.lathe([x, y + foot + 2.4, z], line, P.marble, { around: 72, wide: r });
  // The lotus on top, and the spike.
  out.lathe([x, y + foot + 2.4 + h * 0.9, z], [[r * 0.5, -0.1], [r * 0.36, h * 0.07], [r * 0.2, h * 0.14], [r * 0.09, h * 0.2]], P.white, { around: 96, bulge: (a) => 1 + 0.09 * Math.abs(Math.sin(a * 12)) });
  const k = r / 10; out.lathe([x, y + foot + 2.4 + h * 1.09, z], [[0.5, 0], [0.75, 0.4], [0.35, 0.8], [0.62, 1.5], [0.3, 2.1], [0.2, 2.5], [0.45, 3], [0.12, 3.5], [0.08, 5.4], [0, 5.5]].map((p) => p.map((v) => v * k)), P.gold, { around: 14 });
}

// An eight-sided tower with a gallery under its pavilion.
function tower(out, [x, y, z], r, high) {
  out.lathe([x, y, z], [[r * 1.12, 0], [r * 1.12, 1.2], [r, 1.4], [r * 0.93, high * 0.72], [r * 1.02, high * 0.725], [r * 1.02, high * 0.745], [r * 0.9, high * 0.75], [r * 0.86, high * 0.94], [r * 1.3, high * 0.99], [r * 1.3, high], [0, high]], P.stone, { sides: 8 });
  out.lathe([x, y, z], [[r * 1.32, high], [r * 1.32, high + 0.9]], P.bright, { sides: 8 }); kit.chhatri(out, [x, y + high, z], r * 0.86, T);
}
function minaret() {
  const out = new Shape(), r = 4.1; let h = 0;
  for (const [a, b, high] of [[1, 0.93, 17.5], [0.9, 0.84, 13.5], [0.81, 0.76, 11.5]]) {
    out.lathe([0, h, 0], [[r * a, 0], [r * b, high - 1.6], [r * (b + 0.16), high - 0.5], [r * (b + 0.16), high + 0.5], [0, high + 0.5]], P.stone, { sides: 8 });
    for (let k = 1; k < 4; k++) out.lathe([0, h + (high * k) / 4, 0], [[r * a * 0.99, 0], [r * a * 1.015, 0.05], [r * a * 1.015, 0.3], [r * a * 0.99, 0.35]], P.bright, { sides: 8 }); h += high;
  }
  kit.chhatri(out, [0, h + 0.4, 0], r * 0.74, { ...T, high: 5 }); return out;
}

// One part of the wall around the courtyard, `wide` metres long, with its deep arch.
function bay(wide) { const out = new Shape(); kit.archWall(out, [0, 0, 0], { wide, high: 7, outline: kit.arch(1.7, 2.7, 4.9, { cusps: 7 }), deep: 2.2, paint: P.stone, inside: P.inside, back: P.deep }); out.box([0, 5.9, -0.1], [wide, 0.2, 0.25], P.edge); out.box([0, 6.9, 1.2], [wide, 0.25, 3], P.edge); kit.battlements(out, [0, 7.1, -0.2], wide, { wide: 0.95, high: 1.2, paint: P.bright }); return out; }

// A low fence of pierced stone: 2.4 metres with a post at its left end.
function fence() {
  const out = new Shape(), W = 2.4, H = 0.86, bar = (x0, y0, x1, y1, w = 0.035, d = 0.05) => { const l = Math.hypot(x1 - x0, y1 - y0), [a, b] = [((y0 - y1) / l) * w * 0.5, ((x1 - x0) / l) * w * 0.5], p = (x, y, k, z) => [x + a * k, y + b * k, z]; out.quad(p(x0, y0, -1, -d / 2), p(x1, y1, -1, -d / 2), p(x1, y1, 1, -d / 2), p(x0, y0, 1, -d / 2), P.jali); out.quad(p(x0, y0, 1, -d / 2), p(x1, y1, 1, -d / 2), p(x1, y1, 1, d / 2), p(x0, y0, 1, d / 2), P.jali); };
  out.box([W / 2, 0, 0], [W, 0.16, 0.24], P.jali); out.box([W / 2, H - 0.12, 0], [W, 0.12, 0.2], P.jali);
  const part = 0.29, rows = 2, cell = (H - 0.28) / rows, n = Math.round((W - 0.26) / part), x = (i) => 0.13 + (i / n) * (W - 0.26);
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const [a, b, c, d] = [x(i), x(i + 1), 0.16 + j * cell, 0.16 + (j + 1) * cell], m = (a + b) / 2, k = (c + d) / 2; bar(a, k, m, d); bar(m, d, b, k); bar(b, k, m, c); bar(m, c, a, k); bar(a, c, b, d, 0.022); bar(a, d, b, c, 0.022); }
  out.box([0, 0, 0], [0.32, H + 0.1, 0.32], P.jali); out.box([0, H + 0.08, 0], [0.4, 0.06, 0.4], P.edge); out.lathe([0, H + 0.14, 0], [[0.12, 0], [0.165, 0.07], [0.15, 0.16], [0.07, 0.24], [0.02, 0.28], [0.015, 0.36], [0, 0.37]], P.white, { around: 16 });
  return out;
}

// ---- The whole place ----
export function build() {
  const things = [], put = (shape, layer, x, z, more = {}) => things.push({ shape, layer, at: [x, GROUND, z], ...more }), random = makeRandom(5), between = (a, b) => a + (b - a) * random();
  const ground = new Shape(); ground.quad([-430, GROUND, -30], [430, GROUND, -30], [430, GROUND, 700], [-430, GROUND, 700], P.court); things.push({ shape: ground, layer: "ground" });
  const stage = new Shape(); stage.box([0, GROUND, 0], [18.7, 0.3, 7.7], P.stone); things.push({ shape: stage, layer: "stage" });

  put(hall(), "hall", 0, HALL, { card: HALL });
  const tall = minaret(); for (const s of [-1, 1]) put(tall, "minarets", s * (SIDE + 2), HALL + 14);
  const part = bay(5.4); for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) put(part, "minarets", s * (46.5 + i * 5.4), HALL + 12, { card: HALL + 14 }); for (let i = 0; i < 15; i++) put(part, "sides", s * SIDE, 54 + i * 5.4, { turn: s * Math.PI / 2 }); }

  // The pool in the middle of the courtyard, people and pigeons.
  const pool = new Shape(); pool.box([0, 0, 0], [17, 0.35, 17], P.white); pool.box([0, 0.35, 0], [13.6, 0.4, 13.6], P.white); pool.box([0, 0.75, 0], [12.6, 0.01, 12.6], P.water); pool.lathe([0, 0.7, 0], [[1.1, 0], [0.5, 0.2], [0.35, 0.9], [1.5, 1.2], [1.6, 1.35], [0.3, 1.3], [0.2, 1.9], [0, 2]], P.white, { around: 24 }); put(pool, "court", 0, 62, { card: 56 });
  const clothes = [[P.cream, P.cream], [P.sky, P.cream], [P.green, P.cream], [P.grey, P.grey], [P.rose, P.cream], [P.cream, P.grey]], people = clothes.map(([kameez, shalwar], i) => kit.person({ kameez, shalwar, skin: P.skin, hair: i === 4 ? P.rose : P.hair, tall: 1.6 + (i % 3) * 0.06 }));
  for (const [x, z] of [[-14, 47], [-13.1, 47.4], [17, 58], [22, 71], [22.9, 70.6], [-26, 76], [-34, 90], [-33, 90.6], [13, 92], [6, 104], [-7, 107], [-8, 106.4], [31, 99], [40, 88], [-46, 101], [48, 104]]) put(people[Math.floor(random() * 6)], "court", x, z, { turn: between(0, 6) });
  const birds = [true, false].map((isEating) => kit.pigeon({ body: P.pigeon, dark: P.neck, isEating }));
  for (const [x, z, n] of [[-9, 19, 16], [12, 23, 18], [-17, 30, 12], [4, 33, 9]]) for (let i = 0; i < n; i++) put(birds[i % 3 ? 0 : 1], "court", x + between(-3.4, 3.4), z + between(-1, 1), { turn: between(0, 6), scale: 1.15, card: z });

  // The fence behind the platform; it is open in the middle.
  const rail = fence(); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) put(rail, "fence", s < 0 ? -4.4 - (i + 1) * 2.4 : 4.4 + i * 2.4, 9);
  const end = new Shape(); end.box([0, 0, 0], [0.42, 1.25, 0.42], P.jali); end.box([0, 1.22, 0], [0.54, 0.08, 0.54], P.edge); end.lathe([0, 1.3, 0], [[0.17, 0], [0.24, 0.1], [0.21, 0.24], [0.1, 0.36], [0.03, 0.42], [0.02, 0.55], [0, 0.56]], P.white, { around: 20 }); for (const s of [-1, 1]) put(end, "fence", s * 4.4, 9);

  // Trees outside the walls.
  const trees = [3, 4].map((seed) => kit.broadTree({ seed, height: 12, wide: 11, leaves: 12000, size: 0.36, leafPaint: P.tree, barkPaint: P.bark }));
  for (let i = 0; i < 70; i++) { const z = between(170, 290), x = between(-320, 320); if (Math.abs(x) > 40) put(trees[i % 2], "city", x, z, { turn: between(0, 6), scale: between(0.8, 1.35), seed: i }); }
  return things;
}
