// An arena's surroundings are kept as pictures: the sky, the ground, and one small picture for
// every tree, lamp or building ("card"). Each card stands at its real distance, so they move
// against each other like the real things when the camera moves. Long things that lead away
// from the camera, like walls and hedges, are drawn onto real boxes instead.
//
// Upright pictures are what the camera sees through a window one metre in front of it:
//   a = sideways, b = up, both from the middle.
// The ground is seen from a point further back, so the places next to the fighters fit in too:
//   a = x / (z + back), b = 1 / (z + back).

// Turns a finished picture into files. color: light, three numbers per pixel. cover: 0 to 1.
export function encode({ width, height, color, cover }, { solid = false } = {}) {
  // Bright places set the range, but a few very bright spots don't make all others coarse.
  const some = []; for (let i = 0; i < width * height; i += 7) if (cover[i] > 0.5) some.push(Math.max(color[i * 3], color[i * 3 + 1], color[i * 3 + 2]));
  some.sort((p, q) => p - q); const range = Math.max(0.05, (some[Math.floor(some.length * 0.9985)] ?? 1) * 1.02);
  const filled = solid ? color : spread(color, cover, width, height), rgb = new Uint8Array(width * height * 3), mask = new Uint8Array(width * height);
  let seed = 1; const grain = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  for (let i = 0; i < width * height; i++) {
    for (let k = 0; k < 3; k++) { const v = Math.max(0, Math.min(1, filled[i * 3 + k] / range)); rgb[i * 3 + k] = Math.max(0, Math.min(255, Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255 + grain()))); }
    mask[i] = Math.round(Math.max(0, Math.min(1, cover[i])) * 255);
  }
  return { range: +range.toFixed(3), rgb, mask };
}

// Continues the colours at an edge into the empty part, so no dark line appears around things.
function spread(color, cover, width, height) {
  let from = { w: width, h: height, c: new Float32Array(width * height * 4) };
  for (let i = 0; i < width * height; i++) { const a = cover[i]; for (let k = 0; k < 3; k++) from.c[i * 4 + k] = color[i * 3 + k] * a; from.c[i * 4 + 3] = a; }
  const levels = [from];
  while (from.w > 1 || from.h > 1) {
    const w = Math.max(1, (from.w + 1) >> 1), h = Math.max(1, (from.h + 1) >> 1), c = new Float32Array(w * h * 4);
    for (let y = 0; y < from.h; y++) for (let x = 0; x < from.w; x++) { const o = ((y >> 1) * w + (x >> 1)) * 4, i = (y * from.w + x) * 4; for (let k = 0; k < 4; k++) c[o + k] += from.c[i + k]; }
    from = { w, h, c }; levels.push(from);
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const { w, h, c } = levels[l], up = levels[l + 1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (c[i + 3] < 0.02) { const j = ((y >> 1) * up.w + (x >> 1)) * 4, a = up.c[j + 3] || 1; for (let k = 0; k < 3; k++) c[i + k] = (up.c[j + k] / a) * 0.02; c[i + 3] = 0.02; } }
  }
  const out = new Float32Array(width * height * 3), { c } = levels[0];
  for (let i = 0; i < width * height; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = c[i * 4 + k] / c[i * 4 + 3];
  return out;
}

// Which parts of a picture are full and which only partly: the game draws full parts first
// and fast. Gives lists of [x, y, wide, high] in pieces of `size` pixels.
export function cutUp(mask, width, height, size) {
  const columns = Math.ceil(width / size), rows = Math.ceil(height / size), kind = new Uint8Array(columns * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
    let least = 255, most = 0; // one pixel more on each side, because the game mixes neighbours
    for (let y = Math.max(0, r * size - 2); y < Math.min(height, (r + 1) * size + 2); y++) for (let x = Math.max(0, c * size - 2); x < Math.min(width, (c + 1) * size + 2); x++) { const v = mask[y * width + x]; if (v < least) least = v; if (v > most) most = v; }
    kind[r * columns + c] = most < 3 ? 0 : least > 252 ? 2 : 1;
  }
  const take = (wanted) => {
    const free = kind.map((k) => +(k === wanted)), list = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      if (!free[r * columns + c]) continue;
      let w = 1, h = 1; while (c + w < columns && free[r * columns + c + w]) w++;
      grow: while (r + h < rows) { for (let i = 0; i < w; i++) if (!free[(r + h) * columns + c + i]) break grow; h++; }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) free[(r + j) * columns + c + i] = 0;
      list.push([c, r, w, h]);
    }
    return list;
  };
  return { size, full: take(2), partly: take(1) };
}

// The same film look as in the game, to judge a picture without starting the game.
export function develop(color, exposure = 1) {
  const [r, g, b] = color.map((v) => v * exposure), fit = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  const x = fit(0.59719 * r + 0.35458 * g + 0.04823 * b), y = fit(0.076 * r + 0.90834 * g + 0.01566 * b), z = fit(0.0284 * r + 0.13383 * g + 0.83777 * b);
  return [1.60475 * x - 0.53108 * y - 0.07367 * z, -0.10208 * x + 1.10813 * y - 0.00605 * z, -0.00327 * x - 0.07276 * y + 1.07602 * z].map((v) => { const c = Math.max(0, Math.min(1, v)); return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055; });
}
