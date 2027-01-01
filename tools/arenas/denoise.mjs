// Smooths the grain out of the soft light. It mixes neighbours only if they lie on the same
// surface, so edges and shadows in corners stay sharp.

// One row of one pass. from, to: light, three numbers per pixel. gap: how far the
// neighbours are apart in this pass (1, 2, 4, 8...).
export function denoiseRow({ from, to, guide, width, height, gap, rays }, y) {
  const near = [0.375, 0.25, 0.0625];
  for (let x = 0; x < width; x++) {
    const i = y * width + x, g = i * 7, o = i * 3; if (guide[g + 6] === 0) continue;
    const nx = guide[g], ny = guide[g + 1], nz = guide[g + 2], px = guide[g + 3], py = guide[g + 4], pz = guide[g + 5], room = 1 / (0.012 * guide[g + 6] * (1 + gap * 0.3) + 1e-3);
    let r = 0, gr = 0, b = 0, all = 0;
    for (let j = -2; j <= 2; j++) {
      const yy = y + j * gap; if (yy < 0 || yy >= height) continue;
      for (let k = -2; k <= 2; k++) {
        const xx = x + k * gap; if (xx < 0 || xx >= width) continue;
        const n = yy * width + xx, h = n * 7; if (guide[h + 6] === 0) continue;
        const same = nx * guide[h] + ny * guide[h + 1] + nz * guide[h + 2]; if (same < 0.6) continue;
        const off = Math.abs((guide[h + 3] - px) * nx + (guide[h + 4] - py) * ny + (guide[h + 5] - pz) * nz) * room; if (off > 3) continue;
        const s4 = same * same * same * same, w = near[j < 0 ? -j : j] * near[k < 0 ? -k : k] * s4 * s4 * s4 * Math.exp(-off * off), f = n * 3;
        r += from[f] * w; gr += from[f + 1] * w; b += from[f + 2] * w; all += w;
      }
    }
    if (all > 0) { to[o] = r / all; to[o + 1] = gr / all; to[o + 2] = b / all; } else { to[o] = from[o]; to[o + 1] = from[o + 1]; to[o + 2] = from[o + 2]; }
  }
}
