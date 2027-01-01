import { Constants } from "@babylonjs/core/Engines/constants";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { MirrorTexture } from "@babylonjs/core/Materials/Textures/mirrorTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Plane } from "@babylonjs/core/Maths/math.plane";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { ARENA_HALF_WIDTH } from "../config";
import { FloorPlugin, MAX_CONTACTS } from "../graphics/FloorPlugin";
import { type Point, ShapeWriter } from "../graphics/ShapeWriter";
import type { ArenaFloor } from "./arenaConfig";
import { ARENA_HALF_DEPTH, GROUND } from "./layout";
import { makeStone } from "./stone";

// The raised platform that every arena has: the fighting floor and two steps around it.
// Its top is exactly at height 0: that is where feet stand.
export class Floor {
  readonly contacts = new Float32Array(MAX_CONTACTS * 4).fill(1); // where it is darkened under the fighters
  readonly steps: Mesh;
  readonly top: Mesh;
  private plugin: FloorPlugin;
  private details: ((on: boolean) => void)[];

  constructor(
    private scene: Scene,
    look: ArenaFloor,
  ) {
    const { stone, tint, roughness, tile } = look;
    const pictures = { color: `${stone}Color`, normal: `${stone}Normal`, orm: `${stone}Orm` } as const;
    const top = makeStone(scene, "floor", { ...pictures, tint, roughness });
    const sides = makeStone(scene, "steps", { ...pictures, tint: tint.map((part) => part * 0.72) as Point, roughness: 0.95 });
    this.details = [top.setDetail, sides.setDetail];
    this.plugin = new FloorPlugin(top.material, ARENA_HALF_WIDTH, ARENA_HALF_DEPTH, this.contacts, look);
    this.top = finishMesh(buildTop(tile), top.material, scene);
    this.top.receiveShadows = true;
    this.steps = finishMesh(buildSteps(tile), sides.material, scene);
    this.steps.receiveShadows = true;
  }

  setDetail(on: boolean): void {
    for (const set of this.details) set(on);
  }

  // The scene drawn once more, upside down, as seen in a polished floor. The small copies
  // that are made of the picture (mipmaps) are what the floor uses to blur it.
  // size: pixels, 0 = no mirror
  setReflections(size: number, seen: Mesh[]): void {
    if (size === 0) return this.plugin.setMirror(null);
    const mirror = new MirrorTexture(
      "floorMirror", { width: size, height: size / 2 }, this.scene, true,
      Constants.TEXTURETYPE_HALF_FLOAT, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
    );
    mirror.mirrorPlane = new Plane(0, -1, 0, 0);
    mirror.renderList = seen;
    this.plugin.setMirror(mirror);
  }
}

// Turns collected shapes into a mesh that never moves.
export function finishMesh(shapes: ShapeWriter, material: PBRMaterial, scene: Scene): Mesh {
  const mesh = shapes.build(material.name, scene);
  mesh.material = material;
  mesh.freezeWorldMatrix();
  mesh.isPickable = false;
  return mesh;
}

function buildTop(tile: number): ShapeWriter {
  const out = new ShapeWriter(tile);
  const white = Color3.White();
  out.sheet(2, 1, [0, 1, 0], "wood", (row, column) => {
    const at: Point = [(column * 2 - 1) * ARENA_HALF_WIDTH, 0, (row * 2 - 1) * ARENA_HALF_DEPTH];
    return { at, uv: [at[0] / tile, at[2] / tile], color: white };
  });
  return out;
}

function buildSteps(tile: number): ShapeWriter {
  const out = new ShapeWriter(tile);
  const [w, d] = [ARENA_HALF_WIDTH, ARENA_HALF_DEPTH];
  for (const [wide, height] of [[0.02, 0.3], [0.38, 0.15]] as const) {
    const y = GROUND + height / 2 - 0.004;
    for (const side of [-1, 1]) {
      out.box([0, y, side * (d + wide / 2 + 0.17)], [w * 2 + wide * 2 + 0.7, height, 0.36 + wide], Color3.White(), { shade: 0.45 });
      out.box([side * (w + wide / 2 + 0.17), y, 0], [0.36 + wide, height, d * 2], Color3.White(), { shade: 0.45 });
    }
  }
  return out;
}
