// Sews complete clothes for a fighter: shirt or dress with sleeves, and wide trousers.
import { bend, Distance, fitBody } from "./body.mjs";
import { drape, tie, unbend, wrap } from "./cloth.mjs";
import { SURFACES } from "./mesh.mjs";
import { add, clamp, cross, dot, len, mul, smooth, step, sub, unit } from "./math.mjs";
import { poseBones, placesOf, stanceOf } from "./skeleton.mjs";
import { Surface } from "./surface.mjs";

const ARM = /Shoulder|Elbow|Wrist/, LEG = /Hip|Knee|Ankle/;
const TURN = Math.PI * 2;
export const SLEEVES = { left: 4, right: 5 }; // zones of a shirt; 0 cloth, 1 hem, 2 cuffs, 3 front strip

// The body that wears the clothes, standing in its guard.
export class Mannequin {
  constructor(human, { bones, look, girth, sewing = {} }) {
    this.bones = bones; this.places = placesOf(bones);
    this.body = fitBody(human, this.places, girth);
    this.pose = poseBones(bones, stanceOf({ ...look, stance: { ...look.stance, ...sewing } }));
    const used = [...new Set(this.body.faces.flatMap((f) => f.v))], index = new Map(used.map((v, i) => [v, i]));
    const posed = bend(this.body.points, this.body.weights, this.pose);
    this.points = used.map((v) => posed[v]); this.weights = used.map((v) => this.body.weights[v]);
    this.triangles = this.body.faces.flatMap((f) => { const [a, b, c, d] = f.v.map((v) => index.get(v)); return [[a, b, c], [a, c, d]]; });
  }

  // Measures distances to the skin inside a box: everything between two heights.
  measure(cell, from, to, reach = 0.16) {
    this.distance = new Distance(this.points, this.triangles, { cell, reach, box: [[-2, from, -2], [2, to, 2]] });
    return this.distance;
  }

  // The skin triangle closest to a point, and its bones.
  skinAt(p) { const { lo, cell, n, near } = this.distance, g = p.map((x, k) => Math.max(0, Math.min(n[k] - 1, Math.round((x - lo[k]) / cell)))); return near[(g[0] * n[1] + g[1]) * n[2] + g[2]]; }
  boneAt(p) { const list = this.weights[this.triangles[this.skinAt(p)][0]]; let best = list[0]; for (const w of list) if (w[1] > best[1]) best = w; return best[0]; }

  // Where a point of the pose would be if only this bone had moved it.
  rest(bone, p) { const m = this.pose[bone], q = [p[0] - m[3], p[1] - m[7], p[2] - m[11]]; return [m[0] * q[0] + m[4] * q[1] + m[8] * q[2], m[1] * q[0] + m[5] * q[1] + m[9] * q[2], m[2] * q[0] + m[6] * q[1] + m[10] * q[2]]; }
  posed(bone, p) { const m = this.pose[bone]; return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]]; }
  along(bone) { const m = this.pose[bone]; return [m[1], m[5], m[9]]; }
}

const softMin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return b + (a - b) * h - k * h * (1 - h); };

