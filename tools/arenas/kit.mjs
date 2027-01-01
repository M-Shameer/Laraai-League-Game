// Things that several places use: colours, stone, plants and lamps.
import { Shape } from "./geometry.mjs";
import { cloud, hash, makeRandom, mix, noise, repeat, step } from "./noise.mjs";

export const TURN = Math.PI * 2;
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// "#rrggbb" as amounts of light, the way the light calculation needs it.
export function hex(text) { const n = parseInt(text.slice(1), 16); return [16, 8, 0].map((k) => { const v = ((n >> k) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); }
export const colour = (s, c, k = 1) => { s.r = Math.min(0.9, c[0] * k); s.g = Math.min(0.9, c[1] * k); s.b = Math.min(0.9, c[2] * k); };

// ---- Surfaces ----

// Something smooth: plaster, concrete, metal. vary: how blotchy it is. streaks: dirt that rain washed down.
export function plain(color, { vary = 0.12, size = 1.6, streaks = 0, metal = 0, mirror = 0 } = {}) {
  const base = hex(color);
  return (s) => {
    let k = 1 + (cloud(s.u / size + s.seed, s.v / size, 3) - 0.5) * 2 * vary;
    if (streaks) k *= 1 - streaks * step(0.5, 0.75, cloud(s.u * 1.7 + s.seed, s.v * 0.1, 9));
    colour(s, base, k); s.metal = metal; s.mirror = mirror;
  };
}

// Blocks, bricks or slabs of size [wide, high]. bond: how far each row is moved, as a part of a
// block. other: a second colour, for `part` of all blocks. depth: how deep the joints are.
export function masonry(color, { size: [w, h] = [0.6, 0.3], gap = 0.008, vary = 0.14, bond = 0.5, stains = 0.2, streaks = 0, joint = 0.55, depth = 0.006, rough = 0, other = color, part = 0, mirror = 0 } = {}) {
  const base = hex(color), second = hex(other);
  const edge = (u, v) => { const row = Math.floor(v / h), x = repeat(u + row * bond * w, w), y = v - row * h; return Math.min(x, w - x, y, h - y); };
  return (s) => {
    const row = Math.floor(s.v / h), column = Math.floor((s.u + row * bond * w) / w);
    let k = 1 + (hash(column, row, 7) - 0.5) * 2 * vary + (cloud(s.u * 0.42 + s.seed, s.v * 0.42, 3) - 0.5) * 2 * stains + (noise(s.u * 14, s.v * 14) - 0.5) * 0.12;
    if (streaks) k *= 1 - streaks * step(0.5, 0.78, cloud(s.u * 1.4 + s.seed, s.v * 0.09, 9));
    if (edge(s.u, s.v) < gap) k *= joint;
    colour(s, hash(column, row, 3) < part ? second : base, Math.max(0.04, k)); s.mirror = mirror;
    if (s.far < 70 && depth) s.relief((u, v) => depth * step(0, gap * 2.5, edge(u, v)) + (rough ? rough * cloud(u * 5, v * 5, 4) : 0));
  };
}

// stripes: metres between the tracks of the mower.
export function lawn(dark = "#3f5a26", light = "#7d9140", { stripes = 0, dry = 0.25 } = {}) {
  const a = hex(dark), b = hex(light), straw = hex("#a08f55");
  return (s) => {
    let t = 0.6 * cloud(s.x * 0.35, s.z * 0.35, 2) + 0.4 * cloud(s.x * 7, s.z * 7, 5); if (stripes) t += Math.sin((s.x * TURN) / stripes) > 0 ? 0.09 : -0.09;
    const d = dry * step(0.52, 0.78, cloud(s.x * 0.16 + 40, s.z * 0.16, 8)), k = 0.75 + 0.5 * noise(s.x * 21, s.z * 21);
    for (const [name, i] of [["r", 0], ["g", 1], ["b", 2]]) s[name] = mix(mix(a[i], b[i], t), straw[i], d) * k;
  };
}

// Still water. It mostly shows what is behind it, more so the flatter one looks at it.
export function water(color, { eye = 1.5, clear = 0.94 } = {}) {
  const base = hex(color);
  return (s) => { const c = eye / Math.max(eye, s.far); colour(s, base); s.mirror = clear * (0.06 + 0.94 * (1 - c) ** 4); };
}

export function leafy(dark, light, { thin = 0.6 } = {}) {
  const a = hex(dark), b = hex(light);
  return (s) => { const t = hash(Math.floor(s.u + 0.5), 5), k = 0.72 + 0.56 * noise(s.x * 0.55, s.y * 0.55, s.z * 0.55); s.r = mix(a[0], b[0], t) * k; s.g = mix(a[1], b[1], t) * k; s.b = mix(a[2], b[2], t) * k; s.thin = thin; };
}

export function bark(color = "#6b5743") { const base = hex(color); return (s) => colour(s, base, 0.6 + 0.8 * cloud(s.u * 9, s.v * 1.6, 6)); }

// Something that gives off light. light: [red, green, blue].
export function shining(light) { return (s) => { s.r = s.g = s.b = 0.5; s.glow = [...light]; }; }

// ---- Shapes ----

// A round bar along some points: branches, rails, cables.
export function tube(shape, points, radii, paint, around = 7) {
  const rows = points.length - 1, lengths = [0]; for (let i = 1; i <= rows; i++) lengths.push(lengths[i - 1] + Math.hypot(...points[i].map((v, k) => v - points[i - 1][k])));
  let side = null; const frames = points.map((_, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(rows, i + 1)], d = unit(b.map((v, k) => v - a[k])), x = unit(cross(side ?? (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]), d)); side = cross(d, x); return [x, side]; });
  shape.sheet(rows, around, (r, c) => { const i = Math.round(r * rows), a = c * TURN, [x, y] = frames[i], R = Array.isArray(radii) ? radii[i] : radii; return [...points[i].map((v, k) => v + (x[k] * Math.cos(a) + y[k] * Math.sin(a)) * R), a * R, lengths[i]]; }, paint);
  return shape;
}

