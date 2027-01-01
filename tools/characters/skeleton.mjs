// The pivots of a fighter, measured from its parent in metres: [forward, up, left].
// The game's FighterRig looks for these names, so any model that has them can be used.
import { ANKLE, solveLeg } from "../../src/fighters/legs.ts";
import { chain, move, mul, times, turn } from "./math.mjs";

export function makeSkeleton({ height, proportions }) {
  const { legs, head, shoulders, arms, hips } = proportions;
  const torso = 1 - legs - head, bones = [];
  const add = (name, parent, at) => bones.push({ name, parent, at: at.map((v) => v * height) });
  add("hips", null, [0, legs, 0]);
  add("pelvis", "hips", [0, 0, 0]);
  add("lean", "hips", [0, 0, 0]);
  add("torso", "lean", [0, 0, 0]);
  add("head", "torso", [0, torso, 0]);
  for (const [side, z] of [["left", 1], ["right", -1]]) {
    add(`${side}Shoulder`, "torso", [0, torso * 0.84, (z * shoulders) / 2]);
    add(`${side}Elbow`, `${side}Shoulder`, [0, -arms / 2, 0]);
    add(`${side}Wrist`, `${side}Elbow`, [0, -arms / 2, 0]);
    add(`${side}Hip`, "hips", [0, 0, (z * hips) / 2]);
    add(`${side}Knee`, `${side}Hip`, [0, -(legs - ANKLE) / 2, 0]);
    add(`${side}Ankle`, `${side}Knee`, [0, -(legs - ANKLE) / 2, 0]);
  }
  for (const name of ["leftFrontSkirt", "rightFrontSkirt", "leftBackSkirt", "rightBackSkirt"]) add(name, "hips", [0, 0, 0]);
  return bones;
}

// Where every pivot is while the body stands straight with its arms hanging down.
export function placesOf(bones) {
  const places = {};
  for (const { name, parent, at } of bones) places[name] = parent === null ? [...at] : at.map((v, i) => v + places[parent][i]);
  return places;
}

// How every bone moves when joints are turned, in radians: { leftKnee: -0.5 } turns in the
// side view, { torso: [x, y, z] } around all three axes, like Babylon does. Returns a matrix per bone, from standing straight to the pose.
export function poseBones(bones, angles) {
  const world = {}, places = placesOf(bones), out = {};
  for (const { name, parent, at } of bones) {
    const [x, y, z] = typeof angles[name] === "object" ? angles[name] : [0, 0, angles[name] ?? 0];
    const own = chain(move(at), turn([0, 1, 0], y), turn([1, 0, 0], x), turn([0, 0, 1], z));
    world[name] = parent === null ? own : times(world[parent], own);
    out[name] = times(world[name], move(mul(places[name], -1)));
  }
  return out;
}

// The joint angles of a fighter standing in its guard: what the player sees most of the time.
// Clothes are made in this pose. It follows FighterRig.setPose in the game.
export function stanceOf({ proportions, stance, motion }) {
  const length = proportions.legs - ANKLE, down = motion.hips - ANKLE, { torso = 0, twist = 0, head = 0 } = stance;
  const left = solveLeg(motion.frontFoot, down, length), right = solveLeg(motion.backFoot, down, length), out = stance.armsOut ?? 0;
  const skirt = (hip, front) => (front ? Math.max(hip * 0.9, 0.04) : Math.min(hip * 0.9, -0.04));
  return {
    pelvis: [0, twist * 0.3, torso * 0.5], lean: torso, torso: [0, twist, 0], head: [0, -twist * 0.55, head],
    leftShoulder: [-out, -twist, stance.leftShoulder], rightShoulder: [out, -twist, stance.rightShoulder], leftElbow: stance.leftElbow, rightElbow: stance.rightElbow,
    leftHip: left.hip, leftKnee: left.knee, rightHip: right.hip, rightKnee: right.knee,
    leftFrontSkirt: skirt(left.hip, true), leftBackSkirt: skirt(left.hip, false), rightFrontSkirt: skirt(right.hip, true), rightBackSkirt: skirt(right.hip, false),
  };
}