// A shirt or dress. All heights are in metres from the hips; see the fighters for examples.
export function sewShirt(doll, { cell = 0.016, loose, neck, sleeve, hem, flare, belt, slit, trim, grow, bending = 0.06, gravity = 1, steps = 80, seed = 3 }) {
  const { places } = doll, hips = places.hips[1], low = hips - hem, d = doll.measure(cell, low - 0.12, places.head[1] + 0.2);
  const near = Float32Array.from(doll.triangles, (t) => t.reduce((sum, v) => sum + doll.weights[v].reduce((s, [b, w]) => s + (loose[b.replace(/^(left|right)/, "")] ?? loose.torso) * w, 0), 0) / 3);
  // Below the hips the cloth hangs around both legs together: the widest outline of everything above.
  const around = 40, [, ny] = d.n, outline = new Float32Array(ny * around).fill(-9);
  doll.points.forEach((p, i) => {
    if (doll.weights[i].reduce((s, [b, w]) => s + (ARM.test(b) || b === "head" ? 0 : w), 0) < 0.6) return;
    const y = Math.round((p[1] - d.lo[1]) / d.cell); if (y < 0 || y >= ny) return;
    for (let k = 0; k < around; k++) { const a = (k / around) * TURN, s = p[0] * Math.cos(a) + p[2] * Math.sin(a); for (let q = Math.max(0, y - 1); q <= Math.min(ny - 1, y + 1); q++) if (s > outline[q * around + k]) outline[q * around + k] = s; }
  });
  for (let y = ny - 2; y >= 0; y--) for (let k = 0; k < around; k++) outline[y * around + k] = Math.max(outline[y * around + k], outline[(y + 1) * around + k] - 0.14 * cell);
  const garment = wrap(d, (id, x, y, z) => {
    const body = d.values[id] - near[Math.max(0, d.near[id])]; if (y > hips + 0.12) return body;
    const row = Math.round((y - d.lo[1]) / d.cell) * around; let far = -9;
    for (let k = 0; k < around; k++) { const a = (k / around) * TURN, s = x * Math.cos(a) + z * Math.sin(a) - outline[row + k]; if (s > far) far = s; }
    const skirt = far - loose.pelvis - flare * clamp((hips + 0.05 - y) / (hem + 0.05));
    // The shape of the hips fades out below them, or the cloth would get a step there.
    return y < hips - 0.16 ? skirt : softMin(body + 0.12 * step(hips + 0.02, hips - 0.14, y), skirt, 0.03);
  }).relax(3);

  // Openings for the head, the hands and the legs.
  const top = places.head[1];
  garment.cut((p) => { const q = doll.rest("torso", p), bone = doll.boneAt(p); return q[1] < top - 0.13 || ARM.test(bone) || (bone !== "head" && Math.hypot(q[0], q[2]) > neck.width) ? 1 : top + neck.up - neck.slope * q[0] - q[1]; });
  garment.cut((p) => (ARM.test(doll.boneAt(p)) ? 1 : top + 0.1 - doll.rest("torso", p)[1]));
  const sleeveEnd = (side, p) => { const q = doll.rest(`${side}Elbow`, p), w = places[`${side}Wrist`], end = w[1] + sleeve.end; return q[1] > end + 0.15 || Math.hypot(q[0] - w[0], q[2] - w[2]) > (q[1] > end - 0.02 ? 0.085 : 0.13) || !/Elbow|Wrist/.test(doll.boneAt(p)) || !doll.boneAt(p).startsWith(side) ? 1 : q[1] - end; };
  for (const side of ["left", "right"]) garment.cut((p) => sleeveEnd(side, p));
  garment.cut((p) => p[1] - low);
  // Slits at the sides, so the legs can move: front and back hang separately.
  const side = (p) => { const q = doll.rest("pelvis", p); return { x: q[0] - (slit?.at ?? 0), y: hips - p[1], out: Math.abs(p[2]) }; };
  const slitGap = (p) => { if (!slit) return 9; const s = side(p); return s.y < slit.from || s.out < 0.07 ? 9 : Math.abs(s.x) - 0.004 - 0.02 * ((s.y - slit.from) / (hem - slit.from)); };
  if (slit) garment.cut((p) => Math.min(1, slitGap(p)));
  // Borders in another colour or with embroidery: cut along the line, so their edge is clean.
  if (trim?.hem) garment.cut((p) => Math.min(p[1] - low, slitGap(p)) - trim.hem, { drop: false, zone: 1 });
  if (trim?.cuff) for (const s of ["left", "right"]) garment.cut((p) => sleeveEnd(s, p) - trim.cuff, { drop: false, zone: 2 });
  if (trim?.front) garment.cut((p) => { const q = doll.rest("torso", p); return ARM.test(doll.boneAt(p)) || q[0] < 0.03 || q[1] < top - trim.front.down - 0.03 ? 1 : Math.max(Math.abs(q[2]) - trim.front.half, top - trim.front.down - q[1]); }, { drop: false, zone: 3 });

  const holes = garment.rims.filter((r) => r.length > 5).length;
  if (holes !== 4) console.warn(`The shirt has ${holes} open edges instead of 4 (neck, two sleeves, hem).`);

  const way = [0, 0, 0], beltAt = belt && hips + belt.up;
  drape(garment, d, {
    steps, gravity, bending, seed,
    pin: (p) => { if (p[1] < places.leftShoulder[1] - 0.03 || !/torso|Shoulder|head/.test(doll.boneAt(p))) return false; d.at(p[0], p[1], p[2], way); return way[1] > 0.8; },
    grow: (p, w) => { const b = doll.boneAt(p); if (ARM.test(b)) { const c = dot(doll.along(b), w) ** 2; return grow.sleeve[0] + (grow.sleeve[1] - grow.sleeve[0]) * c; } const c = w[1] ** 2, g = p[1] < hips + 0.05 ? grow.skirt : grow.torso; return g[0] + (g[1] - g[0]) * c; },
    gap: (p) => (p[1] < hips - 0.05 ? loose.over ?? 0.012 : 0.006),
    tight: (p) => {
      if (belt && Math.abs(p[1] - beltAt) < belt.half && !ARM.test(doll.boneAt(p))) return belt.far;
      if (sleeve.tight) for (const s of ["left", "right"]) if (sleeveEnd(s, p) < sleeve.cuff) return sleeve.tight;
      return null;
    },
  });
  garment.relax(1, 0.3);
  const cuffs = Array.from({ length: garment.count }, (_, i) => { const p = garment.point(i); return ["left", "right"].some((s) => sleeveEnd(s, p) < sleeve.cuff + 0.012); });
  garment.relax(sleeve.smooth ?? 10, 0.5, (i) => !cuffs[i]);
  const hems = Array.from({ length: garment.count }, (_, i) => Math.min(garment.at[i * 3 + 1] - low, slitGap(garment.point(i))) < (trim?.hem ?? 0.03) + 0.01);
  garment.relax(3, 0.4, (i) => !hems[i]).smoothSeams(4);
  // The skirt follows the legs: one part for each leg, in front and behind.
  const from = hips + 0.05, to = hips - 0.1;
  const change = (p, row) => {
    if (p[1] > from) return row;
    const t = step(from, to, p[1]), out = new Map();
    for (const [b, w] of row) { const name = LEG.test(b) ? "pelvis" : b; out.set(name, (out.get(name) ?? 0) + w * (1 - t)); }
    const l = smooth(0.5 + p[2] / 0.12), f = smooth(0.5 + side(p).x / (slit ? 0.03 : 0.16));
    for (const [b, w] of [["leftFrontSkirt", l * f], ["rightFrontSkirt", (1 - l) * f], ["leftBackSkirt", l * (1 - f)], ["rightBackSkirt", (1 - l) * (1 - f)]]) out.set(b, w * t);
    return out;
  };
  // The seam of a sleeve runs where the arm starts to carry the cloth.
  for (const [s, zone] of [["left", SLEEVES.left], ["right", SLEEVES.right]]) {
    const bones = tie(garment, d, doll.weights, doll.triangles, { change, spread: 14 });
    garment.cut((_, i) => 0.55 - (bones[i]?.reduce((sum, [b, w]) => sum + (b.startsWith(s) && ARM.test(b) ? w : 0), 0) ?? 0), { drop: false, zone, only: (own) => own === 0 });
  }
  garment.bones = tie(garment, d, doll.weights, doll.triangles, { change });
  return garment;
}

