// Ustaad Bijli: a proud electrician from the old city. Long blue kurta, wide cream shalwar, dark
// embroidered waistcoat, yellow turban with a fan, yellow sash, khussa shoes and a big moustache.
import { USTAAD_BIJLI } from "../../../src/data/fighters/index.ts";
import { addButtons, addCollar, addFan, addFlowers, addSash, addShoe, addTail, addTurban, Seat } from "../dress.mjs";
import { addMoustache } from "../face.mjs";
import { add, clamp, cross, linear, mul, step, unit } from "../math.mjs";
import { Mesh, SURFACES } from "../mesh.mjs";
import { Surface } from "../surface.mjs";
import { diamonds, onStrip, repeatOf } from "../patterns.mjs";
import { addSpanner } from "../props.mjs";
import { simplify } from "../simplify.mjs";
import { addGarment, sewShawl, sewShirt, sewTrousers, tuck } from "../tailor.mjs";

const BLUE = linear("#2c62a6"), NAVY = linear("#17386f"), WAISTCOAT = linear("#2a1d1a"), YELLOW = linear("#e2a51f"), RED = linear("#a81f2e"), OCHRE = linear("#c98a10"), CREAM = linear("#ece4d0"), DARK_HAIR = linear("#1d1510");
const lids = (x) => ({ "eye-left-closure": x, "eye-right-closure": x }), narrow = (x) => ({ "eye-left-slit": x, "eye-right-slit": x }), wide = (x) => ({ "eye-left-opened-up": x, "eye-right-opened-up": x });
const frown = (x) => ({ "eyebrows-left-down": x, "eyebrows-right-down": x }), worry = (x) => ({ "eyebrows-left-inner-up": x, "eyebrows-right-inner-up": x });
const snarl = (x) => ({ "nose-left-elevation": x, "nose-right-elevation": x });

