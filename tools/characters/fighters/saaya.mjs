// Siyah Saaya: a masked shadow. Navy and black in many layers: wide trousers, a long tunic with
// silver embroidery, sash, wrapped forearms and shins, a mantle, hood and veil, and a long cloak.
import { SIYAH_SAAYA } from "../../../src/data/fighters/index.ts";
import { addBall, addCollar, addFlowers, addSash, addShoe, addTail, Seat } from "../dress.mjs";
import { clamp, linear, step } from "../math.mjs";
import { Mesh, SURFACES } from "../mesh.mjs";
import { diamonds, onStrip, repeatOf } from "../patterns.mjs";
import { simplify } from "../simplify.mjs";
import { addGarment, sewShawl, sewShirt, sewTrousers, tuck } from "../tailor.mjs";
import { addCloak, addHood, addVeil, addWraps } from "../veil.mjs";
import { unbend } from "../cloth.mjs";

const NIGHT = linear("#1f2546"), INK = linear("#191c2e"), NAVY = linear("#232c58"), STEEL = linear("#4a5688"), SILVER = linear("#c3cae0"), DEEP = linear("#0b0d16"), HAIR = linear("#0f0c0c");
const lids = (x) => ({ "eye-left-closure": x, "eye-right-closure": x }), narrow = (x) => ({ "eye-left-slit": x, "eye-right-slit": x }), wide = (x) => ({ "eye-left-opened-up": x, "eye-right-opened-up": x });
const frown = (x) => ({ "eyebrows-left-down": x, "eyebrows-right-down": x }), worry = (x) => ({ "eyebrows-left-inner-up": x, "eyebrows-right-inner-up": x }), raise = (x) => ({ "eyebrows-left-extern-up": x, "eyebrows-right-extern-up": x });

