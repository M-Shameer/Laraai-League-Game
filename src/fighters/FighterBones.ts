import { Bone } from "@babylonjs/core/Bones/bone";
import { Skeleton } from "@babylonjs/core/Bones/skeleton";
import { Matrix } from "@babylonjs/core/Maths/math.vector";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Point } from "../graphics/ShapeWriter";

// All pivots of one fighter: joints, but also eyelids, skirt panels and loose cloth.
// Animations turn the pivots (plain TransformNodes); the skeleton copies them, and the
// graphics card bends the one big mesh along. Everything is measured in metres.
export class FighterBones {
  private entries: { name: string; parent: string | null; node: TransformNode; at: Point }[] = [];

  constructor(private root: TransformNode) {}

  get names(): string[] {
    return this.entries.map(({ name }) => name);
  }

  // A parent must be added before its children.
  add(name: string, parent: string | null, at: Point): TransformNode {
    const node = new TransformNode(name, this.root.getScene());
    node.parent = parent === null ? this.root : this.find(parent).node;
    node.position.set(...at);
    const from: Point = parent === null ? [0, 0, 0] : this.find(parent).at;
    this.entries.push({ name, parent, node, at: [from[0] + at[0], from[1] + at[1], from[2] + at[2]] });
    return node;
  }

  node(name: string): TransformNode {
    return this.find(name).node;
  }

  // Where a pivot is while the body stands straight with its arms hanging down.
  // The body is sculpted in that position.
  place(name: string): Point {
    return this.find(name).at;
  }

  createSkeleton(): Skeleton {
    const skeleton = new Skeleton(this.root.name, this.root.name, this.root.getScene());
    const made = new Map<string, Bone>();
    for (const { name, parent, node } of this.entries) {
      const { x, y, z } = node.position;
      const bone = new Bone(name, skeleton, parent === null ? null : made.get(parent)!, Matrix.Translation(x, y, z));
      bone.linkTransformNode(node);
      made.set(name, bone);
    }
    return skeleton;
  }

  private find(name: string) {
    const entry = this.entries.find((candidate) => candidate.name === name);
    if (!entry) throw new Error(`No pivot called ${name}`);
    return entry;
  }
}
