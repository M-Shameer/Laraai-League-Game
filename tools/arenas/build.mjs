// Calculates the pictures of an arena and puts them into the game.
//   node tools/arenas/build.mjs <folder with the .hdr skies> <place> [quick]
// quick: small and grainy, but done in seconds.
// The skies are free (CC0) and come from polyhaven.com, 4k .hdr; each place names its sky.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { webp } from "./files.mjs";
import { cutUp, encode } from "./layers.mjs";
import { renderPlace } from "./render.mjs";
import { readHdr, shrink, writeHdr } from "./sky.mjs";
import { makeSkylight } from "./skylight.mjs";

const [folder, name, mode] = process.argv.slice(2);
if (!folder || !name) { console.log("node tools/arenas/build.mjs <folder with the skies> <place> [quick]"); process.exit(1); }
const out = process.env.OUT ?? path.join(import.meta.dirname, "../../src/assets/arenas", name), quick = mode === "quick";
fs.mkdirSync(out, { recursive: true });

const { pictures, light, camera, lap } = await renderPlace(name, { folder, quick, only: process.env.ONLY?.split(",") });
const files = [], PIECE = 32, round = (area) => Object.fromEntries(["left", "right", "top", "bottom"].map((k) => [k, +area[k].toFixed(6)]));
const data = { camera: { height: camera.height, distance: camera.distance }, sheets: [] };
const upright = pictures.filter((p) => p.boxes || (p.at !== undefined && !p.layer.sky));
for (const p of pictures) {
  if (p.layer.sky) add("sky", p, { at: p.at }, { solid: true, quality: 0.93 });
  if (p.layer.ground === undefined) continue;
  // Where the ground reflects, it is partly see-through, and the view upside down shows below it.
  const isMirror = p.mirror.some((v) => v > 0.02);
  if (isMirror) add("reflection", mirrorView(pictures, (p.layer.ground - camera.height) / ((p.layer.reflects ?? 90) + camera.distance)), { at: p.layer.reflects ?? 90, ground: p.layer.ground, mirrored: true }, { solid: true, quality: 0.9 });
  add("ground", isMirror ? { ...p, cover: p.mirror.map((v) => 1 - v) } : p, { ground: p.layer.ground, back: p.layer.back }, { solid: !isMirror, quality: 0.88 });
}
if (upright.length) addCards(upright);
function add(name, made, where, { solid, quality }) {
  const { width, height } = made, { range, rgb, mask } = encode(made, { solid: true }), { full, partly, size } = cutUp(solid ? new Uint8Array(width * height).fill(255) : mask, width, height, PIECE);
  data.sheets.push({ name, range, size: [width, height], area: round(made.area), ...where, piece: size, full, partly });
  files.push({ file: name, width, height, bytes: rgb, quality }); if (partly.length) files.push({ file: `${name}_mask`, width, height, bytes: mask, quality: 0.85 });
}
// Puts all cards onto one large sheet, tall ones first, in rows.
function addCards(cards) {
  const GAP = 6, wide = Math.max(2048, ...cards.map((c) => c.width + GAP * 2)); let x = GAP, y = GAP, high = 0;
  for (const c of [...cards].sort((a, b) => b.height - a.height)) { if (x + c.width + GAP > wide) { x = GAP; y += high + GAP; high = 0; } c.x = x; c.y = y; x += c.width + GAP; high = Math.max(high, c.height); }
  const width = wide, height = y + high + GAP, color = new Float32Array(width * height * 3), cover = new Float32Array(width * height);
  for (const c of cards) for (let j = 0; j < c.height; j++) { color.set(c.color.subarray(j * c.width * 3, (j + 1) * c.width * 3), ((c.y + j) * width + c.x) * 3); cover.set(c.cover.subarray(j * c.width, (j + 1) * c.width), (c.y + j) * width + c.x); }
  const { range, rgb, mask } = encode({ width, height, color, cover });
  data.things = { range, size: [width, height], piece: PIECE, cards: cards.map((c) => {
    const own = new Uint8Array(c.width * c.height); for (let j = 0; j < c.height; j++) own.set(mask.subarray((c.y + j) * width + c.x, (c.y + j) * width + c.x + c.width), j * c.width);
    const card = { area: round(c.area), place: [c.x, c.y, c.width, c.height] }; if (c.boxes) return { ...card, boxes: c.boxes }; const { full, partly } = cutUp(own, c.width, c.height, PIECE); return { ...card, at: +c.at.toFixed(2), full, partly };
  }) };
  files.push({ file: "things", width, height, bytes: rgb, quality: 0.88 }, { file: "things_mask", width, height, bytes: mask, quality: 0.85 });
}

