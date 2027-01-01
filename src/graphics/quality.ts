// How much the graphics card has to do. Everything that differs between the three
// levels is in this one table.
export interface QualityProfile {
  resolution: number; // pixels drawn for each point of the page; never more than the screen has
  shadowSize: number; // pixels along one side of the shadow picture
  surfaceDetail: boolean; // relief and roughness pictures on stone and cloth
  effects: boolean; // bloom, colour grading and smooth edges, in one pass each
  samples: number; // extra samples for smooth edges; 1 uses a cheap filter instead
  reflections: number; // size of the picture mirrored in the floor; 0 = only the sky
  ambientOcclusion: boolean; // soft shade in corners, calculated for every frame
  impactBlur: boolean; // the picture streaks outwards for a moment on a heavy hit
}

export const PROFILES = {
  low: {
    resolution: 0.8, shadowSize: 512, surfaceDetail: false, effects: false, samples: 1,
    reflections: 0, ambientOcclusion: false, impactBlur: false,
  },
  medium: {
    resolution: 1, shadowSize: 1024, surfaceDetail: true, effects: true, samples: 1,
    reflections: 0, ambientOcclusion: false, impactBlur: false,
  },
  high: {
    resolution: 1.5, shadowSize: 2048, surfaceDetail: true, effects: true, samples: 4,
    reflections: 512, ambientOcclusion: true, impactBlur: true,
  },
} satisfies Record<string, QualityProfile>;

export type QualityName = keyof typeof PROFILES;
export type QualityChoice = QualityName | "auto";
export const CHOICES: QualityChoice[] = ["auto", "low", "medium", "high"];

const STORAGE_KEY = "laraai-graphics";

// ?quality=low in the address wins, then what the player chose last time.
export function readChoice(): QualityChoice {
  const asked = new URLSearchParams(location.search).get("quality");
  if (isChoice(asked)) return asked;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isChoice(stored)) return stored;
  } catch {
    // Storage can be blocked; then the choice only lasts until the page is closed.
  }
  return "auto";
}

export function storeChoice(choice: QualityChoice): void {
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // See above.
  }
}

// A first guess from the name of the graphics card. QualityControl corrects it when it was too high.
export function guessQuality(renderer: string): QualityName {
  if (/swiftshader|llvmpipe|software|basic render|mali|adreno|powervr/i.test(renderer)) return "low";
  if (/nvidia|geforce|rtx|radeon (rx|pro)|apple m\d|arc\(tm\) [ab]\d/i.test(renderer)) return "high";
  return "medium";
}

function isChoice(value: string | null): value is QualityChoice {
  return CHOICES.includes(value as QualityChoice);
}