let leafNumber = 0;
// One leaf from p along `way`. Its number is kept in u, so every leaf can have its own colour.
export function leaf(shape, p, way, side, long, wide, paint) {
  const n = ++leafNumber, at = (a, b) => shape.point(p[0] + way[0] * long * a + side[0] * wide * b, p[1] + way[1] * long * a + side[1] * wide * b, p[2] + way[2] * long * a + side[2] * wide * b, n, a);
  const [a, b, c, d] = [at(0, 0), at(0.45, 0.5), at(1, 0), at(0.45, -0.5)]; shape.triangle(a, b, c, paint); shape.triangle(a, c, d, paint);
}
const anyWay = (random) => { const h = random() * 2 - 1, a = random() * TURN, r = Math.sqrt(1 - h * h); return [Math.cos(a) * r, h, Math.sin(a) * r]; };

// Leaves in a round cloud, more of them towards its outside.
export function leafCloud(shape, [x, y, z], [rx, ry, rz], count, size, paint, random, flat = 0.4) {
  for (let i = 0; i < count; i++) {
    const w = anyWay(random), r = 0.35 + 0.65 * Math.sqrt(random()), way = unit(anyWay(random).map((v, k) => v * 0.8 + w[k] * 0.7 - (k === 1 ? 0.25 : 0))), side = unit(cross(way, unit(anyWay(random).map((v, k) => v * (1 - flat) + (k === 1 ? flat : 0)))));
    leaf(shape, [x + w[0] * rx * r, y + w[1] * ry * r, z + w[2] * rz * r], way, side, size * (0.7 + random() * 0.6), size * 0.55, paint);
  }
}

// ---- Plants. All stand at 0, 0, 0 and are put into the place with at, turn and scale. ----

