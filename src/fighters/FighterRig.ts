import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { GlbMesh } from "../graphics/readGlb";
import type { AttackName, Expression, JointName, LimbName, Pose } from "../data/fighterConfig";
import { type BodyPart, ClothSheet } from "./ClothSheet";
import { ClothSwing, type SwingLimits } from "./ClothSwing";
import { FighterBones } from "./FighterBones";
import type { FighterModel, SwingingCloth } from "./FighterModel";
import type { FighterSkin } from "./FighterSkin";
import { clamp, Spring } from "./poseMath";

const JOINTS: JointName[] = [
  "hips", "torso", "head",
  "leftShoulder", "leftElbow", "leftWrist", "leftHip", "leftKnee", "leftAnkle",
  "rightShoulder", "rightElbow", "rightWrist", "rightHip", "rightKnee", "rightAnkle",
];

// The two joints that show where the lower half of a limb is.
const LIMBS: Record<LimbName, [middle: JointName, end: JointName]> = {
  leftArm: ["leftElbow", "leftWrist"],
  rightArm: ["rightElbow", "rightWrist"],
  leftLeg: ["leftKnee", "leftAnkle"],
  rightLeg: ["rightKnee", "rightAnkle"],
};

// The joint each limb hangs from, and which way its middle joint bends.
const ROOTS: Record<LimbName, { top: JointName; bends: 1 | -1 }> = {
  leftArm: { top: "leftShoulder", bends: 1 },
  rightArm: { top: "rightShoulder", bends: 1 },
  leftLeg: { top: "leftHip", bends: -1 },
  rightLeg: { top: "rightHip", bends: -1 },
};
const SHORTEST = 0.3; // a limb is never folded to less than this part of its length

// The parts of a dress that hang over the legs, and the leg each one follows.
const SKIRT_PANELS = [
  { name: "leftFrontSkirt", hip: "leftHip", front: true },
  { name: "rightFrontSkirt", hip: "rightHip", front: true },
  { name: "leftBackSkirt", hip: "leftHip", front: false },
  { name: "rightBackSkirt", hip: "rightHip", front: false },
] as const;

const MAX_GAZE = 0.45; // radians the eyes can turn away from where the head points

// How the body as a whole is placed, next to the angles of the joints.
export interface BodyPlacement {
  hipsForward: number; // fraction of height
  turn: number; // radians: spins the whole body around itself
  twist: number; // radians: turns only the chest
  armsOut: number; // radians: both arms away from the body
  leftHand: number; // 0 = fist, 1 = open
  rightHand: number;
  offFloor: number; // the lowest foot is this far above the floor, fraction of height
  face: Record<Expression, number>; // how much of each expression shows, 0 to 1
}

// Turns the bones of a fighter's model. Rotating a joint moves everything below it, e.g. a
// shoulder moves the whole arm. Models look right (+X), so their left side is +Z.
export class FighterRig {
  private bones: FighterBones;
  private joints = {} as Record<JointName, TransformNode>;
  private lean: TransformNode; // bends the upper body; the torso joint inside it twists
  private pelvis: TransformNode; // the belt area; bends half as far, so no gap opens
  private eyes: TransformNode[];
  private skirt: { node: TransformNode; hip: JointName; front: boolean; spring: Spring }[];
  private cloth: ClothSwing[];
  private sheets: ClothSheet[] = [];
  private props: { attack: AttackName; mesh: Mesh }[] = []; // held only during an attack
  private legPart: number; // length of the thigh, and also of the shin
  private ankleHeight: number;

  constructor(
    root: TransformNode,
    private height: number,
    model: FighterModel,
    private skin: FighterSkin,
  ) {
    this.bones = new FighterBones(root);
    for (const { name, parent, at } of model.bones) this.bones.add(name, parent, at);
    for (const joint of JOINTS) this.joints[joint] = this.bones.node(joint);
    this.pelvis = this.bones.node("pelvis");
    this.lean = this.bones.node("lean");
    this.eyes = ["leftEye", "rightEye"].map((name) => this.bones.node(name));
    this.skirt = SKIRT_PANELS.map(({ name, hip, front }) => ({ node: this.bones.node(name), hip, front, spring: new Spring(15, 0.42) }));
    this.ankleHeight = this.bones.place("leftAnkle")[1];
    this.legPart = (this.bones.place("leftHip")[1] - this.ankleHeight) / 2;
    this.cloth = model.swings.map((strip) => this.makeSwing(root, strip));

    const skeleton = this.bones.createSkeleton();
    for (const source of model.meshes) {
      const mesh = skin.add(source.extras.sheet ? ClothSheet.refine(source) : source, root, skeleton);
      if (source.extras.sheet) this.sheets.push(this.makeSheet(root, source, mesh));
      const attack = source.extras.attack as AttackName | undefined;
      if (attack) this.props.push({ attack, mesh });
    }
    this.showProps(null);
  }