export default {
  file: "ustaad_bijli.glb",
  config: USTAAD_BIJLI,
  body: { gender: "male", old: 0.38, muscle: 0.8, weight: 0.62, looks: { caucasian: 0.6, asian: 0.2, african: 0.2 } },
  details: {
    "nose/nose-hump-incr": 0.7, "nose/nose-scale-depth-incr": 0.45, "nose/nose-scale-vert-incr": 0.45, "nose/nose-width3-incr": 0.35, "nose/nose-point-down": 0.3,
    "chin/chin-prominent-incr": 0.5, "chin/chin-width-incr": 0.6, "chin/chin-height-incr": 0.25, "head/head-square": 0.35, "cheek/?-cheek-bones-incr": 0.55,
    "eyes/?-eye-scale-incr": 0.8, "eyes/?-eye-bag-incr": 0.35, "eyebrows/eyebrows-trans-forward": 0.6, "eyebrows/eyebrows-angle-down": 0.25, "ears/?-ear-scale-incr": 0.25,
    "neck/neck-scale-horiz-incr": 0.5, "mouth/mouth-lowerlip-volume-incr": 0.4, "mouth/mouth-scale-horiz-incr": 0.25, "mouth/mouth-laugh-lines-in": 0.6,
  },
  girth: { torso: [1.3, 1.24], arm: 1.25, hand: 1.28, leg: 1.15, foot: { long: 1.05, high: 1.1, wide: 1.1, out: 0.12 } },
  // The arms a little further from the body while sewing, so sleeves and shirt stay apart.
  sewing: { armsOut: 0.75, leftShoulder: 0.75, leftElbow: 1.15, rightShoulder: 0.5, rightElbow: 1.15 },
  expressions: {
    blink: lids(1),
    angry: { ...frown(1.5), ...narrow(0.25), ...snarl(0.6), "mouth-compression": 0.6 },
    shout: { "mouth-open": 0.85, "mouth-upward-retraction": 0.5, ...frown(1.2), ...snarl(0.7), ...wide(0.35) },
    hurt: { ...lids(0.78), ...worry(1.5), "mouth-retraction": 1, "mouth-open": 0.32, "nose-compression": 0.8 },
    smile: { "mouth-corner-puller": 1.2, "mouth-parling": 0.4, ...narrow(0.35), "eyebrows-left-extern-up": 0.9, "eyebrows-right-extern-up": 0.4 },
  },
  covered: ([x, y, z]) => y > 0.86 - 0.32 * (0.6 - x) + 0.06, // under the turban
  chest: 0.13, // metres of skin that can be seen below the neck
  lashes: { lower: 0 },
  brows: { line: [[0.6, 0.036], [0.62, 0.07], [0.638, 0.115], [0.632, 0.16], [0.602, 0.2]], thickness: 0.036, count: 54, length: 0.056, color: DARK_HAIR },
  limbs: ({ places }) => ({
    sleeve: 0.016, // metres above the wrist
    hand: { keep: (p, bones) => bones.some(([b]) => /leftWrist/.test(b)) || (p[1] < places.leftWrist[1] + 0.05 && p[2] > places.leftShoulder[2] - 0.12 && bones.some(([b]) => /leftElbow/.test(b))) },
    others: [{ keep: (p, bones) => bones.some(([b]) => /leftAnkle|leftKnee/.test(b)) && p[1] < places.leftAnkle[1] + 0.075 && p[1] > 0.035 && p[0] < places.leftAnkle[0] + 0.085, bonesOf: (p) => { const w = step(places.leftAnkle[1] + 0.04, places.leftAnkle[1] - 0.005, p[1]); return [["leftAnkle", w], ["leftKnee", 1 - w]]; } }],
  }),
  skin: { base: "old_asian_male/old_lightskinned_male_diffuse2.png", mix: "middleage_african_male/middleage_darkskinned_male_diffuse.png", share: 0.22, tone: "#b87a4c", contrast: 0.92, eye: { iris: "#5a3418", iris2: "#9a6430", white: [0.86, 0.82, 0.77] }, paint: paintFace, trims: diamonds({ ground: "#12305f", thread: "#f0b92e", second: "#d9e2ee" }) },

  dress({ doll, places, height, size, at, face, skin, moves, cloth, sewn, bones, strands, tile, lap }) {
    // Shalwar first, then the kurta over it.
    const trousers = sewn("trousers", { loose: { hips: 0.01, thigh: 0.062, cuff: 0.036 }, cuff: { up: 0.03, high: 0.03, far: 0.013 }, grow: [0.12, 0.1], top: -0.03 }, sewTrousers);
    simplify(trousers, 4600);
    const under = new Mesh("under"); // apart from the rest, so the game can always draw it behind the kurta
    addGarment(under, trousers, doll, { trousers: true, tile, paint: () => ({ color: CREAM }), keep: (t) => t.some((p) => p[1] < places.hips[1] - 0.19) });
    lap("trousers");
    const shirt = sewn("shirt", {
      loose: { torso: 0.016, pelvis: 0.03, Shoulder: 0.021, Elbow: 0.019, Wrist: 0.012, head: 0.01, Hip: 0.03, Knee: 0.03, over: 0.05 },
      neck: { width: 0.17, up: 0.03, slope: 0.5 }, sleeve: { end: 0.014, cuff: 0.045, tight: 0.011 }, hem: 0.47, flare: 0.085,
      belt: { up: 0.135, half: 0.035, far: 0.013 }, slit: { from: 0.2, at: 0 }, trim: { hem: 0.032, cuff: 0.038, front: { down: 0.31, half: 0.021 } },
      grow: { torso: [0.03, 0.05], skirt: [0.11, 0], sleeve: [0.02, 0.14] }, gravity: 0.9, bending: 0.05,
    }, sewShirt);
    const vest = sewn("vest", { away: 0.012, loose: 0.006, neck: { at: 0.035, radius: 0.132, up: 0, slope: 0.35 }, low: { front: 0.165, back: 0.17 }, arm: { down: -0.03, around: 0.088, deep: 0.16 }, front: [0.05, 0.045], trim: 0.024, grow: [0.01, 0.02], bending: 0.3 }, sewShawl, shirt);
    const seat = new Seat(shirt, doll);
    doll.measure(0.016, places.torso[1] + 0.35, places.head[1] + 0.2);
    addCollar(cloth, shirt, doll, { neck: new Surface(skin.points.map((p) => p.at), skin.triangles), height: 0.042, color: NAVY, edge: YELLOW, tile });
    addButtons(cloth, seat, { from: places.head[1] - 0.07, to: places.head[1] - 0.29, count: 5, size: 0.0085, color: linear("#e9c46a"), surface: SURFACES.gold });
    simplify(shirt, 9500);
    tuck(shirt, vest, 0.012);
    addGarment(cloth, shirt, doll, { tile, paint: (zone) => (zone === 1 || zone === 2 ? { trim: { mesh: skin, repeat: repeatOf(0.036), at: (away) => onStrip(away / 0.036) }, color: [1, 1, 1], lift: 0.0015, surface: [0.6, 0.05, 0] } : zone === 3 ? { color: NAVY, lift: 0.0015, surface: SURFACES.cotton } : { color: BLUE }) });
    lap("shirt");

    simplify(vest, 4200);
    const vestSeat = new Seat(vest, doll);
    addGarment(cloth, vest, doll, { tile, lip: 0.005, paint: (zone) => (zone === 1 ? { trim: { mesh: skin, repeat: repeatOf(0.024), at: (away) => onStrip(away / 0.024) }, color: [1, 1, 1], lift: 0.0014, surface: [0.55, 0.1, 0] } : { color: WAISTCOAT, surface: SURFACES.wool }) });
    const chestAt = places.hips[1], gold = linear("#d9a441"), madder = linear("#b3402c");
    addFlowers(cloth, vestSeat, { size: 0.021, color: gold, middle: madder, leaf: linear("#3f7a56"), list: [[0.47, 0.105], [0.4, 0.125], [0.4, 0.09], [0.33, 0.108], [0.26, 0.125], [0.26, 0.09]].flatMap(([up, left]) => [1, -1].map((z) => ({ up: chestAt + up, left: left * z }))) });
    addFlowers(cloth, vestSeat, { size: 0.026, color: gold, middle: madder, leaf: linear("#3f7a56"), list: [[0.5, 0], [0.42, 0.07], [0.42, -0.07], [0.34, 0], [0.26, 0.07], [0.26, -0.07]].map(([up, left]) => ({ up: chestAt + up, left, back: true })) });
    lap("waistcoat");

    // Sash with a knot at the hip that faces the camera, and two loose ends.
    const knot = -0.95, sash = addSash(cloth, seat, { up: 0.135, half: 0.05, color: YELLOW, dark: OCHRE, knot, tile });
    const swings = [];
    const hang = (name, joint, from, length, more) => { const chain = [0, 1, 2].map((i) => `${name}-${i}`); chain.forEach((b, i) => bones.push({ name: b, parent: i ? chain[i - 1] : null, at: i ? [0, -length / 3, 0] : from })); swings.push({ joint, bones: chain, ...more }); return chain; };
    addKnot(cloth, sash, YELLOW, OCHRE);
    const end = [sash.straight[0] + 0.004, sash.straight[1] - 0.01, sash.straight[2] - 0.012];
    addTail(cloth, { at: end, bones: hang("sash", "hips", end, 0.4, { over: "rightFrontSkirt" }), length: 0.4, width: 0.1, side: [0.86, 0, 0.5], color: YELLOW, trim: RED, trimFrom: 0.86, fringe: { length: 0.035, color: YELLOW }, tile, lean: 0.08 });
    addTail(cloth, { at: [end[0] - 0.02, end[1], end[2] + 0.004], bones: swings[0].bones, length: 0.31, width: 0.09, side: [0.8, 0, 0.6], color: YELLOW, trim: RED, trimFrom: 0.84, fringe: { length: 0.035, color: YELLOW }, tile, lean: -0.16, seed: 3 });

    // Turban.
    addTurban(cloth, { at, size }, { center: 0.21, radius: [0.385, 0.3], front: 0.765, back: 0.5, wraps: 8, step: 0.06, swell: 0.07, color: YELLOW, dark: OCHRE, tile });
    addFan(cloth, { at, size }, { foot: [0.2, 1.02, -0.05], height: 0.42, open: 1.75, lean: -0.25, color: YELLOW, trim: RED, tile });
    const nape = [at[0] - 0.2 * size, at[1] + 0.56 * size, -0.02];
    addTail(cloth, { at: nape, bones: hang("turban", "head", nape, 0.42, { behind: true }), length: 0.42, width: 0.13, side: [0.45, 0, 0.9], color: YELLOW, trim: RED, trimFrom: 0.88, fringe: { length: 0.03, color: YELLOW }, tile, top: 0.5, seed: 5 });

    addShoe(cloth, places, { long: 0.31, wide: 0.115, high: 0.092, color: linear("#5a2a1c"), sole: linear("#2a1710"), edge: YELLOW, stitch: linear("#d9a441"), tile });
    addMoustache(skin, face, { curve: [[0.612, 0.302, 0.006], [0.612, 0.283, 0.045], [0.592, 0.262, 0.092], [0.555, 0.262, 0.138], [0.522, 0.292, 0.178], [0.508, 0.338, 0.2], [0.518, 0.376, 0.193], [0.532, 0.384, 0.178]], height: 0.052, depth: 0.05, locks: 20, color: linear("#2a1e17"), places: moves, uv: strands });

    // His spanner, in the front hand, pointing on from the arm.
    const spanner = new Mesh("spanner", "special"), hand = places.leftWrist, along = unit([0.42, -0.9, 0]);
    addSpanner(spanner, { at: add([hand[0], hand[1] - 0.09, hand[2]], mul(along, -0.03)), u: along, v: cross([0, 0, 1], along), w: [0, 0, 1] }, { long: 0.44, bones: [["leftWrist", 1]] });
    return { swings, shirt, props: [under, spanner] };
  },
};