// A tree with a wide crown, like neem or shisham.
export function broadTree({ seed, height = 10, wide = 9, leaves = 15000, size = 0.26, leafPaint, barkPaint }) {
  const random = makeRandom(seed), between = (a, b) => a + (b - a) * random(), wood = new Shape(), ends = [];
  const grow = (from, way, long, thick, depth) => {
    const points = [from], radii = [thick]; let p = from, d = way;
    for (let i = 1; i <= 4; i++) { d = unit([d[0] + between(-0.22, 0.22), d[1] + between(-0.1, 0.2), d[2] + between(-0.22, 0.22)]); p = p.map((v, k) => v + (d[k] * long) / 4); points.push(p); radii.push(thick * (1 - i * 0.12)); }
    tube(wood, points, radii, barkPaint, depth ? 5 : 9); if (depth === 2) { ends.push(p); return; } if (depth === 1) ends.push(points[3]);
    const n = depth ? 3 : 6, start = random() * TURN;
    for (let i = 0; i < n; i++) { const a = start + (i / n) * TURN + between(-0.35, 0.35), out = depth ? between(0.5, 1) : between(0.7, 1.25); grow(depth ? points[2 + (i % 3)] : points[3 + (i % 2)], unit([Math.cos(a) * out + d[0] * 0.5, between(0.35, 1), Math.sin(a) * out + d[2] * 0.5]), long * between(0.6, 0.9), thick * 0.5, depth + 1); }
  };
  grow([0, -0.4, 0], [0, 1, 0], 1, 0.075, 0);
  // Stretch the branches to the wanted size, then add the leaves.
  let top = 0, out = 0; for (const [x, y, z] of ends) { top = Math.max(top, y); out = Math.max(out, Math.hypot(x, z)); }
  const r = wide * 0.17, kx = (wide / 2 - r) / out, ky = (height - r * 0.8) / top, shape = new Shape().add(wood, { scale: [kx, ky, kx] });
  for (const [x, y, z] of ends) leafCloud(shape, [x * kx, y * ky, z * kx], [r * between(0.8, 1.25), r * between(0.6, 0.9), r * between(0.8, 1.25)], Math.round(leaves / ends.length), size, leafPaint, random);
  return shape;
}

// The slim, tall "ashoka" that stands in rows in Pakistani parks: long leaves that hang down.
export function ashokaTree({ seed, height = 9, wide = 1.7, leaves = 15000, leafPaint, barkPaint }) {
  const random = makeRandom(seed), shape = new Shape(); tube(shape, [[0, -0.3, 0], [0, height * 0.5, 0], [0, height * 0.95, 0]], [0.13, 0.09, 0.02], barkPaint);
  for (let i = 0; i < leaves; i++) {
    const t = random() ** 1.05, a = random() * TURN, bump = 0.62 + 0.62 * noise(Math.cos(a) * 1.6 + seed, t * 6, Math.sin(a) * 1.6), r = (wide / 2) * bump * (1 - t ** 4.5) * (0.55 + 0.45 * Math.min(1, t * 9)) * (0.55 + 0.45 * Math.sqrt(random())) + 0.03;
    const way = unit([Math.cos(a) * 0.45 + (random() - 0.5) * 0.5, -1, Math.sin(a) * 0.45 + (random() - 0.5) * 0.5]); leaf(shape, [Math.cos(a) * r, 0.55 + t * (height - 0.55), Math.sin(a) * r], way, unit(cross(way, anyWay(random))), 0.27, 0.075, leafPaint);
  }
  return shape;
}

// A date palm.
export function palm({ seed, height = 8, leafPaint, barkPaint }) {
  const random = makeRandom(seed), shape = new Shape(), lean = random() * TURN, trunk = [], radii = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; trunk.push([Math.cos(lean) * 0.5 * t * t, -0.3 + t * (height - 1.6), Math.sin(lean) * 0.5 * t * t]); radii.push(0.25 - 0.05 * t + (i % 2) * 0.03); }
  tube(shape, trunk, radii, barkPaint, 10); const top = trunk[14];
  for (let f = 0; f < 44; f++) {
    const a = f * 2.4, t = f / 44, out = [Math.cos(a), 0, Math.sin(a)], long = 2.5 + random() * 0.7; let lift = 1.35 - t * 1.95, p = [...top]; const points = [p];
    for (let i = 0; i < 12; i++) { lift -= 0.1 + i * 0.008; p = p.map((v, k) => v + ((out[k] * Math.cos(lift) + (k === 1 ? Math.sin(lift) : 0)) * long) / 12); points.push(p); }
    tube(shape, points, points.map((_, i) => 0.028 - i * 0.002), leafPaint, 4); const across = [-out[2], 0, out[0]];
    for (let i = 1; i < 12; i++) for (let j = 0; j < 4; j++) for (const s of [-1, 1]) { const d = unit(points[i].map((v, k) => v - points[i - 1][k])), q = points[i - 1].map((v, k) => v + d[k] * (long / 12) * (j / 4)), size = 0.62 * Math.sin(((i + j / 4) / 13) * Math.PI) ** 0.5; leaf(shape, q, unit(across.map((v, k) => v * s + d[k] * 0.75 - (k === 1 ? 0.28 : 0))), unit([d[0], d[1] + 0.4, d[2]]), size, 0.055, leafPaint); }
  }
  return shape;
}

