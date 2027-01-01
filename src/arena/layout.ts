import type { ShapeWriter } from "../graphics/ShapeWriter";

export const ARENA_HALF_DEPTH = 3.5; // the fighting floor reaches from -3.5 to +3.5
export const GROUND = -0.3; // the surroundings lie one step below the fighting floor

// The haveli has one ShapeWriter for each material, so all of it is about ten draw calls.
export interface ArenaWriters {
  stone: ShapeWriter;
  brick: ShapeWriter;
  plaster: ShapeWriter;
  wood: ShapeWriter;
  far: ShapeWriter;
  tiles: ShapeWriter; // everything from ornaments.ts
  loose: ShapeWriter; // leaves, flags and other things the wind moves
  glow: ShapeWriter; // lamps: not lit by anything, they are the light
}