// A shawl that lies around the shoulders, open in front. Heights are in metres from the hips.
// away: how far it stays from the skin, so the shirt fits below it. front: [half opening at the neck, how much wider per metre].
// over: the garment it lies on, in the same pose.
// arm: { down, around, deep }: the arms come out this far below the shoulder. With deep it is an armhole that
// ends so many metres below the shoulder, as on a waistcoat.
export function sewShawl(doll, { cell = 0.016, away, loose, neck, low, arm, front, trim, grow, bending = 0.05, gravity = 1.1, steps = 70, seed = 12 }, over) {
  const { places } = doll, hips = places.hips[1], top = places.head[1], d = doll.measure(cell, hips + low.front - 0.2, top + 0.12, 0.2);
  // The body together with what it already wears.
  const worn = Array.from({ length: over.count }, (_, i) => over.point(i)), cloth = new Distance(worn, over.triangles, { like: d, normals: normalsOf(worn, over.triangles) });
  for (let i = 0; i < d.values.length; i++) if (Math.abs(cloth.values[i]) < 0.12 && d.values[i] > -0.02) d.values[i] = Math.min(d.values[i], cloth.values[i]);
  const garment = wrap(d, (id) => d.values[id] - away - loose).relax(4);
  const q = (p) => doll.rest("torso", p);
  garment.cut((p) => { const [x, y, z] = q(p); return y < top - 0.12 ? 1 : Math.hypot(x - neck.at, z) - neck.radius + Math.max(0, top + neck.up - y) * neck.slope; });
  garment.cut((p) => top + (neck.end ?? 0.08) - q(p)[1]);
  // arm.out: nothing hangs below the shoulders further out than this.
  if (arm.out) garment.cut((p) => { const [, y, z] = q(p); return Math.max(y - places.leftShoulder[1] + arm.down, arm.out - Math.abs(z)); });
  // The arms come out below it: everything close to the upper arm is open there.
  garment.cut((p) => (/Elbow|Wrist/.test(doll.boneAt(p)) ? -1 : 1));
  for (const s of ["left", "right"]) garment.cut((p) => { const r = doll.rest(`${s}Shoulder`, p), at = places[`${s}Shoulder`]; return Math.max(r[1] - (at[1] - arm.down), Math.hypot(r[0] - at[0], r[2] - at[2]) - arm.around, arm.deep && !ARM.test(doll.boneAt(p)) ? at[1] - arm.deep - r[1] : -1); });
  garment.biggest(); // without the pieces around the hands
  const hem = (p) => { const [x, y, z] = q(p); return y - hips - low.back - (low.front - low.back) * smooth((x + 0.05) / 0.16) - 0.05 * clamp(Math.abs(z) / 0.2); };
  const opening = (p) => { const [x, y, z] = q(p); return x < 0.03 ? 1 : Math.abs(z) - front[0] - front[1] * clamp(top - y, 0, 1); };
  garment.cut((p) => (ARM.test(doll.boneAt(p)) ? 1 : hem(p))); garment.cut((p) => (ARM.test(doll.boneAt(p)) ? 1 : opening(p)));
  garment.biggest().smoothRims(16);
  if (trim) { const rims = measureRims(garment, Array.from({ length: garment.count }, (_, i) => garment.point(i))); garment.cut((_, i) => rims[i].away - trim, { drop: false, zone: 1 }); }
  const way = [0, 0, 0];
  drape(garment, d, {
    steps, gravity, bending, seed, gap: () => away, tight: () => away + loose * 1.6,
    pin: (p) => { if (p[1] < places.leftShoulder[1] - 0.02) return false; d.at(p[0], p[1], p[2], way); return way[1] > 0.75; },
    grow: (_, w) => grow[0] + (grow[1] - grow[0]) * w[1] ** 2,
  });
  garment.relax(2, 0.35).smoothRims(4).smoothSeams(5);
  garment.bones = tie(garment, d, doll.weights, doll.triangles, { spread: 16, change: (_, row) => { const out = new Map(); for (const [b, w] of row) { const name = /Elbow|Wrist/.test(b) ? b.replace(/Elbow|Wrist/, "Shoulder") : /Hip|Knee|pelvis|head/.test(b) ? "torso" : b; out.set(name, (out.get(name) ?? 0) + w); } return out; } });
  return garment;
}