// A clipped hedge, 2 metres long. The dark box inside keeps the light from shining through.
export function hedge({ seed, high = 0.9, deep = 1, count = 5200, size = 0.085, leafPaint, inside }) {
  const random = makeRandom(seed), shape = new Shape(); shape.box([0, 0, 0], [1.86, high - 0.08, deep - 0.16], inside);
  const sides = [[2, deep], [2, high], [2, high], [deep, high], [deep, high]], all = sides.reduce((sum, [a, b]) => sum + a * b, 0);
  sides.forEach(([a, b], k) => { for (let i = 0; i < (count * a * b) / all; i++) {
    const u = (random() - 0.5) * a, v = random() * b, in_ = random() ** 2 * 0.1, out = k % 2 ? -1 : 1, p = k === 0 ? [u, high - in_, v - deep / 2] : k < 3 ? [u, v, out * (deep / 2 - in_)] : [out * (1 - in_), v, u];
    const way = unit([random() - 0.5 + (k > 2 ? out * 0.5 : 0), random() * 0.9, random() - 0.5 + (k === 1 || k === 2 ? out * 0.5 : 0)]); leaf(shape, p, way, unit(cross(way, anyWay(random))), size, size * 0.6, leafPaint);
  } });
  return shape;
}

// A low bed of flowers, 2 metres long.
export function flowers({ seed, high = 0.34, deep = 0.6, count = 1500, leafPaint, flowerPaint }) {
  const random = makeRandom(seed), shape = new Shape();
  for (let i = 0; i < count; i++) { const isFlower = i % 3 === 0, p = [(random() - 0.5) * 2, high * (isFlower ? 0.8 + random() * 0.3 : random() * 0.85), (random() - 0.5) * deep], way = isFlower ? unit([random() - 0.5, 0.25, random() - 0.5]) : unit([random() - 0.5, 0.9, random() - 0.5]); leaf(shape, p, way, unit(cross(way, [random() - 0.5, isFlower ? 1.5 : 0.3, random() - 0.5])), isFlower ? 0.08 : 0.12, isFlower ? 0.08 : 0.035, isFlower ? flowerPaint : leafPaint); }
  return shape;
}

// ---- Parts of buildings ----

// The outline of a pointed arch from its left foot to its right one, as [x, y].
// half: half its width. spring: where it starts to bend. cusps: how many scallops it has.
export function arch(half, spring, top, { cusps = 0, bite = 0.1, pieces = 40 } = {}) {
  const points = [[-half, 0]];
  for (let i = 0; i <= pieces; i++) {
    const a = (i / pieces - 0.5) * Math.PI, x = Math.sin(a), y = (1 - Math.abs(x) ** 1.35) ** 0.62, k = cusps ? 1 - bite * (1 - Math.abs(Math.sin((i / pieces) * cusps * Math.PI))) : 1;
    points.push([x * half * k, spring + y * (top - spring) * k]);
  }
  points.push([half, 0]); return points;
}

