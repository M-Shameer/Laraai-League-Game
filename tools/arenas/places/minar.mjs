// Minar-e-Pakistan in Lahore, on a warm evening: the tower at the end of a long pool, with
// clipped hedges, flowers, rows of ashoka trees and the city far behind.
// The tower follows its photos and its real height; the garden around it is simplified.
import { Shape, curve } from "../geometry.mjs";
import * as kit from "../kit.mjs";
import { hash, makeRandom, mix, repeat, step } from "../noise.mjs";

const GROUND = -0.3, FAR = 200, CORE = FAR; // the tower stands 200 metres behind the fighters

// ---- How everything is painted ----
const wallColors = ["#d9c7ab", "#c9a98a", "#b8a08c", "#cfc3b2", "#c08d6e", "#a99a8a"].map(kit.hex);
export const paints = {
  concrete: kit.plain("#dcc9a4", { vary: 0.07, size: 5, streaks: 0.16 }),
  inside: kit.plain("#8f8370", { vary: 0.15 }),
  marble: kit.plain("#d8d2c4", { vary: 0.1 }),
  steel: kit.plain("#b9ad95", { metal: 0.7 }),
  rubble: kit.masonry("#c4a987", { size: [1.4, 0.5], vary: 0.2, gap: 0.03, joint: 0.6, stains: 0.25 }),
  cream: kit.masonry("#dccbaa", { size: [1.6, 0.6], vary: 0.07, gap: 0.012, streaks: 0.15 }),
  slabs: kit.masonry("#b98d74", { size: [0.9, 0.6], vary: 0.13, gap: 0.01, stains: 0.22, other: "#c9a287", part: 0.35 }),
  path: kit.masonry("#cbb08d", { size: [0.8, 0.8], bond: 0, vary: 0.1, gap: 0.01, other: "#bf9f7c", part: 0.4 }),
  lawn: kit.lawn("#4f5f30", "#8f9a55", { stripes: 5, dry: 0.4 }),
  water: kit.water("#26342c"),
  neem: kit.leafy("#3a4a24", "#8a9450"), shisham: kit.leafy("#46552c", "#9da257"), ashoka: kit.leafy("#2e4224", "#6f8443"), box: kit.leafy("#3a4f28", "#86964f", { thin: 0.4 }),
  petals: (s) => { const t = hash(Math.floor(s.u + 0.5), 9); kit.colour(s, t < 0.55 ? ORANGE : t < 0.85 ? YELLOW : PINK, 0.8 + 0.4 * hash(Math.floor(s.u + 0.5), 2)); s.thin = 0.5; },
  bark: kit.bark("#6e5b49"), dark: kit.plain("#1f2a16"), iron: kit.plain("#22352c", { metal: 0.2 }), globe: kit.shining([1.9, 1.25, 0.62]),
  // Houses far away: flat walls with rows of windows.
  house: (s) => { const own = hash(s.seed, 4), isRoof = s.ny > 0.7; kit.colour(s, wallColors[Math.floor(own * 6)], isRoof ? 0.7 : 1); if (!isRoof && repeat(s.u + own * 9, 3.1) < 1.3 && repeat(s.v, 3.3) > 1.2 && repeat(s.v, 3.3) < 2.6 && hash(Math.floor((s.u + own * 9) / 3.1), Math.floor(s.v / 3.3), s.seed) > 0.25) { s.r *= 0.28; s.g *= 0.28; s.b *= 0.32; } },
};
const [ORANGE, YELLOW, PINK] = ["#f08a12", "#f7c51e", "#e0457c"].map(kit.hex);
const P = paints;

export const camera = { height: 1.25, lookAt: 1.58, distance: 6.2 };
export const light = {
  hdr: "evening_road_01_4k.hdr",
  sky: { turn: (-52 * Math.PI) / 180, strength: 0.72, roof: 8 },
  sun: { toSun: [0.78, 0.5, -0.45], light: [10.5, 6.5, 3.1], size: 0.02 },
  haze: { density: 0.0006, height: 70, most: 0.85, tint: [1.12, 0.92, 0.76] },
};

export const layers = [
  // The low sun colours the sky from below: gold at the horizon, clear and cool higher up.
  { name: "sky", sky: true, at: 900, up: 0.62, down: -0.02, density: 700, change: (c, a, b) => { const low = Math.exp(-Math.max(0, b) / 0.17), side = 0.75 + 0.35 * step(-0.9, 0.9, a); c[0] *= mix(1.05, 1.95, low) * side; c[1] *= mix(0.96, 1.16, low) * side; c[2] *= mix(1, 0.56, low); } },
  { name: "ground", ground: GROUND, back: 12.2, near: -6, far: 420, reflects: FAR },
  { name: "city", density: 800, band: 0.35 },
  { name: "tower" },
  { name: "avenue", band: 0.08 },
  { name: "garden", side: 1.3 },
  { name: "walls", side: 1.2, boxes: [[0, 8.8, 9.9, 0.5, 0.32], ...[-1, 1].flatMap((s) => [[s * 4.7, 79.5, 0.5, 141, 0.32], [s * 9.8, 34, 1.1, 48.2, 0.85], [s * 9.8, 106, 1.1, 86.2, 0.85]])] }, // x, z, wide, deep, high
];

