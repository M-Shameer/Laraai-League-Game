// Bare skin of the body: hands, forearms, feet. The hands are fists; an open hand is a shape
// the game can blend to, like the expressions of the face.
import { SURFACES } from "./mesh.mjs";
import { add, apply, blend, chain, cross, dot, len, move, mul, sub, turn, unit } from "./math.mjs";
import { AREAS, cropToSheet, inside, toSheet } from "./skinPicture.mjs";

const around = (p, axis, angle) => chain(move(p), turn(axis, angle), move(mul(p, -1)));

// Bends the left hand of a straight body, joint by joint. curl: angles of the three joints of
// each finger, index first. Returns where every point of the hand goes.
export function bendHand(human, body, { curl, thumb = null, spread = 0 }) {
  const at = (name) => apply(body.maps.leftWrist, body.joints(`joint-l-finger-${name}`)), moves = {};
  const knuckles = unit(sub(at("2-1"), at("5-1"))), palm = [0, 0, -1];
  for (const f of [2, 3, 4, 5]) {
    const [a, b, c] = [1, 2, 3].map((k) => at(`${f}-${k}`)), way = unit(sub(b, a)), axis = unit(sub(knuckles, mul(way, dot(knuckles, way)))), angles = curl[f - 2];
    moves[`${f}-1`] = chain(around(a, palm, spread * (f - 3.4)), around(a, axis, angles[0]));
    moves[`${f}-2`] = chain(moves[`${f}-1`], around(b, axis, angles[1]));
    moves[`${f}-3`] = chain(moves[`${f}-2`], around(c, axis, angles[2]));
  }
  // The thumb lies across the bent fingers: its joints are pulled to their places, its bones keep their length.
  const T = [1, 2, 3, 4].map((k) => at(`1-${k}`));
  let goal = T;
  if (thumb) {
    const middle = (f) => mul(add(apply(moves[`${f}-1`], at(`${f}-2`)), apply(moves[`${f}-2`], at(`${f}-3`))), 0.5);
    const joint = add(middle(2), thumb.joint), tip = add(middle(3), thumb.tip), long = [1, 2, 3].map((k) => len(sub(T[k], T[k - 1])));
    goal = [T[0], add(T[1], thumb.base ?? [0, 0, 0]), joint, tip];
    const keep = (from, to, l) => add(from, mul(unit(sub(to, from)), l));
    for (let round = 0; round < 40; round++) {
      goal[3] = tip; goal[2] = keep(goal[3], add(mul(goal[2], 0.7), mul(joint, 0.3)), long[2]); goal[1] = keep(goal[2], goal[1], long[1]);
      goal[1] = keep(goal[0], goal[1], long[0]); goal[2] = keep(goal[1], goal[2], long[1]); goal[3] = keep(goal[2], goal[3], long[2]);
    }
  }
  let sofar = move([0, 0, 0]);
  for (let k = 0; k < 3; k++) { // every bone takes the shortest turn to its new direction
    const from = apply(sofar, T[k]), way = unit(sub(apply(sofar, T[k + 1]), from)), want = unit(sub(goal[k + 1], goal[k])), axis = cross(way, want), s = len(axis), roll = k === 0 && thumb ? around(from, want, thumb.roll ?? 0) : move([0, 0, 0]);
    sofar = chain(move(sub(goal[k], from)), roll, s > 1e-6 ? around(from, axis, Math.atan2(s, dot(way, want))) : move([0, 0, 0]), sofar);
    moves[`1-${k + 1}`] = sofar;
  }
  const parts = new Map();
  for (const [bone, list] of Object.entries(human.weights)) {
    const name = /^finger(\d-\d)\.L$/.exec(bone)?.[1]; if (!name) continue;
    for (const [i, w] of list) { if (!parts.has(i)) parts.set(i, []); parts.get(i).push([moves[name], w]); }
  }
  return (v) => {
    const own = parts.get(v), p = body.points[v]; if (!own) return p;
    const rest = Math.max(0, 1 - own.reduce((sum, [, w]) => sum + w, 0));
    return apply(blend([...own, [move([0, 0, 0]), rest]]), p);
  };
}

// The two hands every fighter has.
export const FIST = { curl: [[1.4, 1.6, 0.72], [1.46, 1.6, 0.72], [1.5, 1.58, 0.72], [1.54, 1.5, 0.72]], thumb: { joint: [0.012, 0.004, -0.018], tip: [0.004, 0.008, -0.019] } };
export const OPEN = { curl: [[0.1, 0.24, 0.14], [0.16, 0.28, 0.16], [0.22, 0.32, 0.18], [0.3, 0.34, 0.2]], spread: 0.07 };

// Adds the skin of a part of the left side and its mirror image on the right.
// keep(p, bones): which points to use. place(v): where point v is. shapes: { open: place }.
// places[side + shape][id] receives the places of a shape. The body stands straight.
export function addLimb(mesh, human, body, { keep, color = [1, 1, 1], place = (v) => body.points[v], bonesOf, shapes = {}, places }) {
  const faces = body.faces.filter((f) => f.v.every((i) => body.points[i][2] > -1e-5 && keep(body.points[i], body.weights[i])));
  for (const mirror of [1, -1]) {
    mesh.newPart();
    const ids = new Map(), side = mirror > 0 ? "left" : "right", flip = ([x, y, z]) => [x, y, z * mirror];
    const idOf = (v, t, area) => {
      const key = v * 65536 + t; if (ids.has(key)) return ids.get(key);
      const list = (bonesOf?.(body.points[v]) ?? body.weights[v]).map(([b, w]) => [b.replace(/^(left|right)/, side), w]);
      const uv = area ? cropToSheet(area, human.vt[t * 2], 1 - human.vt[t * 2 + 1]) : toSheet("plain", 0.5, 0.5);
      const id = mesh.point(flip(place(v)), { uv, color, surface: SURFACES.skin, bones: list });
      for (const [name, where] of Object.entries(shapes)) places[side + name][id] = flip(where(v));
      ids.set(key, id); return id;
    };
    for (const f of faces) {
      const area = Object.keys(AREAS).find((name) => ["hand", "foot", "arm", "shin"].includes(name) && f.t.every((t) => inside(name, human.vt[t * 2], 1 - human.vt[t * 2 + 1])));
      const c = f.v.map((v, i) => idOf(v, f.t[i], area));
      if (mirror > 0) mesh.quad(c[0], c[1], c[2], c[3]); else mesh.quad(c[0], c[3], c[2], c[1]);
    }
  }
}
