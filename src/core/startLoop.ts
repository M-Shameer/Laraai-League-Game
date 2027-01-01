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
  let averageFrame = STEP;

  engine.runRenderLoop(() => {
    const now = performance.now();
    // The 0.1s limit stops a huge jump after the tab was hidden.
    const frameSeconds = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    averageFrame += (frameSeconds - averageFrame) * 0.1;

    // On a 60 Hz screen each frame is exactly one step. Timer noise would otherwise give
    // 0 steps in one frame and 2 in the next, and drawing between two steps would
    // show every key press late. So draw the newest step itself.
    if (Math.abs(averageFrame - STEP) < STEP * 0.05) {
      savedTime = 0;
      const steps = Math.max(1, Math.round(frameSeconds / STEP));
      for (let i = 0; i < steps; i++) update();
      draw(1, frameSeconds);
      return;
    }

    savedTime += frameSeconds;
    while (savedTime >= STEP) {
      update();
      savedTime -= STEP;
    }

    draw(savedTime / STEP, frameSeconds);
  });
}
