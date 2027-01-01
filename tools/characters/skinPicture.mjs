// Paints the skin picture of a fighter: head, hands, feet, eyes and embroidered borders on
// one sheet. It starts from the free (CC0) skins of MakeHuman and paints in 3D: every pixel
// knows which point of the head it covers.
import { blur, makePicture, sample, toBumps } from "./picture.mjs";
import { clamp, lerp, makeNoise, smooth, step } from "./math.mjs";

export const SHEET = { width: 1024, height: 2048 };
// Where things are on the sheet, in pixels: [left, top, width, height]
export const AREAS = {
  head: [0, 0, 737, 1413], hand: [0, 1420, 430, 409], foot: [438, 1420, 358, 348], shin: [804, 1420, 212, 180],
  eye: [749, 8, 264, 264], gum: [749, 290, 60, 60], tooth: [820, 290, 60, 60], tongue: [891, 290, 60, 60], plain: [960, 290, 56, 60],
  white: [749, 784, 56, 60], hair: [812, 784, 204, 220], chest: [749, 1014, 268, 190], arm: [749, 522, 237, 250], trims: [0, 1856, 1024, 192],
};
const SKIN = ["head", "chest", "arm", "hand", "foot", "shin"]; // copied from the free pictures
// The parts of MakeHuman's skin picture that are used, in 0..1.
export const CROPS = { head: [0.64, 0.17, 0.36, 0.69], hand: [0.565, 0.8, 0.205, 0.195], foot: [0.195, 0.825, 0.175, 0.17], shin: [0.508, 0.755, 0.13, 0.11], chest: [0.195, 0.015, 0.37, 0.262], arm: [0.64, 0.12, 0.116, 0.122] };

export const toSheet = (area, u, v) => { const [x, y, w, h] = AREAS[area]; return [(x + clamp(u) * w) / SHEET.width, (y + clamp(v) * h) / SHEET.height]; };
export const cropToSheet = (area, u, v) => { const [x, y, w, h] = CROPS[area]; return toSheet(area, (u - x) / w, (v - y) / h); };
export const inside = (area, u, v) => { const [x, y, w, h] = CROPS[area]; return u >= x - 0.002 && u <= x + w + 0.002 && v >= y - 0.002 && v <= y + h + 0.002; };

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const TABLE = Float32Array.from({ length: 1025 }, (_, i) => toLinear(i / 1024));
const quick = (v) => TABLE[Math.max(0, Math.min(1024, Math.round(v * 1024)))];
const toScreen = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

// For every pixel of the sheet: the point of the mesh it shows (or NaN).
export function pointsOnSheet(mesh, wanted = () => true) {
  const { width, height } = SHEET, map = new Float32Array(width * height * 3).fill(NaN);
  for (const t of mesh.triangles) {
    const p = t.map((i) => mesh.points[i]);
    if (!p.every(wanted)) continue;
    const [a, b, c] = p.map(({ uv }) => [uv[0] * width, uv[1] * height]);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const v = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / area, w = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / area, u = 1 - v - w;
      if (u < -0.02 || v < -0.02 || w < -0.02) continue;
      const i = (y * width + x) * 3;
      for (let k = 0; k < 3; k++) map[i + k] = p[0].at[k] * u + p[1].at[k] * v + p[2].at[k] * w;
    }
  }
  return map;
}