// ---- The tower. All sizes in metres; 0 is the platform it stands on. ----
const RIBS = 10, PART = kit.TURN / RIBS;

function tower() {
  const out = new Shape();
  flower(out);
  // Ten ribs carry everything above the flower.
  const shaft = curve([[5.7, 9.3], [5.15, 11], [4.75, 13.5], [4.25, 18], [3.82, 23], [3.45, 28], [3.12, 33.5], [2.86, 38.5], [2.86, 40.4], [3.15, 41.8], [3.72, 43.2]], 4);
  const upper = [[2.4, 43.4], [2.32, 49.2], [2.5, 49.8], [2.8, 50.4]], top = [[1.62, 51], [1.36, 57]];
  for (let k = 0; k < RIBS; k++) {
    const a = (k + 0.5) * PART;
    rib(out, a, shaft, (h) => mix(0.95, 0.62, (h - 9) / 34), (h) => mix(1.3, 0.8, (h - 9) / 34), P.concrete);
    rib(out, a, upper, () => 0.5, () => 0.6, P.concrete); rib(out, a, top, () => 0.4, () => 0.42, P.concrete);
  }
  const ring = (r, h, high, deep = 0.7, paint = P.concrete) => out.lathe([0, h, 0], [[r - deep, 0], [r, 0], [r, high], [r - deep, high], [r - deep, 0]], paint, { around: 60 });
  out.lathe([0, 0, 0], [[4.4, 10.4], [5.05, 10.9], [5.0, 12.6], [4.3, 12.6]], P.concrete, { around: 60 });
  for (const h of [16.2, 20.6, 25, 29.4, 33.8, 38.2]) { const i = shaft.findIndex((p) => p[1] >= h); ring(shaft[i][0] - 0.22, h, 0.5); }
  for (const h of [46.2, 48.1]) ring(2.24, h, 0.24, 0.4);
  // The lift and the winding stairs inside, seen between the ribs.
  out.lathe([0, 0, 0], [[1.7, 9], [1.5, 30], [1.35, 50], [0.7, 51], [0.6, 57]], P.inside, { around: 20 });
  for (let k = 0; k < 2; k++) out.sheet(420, 1, (r, c) => { const h = 12 + r * 38, a = r * 38 * 0.62 + k * Math.PI, R = c ? Math.max(1.7, 3.6 - (h - 12) * 0.055) : 1.4; return [Math.sin(a) * R, h, -Math.cos(a) * R, a * R, c]; }, P.concrete);
  // The two balconies.
  out.lathe([0, 0, 0], [[2.3, 41.2], [2.75, 42.2], [3.75, 43.1], [3.85, 43.3], [3.85, 44.9], [3.6, 44.9], [3.6, 43.7], [1.2, 43.7]], P.concrete, { around: 60 });
  out.lathe([0, 0, 0], [[1.9, 49.2], [2.3, 49.9], [2.85, 50.4], [2.85, 51.7], [2.65, 51.7], [2.65, 50.8], [0.6, 50.8]], P.concrete, { around: 60 });
  ring(1.62, 51.1, 0.7, 0.5); ring(1.5, 53.9, 0.45, 0.4); ring(1.44, 56.3, 0.9, 0.6);
  out.lathe([0, 0, 0], [[1.5, 57.2], [1.62, 57.25], [1.62, 57.4], ...curve([[1.42, 57.5], [1.52, 58], [1.36, 58.8], [0.9, 59.5], [0.36, 59.95], [0.1, 60.1]], 5)], P.steel, { around: 36 });
  out.lathe([0, 60, 0], [[0.1, 0], [0.24, 0.2], [0.1, 0.42], [0.17, 0.6], [0.05, 0.75], [0.03, 1.5], [0, 1.55]], P.steel, { around: 10 });
  return out;
}

// One upright bar of a round tower. line: its outer edge as [distance from the middle, height].
function rib(out, angle, line, wide, deep, paint) {
  const [s, c] = [Math.sin(angle), Math.cos(angle)], corner = ([r, h], x, z) => { const w = (wide(h) / 2) * x, d = r - deep(h) * z; return [s * d + c * w, h, -c * d + s * w]; };
  const face = (x0, z0, x1, z1) => out.sheet(line.length - 1, 1, (r, k) => { const p = line[Math.round(r * (line.length - 1))]; return [...corner(p, k ? x1 : x0, k ? z1 : z0), k, p[1]]; }, paint);
  face(-1, 0, 1, 0); face(1, 0, 1, 1); face(1, 1, -1, 1); face(-1, 1, -1, 0);
}