// Wide trousers, gathered at the ankles.
export function sewTrousers(doll, { cell = 0.017, loose, cuff, top = 0.02, grow, bending = 0.06, gravity = 0.8, steps = 70, trim, seed = 8 }) {
  const { places } = doll, hips = places.hips[1], d = doll.measure(cell, 0.02, hips + 0.2);
  const garment = wrap(d, (id, x, y, z) => {
    const p = [x, y, z], bone = doll.weights[doll.triangles[Math.max(0, d.near[id])][0]].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    if (/Ankle/.test(bone)) return d.values[id] - 0.012;
    const s = z > 0 ? "left" : "right", knee = doll.rest(`${s}Knee`, p)[1], ankle = places.leftAnkle[1] + cuff.up;
    const wide = loose.thigh + (loose.cuff - loose.thigh) * smooth(clamp((places.leftKnee[1] + 0.08 - knee) / (places.leftKnee[1] + 0.08 - ankle)));
    return ARM.test(bone) ? 1 : d.values[id] - (/Knee/.test(bone) ? wide : loose.hips + (loose.thigh - loose.hips) * smooth(clamp((hips + 0.02 - y) / 0.2)));
  }).relax(3);
  const legEnd = (p) => { const s = p[2] > 0 ? "left" : "right"; return p[1] > places.leftKnee[1] + 0.05 ? 1 : doll.rest(`${s}Knee`, p)[1] - places.leftAnkle[1] - cuff.up; };
  garment.cut((p) => hips + top - p[1]); garment.cut(legEnd);
  if (trim) garment.cut((p) => legEnd(p) - trim, { drop: false, zone: 2 });
  drape(garment, d, {
    steps, gravity, bending, seed, pin: (p) => p[1] > hips + top - 0.04,
    grow: (p, w) => { const b = doll.boneAt(p), a = LEG.test(b) && !/Ankle/.test(b) ? doll.along(b) : [0, 1, 0], c = dot(a, w) ** 2; return grow[0] + (grow[1] - grow[0]) * c; },
    gap: () => 0.007, tight: (p) => (legEnd(p) < cuff.high ? cuff.far : null),
  });
  garment.relax(1, 0.3);
  garment.bones = tie(garment, d, doll.weights, doll.triangles, { change: (p, row) => { const out = new Map(); for (const [b, w] of row) { const name = /Ankle/.test(b) ? b.replace("Ankle", "Knee") : b; out.set(name, (out.get(name) ?? 0) + w); } return out; } });
  return garment;
}

