import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import type { Material } from "@babylonjs/core/Materials/material";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import type { MirrorTexture } from "@babylonjs/core/Materials/Textures/mirrorTexture";
import type { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import type { Color3 } from "@babylonjs/core/Maths/math.color";
import type { SmartArray } from "@babylonjs/core/Misc/smartArray";
import type { Scene } from "@babylonjs/core/scene";
import type { ArenaFloor } from "../arena/arenaConfig";
import { BORDERS, CENTRES } from "../arena/floorDesigns";
import { linear } from "./ShapeWriter";

export const MAX_CONTACTS = 6; // two feet and a body for each fighter

// Adds three things to the stone of the fighting floor, all in the same draw call:
// - the border and the centre from floorDesigns.ts, sharp at any distance
// - soft contact shadows, so feet never seem to float
// - on high quality, a blurred reflection of the fighters and the surroundings
export class FloorPlugin extends MaterialPluginBase {
  override registerForExtraEvents = true; // without this the mirror would never be drawn
  private mirror: MirrorTexture | null = null;

  constructor(
    material: Material,
    private halfWidth: number,
    private halfDepth: number,
    private contacts: Float32Array, // x, z, radius and strength of each contact shadow
    private look: ArenaFloor,
  ) {
    // Babylon asks for the shader code as soon as the plugin is added, and that code needs the
    // look. So the plugin is not added here, but after the look has been kept.
    super(material, "Floor", 210, { FLOOR: true, FLOOR_MIRROR: false, FLOOR_DESIGN: 0 }, false);
    this._pluginManager._addPlugin(this);
    this._enable(true);
  }

  override getClassName(): string {
    return "FloorPlugin";
  }

  override prepareDefines(defines: Record<string, unknown>): void {
    defines.FLOOR_MIRROR = this.mirror !== null;
    // Babylon reuses a shader when all of these are equal, so every design has its own number.
    defines.FLOOR_DESIGN = numberFor(JSON.stringify(this.look));
  }

  override getSamplers(samplers: string[]): void {
    samplers.push("mirrorSampler");
  }

  override getUniforms() {
    return {
      ubo: [
        { name: "floorSize", size: 4, type: "vec4" },
        { name: "contacts", size: 4, type: "vec4", arraySize: MAX_CONTACTS },
      ],
      fragment: `uniform vec4 floorSize; uniform vec4 contacts[${MAX_CONTACTS}];`,
    };
  }

  // Tells the scene to draw the mirror picture before the floor.
  override hasRenderTargetTextures(): boolean {
    return this.mirror !== null;
  }

  override fillRenderTargetTextures(targets: SmartArray<RenderTargetTexture>): void {
    if (this.mirror) targets.push(this.mirror);
  }

  setMirror(mirror: MirrorTexture | null): void {
    this.mirror?.dispose();
    this.mirror = mirror;
    this.markAllDefinesAsDirty();
  }

  override bindForSubMesh(uniforms: UniformBuffer, _scene: Scene, engine: AbstractEngine): void {
    // The last two numbers find the place in the mirror that belongs to a pixel.
    uniforms.updateFloat4("floorSize", this.halfWidth, this.halfDepth, 1 / engine.getRenderWidth(), 1 / engine.getRenderHeight());
    uniforms.updateFloatArray("contacts", this.contacts);
    if (this.mirror) uniforms.setTexture("mirrorSampler", this.mirror);
  }

  override getCustomCode(shader: string): Record<string, string> | null {
    if (shader !== "fragment") return null;
    const { border, centre, colors, stains, polish, wear } = this.look;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        #ifdef FLOOR_MIRROR
        uniform sampler2D mirrorSampler;
        #endif
        float floorPolish = 0.0;
        #define BAND ${vec3(linear(colors.band))}
        #define LINE ${vec3(linear(colors.line))}
        #define ACCENT ${vec3(linear(colors.accent))}

        // 1 inside the shape, 0 outside, with an edge that is always one pixel soft.
        float inside(float gap) { float w = fwidth(gap) + 0.004; return 1.0 - smoothstep(-w, w, gap); }
        float band(float value, float from, float to) { return inside(max(from - value, value - to)); }

        // Distance to a star. depth: how far the corners between the points lie from the middle.
        float starOf(float points, vec2 at, float size, float depth) {
          float part = 6.2831853 / points;
          float turn = mod(atan(at.x, at.y) + part * 0.5, part) - part * 0.5;
          vec2 q = length(at) * vec2(abs(sin(turn)), cos(turn));
          vec2 tip = vec2(0.0, size), dent = size * depth * vec2(sin(part * 0.5), cos(part * 0.5));
          vec2 side = dent - tip;
          return ((q.x - tip.x) * -side.y + (q.y - tip.y) * side.x) / length(side);
        }

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float cloud(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }`,

      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
        {
          vec2 p = vPositionW.xz;
          // Large, faint stains hide that the stone picture repeats.
          float stain = cloud(p * 0.55) * 0.6 + cloud(p * 1.7 + 9.0) * 0.4;
          surfaceAlbedo *= mix(1.0, mix(0.78, 1.16, stain), ${float(stains)});
          // The grain of the stone also shows through the pattern, and paint is thinner in places.
          float grain = clamp(dot(surfaceAlbedo, vec3(0.333)) / 0.42, 0.7, 1.2);
          float wear = mix(0.97, mix(0.55, 0.94, cloud(p * 3.1 + 4.0)), ${float(wear)});
          #define paint(color, amount) surfaceAlbedo = mix(surfaceAlbedo, (color) * mix(1.0, grain, 0.5), (amount) * wear)

          vec2 toEdge = floorSize.xy - abs(p);
          float edge = min(toEdge.x, toEdge.y);
          float lengthways = toEdge.x < toEdge.y ? p.y : p.x;
          float far = length(p);
          { ${BORDERS[border]} }
          { ${CENTRES[centre]} }

          // Many feet polished the middle; the corners stayed dusty.
          floorPolish = (0.35 + 0.65 * smoothstep(0.4, 2.2, edge)) * mix(0.55, 1.0, stain) * ${float(polish)};
        }`,

      CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS: "metallicRoughness.g *= mix(1.15, 0.62, floorPolish);",

      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
        #ifdef FLOOR_MIRROR
        {
          // The relief of the stone breaks the reflection up, and rough stone blurs it.
          vec2 at = gl_FragCoord.xy * floorSize.zw + normalW.xz * 0.022;
          float blur = mix(2.4, 0.4, floorPolish);
          vec3 seen = texture2DLodEXT(mirrorSampler, at, blur).rgb;
          float glancing = 0.05 + 0.75 * pow(1.0 - saturate(dot(viewDirectionW, vec3(0.0, 1.0, 0.0))), 4.0);
          finalRadianceScaled = mix(finalRadianceScaled, seen * glancing, 0.85 * floorPolish);
        }
        #endif
        float light = 1.0;
        for (int i = 0; i < ${MAX_CONTACTS}; i++) {
          vec2 gap = (vPositionW.xz - contacts[i].xy) / contacts[i].z;
          light *= 1.0 - contacts[i].w * exp(-dot(gap, gap));
        }
        finalIrradiance *= light;
        finalRadianceScaled *= light;
        finalDiffuse *= mix(1.0, light, 0.75);`,
    };
  }
}

function vec3({ r, g, b }: Color3): string {
  return `vec3(${[r, g, b].map(float).join(", ")})`;
}

function numberFor(text: string): number {
  let number = 7;
  for (const letter of text) number = (number * 31 + letter.charCodeAt(0)) % 1_000_003;
  return number;
}

// Shaders want a decimal point in every number.
function float(value: number): string {
  return value.toFixed(4);
}
