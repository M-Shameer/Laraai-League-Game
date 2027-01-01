import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Spring } from "./poseMath";

const DRAG = 0.16; // how strongly moving through the air pulls the cloth along
const MAX_FORWARD = 0.6; // radians
const MAX_BACK = 2.2;

// The angles between which one link may swing. Positive is forward.
export type SwingLimits = (link: number) => { least: number; most: number };

// One loose strip of cloth: a short chain of hinges. It hangs from a joint and trails
// behind every movement of it, so running, jumping and being hit are visible in the
// clothes as well. Here only the hinges are turned; the cloth itself is a part of the
// body's mesh and bends along with them.
export class ClothSwing {
  private springs: Spring[];
  private last: Vector3 | null = null;
  private toRoot = new Matrix();

  // offset: from the joint, in metres. The hinges belong to the body's root, not to the
  // joint, so the strip always hangs down.
  constructor(
    private root: TransformNode,
    private joint: TransformNode,
    private offset: Vector3,
    private hinges: TransformNode[],
    private height: number,
    private limits: SwingLimits,
  ) {
    this.springs = hinges.map((_, i) => new Spring(17 - i * 3, 0.28));
  }

  // Call after the pose is set. Uses the joint's movement since the last frame.
  update(seconds: number): void {
    this.joint.computeWorldMatrix(true);
    const at = Vector3.TransformCoordinates(this.offset, this.joint.getWorldMatrix());
    this.root.getWorldMatrix().invertToRef(this.toRoot);
    this.hinges[0].position.copyFrom(Vector3.TransformCoordinates(at, this.toRoot));
    const speed = seconds > 0 ? at.subtract(this.last ?? at).scale(1 / seconds / this.height) : Vector3.ZeroReadOnly;
    this.swing(speed, seconds);
    if (seconds > 0) this.last = at;
  }

  // speed: of the place it hangs from, in body heights per second.
  private swing(speed: Vector3, seconds: number): void {
    const forward = speed.x * (this.root.getWorldMatrix().m[0] < 0 ? -1 : 1);
    // The direction of gravity and air together. Falling fast lifts the cloth.
    const pull = Math.atan2(-forward * DRAG, Math.max(0.15, 1 + speed.y * DRAG));
    const target = Math.max(-MAX_BACK, Math.min(MAX_FORWARD, pull));
    let above = 0;
    this.hinges.forEach((hinge, i) => {
      const spring = this.springs[i];
      if (seconds > 0) spring.update(target, seconds);
      const { least, most } = this.limits(i);
      const angle = Math.max(least, Math.min(most, spring.value));
      hinge.rotation.z = angle - above; // the links above already turn it this far
      above = angle;
    });
  }
}