export default {
  file: "siyah_saaya.glb",
  config: SIYAH_SAAYA,
  body: { gender: "male", old: 0.12, muscle: 0.62, weight: 0.36, looks: { caucasian: 0.55, asian: 0.3, african: 0.15 } },
  details: { "head/head-oval": 0.5, "nose/nose-scale-vert-incr": 0.2, "cheek/?-cheek-bones-incr": 0.6, "eyes/?-eye-scale-incr": 1.2, "eyes/?-eye-height2-incr": 0.9, "eyes/?-eye-height1-incr": 0.5, "eyes/?-eye-height3-incr": 0.5, "eyes/?-eye-corner1-up": 0.35, "eyebrows/eyebrows-trans-up": 0.15, "eyebrows/eyebrows-angle-down": 0.3 },
  girth: { torso: [1.24, 1.2], arm: 1.2, hand: 1.14, leg: 1.12, foot: { long: 1, high: 1, wide: 1, out: 0.1 } },
  sewing: { armsOut: 0.75, leftShoulder: 0.45, leftElbow: 0.6, rightShoulder: 0.25, rightElbow: 0.8 },
  // Only the eyes are seen, so they say everything; the mouth moves the veil just a little.
  expressions: {
    blink: lids(1),
    angry: { ...frown(1.2), ...wide(0.25) },
    shout: { "mouth-open": 0.25, ...frown(1.5), ...wide(0.5) },
    hurt: { ...lids(0.72), ...worry(1.8) },
    smile: { ...narrow(0.6), ...raise(0.8) },
  },
  covered: ([x, y, z]) => y > 0.9 || x < 0.05 || y < 0.24, // under the hood and behind the veil
  chest: 0.05,
  lashes: { lower: 0.8 },
  brows: { line: [[0.632, 0.034], [0.66, 0.075], [0.682, 0.125], [0.676, 0.17], [0.65, 0.212]], thickness: 0.032, count: 60, length: 0.05, color: HAIR },
  limbs: ({ places }) => ({
    sleeve: 0.02,
    hand: { keep: (p, bones) => bones.some(([b]) => /leftWrist/.test(b)) || (p[1] < places.leftWrist[1] + 0.055 && p[2] > places.leftShoulder[2] - 0.12 && bones.some(([b]) => /leftElbow/.test(b))) },
    others: [],
  }),
  skin: { base: "middleage_caucasian_male/middleage_lightskinned_male_diffuse.png", tone: "#b98258", contrast: 0.85, eye: { iris: "#6d7f86", iris2: "#b9c4b4", white: [0.88, 0.86, 0.82] }, paint: paintFace, trims: diamonds({ ground: "#141a34", thread: "#c3cae0", second: "#6b79b5" }) },

  dress({ doll, places, size, at, face, skin, cloth, sewn, bones, tile, lap }) {
    const hips = places.hips[1], straight = (g) => Array.from({ length: g.count }, (_, i) => unbend(g.point(i), g.bones[i], doll.pose));
    const border = (height) => ({ trim: { mesh: skin, repeat: repeatOf(height), at: (away) => onStrip(away / height) }, color: [1, 1, 1], lift: 0.0015, surface: [0.5, 0.15, 0] });
    // Wide trousers, bound at the shins.
    const trousers = sewn("trousers", { loose: { hips: 0.01, thigh: 0.052, cuff: 0.03 }, cuff: { up: 0.1, high: 0.12, far: 0.013 }, grow: [0.12, 0.12], top: -0.03 }, sewTrousers);
    simplify(trousers, 4400);
    const under = new Mesh("under");
    addGarment(under, trousers, doll, { trousers: true, tile, paint: () => ({ color: INK, surface: SURFACES.cotton }), keep: (t) => t.some((p) => p[1] < hips - 0.19) });
    const legs = straight(trousers), shin = [places.leftKnee[0], places.leftKnee[2]];
    addWraps(cloth, legs, { axis: shin, from: places.leftAnkle[1] - 0.005, to: places.leftAnkle[1] + 0.21, bands: 7, bone: "Knee", color: NAVY, dark: DEEP, tile });
    addShoe(cloth, places, { long: 0.29, wide: 0.105, high: 0.1, curl: 0.006, color: DEEP, sole: linear("#07080c"), edge: STEEL, stitch: linear("#39426b"), tile });
    lap("trousers");

    const shirt = sewn("shirt", {
      loose: { torso: 0.014, pelvis: 0.03, Shoulder: 0.026, Elbow: 0.024, Wrist: 0.012, head: 0.01, Hip: 0.03, Knee: 0.03, over: 0.05 },
      neck: { width: 0.16, up: 0.03, slope: 0.45 }, sleeve: { end: 0.012, cuff: 0.11, tight: 0.011 }, hem: 0.4, flare: 0.1,
      belt: { up: 0.13, half: 0.04, far: 0.012 }, slit: { from: 0.16, at: 0 }, trim: { hem: 0.034, cuff: 0.03 },
      grow: { torso: [0.03, 0.05], skirt: [0.12, 0], sleeve: [0.05, 0.14] }, gravity: 0.9, bending: 0.05,
    }, sewShirt);
    const mantle = sewn("mantle", { away: 0.016, loose: 0.009, neck: { at: 0.02, radius: 0.12, up: 0, slope: 0.35, end: 0 }, low: { front: 0.29, back: 0.2 }, arm: { down: 0.17, around: 0.14, out: 0.25 }, front: [-1, 0], trim: 0.034, grow: [0.12, 0.06] }, sewShawl, shirt);
    simplify(shirt, 8600); tuck(shirt, mantle, 0.014);
    addGarment(cloth, shirt, doll, { tile, paint: (zone) => (zone === 1 ? border(0.034) : zone === 2 ? border(0.03) : { color: NIGHT, surface: SURFACES.cotton }) });
    simplify(mantle, 5200);
    addGarment(cloth, mantle, doll, { tile, lip: 0.005, paint: (zone) => (zone === 1 ? border(0.034) : { color: INK, surface: SURFACES.wool }) });
    lap("tunic and mantle");
    const mantleSeat = new Seat(mantle, doll), shirtSeat = new Seat(shirt, doll);
    addFlowers(cloth, mantleSeat, { size: 0.015, color: SILVER.map((v) => v * 0.7), middle: STEEL, leaf: STEEL, petals: 6, list: [[0.47, 0.13], [0.41, 0.17]].flatMap(([up, left]) => [1, -1].map((z) => ({ up: hips + up, left: left * z }))) });
    addFlowers(cloth, mantleSeat, { size: 0.024, color: SILVER, middle: STEEL, leaf: STEEL, petals: 6, list: [[0.47, 0], [0.38, 0.09], [0.38, -0.09], [0.31, 0]].map(([up, left]) => ({ up: hips + up, left, back: true })) });
    const sleeves = straight(shirt), wrist = places.leftWrist;
    addWraps(cloth, sleeves.filter((_, i) => shirt.bones[i].some(([b, w]) => /Elbow|Wrist/.test(b) && w > 0.4)), { axis: [wrist[0], wrist[2]], from: wrist[1] + 0.045, to: wrist[1] + 0.2, bands: 6, bone: "Elbow", color: STEEL.map((v) => v * 0.55), dark: DEEP, tile });

    // Sash with a knot at the hip and two long ends.
    const swings = [], knot = -0.95, sash = addSash(cloth, shirtSeat, { up: 0.13, half: 0.055, color: STEEL.map((v) => v * 0.8), dark: NAVY, knot, tile });
    addBall(cloth, sash.straight, [0.03, 0.028, 0.026], { rows: 8, columns: 12, bump: (w) => 0.1 * Math.sin(w[1] * 9 + w[0] * 5), color: STEEL.map((v) => v * 0.8), surface: SURFACES.silk, bones: sash.bones });
    const end = [sash.straight[0] + 0.004, sash.straight[1] - 0.01, sash.straight[2] - 0.012], chain = [0, 1, 2].map((i) => `sash-${i}`);
    chain.forEach((b, i) => bones.push({ name: b, parent: i ? chain[i - 1] : null, at: i ? [0, -0.46 / 3, 0] : end }));
    swings.push({ joint: "hips", bones: chain, over: "rightFrontSkirt" });
    for (const [length, lean, seed] of [[0.46, 0.08, 1], [0.36, -0.15, 3]]) addTail(cloth, { at: end, bones: chain, length, width: 0.085, side: [0.84, 0, 0.55], color: STEEL.map((v) => v * 0.8), trim: SILVER, trimFrom: 0.93, fringe: { length: 0.03, color: SILVER }, tile, lean, seed });
    lap("sash and wraps");

    // Cowl, hood, veil and a silver chain on the brow.
    const strip = (wide, times) => ({ mesh: skin, wide, times, at: (r) => onStrip(r) });
    addCowl(cloth, { at, size }, { color: INK, dark: DEEP, tile });
    addHood(cloth, face, { line: [[0, 33], [28, 27], [46, 8], [56, -22], [62, -50], [80, -58], [180, -50]], size: [0.5, 0.49, 0.43], color: NIGHT, edge: STEEL, tile, trim: strip(5.5, 14) });
    addVeil(cloth, face, { top: [0.455, 0.5], bottom: [-0.24, -0.02], wide: 72, color: INK, edge: SILVER, tile, trim: strip(0, 4) });
    for (let k = -6; k <= 6; k++) { const z = k * 0.03, hit = face.front((0.8 - 0.03 * Math.abs(k / 6) ** 2) * size, z * size), p = hit.at.map((v, i) => v + face.at[i] + hit.normal[i] * 0.003); addBall(cloth, p, k ? [0.0036, 0.0036, 0.0036] : [0.006, 0.01, 0.007], { rows: 5, columns: 7, color: SILVER, surface: SURFACES.steel, bones: [["head", 1]] }); }

    const cloak = new Mesh("cloak");
    addCloak(cloak, { at: [-0.01, places.leftShoulder[1] + 0.075, 0], length: places.leftShoulder[1] + 0.02, rows: 13, columns: 13, top: [0.115, 0.135], hem: [0.42, 0.46], open: 1.75, color: NIGHT.map((v) => v * 0.8), trim: STEEL, tile });
    // A clasp on each side of the neck holds it.
    for (const z of [1, -1]) addBall(cloth, [0.035, places.leftShoulder[1] + 0.085, z * 0.135], [0.014, 0.011, 0.016], { rows: 7, columns: 12, color: SILVER, surface: SURFACES.steel, bones: [["torso", 1]] });
    lap("hood, veil and cloak");
    return { swings, shirt, props: [under, cloak] };
  },
};