// Adds a finished garment to a mesh, standing straight like the game expects it.
// paint(zone, p): { color, surface, lift } of a triangle. tile: metres of one repeat of the weave.
export function addGarment(mesh, garment, doll, { paint, tile, lip = 0.004, keep = null, trousers = false }) {
  const { places, pose } = doll, points = Array.from({ length: garment.count }, (_, i) => garment.point(i));
  const straight = points.map((p, i) => unbend(p, garment.bones[i], pose));
  const normals = normalsOf(points, garment.triangles), rims = measureRims(garment, points);
  const armOf = (i) => { let l = 0, r = 0, k = 0, m = 0; for (const [b, w] of garment.bones[i]) { if (/left(Shoulder|Elbow|Wrist)/.test(b)) l += w; else if (/right(Shoulder|Elbow|Wrist)/.test(b)) r += w; else if (/left(Hip|Knee)/.test(b)) k += w; else if (/right(Hip|Knee)/.test(b)) m += w; } return [l, r, k, m]; };
  const share = points.map((_, i) => armOf(i)), zones = [...new Set(garment.zones)].sort();
  for (const zone of zones) {
    mesh.newPart(); paint(zone, -1).trim?.mesh.newPart();
    const made = new Map();
    garment.triangles.forEach((t, n) => {
      if (garment.zones[n] !== zone || (keep && !keep(t.map((i) => points[i])))) return;
      const limb = zone === SLEEVES.left ? 0 : zone === SLEEVES.right ? 1 : zone === 0 && !trousers ? -1 : [0, 1, 2, 3].findIndex((k) => t.reduce((s, i) => s + share[i][k], 0) / 3 > 0.6), look = paint(zone, limb), target = look.trim?.mesh ?? mesh;
      // The weave runs around the arm, the leg or the chest.
      const axis = limb < 0 ? [0, 0] : [0, limb < 2 ? places.leftShoulder[2] * (limb ? -1 : 1) : places.leftHip[2] * (limb === 3 ? -1 : 1)], turns = Math.round((limb < 0 ? 1.05 : limb < 2 ? 0.42 : 0.62) / tile);
      const uv = t.map((i) => { if (look.trim) { const { along, away, total } = rims[i], times = Math.max(1, Math.round(total / look.trim.repeat)); return [(along / total) * times, look.trim.at(away)]; } if (look.along) { const { along, away } = rims[i]; return [along / tile, away / tile]; } const [x, y, z] = straight[i]; return [(Math.atan2(z - axis[1], x - axis[0]) / TURN) * turns, y / tile]; });
      const whole = look.trim ? Math.max(1, Math.round(rims[t[0]].total / look.trim.repeat)) : look.along ? rims[t[0]].total / tile : turns, most = Math.max(...uv.map((c) => c[0]));
      for (const c of uv) if (most - c[0] > whole / 2) c[0] += whole;
      const ids = t.map((i, k) => {
        const key = `${i},${limb},${uv[k][0] > whole / 2 ? 1 : 0},${Math.round(uv[k][0] * 50)}`;
        if (!made.has(key)) { const id = target.point(look.lift ? unbend(add(points[i], mul(normals[i], look.lift)), garment.bones[i], pose) : straight[i], { uv: uv[k], color: look.color, surface: look.surface ?? SURFACES.cloth, bones: garment.bones[i] }); if (target !== mesh) target.points[id].sewn = true; made.set(key, id); }
        return made.get(key);
      });
      target.triangle(...ids);
    });
  }
  // A narrow strip folded to the inside gives the cloth a visible thickness.
  const near = garment.neighbours();
  for (const ring of garment.rims) {
    if (ring.length < 12 || (keep && !keep(ring.map((i) => points[i])))) continue;
    mesh.newPart();
    const look = paint("lip", -1);
    const rows = [[0, 0, 1], [lip, 0.002, 0.8], [lip * 1.4, 0.022, 0.5]].map(([under, in_, dark]) => ring.map((i, k) => {
      const middle = near[i].reduce((sum, j) => add(sum, mul(points[j], 1 / near[i].length)), [0, 0, 0]), to = sub(middle, points[i]), inwards = unit(sub(to, mul(normals[i], dot(to, normals[i]))));
      return mesh.point(unbend(add(points[i], add(mul(normals[i], -under), mul(inwards, in_))), garment.bones[i], pose), { uv: [(k * 0.016) / tile, in_ / tile], color: look.color, surface: look.surface ?? SURFACES.cloth, bones: garment.bones[i], dark });
    }));
    for (let r = 0; r < 2; r++) for (let k = 0; k < ring.length; k++) { const n = (k + 1) % ring.length; mesh.quad(rows[r][k], rows[r][n], rows[r + 1][n], rows[r + 1][k]); }
  }
  return { points, normals };
}

