import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import type { Scene } from "@babylonjs/core/scene";
import { loadTexture, readBumpsRight } from "./textures";

// What things are made of. New characters pick from this list, or add a line.
// roughness: 0 is a mirror, 1 is chalk. metallic: 0 or 1. cloth: how much of the fabric's
// folds and threads shows.
type Properties = [roughness: number, metallic: number, cloth: number];
export const SURFACES = {
  cloth: [0.86, 0, 1],
  silk: [0.52, 0, 0.8],
  skin: [0.56, 0, 0],
  hair: [0.46, 0, 0],
  leather: [0.42, 0, 0],
  wood: [0.6, 0, 0],
  eye: [0.12, 0, 0],
  steel: [0.3, 1, 0],
  gold: [0.26, 1, 0],
} satisfies Record<string, Properties>;
export type SurfaceName = keyof typeof SURFACES;

export const SURFACE_ATTRIBUTE = "surface";
export const CLOTH_TILE = 0.85; // metres of fabric in one copy of the texture

// Threads scatter light: cloth hardly shines, but its edges look soft and bright. Without
// this it would look like painted plastic.
const SOFT_CLOTH = `
  #ifdef SPECULARTERM
  finalSpecularScaled *= 1.0 - 0.65 * vSurface.z;
  #endif
  #ifdef REFLECTION
  finalRadianceScaled *= 1.0 - 0.8 * vSurface.z;
  float fuzz = pow(1.0 - saturate(dot(normalW, viewDirectionW)), 2.5) * vSurface.z;
  finalIrradiance *= 1.0 + 0.8 * fuzz;
  finalDiffuse *= 1.0 + 0.45 * fuzz;
  #endif`;

// Light enters skin and comes out a little redder. For painted meshes the third number of
// the surface tells how much of a point is skin.
const SOFT_SKIN = `
  #ifdef REFLECTION
  finalIrradiance *= mix(vec3(1.0), vec3(1.26, 1.02, 0.84), vSurface.z);
  #endif`;

// Reads roughness, metal and cloth from every corner of a mesh instead of from the
// material. That way one material, and one draw call, covers skin, cloth, hair and gold.
class SurfacePlugin extends MaterialPluginBase {
  tone: BaseTexture | null = null; // brightness of the threads and folds

  // isPainted: the pictures belong to this one mesh, so its relief counts everywhere and
  // not only on cloth.
  constructor(
    material: PBRMaterial,
    private isPainted = false,
  ) {
    super(material, "Surface", 200, { SURFACE: true, SURFACE_TONE: false, SURFACE_PAINTED: isPainted });
    this._enable(true);
  }

  override getClassName(): string {
    return "SurfacePlugin";
  }

  override prepareDefines(defines: Record<string, unknown>): void {
    defines.SURFACE_TONE = this.tone !== null;
  }

  override isReadyForSubMesh(): boolean {
    return this.tone?.isReady() ?? true;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push(SURFACE_ATTRIBUTE);
  }

  override getSamplers(samplers: string[]): void {
    samplers.push("toneSampler");
  }

  override bindForSubMesh(uniforms: UniformBuffer): void {
    if (this.tone) uniforms.setTexture("toneSampler", this.tone);
  }

  override getCustomCode(shader: string): Record<string, string> | null {
    if (shader === "vertex") {
      return {
        CUSTOM_VERTEX_DEFINITIONS: `attribute vec3 ${SURFACE_ATTRIBUTE}; varying vec3 vSurface; varying vec2 vFabricUV;`,
        CUSTOM_VERTEX_MAIN_END: `
          vSurface = ${SURFACE_ATTRIBUTE};
          #ifdef UV1
          vFabricUV = uv;
          #else
          vFabricUV = vec2(0.0); // without fabric pictures there are no places in them
          #endif`,
      };
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        varying vec3 vSurface; varying vec2 vFabricUV;
        #ifdef SURFACE_TONE
        uniform sampler2D toneSampler;
        #endif`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
        #ifdef SURFACE_TONE
        // 0.8 is the average brightness of the texture, so the colour stays the same.
        // Read twice, large for the folds and small for the threads.
        float fold = texture2D(toneSampler, vFabricUV).r / 0.8;
        float thread = texture2D(toneSampler, vFabricUV.yx * 4.3 + 0.37).r / 0.8;
        surfaceAlbedo *= mix(1.0, fold * fold * mix(1.0, thread * thread, 0.7), vSurface.z);
        #endif
        if (!gl_FrontFacing) surfaceAlbedo *= 1.0 - 0.65 * vSurface.z; // the inside of clothes is dark`,
      CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS: "metallicRoughness = vec2(vSurface.y, vSurface.x);",
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: this.isPainted ? SOFT_SKIN : SOFT_CLOTH,
      // Only cloth gets folds; skin and metal stay smooth.
      ...(!this.isPainted && { "!vBumpInfos\\.y": "vBumpInfos.y*vSurface.z" }),
    };
  }
}

// The material of a mesh with its own painted picture, such as the skin of a fighter.
export function makePaintedMaterial(name: string, scene: Scene, picture: BaseTexture, bumps: BaseTexture | null): { material: PBRMaterial; setDetail: (on: boolean) => void } {
  const material = new PBRMaterial(name, scene);
  material.metallic = 1; // both are replaced for every point by the plugin
  material.roughness = 1;
  material.albedoTexture = picture;
  readBumpsRight(material);
  new SurfacePlugin(material, true);
  return {
    material,
    setDetail: (on) => {
      material.bumpTexture = on ? bumps : null;
      material.markAsDirty(PBRMaterial.AllDirtyFlag);
    },
  };
}

// The material of everything that is built with a ShapeWriter and a surface for each part.
export function makeSurfaceMaterial(name: string, scene: Scene): { material: PBRMaterial; setDetail: (on: boolean) => void } {
  const material = new PBRMaterial(name, scene);
  material.metallic = 1; // both are replaced for every point by the plugin
  material.roughness = 1;
  readBumpsRight(material);
  const plugin = new SurfacePlugin(material);
  const folds = loadTexture("clothNormal", scene);
  folds.level = 0.9;
  const tone = loadTexture("clothTone", scene);
  return {
    material,
    // The fabric can be left out to save work for a slow graphics card.
    setDetail: (on) => {
      material.bumpTexture = on ? folds : null;
      plugin.tone = on ? tone : null;
      material.markAsDirty(PBRMaterial.AllDirtyFlag);
    },
  };
}
