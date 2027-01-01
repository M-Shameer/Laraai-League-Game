import type { Scene } from "@babylonjs/core/scene";

// Draws everything once before the fight starts, also the effects that are still hidden.
// The graphics card prepares a material when it is first drawn, and without this the
// first hit of a fight would stutter.
export async function warmUp(scene: Scene): Promise<void> {
  const hidden = scene.meshes.filter((mesh) => !mesh.isEnabled(false));
  const kept = hidden.map((mesh) => mesh.alwaysSelectAsActiveMesh);
  for (const mesh of hidden) {
    mesh.setEnabled(true);
    mesh.alwaysSelectAsActiveMesh = true; // even when it is out of view
  }
  await scene.whenReadyAsync();
  scene.render();
  hidden.forEach((mesh, i) => {
    mesh.setEnabled(false);
    mesh.alwaysSelectAsActiveMesh = kept[i];
  });
}
