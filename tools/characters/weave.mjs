// Makes the two pictures of the fabric that all clothes share: handwoven cotton (khaddar).
//   node tools/characters/weave.mjs
// Real folds are in the shape of the clothes, so nothing here looks like a fold: only threads,
// thick places in them, uneven dye and very soft creases. The pictures repeat without a seam.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { clamp, random } from "./math.mjs";
import { makePicture, toBumps, toWebp } from "./picture.mjs";

const SIZE = 512, THREAD = 4; // pixels per thread
const here = path.dirname(fileURLToPath(import.meta.url)), target = process.env.OUT ?? path.join(here, "../../src/assets");
const r = random(7);

// Soft noise that meets itself at the borders. cells: bumps across the picture.
function clouds(cellsX, cellsY) {
  const grid = Float32Array.from({ length: cellsX * cellsY }, () => r() * 2 - 1), ease = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const u = (x / SIZE) * cellsX, v = (y / SIZE) * cellsY, i = Math.floor(u), j = Math.floor(v), fx = ease(u - i), fy = ease(v - j);
    const at = (a, b) => grid[(((b % cellsY) + cellsY) % cellsY) * cellsX + (((a % cellsX) + cellsX) % cellsX)];
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
  };
}
const lanes = SIZE / THREAD;
const thread = () => Array.from({ length: lanes }, () => ({ light: r() * 2 - 1, thick: r() ** 6, phase: r() * SIZE, long: 60 + r() * 160 }));
const warp = thread(), weft = thread(), dye = clouds(5, 5), dye2 = clouds(13, 13), crease = [clouds(4, 7), clouds(9, 5), clouds(17, 15)];
// A thick place in a thread: comes and goes along it.
const slub = (t, s) => { const d = Math.abs(((s - t.phase + SIZE * 1.5) % SIZE) - SIZE / 2); return t.thick * clamp(1 - d / t.long); };

const tone = makePicture(SIZE, SIZE), heights = new Float32Array(SIZE * SIZE);
let sum = 0;
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
  const i = Math.floor(x / THREAD), j = Math.floor(y / THREAD), a = warp[i], b = weft[j], isWarp = (i + j) % 2 === 0;
  const u = ((x + 0.5) % THREAD) / THREAD - 0.5, v = ((y + 0.5) % THREAD) / THREAD - 0.5, round = 1 - 2.6 * (isWarp ? u * u : v * v) - 0.9 * (isWarp ? v * v : u * u);
  const s = isWarp ? slub(a, y) : slub(b, x), own = isWarp ? a.light : b.light;
  const value = 0.79 + 0.12 * (round - 0.7) + 0.02 * own + 0.06 * s + 0.028 * dye(x, y) + 0.02 * dye2(x, y);
  sum += value;
  for (let k = 0; k < 3; k++) tone.data[(y * SIZE + x) * 3 + k] = value;
  heights[y * SIZE + x] = 0.55 * round + 0.7 * s + 5.5 * crease[0](x, y) + 2.6 * crease[1](x, y) + 1.1 * crease[2](x, y);
}
const shift = 0.8 - sum / SIZE ** 2; // the game expects this average
for (let i = 0; i < tone.data.length; i++) tone.data[i] = clamp(tone.data[i] + shift);
const [toneFile, normalFile] = await toWebp([{ picture: tone, quality: 0.82 }, { picture: toBumps(heights, SIZE, SIZE, 0.42), quality: 0.86 }]);
fs.writeFileSync(path.join(target, "cloth_tone.webp"), toneFile); fs.writeFileSync(path.join(target, "cloth_normal.webp"), normalFile);
console.log(`cloth_tone ${toneFile.length >> 10} kB, cloth_normal ${normalFile.length >> 10} kB`);