// Soft folds of cloth around the neck.
function addCowl(mesh, { at, size }, { color, dark, tile }) {
  const bones = [["torso", 0.6], ["head", 0.4]];
  for (let w = 0; w < 4; w++) {
    mesh.newPart();
    mesh.grid(7, 32, true, (r, c) => { const a = (c / 32) * Math.PI * 2, t = 1 - r / 3, f = Math.cos(a), wide = 1.1 - 0.09 * w, bulge = 0.055 * Math.sqrt(Math.max(0, 1 - t * t)), wave = 0.012 * Math.sin(a * 3 + w * 2); return { at: [at[0] + (0.03 + f * (0.36 * wide + bulge)) * size, at[1] + (-0.06 + 0.075 * w - 0.05 * f + t * 0.055 + wave) * size, at[2] + Math.sin(a) * (0.36 * wide + bulge) * size], color: t < -0.4 ? dark : color, uv: [(a * size * 0.36) / tile, (t * 0.05) / tile], surface: SURFACES.wool, bones }; }, true);
  }
}

// Kohl around the eyes, a shadow from the hood. p: [forward, up, left] in heads.
function paintFace(c, p, noise) {
  const [x, y, z] = p, side = Math.abs(z), bump = (v, a, b) => Math.exp(-(((v - a) / b) ** 2)), tint = (amount, r, g, b) => { c[0] *= 1 + (r - 1) * amount; c[1] *= 1 + (g - 1) * amount; c[2] *= 1 + (b - 1) * amount; };
  const line = (list, w) => { let d = 9; for (let i = 0; i + 1 < list.length; i++) { const [ay, az] = list[i], [by, bz] = list[i + 1], ey = by - ay, ez = bz - az, t = clamp(((y - ay) * ey + (side - az) * ez) / (ey * ey + ez * ez)); d = Math.min(d, Math.hypot(y - ay - ey * t, side - az - ez * t)); } return Math.exp(-((d / w) ** 2)); };
  let deep = 0;
  if (x > 0.25) {
    tint(clamp(1.15 * Math.exp(-(((y - 0.548) / 0.05) ** 2) - ((side - 0.128) / 0.085) ** 2)) * 0.62, 0.3, 0.24, 0.26); // smoky lids
    tint(line([[0.55, 0.19], [0.565, 0.225], [0.585, 0.262]], 0.009) * 0.85, 0.12, 0.1, 0.12); // drawn out to the temple
    tint(line([[0.632, 0.034], [0.66, 0.075], [0.682, 0.125], [0.676, 0.17], [0.65, 0.212]], 0.016) * 0.7, 0.25, 0.2, 0.2);
    const w = line([[0.62, 0.02], [0.665, 0.024]], 0.006); tint(w * 0.3, 0.6, 0.5, 0.5); deep -= w;
    tint(clamp(noise(x * 40, y * 40, z * 40)) * 0.08, 0.85, 0.8, 0.8);
  }
  tint(step(0.74, 0.9, y) * 0.5, 0.5, 0.48, 0.55);
  return deep;
}
