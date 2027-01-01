// Random patterns for stone, leaves and grass. The same place always gives the same value.

export function hash(x, y = 0, z = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 15), 1911520717);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth noise from 0 to 1. One unit of the coordinates is about one bump.
export function noise(x, y, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const layer = (k) => {
    const a = hash(xi, yi, k), b = hash(xi + 1, yi, k), c = hash(xi, yi + 1, k), d = hash(xi + 1, yi + 1, k);
    return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
  };
  const low = layer(zi);
  return fz === 0 ? low : low + (layer(zi + 1) - low) * fz;
}

// Several layers of noise, each finer and weaker. Result: 0 to 1, mostly around 0.5.
export function cloud(x, y, z = 0, layers = 4) {
  let sum = 0, weight = 0.5, all = 0;
  for (let i = 0; i < layers; i++) {
    sum += noise(x, y, z) * weight; all += weight; weight *= 0.5;
    x = x * 2.03 + 17.1; y = y * 2.03 + 5.3; z *= 2.03;
  }
  return sum / all;
}

// A row of random numbers that is the same in every run.
export function makeRandom(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Positive remainder: where x lies inside its repeat.
export const repeat = (x, size) => x - Math.floor(x / size) * size;
