import type { Scene } from "@babylonjs/core/scene";
import data from "../assets/arenas/badshahi/backdrop.json";
import type { Surroundings } from "./arenaConfig";
import { type BackdropData, makeBackdrop } from "./Backdrop";

const PICTURES = import.meta.glob<string>("../assets/arenas/badshahi/*.webp", { eager: true, query: "?url", import: "default" });

// The Badshahi Mosque across its courtyard. How it is built: tools/arenas/places/badshahi.mjs
export function build(scene: Scene): Surroundings {
  return { meshes: makeBackdrop(scene, data as unknown as BackdropData, PICTURES) };
}
