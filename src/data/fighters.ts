// Stats for each fighter. To add a fighter, add an entry here.

export interface FighterStats {
  name: string;
  height: number;
  width: number;
  walkSpeed: number;
  bodyColor: string;
  trimColor: string;
}

export const USTAAD_BIJLI: FighterStats = {
  name: "Ustaad Bijli",
  height: 1.9,
  width: 0.9,
  walkSpeed: 4.6,
  bodyColor: "#d98a1f",
  trimColor: "#6b2f1a",
};

export const DADI_DHAMAKA: FighterStats = {
  name: "Dadi Dhamaka",
  height: 1.6,
  width: 1.0,
  walkSpeed: 3.8,
  bodyColor: "#a3243b",
  trimColor: "#e8d9b8",
};
