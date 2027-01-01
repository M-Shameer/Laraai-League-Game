import type { Engine } from "@babylonjs/core/Engines/engine";
import { STEP } from "../config";

// Screens refresh at different speeds (30, 60, 144 Hz...), but the game rules must
// always run 60 times per second. So we save up real time and spend it in
// equal steps, then draw once.
export function startLoop(
  engine: Engine,
  update: () => void,
  draw: (blend: number, frameSeconds: number) => void,
): void {
  let lastTime = performance.now();
  let savedTime = 0;

  engine.runRenderLoop(() => {
    const now = performance.now();
    // The 0.1s limit stops a huge jump after the tab was hidden.
    const frameSeconds = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    savedTime += frameSeconds;

    while (savedTime >= STEP) {
      update();
      savedTime -= STEP;
    }

    draw(savedTime / STEP, frameSeconds);
  });
}
