import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { ArenaConfig } from "./arenaConfig";
import { Floor } from "./Floor";
import { GroundProbe } from "./GroundProbe";

export interface Arena {
  ground: GroundProbe; // how high the floor is under a foot
  contacts: Float32Array; // where the floor is darkened under the fighters
  setDetail(on: boolean): void;
  setReflections(size: number, fighters: Mesh[]): void; // size of the mirror picture, 0 = none
  update(frameSeconds: number): void; // once per drawn frame
}

// Loads the surroundings of an arena and puts the fighting floor into them.
export async function createArena(scene: Scene, config: ArenaConfig): Promise<Arena> {
  const { build } = await config.load();
  const { meshes, setDetail, update } = await build(scene);
  const floor = new Floor(scene, config.floor);
  return {
    ground: new GroundProbe([floor.top]),
    contacts: floor.contacts,
    setDetail: (on) => {
      setDetail?.(on);
      floor.setDetail(on);
    },
    setReflections: (size, fighters) => floor.setReflections(size, [...meshes, ...fighters]),
    update: (frameSeconds) => update?.(frameSeconds),
  };
}
