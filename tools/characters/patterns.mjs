// Embroidered borders, painted into the "trims" strip of a fighter's picture. The strip
// repeats to the left and right. All sizes are measured in heights of the strip.
import { AREAS, SHEET } from "./skinPicture.mjs";
import { clamp, linear, makeNoise } from "./math.mjs";

const [LEFT, TOP, WIDE, HIGH] = AREAS.trims, LONG = WIDE / HIGH;
// Where on the picture a place on the border is. away: distance from the edge, 0 to 1.
export const onStrip = (away) => (TOP + 3 + (1 - clamp(away)) * (HIGH - 6)) / SHEET.height;
export const repeatOf = (height) => height * LONG; // metres until the pattern starts again

// draw(x, y): { gold, second } how much of each thread is there, 0 to 1. x runs from 0 to LONG.
function strip({ ground, thread, second, draw }) {
  const G = linear(ground), T = linear(thread), S = linear(second ?? thread), noise = makeNoise(11);
  return (sheet, relief) => {
    for (let py = 0; py < HIGH; py++) for (let px = 0; px < WIDE; px++) {
      const x = ((px + 0.5) / WIDE) * LONG, y = 1 - (py + 0.5) / HIGH, { gold = 0, other = 0 } = draw(x, y), i = (TOP + py) * SHEET.width + LEFT + px;
      const stitch = 0.78 + 0.32 * (Math.sin((px + py) * 1.9) * 0.5 + 0.5) + 0.12 * noise(px * 0.2, py * 0.2), weave = 0.9 + 0.1 * Math.sin(px * 2.1) * Math.sin(py * 2.1);
      for (let k = 0; k < 3; k++) { let c = G[k] * weave; c += (S[k] * stitch - c) * clamp(other); c += (T[k] * stitch - c) * clamp(gold); sheet.data[i * 3 + k] = c; }
      relief[i] = Math.max(clamp(gold), clamp(other)) * (0.9 + 0.35 * Math.sin((px + py) * 1.9)) + 0.1 * weave;
    }
  };
}
const SOFT = 0.012, line = (d, half) => clamp((half - Math.abs(d)) / SOFT + 0.5), round = (v) => v - Math.floor(v);

// A vine with flowers and leaves between two rows of beads.
export const vine = (colors) => strip({ ...colors, draw: (x, y) => {
  const period = LONG / 4, u = round(x / period), bend = Math.sin(u * Math.PI * 2);
  let gold = Math.max(line(y - 0.05, 0.028), line(y - 0.95, 0.028), line(y - 0.5 - 0.17 * bend, 0.017));
  let other = 0;
  const bead = round(x * 6) - 0.5; for (const h of [0.155, 0.845]) gold = Math.max(gold, clamp((0.045 - Math.hypot(bead / 6, y - h)) / SOFT + 0.5));
  for (const [at, side] of [[0.25, -1], [0.75, 1], [1.25, -1], [-0.25, 1]]) {
    const dx = (u - at) * period, dy = y - 0.5 + 0.09 * side * -1 - (side < 0 ? -0.02 : 0.02), a = Math.atan2(dy, dx), r = Math.hypot(dx, dy), petal = 0.155 * (0.68 + 0.32 * Math.abs(Math.cos(a * 2.5)));
    other = Math.max(other, clamp((petal - r) / SOFT + 0.5)); gold = Math.max(gold * (r < petal + 0.02 ? 0 : 1), line(r - petal, 0.012), clamp((0.045 - r) / SOFT + 0.5));
  }
  for (const [at, side] of [[0.02, 1], [0.5, -1], [1.02, 1]]) for (const s of [-1, 1]) {
    const dx = (u - at) * period - 0.09 * s, dy = y - 0.5 - 0.13 * side * -s - 0.02, k = 0.9 * s * side, lx = dx * Math.cos(k) + dy * Math.sin(k), ly = -dx * Math.sin(k) + dy * Math.cos(k);
    gold = Math.max(gold, clamp((0.034 * (1 - (lx / 0.095) ** 2) - Math.abs(ly)) / SOFT + 0.5));
  }
  return { gold, other };
} });

// Diamonds between rows of small triangles.
export const diamonds = (colors) => strip({ ...colors, draw: (x, y) => {
  const n = 7, p = LONG / n, u = (round(x / p) - 0.5) * p, d = Math.abs(u) / (p * 0.42) + Math.abs(y - 0.5) / 0.27, tooth = Math.abs(round(x / (p / 3)) - 0.5) * 2;
  const gold = Math.max(line(y - 0.045, 0.025), line(y - 0.955, 0.025), line((d - 1) * 0.2, 0.018), clamp((0.36 - d) * 0.2 / SOFT + 0.5));
  const other = Math.max(clamp((0.11 + 0.09 * (1 - tooth) - y) / SOFT) * (y > 0.075 ? 1 : 0), clamp((y - 0.89 + 0.09 * (1 - tooth)) / SOFT) * (y < 0.925 ? 1 : 0), clamp((0.72 - d) * 0.2 / SOFT + 0.5) * (d > 0.5 ? 1 : 0));
  return { gold, other };
} });
