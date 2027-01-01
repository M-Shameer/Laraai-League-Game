import type { Scene } from "@babylonjs/core/scene";
import data from "../assets/arenas/monument/backdrop.json";
import type { Surroundings } from "./arenaConfig";
import { type BackdropData, makeBackdrop } from "./Backdrop";
import { Flags } from "./Flags";
import { GROUND } from "./layout";

const PICTURES = import.meta.glob<string>("../assets/arenas/monument/*.webp", { eager: true, query: "?url", import: "default" });

// The petals of the Pakistan Monument in the evening. How it is built: tools/arenas/places/monument.mjs
export function build(scene: Scene): Surroundings {
  const flags = new Flags(scene, [[-7.4, GROUND, 7.2], [5.9, GROUND, 7.2]]);
  return {
    meshes: [...makeBackdrop(scene, data as unknown as BackdropData, PICTURES), ...flags.meshes],
    update: (frameSeconds) => flags.update(frameSeconds),
  };
}
