import type { Engine } from "@babylonjs/core/Engines/engine";

export function startFpsCounter(engine: Engine): void {
  const label = document.getElementById("fps")!;
  setInterval(() => {
    label.textContent = `${Math.round(engine.getFps())} FPS`;
  }, 500);
}
