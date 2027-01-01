import type { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import brickColor from "../assets/brick_color.webp";
import brickNormal from "../assets/brick_normal.webp";
import brickOrm from "../assets/brick_orm.webp";
import clothNormal from "../assets/cloth_normal.webp";
import clothTone from "../assets/cloth_tone.webp";
import graniteColor from "../assets/floors/granite_color.webp";
import graniteNormal from "../assets/floors/granite_normal.webp";
import graniteOrm from "../assets/floors/granite_orm.webp";
import marbleColor from "../assets/floors/marble_color.webp";
import marbleNormal from "../assets/floors/marble_normal.webp";
import marbleOrm from "../assets/floors/marble_orm.webp";
import octagonsColor from "../assets/floors/octagons_color.webp";
import octagonsNormal from "../assets/floors/octagons_normal.webp";
import octagonsOrm from "../assets/floors/octagons_orm.webp";
import sandstoneColor from "../assets/floors/sandstone_color.webp";
import sandstoneNormal from "../assets/floors/sandstone_normal.webp";
import sandstoneOrm from "../assets/floors/sandstone_orm.webp";
import floorColor from "../assets/floor_color.webp";
import floorNormal from "../assets/floor_normal.webp";
import floorOrm from "../assets/floor_orm.webp";
import ornamentColor from "../assets/ornament_color.webp";
import ornamentNormal from "../assets/ornament_normal.webp";
import plasterColor from "../assets/plaster_color.webp";
import plasterNormal from "../assets/plaster_normal.webp";
import sky from "../assets/sky.webp";
import woodColor from "../assets/wood_color.webp";
import woodNormal from "../assets/wood_normal.webp";

// Where every picture comes from is written in assets/SOURCES.md.
// "orm" pictures hold three things: red = shade in cracks, green = roughness, blue = metal.
const FILES = {
  brickColor, brickNormal, brickOrm, clothNormal, clothTone, floorColor, floorNormal, floorOrm,
  graniteColor, graniteNormal, graniteOrm, marbleColor, marbleNormal, marbleOrm,
  octagonsColor, octagonsNormal, octagonsOrm, ornamentColor, ornamentNormal, plasterColor, plasterNormal,
  sandstoneColor, sandstoneNormal, sandstoneOrm, sky, woodColor, woodNormal,
};
export type TextureName = keyof typeof FILES;
export type FloorStone = "floor" | "granite" | "marble" | "octagons" | "sandstone"; // each has the three pictures of a floor

const COLOR_TEXTURES: TextureName[] = ["brickColor", "floorColor", "graniteColor", "marbleColor", "octagonsColor", "ornamentColor", "sandstoneColor", "woodColor", "sky"];
const IS_FLOOR = /^(floor|granite|marble|octagons|sandstone)/;
const loaded = new WeakMap<Scene, Partial<Record<TextureName, Texture>>>();

// Every picture is loaded once, however many materials use it.
export function loadTexture(name: TextureName, scene: Scene): Texture {
  let textures = loaded.get(scene);
  if (!textures) loaded.set(scene, (textures = {}));
  return (textures[name] ??= createTexture(name, scene));
}

function createTexture(name: TextureName, scene: Scene): Texture {
  const texture = new Texture(FILES[name], scene);
  texture.name = name;
  texture.gammaSpace = COLOR_TEXTURES.includes(name);
  // Stains are much larger than the grain of the plaster; it also hides that they repeat.
  if (name === "plasterColor") texture.uScale = texture.vScale = 0.31;
  // Keeps the floor sharp in the distance, where it is seen from a low angle.
  texture.anisotropicFilteringLevel = IS_FLOOR.test(name) ? 8 : 4;
  return texture;
}

// The bump pictures are drawn for engines that count the other way round than Babylon.
// Without this every bump would become a dent: bricks sink in, and folds look padded.
export function readBumpsRight(material: PBRMaterial): void {
  material.invertNormalMapX = true;
  material.invertNormalMapY = true;
}
