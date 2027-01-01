// Reads the free (CC0) human body of MakeHuman and shapes it: age, build, face.
// After shaping, a point is [forward, up, left] in metres, like everywhere in the game.
import fs from "node:fs";
import path from "node:path";

export function loadHuman(dir) {
  const v = [], vt = [], faces = [];
  let group = "";
  for (const line of fs.readFileSync(path.join(dir, "base.obj"), "utf8").split("\n")) {
    const p = line.trim().split(/\s+/);
    if (p[0] === "v") v.push(+p[1], +p[2], +p[3]);
    else if (p[0] === "vt") vt.push(+p[1], +p[2]);
    else if (p[0] === "g") group = p[1];
    else if (p[0] === "f") {
      const corners = p.slice(1).map((c) => c.split("/").map((n) => +n - 1));
      faces.push({ group, v: corners.map((c) => c[0]), t: corners.map((c) => c[1]) });
    }
  }
  const weights = JSON.parse(fs.readFileSync(path.join(dir, "weights.json"), "utf8")).weights;
  return { dir, v: Float64Array.from(v), vt, faces, weights };
}

const cache = new Map();
function readTarget(file) {
  if (!cache.has(file)) {
    const list = [];
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      if (!line || line[0] === "#") continue;
      const [i, x, y, z] = line.trim().split(/\s+/).map(Number);
      list.push(i, x, y, z);
    }
    cache.set(file, list);
  }
  return cache.get(file);
}

// Moves the points by one shape. name: "nose/nose-hump-incr"
export function shape(human, name, amount) {
  if (!amount) return;
  const t = readTarget(path.join(human.dir, "data/targets", `${name}.target`));
  for (let k = 0; k < t.length; k += 4) for (let i = 0; i < 3; i++) human.v[t[k] * 3 + i] += t[k + 1 + i] * amount;
}

// gender: "male" or "female". old: 0 = 25 years, 1 = 75. muscle and weight: 0 to 1, 0.5 = average.
export function shapeBody(human, { gender, old, muscle, weight, looks }) {
  const ages = [["young", 1 - old], ["old", old]];
  const three = (x) => (x < 0.5 ? [["min", 1 - x * 2], ["average", x * 2], ["max", 0]] : [["min", 0], ["average", 2 - x * 2], ["max", x * 2 - 1]]);
  for (const [age, a] of ages) {
    for (const [look, part] of Object.entries(looks)) shape(human, `macrodetails/${look}-${gender}-${age}`, a * part);
    for (const [m, mw] of three(muscle)) for (const [w, ww] of three(weight)) shape(human, `macrodetails/universal-${gender}-${age}-${m}muscle-${w}weight`, a * mw * ww);
  }
}

// A list of small changes, such as { "nose/nose-hump-incr": 0.5, "eyes/?-eye-scale-incr": 0.3 }.
// "?" stands for both sides.
export function shapeDetails(human, details) {
  for (const [name, amount] of Object.entries(details)) {
    if (name.includes("?")) for (const side of ["l", "r"]) shape(human, name.replace("?", side), amount);
    else shape(human, name, amount);
  }
}

// Turns MakeHuman's axes and decimetres into ours.
export function toMetres(human) {
  const out = new Float64Array(human.v.length);
  for (let i = 0; i < out.length; i += 3) { out[i] = human.v[i + 2] / 10; out[i + 1] = human.v[i + 1] / 10; out[i + 2] = human.v[i] / 10; }
  return out;
}

// The middle of one of the small marker cubes, such as "joint-l-knee".
export function joint(human, points, name) {
  const used = new Set(human.faces.filter((f) => f.group === name).flatMap((f) => f.v));
  if (!used.size) throw new Error(`No joint ${name}`);
  const sum = [0, 0, 0];
  for (const i of used) for (let k = 0; k < 3; k++) sum[k] += points[i * 3 + k] / used.size;
  return sum;
}

// For every point: the weight of a set of MakeHuman bones, 0 to 1.
export function weightOf(human, pattern) {
  const out = new Float32Array(human.v.length / 3);
  for (const [bone, list] of Object.entries(human.weights)) if (pattern.test(bone)) for (const [i, w] of list) out[i] += w;
  return out;
}
