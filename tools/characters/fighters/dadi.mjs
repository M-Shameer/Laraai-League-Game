// Dadi Dhamaka: everybody's strict grandmother. Crimson kameez with an embroidered yoke, a big
// pashmina shawl with flowers and a woven border, grey hair in a bun with a jasmine garland, round glasses, gold jewellery and open chappals.
import { DADI_DHAMAKA } from "../../../src/data/fighters/index.ts";
import { addBall, addBangles, addCollar, addEarrings, addFlowers, addGlasses, addSandals, addTail, Seat } from "../dress.mjs";
import { addCombedHair, lookAt } from "../hair.mjs";
import { clamp, linear, step } from "../math.mjs";
import { Mesh, SURFACES } from "../mesh.mjs";
import { onStrip, repeatOf, vine } from "../patterns.mjs";
import { addChappal } from "../props.mjs";
import { simplify } from "../simplify.mjs";
import { Surface } from "../surface.mjs";
import { addGarment, sewShawl, sewShirt, sewTrousers, tuck } from "../tailor.mjs";

const CRIMSON = linear("#96182f"), MAROON = linear("#4d1026"), CREAM = linear("#cdb891"), GOLD = linear("#e2b04a"), GREY = linear("#cbc7c2"), SHADOW = linear("#979189"), JASMINE = linear("#f7f3e4"), GREEN = linear("#1d8a5a");
const lids = (x) => ({ "eye-left-closure": x, "eye-right-closure": x }), narrow = (x) => ({ "eye-left-slit": x, "eye-right-slit": x }), wide = (x) => ({ "eye-left-opened-up": x, "eye-right-opened-up": x });
const frown = (x) => ({ "eyebrows-left-down": x, "eyebrows-right-down": x }), worry = (x) => ({ "eyebrows-left-inner-up": x, "eyebrows-right-inner-up": x }), raise = (x) => ({ "eyebrows-left-extern-up": x, "eyebrows-right-extern-up": x });

