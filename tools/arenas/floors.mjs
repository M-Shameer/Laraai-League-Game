// Draws the stone of the fighting floors: colour, relief and roughness, each as one picture
// that can be laid next to itself without a seam.
//   node tools/arenas/floors.mjs [name ...]
import fs from "node:fs";
import path from "node:path";
import { png, webp } from "./files.mjs";
import { hex } from "./kit.mjs";
import { clamp, hash, mix, step } from "./noise.mjs";

const SIZE = 1024, out = process.env.OUT ?? path.join(import.meta.dirname, "../../src/assets/floors");

// Noise that repeats after `count` bumps, so the edges of the picture fit together.
const bumps = (x, y, count, seed, down = count) => {
  const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), w = (v, n) => ((v % n) + n) % n, h = (i, j) => hash(w(xi + i, count), w(yi + j, down), seed);
  return mix(mix(h(0, 0), h(1, 0), s), mix(h(0, 1), h(1, 1), s), t);
};
// u and v from 0 to 1. count: bumps along one side of the picture.
const cloudy = (u, v, count, seed, layers = 4) => { let sum = 0, all = 0, k = 1; for (let i = 0; i < layers; i++) { sum += bumps(u * count, v * count, count, seed + i * 17) * k; all += k; k *= 0.5; count *= 2; } return sum / all; };
// Thin, winding lines: 1 on a line, 0 away from it.
const veins = (u, v, count, seed, thin) => { const bend = (cloudy(u, v, count, seed) - 0.5) * 1.1, a = cloudy(u + bend * 0.12, v - bend * 0.09, count, seed + 5, 5); return 1 - step(0, thin, Math.abs(a - 0.5)); };
// The same, but most lines run across the stone in one direction, like the veins of marble.
const grain = (u, v, across, along, seed, thin) => { const x = u - v, bend = (cloudy(x, v, 4, seed, 4) - 0.5) * 0.35 + (cloudy(x, v, 22, seed + 3, 3) - 0.5) * 0.05, a = bumps((x + bend) * across, v * along, across, seed + 5, along) * 0.72 + bumps((x + bend) * across * 3, v * along * 2, across * 3, seed + 9, along * 2) * 0.28; return 1 - step(0, thin, Math.abs(a - 0.5)); };

// Rectangular slabs: how far the nearest joint is, and a number for each slab.
const slabs = (u, v, columns, rows, shift) => { const r = Math.floor(v * rows), x = u * columns + (r % 2) * shift, c = Math.floor(x), fx = x - c, fy = v * rows - r; return { edge: Math.min(Math.min(fx, 1 - fx) / columns, Math.min(fy, 1 - fy) / rows), id: hash(((c % columns) + columns) % columns, r, 71), id2: hash(((c % columns) + columns) % columns, r, 23) }; };

const shade = (c, k) => c.map((v) => v * k), blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