// The base: ten petals that stand on pointed feet and open to a wavy rim.
function flower(out) {
  const edge = curve([[13.9, 0], [11.7, 0.75], [9.8, 2.1], [8.45, 3.9], [7.6, 5.7], [7.35, 7.1], [7.85, 8.3], [9.1, 9.1], [10.5, 9.5]], 5); // along a rib
  const middle = curve([[9.8, 0], [8.8, 1.5], [7.8, 3.2], [7.05, 4.9], [6.55, 6.5], [6.6, 7.8], [7.5, 9.1], [9.4, 10.2], [11.7, 10.9]], 5); // and between two ribs
  const n = edge.length - 1, arch = 16; // up to this row there is an arch between the feet
  const open = (i) => (i >= arch ? 0 : 0.88 * Math.sqrt(1 - (i / arch) ** 2.6));
  const place = (k, i, t, isInside) => {
    const w = Math.abs(t) ** 1.9, thick = isInside ? mix(1, 0.4, Math.min(1, i / 26)) : 0, a = (k + t / 2) * PART;
    const R = mix(middle[i][0], edge[i][0], w) - thick * (i > 30 ? 0.35 : 1), h = mix(middle[i][1], edge[i][1], w) + (isInside && i > 24 ? 0.32 : 0); return [Math.sin(a) * R, h, -Math.cos(a) * R, a * 8, i * 0.4];
  };
  for (let k = 0; k < RIBS; k++) {
    for (const isInside of [false, true]) {
      for (const s of [-1, 1]) out.sheet(arch, 6, (r, c) => { const i = Math.round(r * arch); return place(k, i, s * mix(open(i), 1, c), isInside); }, P.concrete);
      out.sheet(n - arch, 16, (r, c) => place(k, arch + Math.round(r * (n - arch)), c * 2 - 1, isInside), P.concrete);
    }
    for (const s of [-1, 1]) out.sheet(arch, 1, (r, c) => { const i = Math.round(r * arch); return place(k, i, s * open(i), c > 0); }, P.concrete);
    out.sheet(1, 16, (r, c) => place(k, n, c * 2 - 1, r > 0), P.concrete);
  }
  out.lathe([0, 0, 0], [[3.2, 0], [3.2, 3.2], [2.7, 3.4], [2.5, 5.4], [4, 7.1], [6.4, 7.9]], P.marble, { around: 40 });
}

// The round terraces with the five-pointed star, seen from the front as low walls and steps.
function terraces() {
  const out = new Shape(), step_ = (r, h, high) => { out.lathe([0, h, 0], [[r, 0], [r, high - 0.12]], P.rubble, { around: 90, wide: r }); out.lathe([0, h, 0], [[r + 0.15, high - 0.12], [r + 0.15, high], [r - 6, high]], P.cream, { around: 90, wide: r }); };
  step_(46, GROUND, 1.0); step_(36, GROUND + 1, 1.0); step_(25, GROUND + 2, 0.9); step_(17, GROUND + 2.9, 0.7);
  for (let i = 0; i < 16; i++) out.box([0, GROUND, -47 + i * 1.95 - (i > 5 ? -3 : 0)], [9, 0.22 * (i + 1), 0.6], P.cream);
  for (const s of [-1, 1]) for (const [z, h] of [[-46.4, 1.35], [-36.4, 2.3], [-25.4, 3.2]]) out.box([s * 5, GROUND, z], [1, h, 2.2], P.cream);
  return out;
}