// A piece of wall that faces the player, with an arched opening. [x, y, z] is the middle of its foot.
export function archWall(shape, [x, y, z], { wide, high, outline, deep = 1, paint, inside = paint, back = inside }) {
  const half = -outline[0][0], n = outline.length - 1, p = (c) => outline[Math.round(c * n)], inner = outline.slice(1, -1), m = inner.length - 1, q = (c) => inner[Math.round(c * m)];
  for (const side of [-1, 1]) { const [a, b] = side < 0 ? [-wide / 2, -half] : [half, wide / 2]; if (b - a > 1e-3) shape.quad([x + a, y, z], [x + b, y, z], [x + b, y + high, z], [x + a, y + high, z], paint, [x + a, y]); }
  shape.sheet(1, m, (r, c) => { const [a, b] = q(c), h = r ? high : b; return [x + a, y + h, z, x + a, y + h]; }, paint);
  shape.sheet(n, 1, (r, c) => { const [a, b] = p(r); return [x + a, y + b, z + c * deep, c * deep, b + a]; }, inside, { smooth: false });
  if (back) shape.quad([x - half, y, z + deep], [x + half, y, z + deep], [x + half, y + high, z + deep], [x - half, y + high, z + deep], back, [x - half, y]);
}

// A row of small pointed battlements that faces the player.
export function battlements(shape, [x, y, z], long, { wide = 0.9, high = 1.1, deep = 0.4, paint }) {
  const n = Math.max(1, Math.round(long / (wide * 1.12))), part = long / n, w = wide / 2;
  const outline = [[-w, 0], [-w * 1.02, high * 0.5], [-w * 0.7, high * 0.72], [-w * 0.25, high * 0.86], [0, high], [w * 0.25, high * 0.86], [w * 0.7, high * 0.72], [w * 1.02, high * 0.5], [w, 0]];
  for (let i = 0; i < n; i++) { const m = x - long / 2 + (i + 0.5) * part;
    for (const d of [0, deep]) shape.sheet(1, 8, (r, c) => { const [a, b] = outline[Math.round(c * 8)]; return [m + a, y + (r ? b : 0), z + d, m + a, b]; }, paint, { smooth: false });
    shape.sheet(8, 1, (r, c) => { const [a, b] = outline[Math.round(r * 8)]; return [m + a, y + b, z + c * deep, c * deep, b]; }, paint, { smooth: false });
  }
}

// A small open pavilion under a dome, as it stands on towers. r: metres from the middle to a side.
export function chhatri(shape, [x, y, z], r, { stone, dome, metal, sides = 8, high = r * 1.5 }) {
  shape.lathe([x, y, z], [[r * 1.12, 0], [r * 1.12, r * 0.14], [0, r * 0.14]], stone, { sides });
  shape.lathe([x, y, z], [[r * 0.52, 0], [r * 0.52, high]], stone, { sides });
  for (let i = 0; i < sides; i++) { const a = ((i + 0.5) / sides) * TURN; shape.box([x + Math.sin(a) * r * 0.98, y, z - Math.cos(a) * r * 0.98], [r * 0.17, high, r * 0.17], stone, { turn: a }); }
  shape.lathe([x, y + high * 0.8, z], [[r * 0.97, 0], [r * 1.05, high * 0.2], [r * 1.45, high * 0.14], [r * 1.45, high * 0.2], [r * 1.05, high * 0.32], [r * 1.05, high * 0.4]], stone, { sides });
  shape.lathe([x, y + high * 1.18, z], [[r * 0.96, 0], [r * 1.02, r * 0.3], [r * 0.95, r * 0.62], [r * 0.68, r * 0.95], [r * 0.3, r * 1.14], [r * 0.08, r * 1.28], [0, r * 1.3]], dome, { around: 20 });
  shape.lathe([x, y + high * 1.18 + r * 1.25, z], [[r * 0.05, 0], [r * 0.11, r * 0.12], [r * 0.04, r * 0.24], [r * 0.08, r * 0.34], [r * 0.02, r * 0.45], [0, r * 0.8]], metal, { around: 8 });
}

// ---- Life ----

