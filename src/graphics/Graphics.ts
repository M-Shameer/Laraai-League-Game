import type { Camera } from "@babylonjs/core/Cameras/camera";
import { Constants } from "@babylonjs/core/Engines/constants";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent"; // turns shadows on
import { ColorCurves } from "@babylonjs/core/Materials/colorCurves";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { CubeTexture } from "@babylonjs/core/Materials/Textures/cubeTexture";
import "@babylonjs/core/Materials/Textures/Loaders/envTextureLoader"; // reads the .env light file
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { SSAO2RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline";
import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent";
import { Scene } from "@babylonjs/core/scene";
import type { ArenaLight, PictureLook } from "../arena/arenaConfig";
import { ImpactBlur } from "./ImpactBlur";
import type { QualityProfile } from "./quality";
import { linear } from "./ShapeWriter";

const SHADOW_DISTANCE = 20; // metres between the sun and what it looks at
const SHADOW_ROOM = 2.6; // metres around the fighters that can catch a shadow

// The light, the shadows and the look of the finished picture. What each quality level
// uses is decided in quality.ts.
export class Graphics {
  readonly sun: DirectionalLight;
  readonly shadows: ShadowGenerator;
  private effects: DefaultRenderingPipeline | null = null;
  private occlusion: SSAO2RenderingPipeline | null = null;
  private blur: ImpactBlur | null = null;
  private shadowReach = 0;

  constructor(
    private scene: Scene,
    private camera: Camera,
    light: ArenaLight,
  ) {
    // Light from the whole sky, measured in a real one (a high dynamic range picture).
    const sky = CubeTexture.CreateFromPrefilteredData(light.skylight, scene);
    sky.rotationY = light.skylightTurn;
    scene.environmentTexture = sky;
    scene.environmentIntensity = light.skylightStrength;

    // The sun stands to the side and behind the fighters. It draws a bright edge around
    // them, and their shadows fall towards the camera where they can be seen.
    this.sun = new DirectionalLight("sun", new Vector3(...light.toSun).normalize().scale(-1), scene);
    this.sun.diffuse = linear(light.sun);
    this.sun.specular = this.sun.diffuse;
    this.sun.intensity = light.sunStrength;
    this.sun.autoUpdateExtends = false; // aimed by hand in follow()
    this.sun.autoCalcShadowZBounds = false;
    this.sun.shadowMinZ = 1;
    this.sun.shadowMaxZ = SHADOW_DISTANCE * 2;

    // The key light, from the front. Without it the side we look at would be dark.
    const key = new DirectionalLight("key", new Vector3(0.12, -0.5, 0.86).normalize(), scene);
    key.diffuse = linear(light.key);
    key.specular = key.diffuse.scale(0.6);
    key.intensity = light.keyStrength;

    this.shadows = new ShadowGenerator(1024, this.sun);
    this.shadows.usePercentageCloserFiltering = true; // soft edges
    this.shadows.bias = 0.0025;
    this.shadows.normalBias = 0.012;

    // Haze: far things fade into the colour of the sky.
    scene.clearColor = Color4.FromColor3(linear(light.haze.color), 1);
    scene.fogMode = Scene.FOGMODE_LINEAR;
    scene.fogColor = linear(light.haze.color);
    scene.fogStart = light.haze.from;
    scene.fogEnd = light.haze.to;

    this.setLook(scene.imageProcessingConfiguration, light.picture);
  }

  // Keeps the sharp part of the shadow picture on the fighters.
  follow(x: number, halfGap: number): void {
    // Whole metres, and whole pixels below: otherwise the edges of shadows would crawl.
    const reach = Math.ceil(halfGap * 0.75 + SHADOW_ROOM);
    if (reach !== this.shadowReach) {
      this.shadowReach = reach;
      this.sun.orthoLeft = this.sun.orthoBottom = -reach;
      this.sun.orthoRight = this.sun.orthoTop = reach;
      this.sun.forceProjectionMatrixCompute();
    }
    const pixel = (reach * 2) / this.shadows.getShadowMap()!.getSize().width;
    const right = Vector3.Cross(Vector3.Up(), this.sun.direction).normalize();
    const up = Vector3.Cross(this.sun.direction, right);
    const target = new Vector3(x, 0.7, 0);
    const across = Math.round(Vector3.Dot(target, right) / pixel) * pixel;
    const above = Math.round(Vector3.Dot(target, up) / pixel) * pixel;
    const deep = Vector3.Dot(target, this.sun.direction) - SHADOW_DISTANCE;
    this.sun.position = right.scale(across).add(up.scale(above)).add(this.sun.direction.scale(deep));
  }

  // The picture streaks outwards for a moment, where the quality level allows it.
  // power: 0 to 1
  impact(x: number, y: number, power: number): void {
    this.blur?.show(x, y, power);
  }

  update(frameSeconds: number): void {
    this.blur?.update(frameSeconds);
  }

  setQuality(quality: QualityProfile): void {
    const engine = this.scene.getEngine();
    engine.setHardwareScalingLevel(1 / Math.min(quality.resolution, window.devicePixelRatio));
    const map = this.shadows.getShadowMap()!;
    if (map.getSize().width !== quality.shadowSize) map.resize(quality.shadowSize);
    this.shadows.filteringQuality =
      quality.shadowSize > 1024 ? ShadowGenerator.QUALITY_HIGH : quality.shadowSize > 512 ? ShadowGenerator.QUALITY_MEDIUM : ShadowGenerator.QUALITY_LOW;

    this.blur?.dispose();
    this.blur = null;
    this.effects?.dispose();
    this.effects = null;
    this.occlusion?.dispose();
    if (this.occlusion) this.scene.disablePrePassRenderer(); // frees the pictures it measured with
    this.occlusion = null;
    if (quality.ambientOcclusion) this.addOcclusion(quality.samples);
    if (quality.effects) this.addEffects(quality.samples);
    if (quality.impactBlur) this.blur = new ImpactBlur(this.scene, this.camera);
  }

  // The effects keep their own pictures, which the scene doesn't free by itself.
  dispose(): void {
    this.blur?.dispose();
    this.effects?.dispose();
    this.occlusion?.dispose();
    this.shadows.dispose();
  }

  private addEffects(samples: number): void {
    const effects = new DefaultRenderingPipeline("effects", true, this.scene, [this.camera]);
    effects.samples = samples;
    effects.fxaaEnabled = samples === 1;
    // Only what is brighter than white glows: lamps, sparks and the sun on metal.
    effects.bloomEnabled = true;
    effects.bloomThreshold = 1.4;
    effects.bloomWeight = 0.32;
    effects.bloomKernel = 48;
    effects.bloomScale = 0.25; // calculated on a small picture, as it is blurred anyway
    this.effects = effects;
  }

  private addOcclusion(samples: number): void {
    const occlusion = new SSAO2RenderingPipeline("occlusion", this.scene, { ssaoRatio: 0.5, blurRatio: 0.5 }, [this.camera], false, Constants.TEXTURETYPE_HALF_FLOAT);
    occlusion.radius = 0.55;
    occlusion.totalStrength = 0.9;
    occlusion.samples = 8;
    occlusion.maxZ = 40;
    occlusion.textureSamples = samples;
    this.occlusion = occlusion;
  }

  // Film-like contrast. It works the same with and without the effects, so all quality
  // levels have the same colours.
  private setLook(look: ImageProcessingConfiguration, wanted: PictureLook): void {
    look.toneMappingEnabled = true;
    look.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    look.exposure = wanted.exposure;
    look.contrast = wanted.contrast;
    look.colorCurvesEnabled = true;
    look.colorCurves = new ColorCurves();
    look.colorCurves.shadowsHue = wanted.shadows.hue;
    look.colorCurves.shadowsDensity = wanted.shadows.tint;
    look.colorCurves.highlightsHue = wanted.highlights.hue;
    look.colorCurves.highlightsDensity = wanted.highlights.tint;
    look.colorCurves.globalSaturation = wanted.saturation;
    look.vignetteEnabled = true;
    look.vignetteWeight = wanted.vignette;
    look.vignetteColor = new Color4(0.09, 0.03, 0.05, 0);
    look.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
  }
}