// Presses a garment in where another one lies on it, so it can't come through when they bend.
export function tuck(garment, over, depth, near = [0.02, 0.05]) {
  const box = near[1], boxes = new Map(), key = (p) => p.map((v) => Math.floor(v / box)).join(), points = Array.from({ length: garment.count }, (_, i) => garment.point(i)), normals = normalsOf(points, garment.triangles);
  for (let i = 0; i < over.count; i++) { const p = over.point(i), k = key(p); if (!boxes.has(k)) boxes.set(k, []); boxes.get(k).push(p); }
  points.forEach((p, i) => {
    let least = 9;
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) for (const q of boxes.get(key([p[0] + x * box, p[1] + y * box, p[2] + z * box])) ?? []) least = Math.min(least, len(sub(p, q)));
    const by = depth * (1 - step(near[0], near[1], least)); if (by > 0) for (let k = 0; k < 3; k++) garment.at[i * 3 + k] -= normals[i][k] * by;
  });
}

// Skin below a garment must never come through: next to an opening it moves a little further
// in, everything else that is covered is left out. lists: other places of the same points,
// such as the shapes of the face.
export function hideSkin(mesh, garment, doll, lists, { depth = 0.018, near = 0.03 } = {}) {
  const straight = Array.from({ length: garment.count }, (_, i) => unbend(garment.point(i), garment.bones[i], doll.pose)), cloth = new Surface(straight, garment.triangles), outside = normalsOf(straight, garment.triangles);
  const normals = mesh.normals(), below = 0.035, covered = mesh.points.map((p, i) => {
    if (p.sewn || p.bones.some(([b, w]) => /Wrist|Ankle/.test(b) && w > 0.5)) return 0; // embroidery lies on the cloth; hands and feet are bare
    const hit = cloth.shoot(sub(p.at, mul(normals[i], below)), normals[i], 0.08);
    if (!hit || hit.weights.reduce((sum, [k, share]) => sum + dot(outside[k], normals[i]) * share, 0) < 0.1) return 0;
    return Math.max(depth, below - hit.far + 0.014); // how far it has to move
  });
  const open = mesh.points.filter((p, i) => !covered[i] && !p.sewn).map((p) => p.at), deep = mesh.points.map((p, i) => covered[i] && !open.some((q) => Math.abs(q[1] - p.at[1]) < near && len(sub(q, p.at)) < near));
  mesh.triangles = mesh.triangles.filter((t) => !t.every((i) => deep[i]));
  mesh.points.forEach((p, i) => {
    if (!covered[i]) return;
    const by = mul(normals[i], -covered[i]); p.at = add(p.at, by);
    for (const list of lists) if (list[i]) list[i] = add(list[i], by);
  });
}