// Somebody in shalwar kameez, for the distance.
export function person({ kameez, shalwar, skin, hair, tall = 1.7 }) {
  const shape = new Shape(), k = tall / 1.7, scale = (list) => list.map(([r, h]) => [r * k, h * k]);
  for (const s of [-1, 1]) { tube(shape, [[s * 0.09 * k, 0, 0], [s * 0.1 * k, 0.5 * k, 0]], [0.065 * k, 0.09 * k], shalwar, 8); tube(shape, [[s * 0.2 * k, 1.38 * k, 0], [s * 0.26 * k, 1.1 * k, 0], [s * 0.25 * k, 0.8 * k, -0.05 * k]], [0.065 * k, 0.06 * k, 0.045 * k], kameez, 8); }
  const body = new Shape(); body.lathe([0, 0, 0], scale([[0.21, 0.42], [0.2, 0.7], [0.175, 1], [0.2, 1.3], [0.17, 1.41], [0.06, 1.47]]), kameez, { around: 14 }); shape.add(body, { scale: [1.05, 1, 0.72] });
  shape.lathe([0, 0, 0], scale([[0.055, 1.42], [0.06, 1.5], [0.09, 1.55], [0.1, 1.62], [0.085, 1.7], [0.04, 1.745], [0, 1.75]]), skin, { around: 12 });
  shape.lathe([0, 0, 0.012], scale([[0.106, 1.62], [0.096, 1.7], [0.05, 1.755], [0, 1.765]]), hair, { around: 12 });
  return shape;
}

// A pigeon that stands or pecks.
export function pigeon({ body, dark, isEating = false }) {
  const shape = new Shape(); tube(shape, [[-0.2, 0.1, 0], [-0.1, 0.12, 0], [0, 0.14, 0], [0.08, 0.17, 0], [0.12, 0.19, 0]], [0.02, 0.045, 0.07, 0.06, 0.03], body, 8);
  tube(shape, isEating ? [[0.09, 0.17, 0], [0.15, 0.12, 0], [0.18, 0.06, 0], [0.19, 0.02, 0]] : [[0.08, 0.18, 0], [0.12, 0.25, 0], [0.15, 0.28, 0], [0.2, 0.27, 0]], [0.04, 0.028, 0.026, 0.005], dark, 7);
  for (const s of [-1, 1]) tube(shape, [[0, 0, s * 0.025], [0, 0.1, s * 0.025]], 0.006, dark, 4);
  return shape;
}

// ---- Lamps ----

// A park lamp with two round lights. Its lights are at [+-0.42, high, 0].
export function parkLamp({ high = 3.6, iron, light }) {
  const shape = new Shape(); shape.lathe([0, 0, 0], [[0.2, 0], [0.2, 0.1], [0.13, 0.14], [0.11, 0.5], [0.06, 0.62], [0.045, high - 0.3], [0.07, high - 0.27], [0.03, high - 0.1], [0.012, high + 0.12], [0, high + 0.14]], iron, { around: 12 });
  for (const s of [-1, 1]) { tube(shape, [[0, high - 0.34, 0], [s * 0.2, high - 0.4, 0], [s * 0.4, high - 0.34, 0], [s * 0.42, high - 0.2, 0]], 0.022, iron, 6); shape.lathe([s * 0.42, high - 0.22, 0], [[0, 0], [0.07, 0.01], [0.09, 0.04]], iron, { around: 10 }); shape.lathe([s * 0.42, high - 0.18, 0], [[0.05, 0], [0.13, 0.06], [0.165, 0.16], [0.13, 0.27], [0.05, 0.32], [0, 0.325]], light, { around: 14 }); }
  return shape;
}

// The same thing many times along a line. step: metres between two of them.
export function row(shape, layer, from, to, step, { turn = 0, scale = 1, jitter = 0, seed = 1 } = {}) {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]), n = Math.max(1, Math.round(long / step)), random = makeRandom(seed), shapes = [shape].flat();
  return Array.from({ length: n + 1 }, (_, i) => ({ shape: shapes[Math.floor(random() * shapes.length)], layer, at: from.map((v, k) => v + ((to[k] - v) * i) / n + (k === 1 ? 0 : (random() - 0.5) * jitter)), turn: turn === "any" ? random() * TURN : turn, scale: scale * (1 + (random() - 0.5) * jitter * 0.15), seed: Math.floor(random() * 100) }));
}