function addKnot(mesh, { straight, bones }, color, dark) {
  const lumps = [[0, 0, 0, 0.034, 0.03, 0.026, 0], [0.018, 0.012, -0.006, 0.026, 0.02, 0.02, 0.6], [-0.018, -0.006, -0.004, 0.024, 0.022, 0.02, -0.5]];
  for (const [x, y, z, a, b, c, spin] of lumps) {
    mesh.newPart();
    mesh.grid(9, 14, true, (r, k) => { const u = (r / 8) * Math.PI, v = (k / 14) * Math.PI * 2, way = [Math.sin(u) * Math.cos(v), Math.cos(u), Math.sin(u) * Math.sin(v)], fold = Math.sin(way[1] * 9 + way[0] * 5 + spin * 4), s = 1 + 0.09 * fold; const p = [way[0] * a * s, way[1] * b * s, way[2] * c * s]; return { at: [straight[0] + x + p[0] * Math.cos(spin) - p[1] * Math.sin(spin), straight[1] + y + p[0] * Math.sin(spin) + p[1] * Math.cos(spin), straight[2] + z + p[2]], color: fold < -0.6 ? dark : color, uv: [k * 0.01, r * 0.01], surface: SURFACES.silk, bones }; }, true);
  }
}

// Stubble, tired eyes, warm nose and cheeks, wrinkles. p: [forward, up, left] in heads.
function paintFace(c, p, noise) {
  const [x, y, z] = p, side = Math.abs(z), bump = (v, a, b) => Math.exp(-(((v - a) / b) ** 2)), tint = (amount, r, g, b) => { c[0] *= 1 + (r - 1) * amount; c[1] *= 1 + (g - 1) * amount; c[2] *= 1 + (b - 1) * amount; };
  const line = (list, w) => { let d = 9; for (let i = 0; i + 1 < list.length; i++) { const [ay, az] = list[i], [by, bz] = list[i + 1], ey = by - ay, ez = bz - az, t = clamp(((y - ay) * ey + (side - az) * ez) / (ey * ey + ez * ez)); d = Math.min(d, Math.hypot(y - ay - ey * t, side - az - ez * t)); } return Math.exp(-((d / w) ** 2)); };
  let deep = 0;
  const lips = clamp(1.6 - Math.hypot((y - 0.237) / 0.05, side / 0.12) * 1.25) * step(0.5, 0.54, x);
  const top = 0.3 + (0.56 - x) * 0.55, beard = step(top + 0.02, top - 0.05, y) * step(-0.06, 0.06, y) * (1 - lips) * step(0.12, 0.22, x);
  const dots = noise(x * 170, y * 170, z * 170) * 0.6 + noise(x * 330 + 9, y * 330, z * 330) * 0.6;
  tint(beard * (0.34 + 0.36 * clamp(dots * 1.6)), 0.42, 0.45, 0.52); deep -= beard * clamp(dots) * 0.4;
  if (x > 0.3) {
    tint(bump(y, 0.487, 0.03) * bump(side, 0.118, 0.065) * 0.4, 0.66, 0.58, 0.62);
    tint(line([[0.6, 0.036], [0.62, 0.07], [0.636, 0.115], [0.63, 0.16], [0.604, 0.195]], 0.019) * 0.75, 0.24, 0.2, 0.18);
    tint(bump(y, 0.37, 0.05) * bump(side, 0, 0.06) * 0.3 + bump(y, 0.41, 0.06) * bump(side, 0.19, 0.07) * 0.22, 1.18, 0.82, 0.74);
    tint(lips * 0.5, 0.8, 0.62, 0.6);
    const w = line([[0.69, 0], [0.695, 0.09], [0.68, 0.17]], 0.007) + line([[0.735, 0], [0.742, 0.08], [0.73, 0.15]], 0.007) * 0.8 + line([[0.585, 0.022], [0.64, 0.026]], 0.007) + line([[0.35, 0.082], [0.3, 0.125], [0.24, 0.15]], 0.009) * 1.1 + line([[0.55, 0.205], [0.565, 0.24]], 0.006) + line([[0.535, 0.207], [0.532, 0.245]], 0.006);
    tint(clamp(w) * 0.32, 0.6, 0.5, 0.5); deep -= w * 1.5;
  }
  tint(step(0.3, 0.1, x) * bump(y, 0.4, 0.1) * 0.15, 1.2, 0.85, 0.8);
  return deep;
}