// Every floor gives { color: [r, g, b], height: metres, rough: 0 to 1 } for a place in the picture.
const FLOORS = {
  // Red sandstone, cut by hand and worn smooth by many feet: like Mughal courtyards.
  sandstone: (u, v) => {
    const { edge, id, id2 } = slabs(u, v, 3, 4, 0.5), joint = 1 - step(0.0012, 0.0042, edge + (cloudy(u, v, 48, 3, 2) - 0.5) * 0.002), grain = cloudy(u, v, 170, 9, 2), wave = cloudy(u, v * 1, 9, 21, 4), chip = step(0.6, 0.75, cloudy(u, v, 34, 33, 3));
    let c = blend(hex("#8f4a38"), hex("#bd7a5e"), clamp(id * 0.75 + (wave - 0.5) * 0.9)); c = blend(c, hex("#a06a58"), id2 > 0.7 ? 0.55 : 0); c = shade(c, 0.86 + 0.28 * grain - chip * 0.1); c = blend(c, hex("#3c211b"), joint * 0.8);
    return { color: c, height: 0.0016 * (id - 0.5) + 0.0016 * wave + 0.0007 * grain - 0.001 * chip - 0.0045 * joint, rough: 0.62 + 0.18 * grain - 0.1 * step(0.35, 0.7, wave) + 0.2 * joint };
  },
  // White marble with grey veins, polished.
  marble: (u, v) => {
    const { edge, id, id2 } = slabs(u, v, 2, 2, 0), joint = 1 - step(0.0006, 0.0017, edge), turn = id2 * 40, soft = cloudy(u + id, v + turn, 5, 41, 5);
    const lines = Math.max(grain(u + id, v + turn, 5, 1, 51, 0.035) * 0.75, grain(u + turn, v + id, 9, 2, 61, 0.02) * 0.4) * (0.35 + 0.9 * soft); let c = blend(hex("#e6e1d8"), hex("#c6c3be"), clamp((soft - 0.42) * 1.8)); c = blend(c, hex("#85827f"), lines * 0.75); c = shade(c, 0.94 + 0.1 * id); c = blend(c, hex("#6d6a66"), joint * 0.75);
    return { color: c, height: 0.0003 * id - 0.0016 * joint, rough: 0.2 + 0.1 * soft + 0.35 * joint };
  },
  // Dark, polished granite, full of small crystals.
  granite: (u, v) => {
    const { edge, id } = slabs(u, v, 3, 3, 0), joint = 1 - step(0.0005, 0.0016, edge), a = cloudy(u, v, 330, 5, 1), b = cloudy(u, v, 250, 15, 1), soft = cloudy(u, v, 7, 25, 4);
    let c = blend(hex("#4d3f39"), hex("#5b4b43"), soft); c = blend(c, hex("#2a2321"), step(0.5, 0.95, a) * 0.8); c = blend(c, hex("#96806f"), step(0.62, 0.98, b) * 0.6); c = shade(c, 0.85 + 0.3 * id); c = blend(c, hex("#1a1412"), joint * 0.8);
    return { color: c, height: 0.0002 * id - 0.0014 * joint, rough: 0.2 + 0.12 * a + 0.35 * joint };
  },
  // Pale sandstone cut into octagons, with small green marble squares between them.
  octagons: (u, v) => {
    const n = 4, x = u * n, y = v * n, cx = Math.floor(x), cy = Math.floor(y), fx = Math.abs(x - cx - 0.5), fy = Math.abs(y - cy - 0.5), cut = (fx + fy - 0.72) / Math.SQRT2, isSquare = cut > 0, edge = (isSquare ? cut : Math.min(0.5 - fx, 0.5 - fy, -cut)) / n;
    const sx = Math.round(x) % n, sy = Math.round(y) % n, id = isSquare ? hash(sx, sy, 88) : hash(cx, cy, 81), joint = 1 - step(0.0009, 0.003, edge), grain = cloudy(u, v, 200, 7, 2), wave = cloudy(u, v, 8, 27, 4);
    let c = isSquare ? blend(hex("#2f5b47"), hex("#4f7f67"), clamp(wave * 1.3 - 0.2 + veins(u, v, 20, 91, 0.05) * 0.5)) : blend(hex("#c9a37c"), hex("#dfc39c"), clamp(id * 0.8 + (wave - 0.5) * 0.9)); c = shade(c, 0.88 + 0.24 * grain); c = blend(c, hex("#5d4736"), joint * 0.75);
    return { color: c, height: (isSquare ? 0.0004 : 0.0011 * wave + 0.0006 * grain) + 0.0008 * (id - 0.5) - 0.0035 * joint, rough: (isSquare ? 0.34 : 0.6) + 0.14 * grain + 0.2 * joint };
  },
};
const METRES = { sandstone: 2.7, marble: 2.4, granite: 2.4, octagons: 2.4 }; // that one picture covers

fs.mkdirSync(out, { recursive: true });
const names = process.argv.slice(2).filter((n) => FLOORS[n]), list = names.length ? names : Object.keys(FLOORS);
for (const name of list) {
  const n = SIZE * SIZE, color = new Uint8Array(n * 3), normal = new Uint8Array(n * 3), orm = new Uint8Array(n * 3), height = new Float32Array(n), pixel = METRES[name] / SIZE;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x, { color: c, height: h, rough } = FLOORS[name]((x + 0.5) / SIZE, (y + 0.5) / SIZE); height[i] = h; orm[i * 3 + 1] = clamp(rough) * 255;
    for (let k = 0; k < 3; k++) { const q = clamp(c[k]); color[i * 3 + k] = (q <= 0.0031308 ? q * 12.92 : 1.055 * q ** (1 / 2.4) - 0.055) * 255; }
  }
  const at = (x, y) => height[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = (y * SIZE + x) * 3, a = -(at(x + 1, y) - at(x - 1, y)) / (2 * pixel), b = (at(x, y + 1) - at(x, y - 1)) / (2 * pixel), l = Math.hypot(a, b, 1); // picture rows run downwards, bumps upwards
    normal[i] = 127.5 + (a / l) * 127.5; normal[i + 1] = 127.5 + (b / l) * 127.5; normal[i + 2] = 127.5 + 127.5 / l;
    let low = 0; for (const d of [2, 5, 9]) low += Math.max(0, at(x + d, y) - at(x, y)) + Math.max(0, at(x - d, y) - at(x, y)) + Math.max(0, at(x, y + d) - at(x, y)) + Math.max(0, at(x, y - d) - at(x, y)); orm[i] = 255 * Math.exp(-low * 90);
  }
  const small = shrink(orm); if (process.env.LOOK) fs.writeFileSync(path.join(out, `${name}.png`), png({ width: SIZE, height: SIZE, bytes: color }));
  const files = await webp([{ width: SIZE, height: SIZE, bytes: color, quality: 0.86 }, { width: SIZE, height: SIZE, bytes: normal, quality: 0.88 }, { width: SIZE / 2, height: SIZE / 2, bytes: small, quality: 0.8 }]);
  ["color", "normal", "orm"].forEach((kind, k) => fs.writeFileSync(path.join(out, `${name}_${kind}.webp`), files[k])); console.log(name, files.map((f) => `${f.length >> 10} kB`).join(", "));
}
function shrink(bytes) { const h = SIZE / 2, small = new Uint8Array(h * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let k = 0; k < 3; k++) { const i = (y * 2 * SIZE + x * 2) * 3 + k; small[(y * h + x) * 3 + k] = (bytes[i] + bytes[i + 3] + bytes[i + SIZE * 3] + bytes[i + SIZE * 3 + 3]) / 4; } return small; }
