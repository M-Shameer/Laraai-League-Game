import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import type { Point } from "../graphics/ShapeWriter";
import { loadTexture, readBumpsRight, type TextureName } from "../graphics/textures";

interface Pictures {
  color?: TextureName;
  normal?: TextureName;
  orm?: TextureName;
  tint?: Point;
  roughness?: number;
}

export interface Stone {
  material: PBRMaterial;
  setDetail(on: boolean): void; // off = without relief, for a slow graphics card
}

// A material for things that are built: stone, brick, plaster, wood, tiles.
export function makeStone(scene: Scene, name: string, { color, normal, orm, tint, roughness = 0.8 }: Pictures): Stone {
  const material = new PBRMaterial(name, scene);
  material.metallic = 0;
  material.roughness = roughness;
  readBumpsRight(material);
  if (color) material.albedoTexture = loadTexture(color, scene);
  if (tint) material.albedoColor = new Color3(...tint);
  return {
    material,
    setDetail: (on) => {
      material.bumpTexture = on && normal ? loadTexture(normal, scene) : null;
      if (!orm) return;
      material.metallicTexture = on ? loadTexture(orm, scene) : null;
      material.useAmbientOcclusionFromMetallicTextureRed = on;
      material.useRoughnessFromMetallicTextureGreen = on;
      material.useRoughnessFromMetallicTextureAlpha = false;
      material.useMetallnessFromMetallicTextureBlue = on;
      material.metallic = on ? 1 : 0; // the picture says 0 everywhere, but it is multiplied
    },
  };
}
