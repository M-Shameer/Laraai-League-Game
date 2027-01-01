import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { Fighter } from "../fighters/Fighter";

const MIN_DISTANCE = 7; // closest zoom
const SIDE_MARGIN = 1.8; // empty space kept beside each fighter
const SMOOTHNESS = 6; // higher = follows faster

// One shared camera: follows the middle point and zooms out as fighters separate.
export class FightCamera {
  private camera: FreeCamera;
  private x = 0;
  private lift = 0;
  private distance = 0; // 0 = not placed yet

  constructor(private scene: Scene) {
    this.camera = new FreeCamera("camera", new Vector3(0, 2, -MIN_DISTANCE), scene);
    this.camera.fov = 0.75;
  }

  update(a: Fighter, b: Fighter, frameSeconds: number): void {
    const targetX = (a.x + b.x) / 2;
    const targetLift = Math.max(a.y, b.y) * 0.3; // rise a little during jumps

    // How far back must we be to fit both? Narrow windows need more distance.
    const aspect = this.scene.getEngine().getAspectRatio(this.camera);
    const halfViewWidth = Math.tan(this.camera.fov / 2) * aspect;
    const halfGap = Math.abs(a.x - b.x) / 2 + SIDE_MARGIN;
    const targetDistance = Math.max(MIN_DISTANCE, halfGap / halfViewWidth);

    // Move part of the way each frame. exp() keeps it equal at any frame rate.
    const firstFrame = this.distance === 0;
    const ease = firstFrame ? 1 : 1 - Math.exp(-SMOOTHNESS * frameSeconds);
    this.x += (targetX - this.x) * ease;
    this.lift += (targetLift - this.lift) * ease;
    this.distance += (targetDistance - this.distance) * ease;

    this.camera.position.set(this.x, 1.9 + this.lift, -this.distance);
    this.camera.setTarget(new Vector3(this.x, 1.2 + this.lift, 0));
  }
}
