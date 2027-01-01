import type { JointName } from "../data/fighterConfig";
import { type GlbModel, readGlb } from "../graphics/readGlb";

// A strip of cloth in the model that swings freely, on its own chain of bones.
export interface SwingingCloth {
  joint: JointName; // where it hangs
  bones: string[]; // from top to bottom
  over?: string; // the part of the skirt it lies on, so it never goes through it
  behind?: boolean; // hangs down the back
}

export interface FighterModel extends GlbModel {
  swings: SwingingCloth[];
}

const files = new Map<string, Promise<FighterModel>>();

// Every file is read only once, also when both players choose the same fighter.
export function loadFighterModel(url: string): Promise<FighterModel> {
  let model = files.get(url);
  if (!model) {
    model = readGlb(url).then((file) => ({ ...file, swings: (file.notes.swings ?? []) as SwingingCloth[] }));
    model.catch(() => files.delete(url)); // a failed download may be tried again
    files.set(url, model);
  }
  return model;
}