// All upright pictures together as the ground reflects them: soft, and drawn out downwards.
// bottom: where the reflected things touch the ground.
function mirrorView(pictures, bottom) {
  const density = quick ? 100 : 220, area = { left: -1.15, right: 1.15, top: 0.6, bottom }, width = Math.round(2.3 * density), height = Math.round((0.6 - bottom) * density), color = new Float32Array(width * height * 3);
  for (const p of pictures) {
    if (p.layer.ground !== undefined) continue;
    const k = p.density / density, step = Math.max(1, Math.floor(k / 3));
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const px = Math.round((area.left + (x + 0.5) / density - p.area.left) * p.density), py = Math.round((p.area.top - area.top + (y + 0.5) / density) * p.density), sum = [0, 0, 0]; let alpha = 0, n = 0;
      for (let j = -step; j <= step; j += step) for (let i = -step; i <= step; i += step) { n++; const a = px + i, b = py + j; if (a < 0 || b < 0 || a >= p.width || b >= p.height) continue; const q = b * p.width + a; alpha += p.cover[q]; for (let c = 0; c < 3; c++) sum[c] += p.color[q * 3 + c] * p.cover[q]; }
      const o = (y * width + x) * 3; for (let c = 0; c < 3; c++) color[o + c] = color[o + c] * (1 - alpha / n) + sum[c] / n;
    }
  }
  let from = color; const blur = (reachX, reachY) => { const to = new Float32Array(from.length); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) { let sum = 0, n = 0; for (let j = -reachY; j <= reachY; j++) for (let i = -reachX; i <= reachX; i++) { const a = Math.max(0, Math.min(width - 1, x + i)), b = Math.max(0, Math.min(height - 1, y + j)); sum += from[(b * width + a) * 3 + c]; n++; } to[(y * width + x) * 3 + c] = sum / n; } from = to; };
  blur(1, 0); blur(0, Math.round(density * 0.022)); blur(0, Math.round(density * 0.014));
  return { width, height, color: from, cover: new Float32Array(width * height).fill(1), area, solid: true };
}

const encoded = await webp(files);
for (const old of fs.readdirSync(out)) if (/\.webp$/.test(old) && !files.some((f) => `${f.file}.webp` === old)) fs.rmSync(path.join(out, old));
files.forEach(({ file }, i) => fs.writeFileSync(path.join(out, `${file}.webp`), encoded[i]));
fs.writeFileSync(path.join(out, "backdrop.json"), JSON.stringify(data) + "\n");
lap(files.map(({ file, width, height }, i) => `${file} ${width}x${height} ${encoded[i].length >> 10} kB`).join(", "));
if (!process.env.ONLY && !(quick && fs.existsSync(path.join(out, "skylight.env")))) {
  const small = path.join(os.tmpdir(), `sky-${process.pid}.hdr`);
  writeHdr(small, shrink(readHdr(path.join(folder, light.hdr)), 1024), light.sky.roof);
  try { const { file } = await makeSkylight(small); fs.writeFileSync(path.join(out, "skylight.env"), file); lap(`skylight.env ${file.length >> 10} kB`); } finally { fs.rmSync(small, { force: true }); }
}
process.exit(0);
