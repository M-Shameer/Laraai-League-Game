import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import type { Material } from "@babylonjs/core/Materials/material";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";

// Moves leaves, flags and loose cloth on the graphics card. The processor only passes on
// the time, so a thousand leaves cost it nothing. How far each corner can move is stored
// in the shape (Vertex.loose).
export class WindPlugin extends MaterialPluginBase {
  time = 0; // seconds
  strength = 1; // 0 = no wind

  constructor(material: Material) {
    super(material, "Wind", 220, { WIND: true });
    this._enable(true);
  }

  override getClassName(): string {
    return "WindPlugin";
  }

  override getUniforms() {
    return { ubo: [{ name: "wind", size: 2, type: "vec2" }], vertex: "uniform vec2 wind;" };
  }

  override bindForSubMesh(uniforms: UniformBuffer): void {
    uniforms.updateFloat2("wind", this.time, this.strength);
  }

  override getCustomCode(shader: string): Record<string, string> | null {
    if (shader !== "vertex") return null;
    return {
      CUSTOM_VERTEX_UPDATE_POSITION: `
        {
          float loose = (1.0 - color.a) * wind.y;
          // A slow gust that travels along the street, and a quicker flutter on top.
          float gust = sin(wind.x * 1.1 - position.x * 0.5) * 0.7 + 0.5;
          float flutter = sin(wind.x * 4.3 + position.x * 5.0 + position.y * 7.0 + position.z * 3.0);
          positionUpdated += vec3(0.9 * gust + 0.35 * flutter, 0.25 * flutter, 0.5 * gust + 0.5 * flutter) * loose;
        }`,
    };
  }
}
