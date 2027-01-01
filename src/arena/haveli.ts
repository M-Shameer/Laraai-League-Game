import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import { prefersReducedMotion } from "../core/reducedMotion";
import { type Point, ShapeWriter } from "../graphics/ShapeWriter";
import { loadTexture } from "../graphics/textures";
import { WindPlugin } from "../graphics/WindPlugin";
import type { Surroundings } from "./arenaConfig";
import { buildCourtyard } from "./courtyard";
import { buildDecorations } from "./decorations";
import { finishMesh } from "./Floor";
import { Kites } from "./Kites";
import type { ArenaWriters } from "./layout";
import { buildSkyline } from "./skyline";
import { makeStone } from "./stone";

// The courtyard of an old Lahore haveli at sunset, decorated for a neighbourhood fight.
// The walls stand in the shade and stay calm and dark; the fighting floor is the
// lightest, clearest surface, and the fighters are the only strong colours on it.
export function build(scene: Scene): Surroundings {
  const writers: ArenaWriters = {
    stone: new ShapeWriter(2.15),
    brick: new ShapeWriter(2),
    plaster: new ShapeWriter(2.2),
    wood: new ShapeWriter(1.6),
    far: new ShapeWriter(4),
    tiles: new ShapeWriter(1),
    loose: new ShapeWriter(1),
    glow: new ShapeWriter(1),
  };
  buildCourtyard(writers);
  buildDecorations(writers);
  buildSkyline(writers);

  const stone = makeStone(scene, "stone", { color: "floorColor", normal: "floorNormal", orm: "floorOrm", tint: [1.5, 1.42, 1.3] });
  const brick = makeStone(scene, "brick", { color: "brickColor", normal: "brickNormal", orm: "brickOrm", tint: [0.95, 0.88, 0.84] });
  const plaster = makeStone(scene, "plaster", { color: "plasterColor", normal: "plasterNormal", roughness: 0.9, tint: [1.25, 1.25, 1.25] });
  const tiles = makeStone(scene, "tiles", { color: "ornamentColor", normal: "ornamentNormal", roughness: 0.48 }); // glazed
  const wood = makeStone(scene, "wood", { color: "woodColor", normal: "woodNormal", roughness: 0.62, tint: [2.6, 2.6, 2.6] });
  const loose = makeStone(scene, "loose", { roughness: 0.75 });
  loose.material.backFaceCulling = false; // leaves are seen from both sides
  loose.material.twoSidedLighting = true;
  const wind = new WindPlugin(loose.material);
  const far = makeStone(scene, "far", { roughness: 1 });
  const glow = makeStone(scene, "glow", {});
  glow.material.unlit = true;

  const meshes = [
    finishMesh(writers.stone, stone.material, scene),
    finishMesh(writers.brick, brick.material, scene),
    finishMesh(writers.plaster, plaster.material, scene),
    finishMesh(writers.wood, wood.material, scene),
    finishMesh(writers.far, far.material, scene),
    finishMesh(writers.tiles, tiles.material, scene),
    finishMesh(writers.loose, loose.material, scene),
    finishMesh(writers.glow, glow.material, scene),
    finishMesh(buildSky(), makeSkyMaterial(scene), scene),
  ];
  const kites = new Kites(scene);

  return {
    meshes,
    setDetail: (on) => {
      for (const { setDetail } of [stone, brick, plaster, wood, tiles]) setDetail(on);
    },
    update: (frameSeconds) => {
      wind.time += frameSeconds;
      wind.strength = prefersReducedMotion() ? 0 : 1;
      kites.update(frameSeconds);
    },
  };
}

// A piece of a large globe with the painted sky on it, only where the camera looks.
function buildSky(): ShapeWriter {
  const out = new ShapeWriter(1);
  const [wide, low, high] = [100, -2, 42].map((degrees) => (degrees * Math.PI) / 180);
  out.sheet(9, 24, ([x, y, z]) => [-x, -y, -z], "wood", (row, column) => {
    const turn = (column / 24 - 0.5) * wide;
    const lift = low + ((high - low) * row) / 8;
    const at: Point = [Math.sin(turn) * Math.cos(lift) * 140, Math.sin(lift) * 140, Math.cos(turn) * Math.cos(lift) * 140];
    // Brightest and warmest low down on the right, where the sun stands behind the roofs.
    const glow = Math.exp(-(((turn - 0.22) / 0.62) ** 2) - (lift / 0.3) ** 2);
    const color = new Color3(0.86 + glow * 1.5, 0.84 + glow * 0.72, 0.9 + glow * 0.12);
    return { at, uv: [column / 24, Math.min(0.995, Math.max(0.005, lift / high))], color };
  });
  return out;
}

function makeSkyMaterial(scene: Scene): PBRMaterial {
  const material = new PBRMaterial("sky", scene);
  material.unlit = true;
  material.albedoTexture = loadTexture("sky", scene);
  material.albedoColor = new Color3(1.75, 1.12, 0.84); // warmer than the photo
  material.fogEnabled = false;
  return material;
}
