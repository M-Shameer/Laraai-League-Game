// Hair that is combed back from a parting to a bun: a cap on the skull, and locks over it.
import { addLock } from "./face.mjs";
import { SURFACES } from "./mesh.mjs";
import { add, cross, dot, lerp, mul, random, sub, unit } from "./math.mjs";

const DEGREE = Math.PI / 180;
// A direction from the middle of the skull: turned to the left and lifted, in degrees.
export const lookAt = (turned, lifted) => [Math.cos(turned * DEGREE) * Math.cos(lifted * DEGREE), Math.sin(lifted * DEGREE), Math.sin(turned * DEGREE) * Math.cos(lifted * DEGREE)];

// line: the hairline as [turned, lifted] in degrees, from the forehead to the nape.
// bun: { at: [turned, lifted], size, out } in heads. shades(random): colours of a lock.
export function addCombedHair(mesh, face, { middle = [0.14, 0.6, 0], line, locks = 17, bun, color, dark, uv, seed = 4, lift = 0.012, part = [0, 104] }) {
  const s = face.size, r = random(seed), C = mul(middle, s), bones = [["head", 1]];
  const skin = (way) => { const far = add(C, mul(way, s * 1.6)), hit = face.surface.shoot(far, mul(way, -1), s * 1.6); return hit?.at ?? add(C, mul(way, s * 0.45)); };
  const edge = (turned) => { const t = Math.abs(turned); let i = 0; while (i < line.length - 2 && line[i + 1][0] < t) i++; const [a, b] = [line[i], line[i + 1]], f = Math.min(1, (t - a[0]) / (b[0] - a[0])); return lerp(a[1], b[1], f * f * (3 - 2 * f)); };
  const point = (p, options) => mesh.point(add(p, face.at), { surface: SURFACES.hair, bones, ...options });

  // The cap: from the hairline up to the crown.
  mesh.newPart();
  const rows = 9, columns = 36;
  mesh.grid(rows, columns, true, (row, _, c) => {
    const turned = (c / columns) * 360 - 180, low = edge(turned), t = row / (rows - 1), way = lookAt(turned, lerp(low, 90, t)), p = skin(way);
    return { at: add(add(p, mul(way, s * lift * (row === 0 ? 0.1 : 0.8))), face.at), color: row === 0 ? dark : color.map((v) => v * 0.8), uv: uv((c / columns) * 6 % 1, 1 - t), surface: SURFACES.hair, bones };
  }, true);

  // Locks: from the hairline straight back to the bun, side by side, in two thin layers.
  const knot = lookAt(...bun.at);
  for (const z of [1, -1]) for (let layer = 0; layer < 2; layer++) for (let n = 0; n < locks; n++) {
    const f = (n + 0.5 * layer + 0.15) / locks, turned = lerp(2, part[1], f), start = lookAt(turned * z, edge(turned) + 1 + r() * 2), end = unit(add(knot, [0, 0.16 * (0.5 - f), 0.16 * z * f]));
    const angle = Math.acos(Math.min(1, Math.max(-1, dot(start, end)))), path = [], ways = [], steps = 10, shade = 0.86 + r() * 0.24, wave = r() * 6;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, way = unit(add(mul(start, Math.sin((1 - t) * angle)), mul(end, Math.sin(t * angle)))), out = lift + 0.004 + 0.005 * layer + 0.02 * Math.sin(t * Math.PI) ** 0.7 + 0.003 * Math.sin(t * 7 + wave);
      ways.push(way); path.push(add(skin(way), mul(way, s * (k === 0 ? 0.002 : out))));
    }
    mesh.newPart();
    addLock(mesh, path, {
      width: s * (layer ? 0.05 : 0.075) * (0.85 + r() * 0.3), depth: s * 0.024, tip: 0.55, root: 0.5, sides: 5,
      side: (i) => unit(cross(ways[i], sub(path[Math.min(steps, i + 1)], path[Math.max(0, i - 1)]))),
      color: (t, u, v) => color.map((c, i) => (c + (dark[i] - c) * Math.max(0, 0.5 - t * 3)) * shade * (1 + 0.08 * v)), make: (p, { t, color: c, around }) => point(p, { color: c, uv: uv((around * 0.35 + n * 0.21) % 1, t) }),
    });
  }

  // The bun: a ball with a rope of hair wound around it.
  const seat = skin(knot), at = add(seat, mul(knot, s * bun.out)), side = unit(cross([0, 1, 0], knot)), up = cross(knot, side), R = bun.size * s;
  mesh.newPart();
  mesh.grid(10, 18, true, (row, c) => { const a = (row / 9) * Math.PI, b = (c / 18) * Math.PI * 2, x = Math.sin(a) * Math.cos(b), y = Math.sin(a) * Math.sin(b), o = Math.cos(a); return { at: add(add(at, add(add(mul(side, x * R), mul(up, y * R)), mul(knot, o * R * 0.72))), face.at), color: color.map((v) => v * 0.8), uv: uv((b / 6.3) * 3 % 1, row / 9), surface: SURFACES.hair, bones }; }, false);
  for (let n = 0; n < 9; n++) {
    mesh.newPart();
    const path = [], shade = 0.88 + r() * 0.22, start = n * 0.7 + r() * 0.3, turns = 0.62;
    for (let k = 0; k <= 10; k++) { const t = k / 10, a = start + t * turns * Math.PI * 2, wide = R * lerp(1.0, 0.35, t), out = R * lerp(0.1, 0.78, Math.sin(t * 1.57)); path.push(add(at, add(add(mul(side, Math.cos(a) * wide), mul(up, Math.sin(a) * wide)), mul(knot, out)))); }
    addLock(mesh, path, { width: R * 0.4, depth: R * 0.26, tip: 0.35, root: 0.6, sides: 6, side: (i) => unit(sub(path[i], at)), color: (t, u, v) => color.map((c) => c * shade * (1 + 0.1 * v)), make: (p, { t, color: c, around }) => point(p, { color: c, uv: uv((around * 0.35 + n * 0.3) % 1, t) }) });
  }
  return { bun: { at: add(at, face.at), side, up, out: knot, radius: R }, skin: (way) => add(skin(way), face.at) };
}
export { dot };