// ---- The whole place ----
export function build() {
  const things = [], put = (shape, layer, x, z, more = {}) => things.push({ shape, layer, at: [x, GROUND, z], ...more });
  const random = makeRandom(11), between = (a, b) => a + (b - a) * random();

  // The ground: paved around the platform and beside the pool, lawns further out.
  const ground = new Shape(), flat = (x0, z0, x1, z1, paint) => ground.quad([x0, GROUND, z0], [x1, GROUND, z0], [x1, GROUND, z1], [x0, GROUND, z1], paint, [x0, z0]);
  flat(-90, -30, 90, 8.6, P.slabs); flat(-4.5, 8.6, 4.5, 150, P.water);
  for (const s of [-1, 1]) { const x = (a, b) => (s < 0 ? [-b, -a] : [a, b]), strip = (a, b, z0, z1, paint) => { const [l, r] = x(a, b); flat(l, z0, r, z1, paint); }; strip(4.5, 9.2, 8.6, 150, P.path); strip(9.2, 420, 8.6, 58, P.lawn); strip(9.2, 420, 58, 63, P.path); strip(9.2, 420, 63, 150, P.lawn); }
  flat(-420, 150, 420, 160, P.path); flat(-420, 160, 420, 700, P.lawn);
  things.push({ shape: ground, layer: "ground" });
  const stage = new Shape(); stage.box([0, GROUND, 0], [18.7, 0.3, 7.7], P.slabs); things.push({ shape: stage, layer: "stage" }); // only for its shadow

  // Edges of the pool and the paths.
  const walls = new Shape(); for (const s of [-1, 1]) walls.box([s * 4.7, GROUND, 79.5], [0.45, 0.3, 141], P.cream); walls.box([0, GROUND, 8.8], [9.8, 0.3, 0.45], P.cream); things.push({ shape: walls, layer: "walls" });

  const inside = P.dark, hedges = [1, 2].map((seed) => kit.hedge({ seed, high: 0.75, deep: 0.9, leafPaint: P.box, inside })), beds = [3, 4].map((seed) => kit.flowers({ seed, high: 0.42, deep: 0.75, count: 2600, leafPaint: P.box, flowerPaint: P.petals }));
  for (const s of [-1, 1]) {
    things.push(...kit.row(hedges, "walls", [s * 9.8, GROUND, 11], [s * 9.8, GROUND, 57], 2, { turn: Math.PI / 2, seed: 5 + s }), ...kit.row(hedges, "walls", [s * 9.8, GROUND, 64], [s * 9.8, GROUND, 148], 2, { turn: Math.PI / 2, seed: 7 + s }));
    things.push(...kit.row(hedges, "garden", [s * 10.6, GROUND, 9.7], [s * 32, GROUND, 9.7], 2, { seed: 15 + s }), ...kit.row(beds, "garden", [s * 10.2, GROUND, 8.9], [s * 32, GROUND, 8.9], 2, { seed: 25 + s }));
  }
  const lamp = kit.parkLamp({ iron: P.iron, light: P.globe }); for (const s of [-1, 1]) for (const z of [11.5, 24, 38, 54]) put(lamp, "garden", s * 8.5, z); for (const s of [-1, 1]) for (const z of [72, 92, 114, 138]) put(lamp, "avenue", s * 8.5, z);

  // Trees.
  const ashokas = [1, 2, 3].map((seed) => kit.ashokaTree({ seed, height: 7.2 + seed * 0.7, wide: 1.9, leafPaint: P.ashoka, barkPaint: P.bark }));
  const neems = [5, 6].map((seed) => kit.broadTree({ seed, height: 10.5, wide: 10, leaves: 26000, size: 0.24, leafPaint: P.neem, barkPaint: P.bark })), shishams = [8, 9].map((seed) => kit.broadTree({ seed, height: 9, wide: 9, leaves: 15000, size: 0.3, leafPaint: P.shisham, barkPaint: P.bark }));
  for (const s of [-1, 1]) things.push(...kit.row(ashokas, "garden", [s * 13.2, GROUND, 20], [s * 13.2, GROUND, 52], 8, { turn: "any", jitter: 0.5, seed: 31 + s }), ...kit.row(ashokas, "avenue", [s * 14, GROUND, 68], [s * 17, GROUND, 146], 7, { turn: "any", jitter: 0.6, seed: 41 + s }));
  for (const [x, z, k, scale] of [[-18.5, 17, 0, 1], [20, 18.5, 1, 1.05], [-30, 27, 1, 1.1], [32, 30, 0, 1], [-24, 42, 0, 0.9], [25, 45, 1, 0.95]]) put(neems[k], "garden", x, z, { turn: between(0, 6), scale, seed: x });
  for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, z = between(66, 158), x = s * between(24, 30 + z * 0.75); put(shishams[i % 4 < 2 ? 0 : 1], "avenue", x, z, { turn: between(0, 6), scale: between(0.8, 1.35), seed: i }); }
  for (let i = 0; i < 90; i++) { const z = between(262, 340), x = between(-360, 360); put(shishams[i % 2], "city", x, z, { turn: between(0, 6), scale: between(0.9, 1.6), seed: i }); }

  // The tower, and the city behind the park.
  const body = tower().add(new Shape()), base = terraces(); things.push({ shape: body, layer: "tower", at: [0, 3.3, CORE], turn: 0 }, { shape: base, layer: "tower", at: [0, 0, CORE] });
  for (let i = 0; i < 170; i++) { const z = between(370, 560), x = between(-560, 560), w = between(9, 22), h = between(6, 15) + (random() < 0.14 ? between(6, 16) : 0), house = new Shape(); house.box([0, 0, 0], [w, h, between(9, 18)], P.house); if (random() < 0.7) house.box([between(-0.3, 0.3) * w, h, between(-3, 3)], [between(2, 5), between(1.8, 3.2), 3], P.house); put(house, "city", x, z, { turn: between(-0.5, 0.5), seed: i }); }
  return things;
}