export default {
  file: "dadi_dhamaka.glb",
  config: DADI_DHAMAKA,
  body: { gender: "female", old: 0.95, muscle: 0.4, weight: 0.85, looks: { caucasian: 0.62, asian: 0.24, african: 0.14 } },
  details: {
    "head/head-round": 0.55, "head/head-fat-incr": 0.3, "cheek/?-cheek-volume-incr": 0.6, "cheek/?-cheek-bones-incr": 0.3, "nose/nose-hump-incr": 0.45, "nose/nose-point-down": 0.4, "nose/nose-volume-incr": 0.35, "nose/nose-scale-horiz-incr": 0.25,
    "eyes/?-eye-scale-incr": 0.7, "eyes/?-eye-bag-incr": 0.45, "chin/chin-prominent-incr": 0.3, "chin/chin-jaw-drop-incr": 0.2, "ears/?-ear-lobe-incr": 0.7, "ears/?-ear-scale-incr": 0.2,
    "mouth/mouth-laugh-lines-in": 1, "mouth/mouth-scale-horiz-incr": 0.15, "mouth/mouth-angles-down": 0.2, "neck/neck-double-incr": 0.5,
  },
  girth: { torso: [1.3, 1.35], arm: 1.2, hand: 1.2, leg: 1.2, foot: { long: 1.05, high: 0.8, wide: 1.1, out: 0.15 } },
  sewing: { armsOut: 0.9, leftShoulder: 0.6, leftElbow: 0.8, rightShoulder: 0.2, rightElbow: 0.8 },
  expressions: {
    blink: lids(1),
    angry: { ...frown(1.6), ...narrow(0.3), "mouth-compression": 0.9, "nose-compression": 0.4 },
    shout: { "mouth-open": 0.95, "mouth-upward-retraction": 0.3, ...frown(1.3), ...wide(0.5) },
    hurt: { ...lids(0.8), ...worry(1.6), "mouth-retraction": 1.1, "mouth-open": 0.4, "nose-compression": 0.7 },
    smile: { "mouth-corner-puller": 1.3, "mouth-parling": 0.5, ...narrow(0.45), ...raise(0.6) },
  },
  covered: ([x, y, z]) => { const a = Math.atan2(y - 0.6, Math.hypot(x - 0.14, z)), t = Math.abs(Math.atan2(z, x - 0.14)); return a > (t < 1.1 ? 0.98 : t < 1.7 ? 0.62 : 0.2); }, // under the hair
  chest: 0.17, // metres of skin that can be seen below the neck
  lashes: { lower: 0 },
  brows: { line: [[0.652, 0.04], [0.672, 0.08], [0.684, 0.125], [0.672, 0.17], [0.645, 0.205]], thickness: 0.026, count: 46, length: 0.05, color: linear("#a9a49e") },
  limbs: ({ places }) => ({
    sleeve: 0.1, // metres above the wrist
    hand: { keep: (p, bones) => bones.some(([b]) => /leftWrist/.test(b)) || (p[1] < places.leftWrist[1] + 0.1 && p[2] > places.leftShoulder[2] - 0.12 && bones.some(([b]) => /leftElbow/.test(b))) },
    others: [{ keep: (p, bones) => bones.some(([b]) => /leftAnkle|leftKnee/.test(b)) && p[1] < places.leftAnkle[1] + 0.09, lift: 0.015, bonesOf: (p) => { const w = step(places.leftAnkle[1] + 0.04, places.leftAnkle[1] - 0.005, p[1]); return [["leftAnkle", w], ["leftKnee", 1 - w]]; } }],
  }),
  skin: { base: "old_asian_female/old_lightskinned_female_diffuse2.png", tone: "#cf9a6e", contrast: 0.72, eye: { iris: "#4a2c18", iris2: "#8a5a30", white: [0.86, 0.83, 0.78] }, paint: paintFace, trims: vine({ ground: "#7a1028", thread: "#e8b84e", second: "#f3e4bd" }) },

  dress({ doll, places, size, at, face, skin, cloth, sewn, bones, strands, tile, lap }) {
    const hips = places.hips[1], glass = new Mesh("glass");
    const trousers = sewn("trousers", { loose: { hips: 0.008, thigh: 0.034, cuff: 0.03 }, cuff: { up: 0.05, high: 0.012, far: 0.03 }, grow: [0.03, 0.1], top: -0.03 }, sewTrousers);
    simplify(trousers, 3600);
    addGarment(cloth, trousers, doll, { trousers: true, tile, paint: () => ({ color: MAROON }), keep: (t) => t.some((p) => p[1] < hips - 0.24) });
    lap("trousers");
    const border = (height, zone) => ({ trim: { mesh: skin, repeat: repeatOf(height), at: (away) => onStrip(away / height) }, color: [1, 1, 1], lift: 0.0016, surface: [0.5, 0.15, 0] });
    const shirt = sewn("shirt", {
      loose: { torso: 0.018, pelvis: 0.036, Shoulder: 0.024, Elbow: 0.028, Wrist: 0.026, head: 0.01, Hip: 0.03, Knee: 0.03, over: 0.045 },
      neck: { width: 0.16, up: 0.022, slope: 0.46 }, sleeve: { end: 0.095, cuff: 0.045, tight: 0.026 }, hem: 0.42, flare: 0.13,
      slit: { from: 0.24, at: 0 }, trim: { hem: 0.06, cuff: 0.036 }, grow: { torso: [0.03, 0.05], skirt: [0.1, 0], sleeve: [0.03, 0.1] }, gravity: 0.9, bending: 0.05,
    }, sewShirt);
    const shawl = sewn("shawl", { away: 0.016, loose: 0.008, neck: { at: 0.0, radius: 0.155, up: 0, slope: 0.4 }, low: { front: 0.27, back: 0.1 }, arm: { down: 0.17, around: 0.14 }, front: [0.075, 0.09], trim: 0.05, grow: [0.09, 0.05] }, sewShawl, shirt);
    doll.measure(0.016, places.torso[1] + 0.3, places.head[1] + 0.2);
    addCollar(cloth, shirt, doll, { neck: new Surface(skin.points.map((p) => p.at), skin.triangles), height: 0.016, gap: [-1, 0], color: linear("#ffd46b"), edge: linear("#ffd46b"), surface: [0.4, 0.55, 0], tile });
    simplify(shirt, 9500);
    tuck(shirt, shawl, 0.014);
    addGarment(cloth, shirt, doll, { tile, paint: (zone) => (zone === 1 ? border(0.06) : zone === 2 ? border(0.036) : { color: CRIMSON }) });
    lap("shirt");

    simplify(shawl, 6200);
    addGarment(cloth, shawl, doll, { tile, lip: 0.005, paint: (zone) => (zone === 1 ? border(0.05) : { color: zone === "lip" ? MAROON : CREAM, surface: SURFACES.wool }) });
    // Real flowers of thread: a yoke on the kameez, a scattered pattern on the shawl.
    const LEAF = linear("#2f7a55"), chest = (seat, options) => addFlowers(cloth, seat, { color: GOLD, middle: linear("#f3e4bd"), leaf: LEAF, ...options }), shirtSeat = new Seat(shirt, doll), shawlSeat = new Seat(shawl, doll);
    chest(shirtSeat, { size: 0.017, list: [[0.4, 0], [0.355, 0.024], [0.355, -0.024], [0.31, 0], [0.265, 0.024], [0.265, -0.024], [0.22, 0]].map(([up, left]) => ({ up: hips + up, left })) });
    chest(shawlSeat, { size: 0.022, color: linear("#a8243c"), middle: GOLD, list: [[0.44, 0.17], [0.36, 0.2], [0.31, 0.16]].flatMap(([up, left]) => [1, -1].map((z) => ({ up: hips + up, left: left * z }))) });
    chest(shawlSeat, { size: 0.024, color: linear("#a8243c"), middle: GOLD, list: [0.45, 0.37, 0.29, 0.22].flatMap((up, r) => (r % 2 ? [-0.15, -0.05, 0.05, 0.15] : [-0.1, 0, 0.1]).map((left) => ({ up: hips + up, left, back: true }))) });
    const swings = [], seat = new Seat(shirt, doll), dress = Array.from({ length: shirt.count }, (_, i) => seat.straight(shirt.point(i), shirt.bones[i]));
    for (const [name, z] of [["shawlRight", -1], ["shawlLeft", 1]]) {
      const hit = seat.hit(doll.posed("torso", [0.6, hips + 0.42, z * 0.155]), [-doll.pose.torso[0], -doll.pose.torso[4], -doll.pose.torso[8]]), on = seat.straight(hit.at, [["torso", 1]]), from = [on[0] + 0.004, on[1], on[2]], chain = [0, 1, 2].map((i) => `${name}-${i}`), length = 0.52;
      chain.forEach((b, i) => bones.push({ name: b, parent: i ? chain[i - 1] : null, at: i ? [0, -length / 3, 0] : from }));
      swings.push({ joint: "torso", bones: chain, over: z > 0 ? "leftFrontSkirt" : "rightFrontSkirt" });
      // The ends lie on her belly instead of going through it.
      const reach = (y) => dress.reduce((most, p) => (Math.abs(p[1] - y) < 0.03 && Math.abs(p[2] - on[2]) < 0.09 ? Math.max(most, p[0]) : most), 0) + 0.003 + 0.017 * step(on[1] - 0.08, on[1] - 0.2, y), front = (y) => (reach(y - 0.04) + reach(y) + reach(y + 0.04)) / 3;
      addTail(cloth, { at: from, bones: chain, length, width: 0.14, side: [0.25, 0, 0.97 * z], color: CREAM, trim: CRIMSON, trimFrom: 0.84, fringe: { length: 0.04, color: CREAM }, tile, top: 0.75, pleats: 3, depth: 0.014, surface: SURFACES.wool, seed: z > 0 ? 2 : 7, over: front });
    }
    lap("shawl");

    // Hair with a garland of jasmine around the bun.
    const hair = addCombedHair(skin, face, { line: [[0, 50], [30, 46], [55, 33], [72, 14], [88, 6], [112, -2], [140, -20], [180, -30]], bun: { at: [180, 14], size: 0.17, out: 0.05 }, color: GREY, dark: SHADOW, uv: strands });
    const { bun } = hair;
    for (let k = 0; k < 15; k++) { const a = (k / 15) * Math.PI * 2, p = [0, 1, 2].map((i) => bun.at[i] + (bun.side[i] * Math.cos(a) + bun.up[i] * Math.sin(a)) * bun.radius * 1.02 + bun.out[i] * bun.radius * 0.08); addBall(cloth, p, [0.0125, 0.0125, 0.0125], { rows: 5, columns: 6, bump: (w) => 0.22 * Math.sin(w[0] * 9) * Math.sin(w[1] * 9), color: k % 5 === 0 ? linear("#c8324a") : JASMINE, surface: SURFACES.cotton, bones: [["head", 1]] }); }

    addGlasses(cloth, glass, face, { at: [0.578, 0.572, 0.133], radius: 0.098, color: linear("#e9c26a") });
    addEarrings(cloth, face, { at: [0.115, 0.325, 0.334], size: 0.042, color: GOLD });
    const wing = face.front(0.4 * size, -0.062 * size); addBall(cloth, [0, 1, 2].map((i) => wing.at[i] + face.at[i] + wing.normal[i] * 0.002), [0.0032, 0.0036, 0.0036], { rows: 5, columns: 7, color: GOLD, surface: SURFACES.gold, bones: [["head", 1]] });
    addBangles(cloth, doll, [{ up: 0.03, color: GOLD }, { up: 0.043, color: GREEN, surface: [0.12, 0, 0] }, { up: 0.054, color: GOLD }]);
    const foot = doll.body.faces.filter((f) => f.v.every((v) => doll.body.points[v][2] > 0 && doll.body.points[v][1] < places.leftAnkle[1] + 0.02 && doll.body.weights[v].some(([b]) => /leftAnkle/.test(b)))), used = [...new Set(foot.flatMap((f) => f.v))], id = new Map(used.map((v, i) => [v, i]));
    addSandals(cloth, new Surface(used.map((v) => { const [x, y, z] = doll.body.points[v]; return [x, y + 0.015, z]; }), foot.flatMap((f) => { const [a, b, c, d] = f.v.map((v) => id.get(v)); return [[a, b, c], [a, c, d]]; })), places, { color: MAROON, edge: GOLD, sole: linear("#6b4226"), tile });

    // Her chappal: held at the heel, the sole towards whoever deserves it.
    const chappal = new Mesh("chappal", "special"), hand = places.rightWrist;
    addChappal(chappal, { at: [hand[0] - 0.012, hand[1] - 0.06, hand[2]], u: [0.1, -0.995, 0], v: [0, 0, 1], w: [0.995, 0.1, 0] }, { long: 0.36, bones: [["rightWrist", 1]], sole: linear("#5a3018"), bed: linear("#d9a02c"), strap: linear("#a3243b") });
    return { swings, shirt, props: [glass, chappal] };
  },
};

