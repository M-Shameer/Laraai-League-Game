import type { FullBodyPose } from "../data/fighterConfig";
import { arc, clamp, smooth } from "./poseMath";

const STEP_TIME = 0.1; // seconds for one small step
const STEP_LIFT = 0.035; // fraction of height
const CLOSE_ENOUGH = 0.02; // a foot this near to its place doesn't bother to step
const CATCH_UP = 22; // higher = quicker back to the pose when moving on

// While attacking or guarding: quicker steps, and both feet may step at once.
const HELD_STEP_TIME = 0.075;
const HELD_STEP_LIFT = 0.028;
const HELD_CLOSE_ENOUGH = 0.03;
const LIFTED = 0.012; // a foot the pose holds higher than this is in the air

type Side = "left" | "right";

interface Foot {
  at: number; // in front of the body's centre, fraction of height
  off: number; // distance to the pose while following it
  from: number;
  time: number; // seconds into a step, -1 = standing
}

// Keeps the feet in place on the floor when a fighter comes to rest. Without it both feet
// would glide to their new places at once; now they take small steps, one after the other.
export class FootPlanter {
  private feet: Record<Side, Foot> = {
    left: { at: 0, off: 0, from: 0, time: -1 },
    right: { at: 0, off: 0, from: 0, time: -1 },
  };

  // The pose moves the feet itself, as in walking, jumping and attacking.
  // isNew: a different movement starts, so its feet may be somewhere else entirely.
  follow(body: FullBodyPose, isNew: boolean, travelled: number, seconds: number): void {
    for (const side of ["left", "right"] as const) {
      const foot = this.feet[side];
      if (isNew) foot.off = foot.at - travelled - body[`${side}Foot`];
      foot.off *= Math.exp(-CATCH_UP * seconds);
      foot.time = -1;
      body[`${side}Foot`] += foot.off;
      foot.at = body[`${side}Foot`];
    }
  }

  // An attack or a guard. A foot that stands on the floor stays exactly where it is; if the
  // pose wants it somewhere else it is lifted there. A foot the pose lifts, as in a kick,
  // follows the pose.
  hold(body: FullBodyPose, travelled: number, seconds: number): void {
    for (const side of ["left", "right"] as const) {
      const foot = this.feet[side];
      const target = body[`${side}Foot`];
      foot.at -= travelled;
      if (body[`${side}Lift`] > LIFTED) {
        foot.off = (foot.at - target) * Math.exp(-CATCH_UP * 2 * seconds);
        foot.at = target + foot.off;
        foot.time = -1;
        body[`${side}Foot`] = foot.at;
        continue;
      }
      if (foot.time < 0 && Math.abs(target - foot.at) > HELD_CLOSE_ENOUGH) {
        foot.time = 0;
        foot.from = foot.at;
      }
      this.takeStep(foot, side, body, seconds, travelled, HELD_STEP_TIME, HELD_STEP_LIFT);
    }
  }

  // The fighter is at rest. travelled: how far the body moved, in heights.
  settle(body: FullBodyPose, travelled: number, seconds: number): void {
    const { left, right } = this.feet;
    left.at -= travelled;
    right.at -= travelled;
    if (left.time < 0 && right.time < 0) {
      // The foot that is furthest from its place goes first.
      const leftGap = Math.abs(body.leftFoot - left.at);
      const rightGap = Math.abs(body.rightFoot - right.at);
      const foot = leftGap > rightGap ? left : right;
      if (Math.max(leftGap, rightGap) > CLOSE_ENOUGH) {
        foot.time = 0;
        foot.from = foot.at;
      }
    }
    for (const side of ["left", "right"] as const) {
      this.takeStep(this.feet[side], side, body, seconds, travelled, STEP_TIME, STEP_LIFT);
    }
  }

  // Carries a step on, if this foot is taking one, and puts the foot into the pose.
  private takeStep(foot: Foot, side: Side, body: FullBodyPose, seconds: number, travelled: number, time: number, lift: number): void {
    const target = body[`${side}Foot`];
    if (foot.time >= 0) {
      foot.time += seconds;
      foot.from -= travelled;
      const done = clamp(foot.time / time);
      foot.at = foot.from + (target - foot.from) * smooth(done);
      body[`${side}Lift`] += arc(done) * lift;
      if (done === 1) foot.time = -1;
    }
    foot.off = foot.at - target;
    body[`${side}Foot`] = foot.at;
  }
}
