import type { Skeleton } from "@babylonjs/core/Bones/skeleton";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { MorphTarget } from "@babylonjs/core/Morph/morphTarget";
import { MorphTargetManager } from "@babylonjs/core/Morph/morphTargetManager";
import type { Scene } from "@babylonjs/core/scene";
import type { GlbMesh } from "../graphics/readGlb";
import { makePaintedMaterial, makeSurfaceMaterial, SURFACE_ATTRIBUTE } from "../graphics/surfaces";
import type { FighterModel } from "./FighterModel";

const SHAPES_AT_ONCE = 5; // face and hand shapes that can show together

// Everything about a fighter that is drawn: the meshes of the model and their materials.
export class FighterSkin {
  readonly meshes: Mesh[] = [];
  private cloth: PBRMaterial;
  private under: PBRMaterial | null = null; // clothes below other clothes
  private painted = new Map<string, PBRMaterial>(); // skin, by the name of its picture
  private shapes = new Map<string, MorphTarget>();
  private details: ((on: boolean) => void)[] = [];
  private pictures: Texture[] = [];

  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
    private model: FighterModel,
    private hueShift: number, // degrees; 0 = the normal colours
  ) {
    const { material, setDetail } = makeSurfaceMaterial("fighterCloth", scene);
    this.cloth = twoSided(material);
    this.details.push(setDetail);
  }

  // Turns one mesh of the model into something visible that bends with the skeleton.
  add(source: GlbMesh, parent: TransformNode, skeleton: Skeleton): Mesh {
    const { POSITION, NORMAL, TEXCOORD_0, COLOR_0, JOINTS_0, WEIGHTS_0, _SURFACE } = source.attributes;
    const mesh = new Mesh(source.name, this.scene);
    const data = new VertexData();
    data.positions = POSITION;
    data.normals = NORMAL;
    data.uvs = TEXCOORD_0;
    data.colors = this.hueShift && !source.extras.picture ? shiftHues(COLOR_0, this.hueShift) : COLOR_0;
    if (!source.extras.sheet) {
      data.matricesIndices = JOINTS_0;
      data.matricesWeights = WEIGHTS_0;
    }
    data.indices = source.indices;
    data.applyToMesh(mesh, Boolean(source.extras.sheet)); // a loose sheet changes shape all the time
    mesh.setVerticesData(SURFACE_ATTRIBUTE, _SURFACE.filter((_, i) => i % 4 < 3), false, 3);
    mesh.parent = parent;
    if (!source.extras.sheet) {
      mesh.skeleton = skeleton;
      mesh.numBoneInfluencers = 4;
    }
    mesh.alwaysSelectAsActiveMesh = true; // a kick reaches outside the measured size
    mesh.isPickable = false;
    if (source.shapes.length > 0) this.addShapes(mesh, source);

    if (source.name === "glass") {
      mesh.material = makeGlass(this.scene); // clear, so it needs its own material and throws no shadow
      return mesh;
    }
    const { picture, bump } = source.extras as { picture?: string; bump?: string };
    mesh.material = picture ? this.paintedMaterial(picture, bump) : source.name === "under" ? this.underMaterial() : this.cloth;
    this.shadows.addShadowCaster(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  // Frees everything that belongs to this fighter only.
  dispose(): void {
    for (const mesh of this.meshes) mesh.morphTargetManager?.dispose();
    for (const mesh of this.meshes) mesh.dispose();
    this.cloth.dispose();
    this.under?.dispose();
    for (const material of this.painted.values()) material.dispose();
    for (const picture of this.pictures) picture.dispose();
  }

  // How strongly a shape of the face or a hand shows, from 0 to 1.
  setShape(name: string, amount: number): void {
    const shape = this.shapes.get(name);
    if (shape && shape.influence !== amount) shape.influence = amount;
  }

  // Makes the whole fighter glow in one colour. Black turns it off.
  glow(color: Color3): void {
    this.cloth.emissiveColor.copyFrom(color);
    this.under?.emissiveColor.copyFrom(color);
    for (const material of this.painted.values()) material.emissiveColor.copyFrom(color);
  }

  // 1 = solid, 0 = gone.
  setVisible(amount: number): void {
    const isFading = amount < 1;
    for (const mesh of this.meshes) {
      if (mesh.visibility === amount) continue;
      mesh.visibility = amount;
      // While it fades nothing inside may show through. Off again after that, because it
      // makes the engine check the whole material in every frame.
      const { material } = mesh;
      if (!material || material.needDepthPrePass === isFading) continue;
      material.needDepthPrePass = isFading;
      material.checkReadyOnEveryCall = isFading;
    }
  }

  // Off: leaves out the fine relief, for a slow graphics card.
  setDetail(on: boolean): void {
    for (const set of this.details) set(on);
  }

  private addShapes(mesh: Mesh, { shapes, attributes }: GlbMesh): void {
    const manager = new MorphTargetManager(this.scene);
    manager.numMaxInfluencers = SHAPES_AT_ONCE; // a fixed number, so no shader is built during a fight
    for (const { name, positions, normals } of shapes) {
      const shape = new MorphTarget(name, 0, this.scene);
      shape.setPositions(positions.map((by, i) => by + attributes.POSITION[i]));
      if (normals) shape.setNormals(normals.map((by, i) => by + attributes.NORMAL[i]));
      manager.addTarget(shape);
      this.shapes.set(name, shape);
    }
    mesh.morphTargetManager = manager;
  }

  // Counts as a little further away than it is, so a raised knee never shows through the shirt.
  private underMaterial(): PBRMaterial {
    if (!this.under) {
      const { material, setDetail } = makeSurfaceMaterial("fighterUnder", this.scene);
      this.under = twoSided(material);
      this.under.zOffsetUnits = 7000;
      this.details.push(setDetail);
    }
    return this.under;
  }

  private paintedMaterial(picture: string, bump?: string): PBRMaterial {
    let material = this.painted.get(picture);
    if (!material) {
      const made = makePaintedMaterial("fighterSkin", this.scene, this.loadPicture(picture, true), bump ? this.loadPicture(bump, false) : null);
      material = twoSided(made.material);
      this.details.push(made.setDetail);
      this.painted.set(picture, material);
    }
    return material;
  }

  // The pictures are inside the model's file.
  private loadPicture(name: string, isColor: boolean): Texture {
    const url = URL.createObjectURL(this.model.images[name]);
    const texture = new Texture(url, this.scene, { invertY: false, onLoad: () => URL.revokeObjectURL(url) });
    texture.gammaSpace = isColor;
    texture.anisotropicFilteringLevel = 4;
    if (!isColor) texture.level = 0.65; // pores and wrinkles, not craters
    this.pictures.push(texture);
    return texture;
  }
}

// Moves every strong colour round the colour circle. Greys, such as hair, stay the same, and
// so does the shade that is painted into the colours.
function shiftHues(colors: Float32Array, degrees: number): Float32Array {
  const shifted = colors.slice();
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  const third = (1 - cos) / 3;
  const side = Math.sqrt(1 / 3) * sin;
  for (let i = 0; i < colors.length; i += 4) {
    const [r, g, b] = [colors[i], colors[i + 1], colors[i + 2]];
    const strength = Math.max(r, g, b) - Math.min(r, g, b);
    const brightness = r * 0.3 + g * 0.59 + b * 0.11;
    if (strength < 0.02) continue;
    // Turns the colour around the grey line that runs from black to white.
    const turned = [
      r * (cos + third) + g * (third - side) + b * (third + side),
      r * (third + side) + g * (cos + third) + b * (third - side),
      r * (third - side) + g * (third + side) + b * (cos + third),
    ].map((part) => Math.max(0, part));
    const now = turned[0] * 0.3 + turned[1] * 0.59 + turned[2] * 0.11;
    const scale = now > 0 ? (brightness * 0.6 + now * 0.4) / now : 1; // about as bright as before
    for (let part = 0; part < 3; part++) shifted[i + part] = Math.min(1, turned[part] * scale);
  }
  return shifted;
}

// The inside of a skirt shows in a high kick, and a fighter who looks left is mirrored.
function twoSided(material: PBRMaterial): PBRMaterial {
  material.backFaceCulling = false;
  material.twoSidedLighting = true;
  return material;
}

function makeGlass(scene: Scene): PBRMaterial {
  const glass = new PBRMaterial("glass", scene);
  glass.metallic = 0;
  glass.roughness = 0.06;
  glass.alpha = 0.14;
  glass.albedoColor = new Color3(0.7, 0.85, 0.88);
  glass.useRadianceOverAlpha = true; // reflections stay bright on clear glass
  return glass;
}
