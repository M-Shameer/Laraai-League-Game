import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { FloorStone } from "../graphics/textures";
import type { CameraStyle } from "./FightCamera";
import type { BorderName, CentreName } from "./floorDesigns";

// Everything about an arena is written in one of these, in src/data/arenas.ts. The game
// code knows no arena by name. The fighting floor has the same size in all of them, so an
// arena never changes the rules of a fight.

type Point = [x: number, y: number, z: number];

// What the menus show.
export interface ArenaInfo {
  id: string; // short and unique; used in saved choices
  name: string;
  urduName: string;
  city: string;
  province: string;
  landmark: string; // what it shows, in one sentence
}

export interface ArenaConfig extends ArenaInfo {
  picture: string; // address of a picture for the menus
  camera: CameraStyle;
  light: ArenaLight;
  floor: ArenaFloor;
  // Fetches the code and files of the surroundings. Only the chosen arena is loaded.
  load: () => Promise<{ build: BuildSurroundings }>;
}

export type BuildSurroundings = (scene: Scene) => Promise<Surroundings> | Surroundings;

// Everything around the fighting floor.
export interface Surroundings {
  meshes: Mesh[]; // can be mirrored in the floor
  setDetail?(on: boolean): void; // off = leaves out the fine relief, for a slow graphics card
  update?(frameSeconds: number): void; // for things that move: flags, kites, water
}

export interface ArenaLight {
  skylight: string; // address of a light file (.env), measured in a real sky
  skylightTurn: number; // radians, so its bright side matches the sun
  skylightStrength: number;
  toSun: Point; // which way the sun is, seen from the fighters
  sun: string; // colour
  sunStrength: number;
  key: string; // light from the front: without it the side we look at would be dark
  keyStrength: number;
  haze: { color: string; from: number; to: number }; // far things fade into this; metres
  picture: PictureLook;
}

// The look of the finished picture, like the settings of a film camera.
export interface PictureLook {
  exposure: number;
  contrast: number;
  shadows: { hue: number; tint: number }; // tint: 0 = neutral
  highlights: { hue: number; tint: number };
  saturation: number;
  vignette: number; // how dark the corners are
}

// The surface that everybody stands on.
export interface ArenaFloor {
  stone: FloorStone; // see textures.ts
  tile: number; // metres that one copy of its pictures covers
  tint: Point; // red, green and blue; 1 = as in the picture
  roughness: number;
  stains: number; // how much the brightness changes from place to place, 0 to 1
  polish: number; // how clearly the middle reflects, 0 to 1
  wear: number; // how worn the painted or inlaid pattern is, 0 to 1
  border: BorderName;
  centre: CentreName;
  colors: { band: string; line: string; accent: string }; // of the border and the centre
}
