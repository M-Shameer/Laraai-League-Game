import type { Scene } from "@babylonjs/core/scene";
import data from "../assets/arenas/minar/backdrop.json";
import type { Surroundings } from "./arenaConfig";
import { type BackdropData, makeBackdrop } from "./Backdrop";
import { Flags } from "./Flags";
import { GROUND } from "./layout";

const PICTURES = import.meta.glob<string>("../assets/arenas/minar/*.webp", { eager: true, query: "?url", import: "default" });

// Minar-e-Pakistan at the end of its long pool. How it is built: tools/arenas/places/minar.mjs
export function build(scene: Scene): Surroundings {
  const flags = new Flags(scene, [[-6.6, GROUND, 6.6], [5.1, GROUND, 6.6]]);
  return {
    meshes: [...makeBackdrop(scene, data as unknown as BackdropData, PICTURES), ...flags.meshes],
    update: (frameSeconds) => flags.update(frameSeconds),
  };
}
