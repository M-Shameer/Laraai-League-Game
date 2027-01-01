import type { Scene } from "@babylonjs/core/scene";
import data from "../assets/arenas/faisal/backdrop.json";
import type { Surroundings } from "./arenaConfig";
import { type BackdropData, makeBackdrop } from "./Backdrop";

const PICTURES = import.meta.glob<string>("../assets/arenas/faisal/*.webp", { eager: true, query: "?url", import: "default" });

// The Faisal Mosque at dusk, across its polished plaza. How it is built: tools/arenas/places/faisal.mjs
export function build(scene: Scene): Surroundings {
  return { meshes: makeBackdrop(scene, data as unknown as BackdropData, PICTURES) };
}