// Wrinkles, age spots, soft lips, a little kajal. p: [forward, up, left] in heads.
function paintFace(c, p, noise) {
  const [x, y, z] = p, side = Math.abs(z), bump = (v, a, b) => Math.exp(-(((v - a) / b) ** 2)), tint = (amount, r, g, b) => { c[0] *= 1 + (r - 1) * amount; c[1] *= 1 + (g - 1) * amount; c[2] *= 1 + (b - 1) * amount; };
  const line = (list, w) => { let d = 9; for (let i = 0; i + 1 < list.length; i++) { const [ay, az] = list[i], [by, bz] = list[i + 1], ey = by - ay, ez = bz - az, t = clamp(((y - ay) * ey + (side - az) * ez) / (ey * ey + ez * ez)); d = Math.min(d, Math.hypot(y - ay - ey * t, side - az - ez * t)); } return Math.exp(-((d / w) ** 2)); };
  let deep = 0;
  // Grey roots, so the edge of the hair is soft.
  const up = Math.atan2(y - 0.6, Math.hypot(x - 0.14, z)), turned = Math.abs(Math.atan2(z, x - 0.14)), root = step(turned < 1.1 ? 0.76 : 0.5 - (turned - 1.1) * 0.7, turned < 1.1 ? 0.92 : 0.68 - (turned - 1.1) * 0.7, up + 0.05 * noise(x * 60, y * 60, z * 60));
  if (root > 0 && turned < 2) for (let k = 0; k < 3; k++) c[k] += (SHADOW[k] * 1.2 - c[k]) * root * 0.7;
  if (x > 0.25) {
    const lips = clamp(1.6 - Math.hypot((y - 0.338) / 0.042, side / 0.105) * 1.25) * step(0.42, 0.47, x);
    tint(lips * 0.75, 1.05, 0.52, 0.55);
    tint(bump(y, 0.47, 0.06) * bump(side, 0.2, 0.08) * 0.3, 1.2, 0.8, 0.78);
    tint(bump(y, 0.525, 0.028) * bump(side, 0.115, 0.06) * 0.35, 0.72, 0.62, 0.68);
    tint(line([[0.578, 0.05], [0.614, 0.09], [0.62, 0.13], [0.6, 0.175]], 0.009) * 0.5, 0.35, 0.3, 0.3);
    const w = line([[0.735, 0], [0.742, 0.09], [0.73, 0.17]], 0.007) + line([[0.775, 0], [0.782, 0.08], [0.77, 0.15]], 0.007) * 0.9 + line([[0.812, 0], [0.816, 0.07]], 0.007) * 0.6 + line([[0.63, 0.018], [0.69, 0.024]], 0.007)
      + line([[0.4, 0.085], [0.33, 0.13], [0.25, 0.145]], 0.01) * 1.2 + line([[0.22, 0.105], [0.16, 0.12]], 0.008) * 0.8 + line([[0.58, 0.205], [0.61, 0.255]], 0.006) + line([[0.565, 0.21], [0.56, 0.262]], 0.006) + line([[0.55, 0.205], [0.515, 0.25]], 0.006) + line([[0.5, 0.07], [0.485, 0.12], [0.5, 0.17]], 0.007) * 0.8;
    tint(clamp(w) * 0.34, 0.62, 0.5, 0.5); deep -= w * 1.6;
    const small = Math.abs(noise(y * 90, side * 16, 4)); tint(clamp(small * 1.4 - 0.7) * bump(y, 0.3, 0.2) * 0.3, 0.8, 0.72, 0.72);
    const spot = clamp(noise(x * 22, y * 22, z * 22 + 5) * 3 - 1.75); tint(spot * 0.3 * step(0.12, 0.2, side), 0.72, 0.62, 0.55);
  }
  return deep;
}
