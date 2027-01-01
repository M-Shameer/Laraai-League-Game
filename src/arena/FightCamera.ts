import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { SHAKE_MAX, SHAKE_PER_IMPACT, SHAKE_TIME } from "../config";
import { prefersReducedMotion } from "../core/reducedMotion";
import type { Fighter } from "../fighters/Fighter";

const MIN_DISTANCE = 5; // closest zoom: a fighter fills almost half the screen height
const SIDE_MARGIN = 1.5; // empty space kept beside each fighter
const SMOOTHNESS = 6; // higher = follows faster
const SHOT_SMOOTHNESS = 2.6; // the same for a shot: calmer than in a fight
const PUSH = 0.045; // how much closer the strongest hit brings the camera, as a part of the distance

// How an arena is seen during a fight. Heights in metres.
export interface CameraStyle {
  height: number;
  lookAt: number; // height of the point in the middle of the screen
}

// A view that doesn't follow the fight: for menus, before a round and for the winner.
export interface Shot {
  x: number; // what it shows...
  distance: number;
  height?: number;
  lookAt?: number;
  side?: number; // ...and where on the screen: -1 = left edge, 0 = middle, 1 = right edge
  drift?: number; // metres it slowly moves to and fro
}

// One shared camera: follows the middle point and zooms out as fighters separate.
export class FightCamera {
  readonly camera: FreeCamera;
  canShake = true; // the player can switch it off in the settings
  private shot: Shot | null = null;
  private time = 0;
  private x = 0;
  private height = 0;
  private lookAt = 0;
  private distance = 0; // 0 = not placed yet
  private shakeSize = 0;
  private shakeLeft = 0; // seconds

  constructor(
    private scene: Scene,
    private style: CameraStyle,
  ) {
    this.camera = new FreeCamera("camera", new Vector3(0, 2, -MIN_DISTANCE), scene);
    this.camera.fov = 0.75;
    this.camera.minZ = 0.3;
    this.camera.maxZ = 1200;
  }

  // null goes back to following the fight. isCut: jump there instead of moving there.
  show(shot: Shot | null, isCut = false): void {
    this.shot = shot;
    if (isCut) this.distance = 0;
  }

  // A short shake that never grows past SHAKE_MAX, however many hits land.
  shake(impact: number): void {
    if (!this.canShake || prefersReducedMotion()) return;
    const size = Math.min(SHAKE_MAX, impact * SHAKE_PER_IMPACT);
    if (this.shakeLeft === SHAKE_TIME && size < this.shakeSize) return; // a stronger one just began
    this.shakeSize = size;
    this.shakeLeft = SHAKE_TIME;
  }

  update(a: Fighter, b: Fighter, frameSeconds: number): void {
    this.time += frameSeconds;
    // Half the width of what is seen, for each metre of distance. Narrow windows see less.
    const halfView = Math.tan(this.camera.fov / 2) * this.scene.getEngine().getAspectRatio(this.camera);
    const target = this.shot ? this.placeShot(this.shot, halfView) : this.followFight(a, b, halfView);

    // Move part of the way each frame. exp() keeps it equal at any frame rate.
    const isFirst = this.distance === 0;
    const ease = isFirst ? 1 : 1 - Math.exp(-(this.shot ? SHOT_SMOOTHNESS : SMOOTHNESS) * frameSeconds);
    this.x += (target.x - this.x) * ease;
    this.height += (target.height - this.height) * ease;
    this.lookAt += (target.lookAt - this.lookAt) * ease;
    this.distance += (target.distance - this.distance) * ease;

    // Fades out smoothly. Moving the camera and its target together keeps the view level.
    this.shakeLeft = Math.max(0, this.shakeLeft - frameSeconds);
    const size = this.shakeSize * (this.shakeLeft / SHAKE_TIME) ** 2;
    const x = this.x + Math.sin(this.shakeLeft * 95) * size;
    const up = Math.sin(this.shakeLeft * 70) * size * 0.6;

    // A strong hit also pushes the camera in for a moment.
    const push = 1 - (size / SHAKE_MAX) * PUSH;
    this.camera.position.set(x, this.height + up, -this.distance * push);
    this.camera.setTarget(new Vector3(x, this.lookAt + up, 0));
  }

  private followFight(a: Fighter, b: Fighter, halfView: number) {
    // During a jump it rises a little and steps back, so that the feet of the one who stays
    // on the ground and the head of the one in the air are both in view.
    const jump = Math.max(a.y, b.y);
    const lift = jump * 0.28;
    // How far back must we be to fit both?
    const halfGap = Math.abs(a.x - b.x) / 2 + SIDE_MARGIN;
    return {
      x: (a.x + b.x) / 2,
      height: this.style.height + lift,
      lookAt: this.style.lookAt + lift,
      distance: Math.max(MIN_DISTANCE, halfGap / halfView) + jump * 0.55,
    };
  }

  private placeShot(shot: Shot, halfView: number) {
    const drift = prefersReducedMotion() ? 0 : Math.sin(this.time * 0.22) * (shot.drift ?? 0);
    return {
      x: shot.x - (shot.side ?? 0) * halfView * shot.distance + drift,
      height: shot.height ?? this.style.height,
      lookAt: shot.lookAt ?? this.style.lookAt,
      distance: shot.distance,
    };
  }
}