// skins: { base, mix, share } pictures. tone: the wanted skin colour as "#rrggbb".
// paint(color, heights, p): changes one pixel of the head; p = [forward, up, left] in heads.
export function makeSheet({ base, mix, share = 0, tone, contrast = 1, eye, map, origin, size, paint, trims, seed = 1 }) {
  const { width, height } = SHEET, sheet = makePicture(width, height, [0.3, 0.2, 0.15]), heights = new Float32Array(width * height);
  const target = [1, 3, 5].map((i) => toLinear(parseInt(tone.slice(i, i + 2), 16) / 255));
  const noise = makeNoise(seed);
  const get = (u, v) => {
    const a = sample(base, u, v), b = share ? sample(mix, u, v) : a;
    for (let k = 0; k < 3; k++) a[k] = share ? (quick(a[k]) + 1e-3) ** (1 - share) * (quick(b[k]) + 1e-3) ** share - 1e-3 : quick(a[k]);
    return a;
  };
  // The average colour of the cheeks, chin and forehead: this becomes the wanted tone.
  const mean = [0, 0, 0]; let n = 0;
  const [hx, hy, hw, hh] = CROPS.head;
  for (let y = 0.3; y < 0.7; y += 0.01) for (let x = 0.3; x < 0.85; x += 0.02) { const c = get(hx + x * hw, hy + y * hh); if (c[0] < 0.08) continue; for (let k = 0; k < 3; k++) mean[k] += c[k]; n++; }
  for (let k = 0; k < 3; k++) mean[k] /= n;
  for (const area of SKIN) {
    const [ax, ay, aw, ah] = AREAS[area], [cx, cy, cw, ch] = CROPS[area];
    for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) {
      const c = get(cx + ((x + 0.5) / aw) * cw, cy + ((y + 0.5) / ah) * ch), i = (ay + y) * width + ax + x;
      heights[i] = Math.log(0.2 * c[0] + 0.7 * c[1] + 0.1 * c[2] + 0.02);
      for (let k = 0; k < 3; k++) sheet.data[i * 3 + k] = target[k] * (Math.max(c[k], 1e-4) / mean[k]) ** contrast;
    }
  }
  // Fine relief: what is darker than its surroundings (pores, creases) lies deeper.
  const soft = blur(heights, width, height, 5), relief = heights.map((v, i) => clamp((v - soft[i]) * 7, -1.6, 1.6));
  for (let i = 0; i < width * height; i++) {
    if (Number.isNaN(map[i * 3])) continue;
    const p = [0, 1, 2].map((k) => (map[i * 3 + k] - origin[k]) / size);
    const color = [sheet.data[i * 3], sheet.data[i * 3 + 1], sheet.data[i * 3 + 2]];
    const change = paint?.(color, p, noise, i);
    if (change) relief[i] += change;
    for (let k = 0; k < 3; k++) sheet.data[i * 3 + k] = color[k];
  }
  paintEye(sheet, eye, noise);
  for (const [name, color] of [["plain", target], ["gum", [0.16, 0.03, 0.03]], ["tooth", [0.72, 0.66, 0.52]], ["tongue", [0.4, 0.11, 0.1]], ["white", [1, 1, 1]]]) {
    const [x0, y0, w, h] = AREAS[name];
    for (let y = -5; y < h + 5; y++) for (let x = -5; x < w + 5; x++) { const i = (y0 + y) * width + x0 + x; relief[i] = 0; for (let k = 0; k < 3; k++) sheet.data[i * 3 + k] = color[k]; }
  }
  // Strands of hair: bright and dark lines from the root to the tip.
  { const [x0, y0, w, h] = AREAS.hair; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y0 + y) * width + x0 + x, v = noise(x * 0.42, y * 0.012, 3) * 0.55 + noise(x * 0.93, y * 0.02, 8) * 0.45; relief[i] = v * 1.3; for (let k = 0; k < 3; k++) sheet.data[i * 3 + k] = clamp(0.72 + v * 0.42); } }
  trims?.(sheet, relief, AREAS.trims);
  for (let i = 0; i < sheet.data.length; i++) sheet.data[i] = toScreen(clamp(sheet.data[i]));
  return { colors: sheet, bumps: toBumps(relief, width, height, 1) };
}

// The eyeball seen from the front: the distance from the middle is the angle, up to 100 degrees.
function paintEye(sheet, { iris, ring = "#120a06", iris2 = iris, white = [0.72, 0.66, 0.6] }, noise) {
  const [ax, ay, w] = AREAS.eye, hex = (c) => [1, 3, 5].map((i) => toLinear(parseInt(c.slice(i, i + 2), 16) / 255));
  const [inner, outer, edge] = [hex(iris2), hex(iris), hex(ring)], most = 100;
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const dx = (x + 0.5) / w - 0.5, dy = (y + 0.5) / w - 0.5, angle = Math.hypot(dx, dy) * 2 * most, way = Math.atan2(dy, dx);
    const R = 34, color = [0, 0, 0], i = ((ay + y) * sheet.width + ax + x) * 3;
    const fiber = 0.75 + 0.5 * noise(Math.cos(way) * 11 + 40, Math.sin(way) * 11 + 40, angle * 0.09) + 0.25 * noise(Math.cos(way) * 26, Math.sin(way) * 26, 7);
    const vein = Math.max(0, noise(dx * 40, dy * 40, 3)) * step(45, 85, angle);
    for (let k = 0; k < 3; k++) {
      let c = lerp(inner[k], outer[k], step(13, 28, angle)) * fiber;
      c = lerp(c, edge[k], step(R - 7, R - 1, angle));
      c = lerp(0.004, c, step(12, 14.5, angle));
      const ball = white[k] * (k === 0 ? 1 : lerp(1, 0.72, step(45, 80, angle))) * (1 - vein * (k === 0 ? 0.12 : 0.45));
      sheet.data[i + k] = lerp(c, ball, step(R - 1.2, R + 2.2, angle));
    }
  }
}

export { smooth };
