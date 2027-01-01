import type { Camera } from "@babylonjs/core/Cameras/camera";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess";
import type { Scene } from "@babylonjs/core/scene";
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore";
import { prefersReducedMotion } from "../core/reducedMotion";

const BLUR_TIME = 0.16; // seconds
const STRENGTH = 0.07; // how far the picture streaks, as a part of its size

ShaderStore.ShadersStore.impactBlurFragmentShader = `
  varying vec2 vUV;
  uniform sampler2D textureSampler;
  uniform vec3 impact; // where on the screen, and how strong
  void main(void) {
    vec2 away = vUV - impact.xy;
    // The hit itself stays sharp; only the edges of the picture streak outwards.
    float reach = impact.z * smoothstep(0.12, 0.6, length(away));
    vec4 sum = vec4(0.0);
    for (int i = 0; i < 7; i++) sum += texture2D(textureSampler, vUV - away * reach * float(i) / 6.0);
    gl_FragColor = sum / 7.0;
  }`;

// Motion blur for powerful hits. One extra pass over the screen, so only on high quality.
export class ImpactBlur {
  private pass: PostProcess;
  private place = new Vector3(0.5, 0.5, 0);
  private strength = 0;
  private timeLeft = 0;

  constructor(
    private scene: Scene,
    private camera: Camera,
  ) {
    this.pass = new PostProcess("impactBlur", "impactBlur", ["impact"], null, 1, camera, Texture.BILINEAR_SAMPLINGMODE, scene.getEngine());
    this.pass.onApply = (effect) => {
      const left = Math.max(0, this.timeLeft / BLUR_TIME);
      effect.setFloat3("impact", this.place.x, this.place.y, this.strength * left * left);
    };
  }

  // power: 0 to 1
  show(x: number, y: number, power: number): void {
    if (prefersReducedMotion()) return;
    this.timeLeft = BLUR_TIME;
    this.strength = STRENGTH * power;
    const screen = this.camera.viewport.toGlobal(1, 1);
    this.place = Vector3.Project(new Vector3(x, y, 0), Matrix.IdentityReadOnly, this.scene.getTransformMatrix(), screen);
    this.place.y = 1 - this.place.y;
  }

  update(frameSeconds: number): void {
    this.timeLeft -= frameSeconds;
  }

  dispose(): void {
    this.pass.dispose(this.camera);
  }
}
