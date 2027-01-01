// Things a fighter holds during an attack: flat shapes cut out and made thick, with soft edges.
import { add, mul } from "./math.mjs";
import { SURFACES } from "./mesh.mjs";

// Splits a flat outline (a list of [u, v], turning left) into triangles.
function fill(outline) {
  const left = outline.map((_, i) => i), out = [];
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let guard = 0; left.length > 3 && guard < 5000; guard++) {
    const k = guard % left.length, ids = [left[(k + left.length - 1) % left.length], left[k], left[(k + 1) % left.length]], [a, b, c] = ids.map((i) => outline[i]);
    if (turn(a, b, c) <= 0) continue;
    if (left.some((i) => !ids.includes(i) && turn(a, b, outline[i]) >= 0 && turn(b, c, outline[i]) >= 0 && turn(c, a, outline[i]) >= 0)) continue;
    out.push(ids); left.splice(k, 1);
  }
  out.push(left);
  return out;
}

// The outline, moved inwards.
const shrink = (outline, by) => outline.map((p, i) => {
  const a = outline[(i + outline.length - 1) % outline.length], b = outline[(i + 1) % outline.length], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1;
  return [p[0] - (d[1] / l) * by, p[1] + (d[0] / l) * by];
});

// frame: { at, u, v, w } the corner and the three directions; the plate lies in u and v, thick in w.
export function addPlate(mesh, outline, { at, u, v, w }, { from = 0, thick, soft = 0.002, color, surface, bones, tile = 0.85 }) {
  const place = ([a, b], h) => add(at, add(add(mul(u, a), mul(v, b)), mul(w, h))), ring = (line, h, dark = 1) => line.map((p) => mesh.point(place(p, h), { color, surface, bones, dark, uv: [p[0] / tile, p[1] / tile] }));
  const small = shrink(outline, soft), n = outline.length, [low, high] = [from, from + thick];
  const wall = (a, b) => { for (let i = 0; i < n; i++) { const k = (i + 1) % n; mesh.quad(a[i], b[i], b[k], a[k]); } };
  for (const [flat, edge, back] of [[high, high - soft, false], [low, low + soft, true]]) {
    mesh.newPart(); const top = ring(small, flat); for (const [a, b, c] of fill(small)) back ? mesh.triangle(top[a], top[b], top[c]) : mesh.triangle(top[a], top[c], top[b]);
    mesh.newPart(); const inner = ring(small, flat), outer = ring(outline, edge, 0.9); back ? wall(inner, outer) : wall(outer, inner);
  }
  mesh.newPart(); wall(ring(outline, low + soft, 0.8), ring(outline, high - soft, 0.8));
}

const circle = (u, v, r, from, to, steps) => Array.from({ length: steps + 1 }, (_, i) => { const a = from + ((to - from) * i) / steps; return [u + r * Math.cos(a), v + r * Math.sin(a)]; });

// A big combination spanner: a ring at the hand's end, an open jaw at the far end.
export function addSpanner(mesh, frame, { long = 0.42, bones }) {
  const steel = { color: [0.62, 0.64, 0.67], surface: SURFACES.steel, bones }, r = 0.036, head = 0.052, neck = 0.0125;
  const a = Math.asin(neck / r), b = Math.asin(neck / head), end = long - head, tilt = 0.26, gap = 0.021;
  const jaw = [[0.052, -gap], [0.004, -gap], [-0.008, -gap * 0.55], [-0.008, gap * 0.55], [0.004, gap], [0.052, gap]].map(([x, y]) => [end + x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)]);
  const mouth = Math.asin(gap / head);
  const outline = [...circle(0, 0, r, a, Math.PI * 2 - a, 18), ...circle(end, 0, head, Math.PI + b, Math.PI * 2 + tilt - mouth, 10), ...jaw, ...circle(end, 0, head, tilt + mouth, Math.PI - b, 10)];
  addPlate(mesh, outline, frame, { from: -0.008, thick: 0.016, soft: 0.003, ...steel });
  // The hole of the ring and the pressed line along the handle.
  for (const h of [-0.0084, 0.0082]) {
    addPlate(mesh, circle(0, 0, 0.021, 0, Math.PI * 2 * (11 / 12), 11), frame, { from: h, thick: 0.0002, soft: 0.0001, color: [0.03, 0.03, 0.035], surface: SURFACES.cloth, bones });
    addPlate(mesh, [[0.06, -0.005], [end - 0.075, -0.005], [end - 0.075, 0.005], [0.06, 0.005]], frame, { from: h, thick: 0.0002, soft: 0.0001, color: [0.3, 0.31, 0.33], surface: SURFACES.steel, bones });
  }
}

// An open slipper, held at the heel. u: from heel to toe, v: across, w: up through the foot.
export function addChappal(mesh, frame, { long = 0.33, bones, sole, bed, strap }) {
  const half = (t) => 0.045 * long * 3 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.42 * (0.78 + 0.3 * t), steps = 22;
  const foot = (k) => [...Array.from({ length: steps }, (_, i) => { const t = i / steps; return [t * long, -half(t) * k]; }), ...Array.from({ length: steps }, (_, i) => { const t = 1 - i / steps; return [t * long, half(t) * k]; })].filter(([, b], i) => Math.abs(b) > 1e-4 || i === 0 || i === steps);
  addPlate(mesh, foot(1), frame, { from: 0, thick: 0.014, soft: 0.003, color: sole, surface: SURFACES.leather, bones });
  addPlate(mesh, shrink(foot(1), 0.006), frame, { from: 0.014, thick: 0.005, soft: 0.002, color: bed, surface: SURFACES.leather, bones });
  // Two bands from between the toes to the sides of the foot.
  for (const side of [-1, 1]) for (const inside of [0, 1]) {
    mesh.newPart();
    mesh.grid(12, 4, false, (r, c) => { const t = r / 11, across = (c / 4 - 0.5) * (0.018 + 0.026 * t), a = long * (0.8 - 0.36 * t) + across, b = side * (0.004 + 0.05 * long * 2.55 * t ** 0.8), h = 0.017 + 0.034 * Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.07)) ** 0.8 - inside * 0.0025; return { at: add(frame.at, add(add(mul(frame.u, a), mul(frame.v, b)), mul(frame.w, h))), color: strap, surface: SURFACES.leather, bones, uv: [c / 4, t], dark: inside ? 0.5 : 1 }; }, side > 0);
  }
}
