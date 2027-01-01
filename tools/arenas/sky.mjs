// Real skies: reads a panorama with the true brightness of every place (.hdr file).
import fs from "node:fs";
import { clamp } from "./noise.mjs";

// The picture as { width, height, data } with three numbers per pixel.
export function readHdr(file) {
  const bytes = fs.readFileSync(file); let at = 0;
  const line = () => { let s = ""; while (bytes[at] !== 10) s += String.fromCharCode(bytes[at++]); at++; return s; };
  while (line() !== "") { /* the header */ }
  const [, h, , w] = line().split(" ").map(Number), data = new Float32Array(w * h * 3), row = new Uint8Array(w * 4);
  for (let y = 0; y < h; y++) {
    if (bytes[at] !== 2 || bytes[at + 1] !== 2) throw new Error("Only packed .hdr files can be read.");
    at += 4;
    for (let part = 0; part < 4; part++) for (let x = 0; x < w;) { let n = bytes[at++]; if (n > 128) { n -= 128; const v = bytes[at++]; while (n--) row[part * w + x++] = v; } else while (n--) row[part * w + x++] = bytes[at++]; }
    for (let x = 0; x < w; x++) { const e = row[3 * w + x], k = e ? 2 ** (e - 136) : 0; for (let c = 0; c < 3; c++) data[(y * w + x) * 3 + c] = row[c * w + x] * k; }
  }
  return { width: w, height: h, data };
}

// Writes a panorama, with its brightest places cut off at `roof`.
export function writeHdr(file, { width, height, data }, roof) {
  const out = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const c = [0, 1, 2].map((k) => Math.min(roof, data[i * 3 + k])), most = Math.max(...c); if (most < 1e-32) continue;
    const e = Math.floor(Math.log2(most)) + 1, k = 256 / 2 ** e; for (let j = 0; j < 3; j++) out[i * 4 + j] = Math.min(255, c[j] * k); out[i * 4 + 3] = e + 128;
  }
  fs.writeFileSync(file, Buffer.concat([Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`), out]));
}

// The same panorama at half the size, as often as needed until it is this wide.
export function shrink(picture, wide) {
  while (picture.width > wide) {
    const { width: w, data } = picture, width = w >> 1, height = picture.height >> 1, half = new Float32Array(width * height * 3);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let k = 0; k < 3; k++) { const i = (y * 2 * w + x * 2) * 3 + k; half[(y * width + x) * 3 + k] = (data[i] + data[i + 3] + data[i + w * 3] + data[i + w * 3 + 3]) / 4; }
    picture = { width, height, data: half };
  }
  return picture;
}

// turn: radians that move the sky around, so that its sun stands where the arena wants it.
// strength: brightness; the game uses the same number for the light on the fighters.
// roof: brighter places are cut off, because the sun itself is a light of its own.
export class Sky {
  constructor(picture, { turn = 0, strength = 1, roof = 12 }) {
    this.picture = picture; this.turn = turn; this.strength = strength; this.roof = roof;
    // A small, soft copy for light that comes from everywhere.
    const w = 256, h = 128, small = new Float32Array(w * h * 3), kx = picture.width / w, ky = picture.height / h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let sum = 0; for (let j = 0; j < ky; j++) for (let i = 0; i < kx; i++) sum += Math.min(roof, picture.data[((y * ky + j) * picture.width + x * kx + i) * 3 + c]); small[(y * w + x) * 3 + c] = (sum / (kx * ky)) * strength; }
    this.small = small; this.w = w; this.h = h;
  }

  // Where a direction lies in the panorama, 0 to 1. The same rule as in the game's light files.
  place(x, y, z) { const u = Math.atan2(x, z) / (Math.PI * 2) + 0.5 + this.turn / (Math.PI * 2); return [u - Math.floor(u), Math.acos(clamp(y, -1, 1)) / Math.PI]; }

  // The soft light from a direction.
  light(x, y, z, out) {
    let u = Math.atan2(x, z) / (Math.PI * 2) + 0.5 + this.turn / (Math.PI * 2); u -= Math.floor(u);
    const fx = u * this.w - 0.5, fy = Math.min(this.h - 1.001, Math.max(0, (Math.acos(y < -1 ? -1 : y > 1 ? 1 : y) / Math.PI) * this.h - 0.5)), xi = Math.floor(fx), yi = fy | 0, a = fx - xi, b = fy - yi;
    const x0 = (xi + this.w) % this.w, x1 = (xi + 1) % this.w, p = this.small, i = (yi * this.w + x0) * 3, j = (yi * this.w + x1) * 3, d = this.w * 3;
    for (let c = 0; c < 3; c++) out[c] = (p[i + c] * (1 - a) + p[j + c] * a) * (1 - b) + (p[i + d + c] * (1 - a) + p[j + d + c] * a) * b;
  }

  // The sky as it is seen, with all its clouds.
  look(x, y, z, out) {
    const { width: w, height: h, data } = this.picture, [u, v] = this.place(x, y, z), fx = u * w - 0.5, fy = clamp(v * h - 0.5, 0, h - 1.001), xi = Math.floor(fx), yi = fy | 0, a = fx - xi, b = fy - yi;
    // Softer than straight lines between the pixels, which would show as a grid.
    const s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), sa = (a + s) / 2, sb = (b + t) / 2, x0 = (xi + w) % w, x1 = (xi + 1) % w, i = (yi * w + x0) * 3, j = (yi * w + x1) * 3, d = w * 3;
    for (let c = 0; c < 3; c++) out[c] = Math.min(this.roof * 2.5, (data[i + c] * (1 - sa) + data[j + c] * sa) * (1 - sb) + (data[i + d + c] * (1 - sa) + data[j + d + c] * sa) * sb) * this.strength;
  }
}
