import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent"; // turns shadows on
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { Scene } from "@babylonjs/core/scene";
import { ARENA_HALF_WIDTH } from "../config";

const SKY = "#e0a070";

// Builds the test arena and returns the shadow generator,
// so fighters can register themselves to cast shadows.
export function createArena(scene: Scene): ShadowGenerator {
  // Warm sky, with fog so the floor fades into it at the horizon.
  scene.clearColor = Color4.FromHexString(SKY + "ff");
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = Color3.FromHexString(SKY);
  scene.fogStart = 22;
  scene.fogEnd = 55;

  // Soft light from everywhere, so shadows aren't black.
  const fill = new HemisphericLight("fill", new Vector3(0, 1, 0), scene);
  fill.intensity = 0.5;
  fill.diffuse = Color3.FromHexString("#ffe3c2");
  fill.groundColor = Color3.FromHexString("#7a4a34");

  // The low sun: the only light that casts shadows.
  const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, 0.6), scene);
  sun.position = new Vector3(8, 16, -10);
  sun.intensity = 0.8;
  // Only measure shadows near the stage. The default range is so large that they vanish.
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 45;
  sun.diffuse = Color3.FromHexString("#ffc987");

  const shadows = new ShadowGenerator(1024, sun);
  shadows.usePercentageCloserFiltering = true; // soft edges
  shadows.bias = 0.002;

  const ground = CreateGround("ground", { width: 140, height: 140 }, scene);
  ground.position.y = -0.3;
  ground.material = makeMaterial(scene, "ground", "#8a5a3c");

  const stage = CreateBox(
    "stage",
    { width: ARENA_HALF_WIDTH * 2, height: 0.3, depth: 7 },
    scene,
  );
  stage.position.y = -0.15; // top surface sits exactly at height 0
  stage.material = makeMaterial(scene, "stage", "#b08a68");
  stage.receiveShadows = true;

  // Centre line, plus posts that show where the arena ends.
  const markings = makeMaterial(scene, "markings", "#7a2e1d");
  const line = CreateBox("line", { width: 0.08, height: 0.02, depth: 7 }, scene);
  line.material = markings;
  line.receiveShadows = true;

  for (const side of [-1, 1]) {
    const post = CreateBox("post", { width: 0.25, height: 2.2, depth: 0.25 }, scene);
    post.position.set(side * (ARENA_HALF_WIDTH + 0.125), 0.8, 3);
    post.material = markings;
  }

  return shadows;
}

function makeMaterial(scene: Scene, name: string, color: string): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = Color3.FromHexString(color);
  material.specularColor = Color3.Black();
  return material;
}