  // Call after setPose, so the loose cloth follows the new pose.
  swingCloth(seconds: number): void {
    // The dress lags behind the legs a little, but a leg never comes through it.
    for (const { node, hip, front, spring } of this.skirt) {
      const leg = this.joints[hip].rotation.z * 0.9;
      const target = front ? Math.max(leg, 0.04) : Math.min(leg, -0.04);
      if (seconds > 0) spring.update(target, seconds);
      node.rotation.z = front ? Math.max(spring.value, target) : Math.min(spring.value, target);
    }
    for (const cloth of this.cloth) cloth.update(seconds);
    for (const sheet of this.sheets) sheet.update(seconds);
  }

  // Shows only the things that belong to the current attack.
  showProps(attack: AttackName | null): void {
    for (const prop of this.props) prop.mesh.setEnabled(prop.attack === attack);
  }

  // Where the feet and the body are above the floor, for the soft shadow right under them.
  get groundPoints(): Vector3[] {
    return [this.joints.leftAnkle, this.joints.rightAnkle, this.pelvis].map((node) => node.getAbsolutePosition());
  }

  // Where a limb is right now, from its middle joint to its tip.
  findLimb(limb: LimbName, extend = 0.3): { inner: Vector3; outer: Vector3 } {
    const [inner, end] = LIMBS[limb].map((joint) => {
      this.joints[joint].computeWorldMatrix(true);
      return this.joints[joint].getAbsolutePosition().clone();
    });
    return { inner, outer: Vector3.Lerp(inner, end, 1 + extend) };
  }

  // Where the body is, for an opponent who mustn't reach through it: from the feet up.
  get outline(): { at: Vector3; radius: number }[] {
    const place = (joint: JointName) => {
      this.joints[joint].computeWorldMatrix(true);
      return this.joints[joint].getAbsolutePosition();
    };
    const head = place("head");
    return [
      { at: Vector3.Center(place("leftAnkle"), place("rightAnkle")), radius: 0.05 * this.height },
      { at: place("hips"), radius: 0.085 * this.height },
      { at: Vector3.Lerp(place("hips"), head, 0.7), radius: 0.1 * this.height },
      { at: head.add(new Vector3(0, 0.07 * this.height, 0)), radius: 0.055 * this.height },
    ];
  }

  // Folds a limb until its end is no further than the surface of the opponent's body, so a
  // blow from close by lands on the chest and not behind it. forward: 1 or -1, in the arena.
  shorten(limb: LimbName, outline: { at: Vector3; radius: number }[], forward: number): void {
    const { top, bends } = ROOTS[limb];
    const [middle, end] = LIMBS[limb];
    const [from, tip] = [top, end].map((joint) => {
      this.joints[joint].computeWorldMatrix(true);
      return this.joints[joint].getAbsolutePosition();
    });
    const reach = (tip.x - from.x) * forward;
    const surface = surfaceAt(outline, tip.y, tip.z);
    if (reach <= 0 || surface === null) return;
    const room = (surface.x - from.x) * forward - surface.radius - (bends > 0 ? 0.052 : 0.06) * this.height;
    if (reach <= room) return;
    const [topJoint, middleJoint] = [this.joints[top].rotation, this.joints[middle].rotation];
    const straight = Math.cos(middleJoint.z / 2); // how far it reaches now, as a part of its length
    const wanted = Math.max(SHORTEST, straight * Math.max(0, room / reach));
    if (wanted >= straight) return;
    const before = topJoint.z + middleJoint.z;
    const pointing = topJoint.z + middleJoint.z / 2;
    middleJoint.z = bends * 2 * Math.acos(wanted);
    topJoint.z = pointing - middleJoint.z / 2;
    if (bends < 0) this.joints[end].rotation.z += before - topJoint.z - middleJoint.z; // the foot stays level
  }