export function normalsOf(points, triangles) {
  const out = points.map(() => [0, 0, 0]);
  for (const t of triangles) { const n = cross(sub(points[t[0]], points[t[1]]), sub(points[t[2]], points[t[1]])); for (const i of t) for (let k = 0; k < 3; k++) out[i][k] += n[k]; }
  return out.map(unit);
}

// For every point: how far along the closest open edge it lies, and how far away from it.
function measureRims(garment, points) {
  const rings = garment.rims.filter((r) => r.length > 11).map((ring) => { const s = [0]; ring.forEach((i, k) => s.push(s[k] + len(sub(points[ring[(k + 1) % ring.length]], points[i])))); return { ring, s, total: s[s.length - 1] }; });
  return points.map((p) => {
    let best = { away: 9, along: 0, total: 1 };
    for (const { ring, s, total } of rings) for (let k = 0; k < ring.length; k++) {
      const a = points[ring[k]]; if (Math.abs(a[1] - p[1]) > best.away + 0.03) continue;
      const b = points[ring[(k + 1) % ring.length]], e = sub(b, a), t = clamp(dot(sub(p, a), e) / (dot(e, e) || 1)), away = len(sub(p, add(a, mul(e, t))));
      if (away < best.away) best = { away, along: s[k] + (s[k + 1] - s[k]) * t, total };
    }
    return best;
  });
}