  // Bends the joints and places the body.
  setPose(pose: Pose, { hipsForward, turn, twist, armsOut, leftHand, rightHand, offFloor, face }: BodyPlacement): void {
    for (const joint of JOINTS) {
      if (joint !== "torso") this.joints[joint].rotation.z = pose[joint] ?? 0;
    }
    const { torso = 0, head = 0 } = pose;

    // The twist moves the shoulders, but the arms and face keep pointing at the opponent.
    this.lean.rotation.z = torso;
    this.pelvis.rotation.set(0, twist * 0.3, torso * 0.5);
    this.joints.torso.rotation.y = twist;
    this.joints.leftShoulder.rotation.y = -twist;
    this.joints.rightShoulder.rotation.y = -twist;
    this.joints.leftShoulder.rotation.x = -armsOut;
    this.joints.rightShoulder.rotation.x = armsOut;
    this.joints.head.rotation.y = -twist * 0.55; // keeps the face a little towards the camera
    // The eyes make up for it: they always look at the opponent.
    for (const eye of this.eyes) eye.rotation.set(0, limit(-twist * 0.45), limit(-(torso + head) * 0.8));

    this.joints.hips.position.x = hipsForward * this.height;
    this.joints.hips.rotation.y = turn;

    // Bent legs are shorter, so lower the hips until the longest leg reaches the floor.
    const reach = (hip = 0, knee = 0) => this.legPart * (Math.cos(hip) + Math.cos(hip + knee));
    this.joints.hips.position.y = this.ankleHeight + offFloor * this.height + Math.max(reach(pose.leftHip, pose.leftKnee), reach(pose.rightHip, pose.rightKnee));

    for (const name in face) this.skin.setShape(name, face[name as Expression]);
    this.skin.setShape("leftOpen", clamp(leftHand));
    this.skin.setShape("rightOpen", clamp(rightHand));
  }

  // A cloak lies on these parts of the body and never goes through them.
  private makeSheet(root: TransformNode, source: GlbMesh, mesh: Mesh): ClothSheet {
    const { joint } = source.extras.sheet as { joint: JointName };
    const part = (from: JointName, to: JointName, radius: number, beyond = 0): BodyPart => ({ from: this.joints[from], to: this.joints[to], radius: radius * this.height, beyond });
    const body = [part("hips", "head", 0.108), part("leftShoulder", "rightShoulder", 0.062), ...(["left", "right"] as const).flatMap((side) => [part(`${side}Hip`, `${side}Knee`, 0.115), part(`${side}Knee`, `${side}Ankle`, 0.08, 0.1), part(`${side}Shoulder`, `${side}Elbow`, 0.05)])];
    return new ClothSheet(root, this.joints[joint], this.bones.place(joint), source, mesh, body);
  }

  private makeSwing(root: TransformNode, { joint, bones, over, behind }: SwingingCloth): ClothSwing {
    const anchor = joint === "hips" ? "pelvis" : joint;
    const [from, to] = [this.bones.place(anchor), this.bones.place(bones[0])];
    const offset = new Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const hipHeight = this.bones.place("hips")[1];
    const isBelowHips = bones.map((name) => this.bones.place(name)[1] < hipHeight + 0.02);
    const panel = over ? this.bones.node(over) : null;
    // Cloth in front lies on the belly and on the skirt; cloth behind lies on the back.
    const limits: SwingLimits = (link) => {
      const lean = this.lean.rotation.z;
      if (behind) return { least: -2.2, most: Math.min(0.25, lean) };
      if (!panel) return { least: -2.2, most: 0.25 };
      return { least: isBelowHips[link] ? Math.max(panel.rotation.z, lean * 0.5) : lean, most: 1.8 };
    };
    return new ClothSwing(root, this.bones.node(anchor), offset, bones.map((name) => this.bones.node(name)), this.height, limits);
  }
}

function limit(angle: number): number {
  return Math.max(-MAX_GAZE, Math.min(MAX_GAZE, angle));
}

// The front of a body at one height: its middle and how thick it is at this depth (z).
// null: the limb passes above, below or beside it.
function surfaceAt(outline: { at: Vector3; radius: number }[], y: number, z: number): { x: number; radius: number } | null {
  for (let i = 0; i + 1 < outline.length; i++) {
    const [low, high] = [outline[i], outline[i + 1]];
    if (y < low.at.y || y > high.at.y) continue;
    const t = (y - low.at.y) / Math.max(0.001, high.at.y - low.at.y);
    const radius = low.radius + (high.radius - low.radius) * t;
    const beside = z - (low.at.z + (high.at.z - low.at.z) * t);
    if (Math.abs(beside) >= radius) return null;
    return { x: low.at.x + (high.at.x - low.at.x) * t, radius: Math.sqrt(radius ** 2 - beside ** 2) };
  }
  return null;
}
