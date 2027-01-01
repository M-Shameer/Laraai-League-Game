import type { ArenaConfig, ArenaInfo } from "../arena/arenaConfig";

// All arenas, in the order of the menu. To add one: write a file that builds or loads its
// surroundings, make a picture for the menu, and add a config here. Nothing else changes.

const HAVELI: ArenaConfig = {
  id: "haveli",
  name: "Haveli Courtyard",
  urduName: "حویلی",
  city: "Lahore",
  province: "Punjab",
  landmark: "An invented courtyard in the style of the old walled city, dressed for a neighbourhood fight.",
  picture: new URL("../assets/arenas/haveli.webp", import.meta.url).href,
  camera: { height: 1.6, lookAt: 1.15 },
  light: {
    skylight: new URL("../assets/skylight.env", import.meta.url).href,
    skylightTurn: -0.35,
    skylightStrength: 0.62,
    toSun: [0.62, 0.62, 0.48],
    sun: "#ffc27a",
    sunStrength: 6.2,
    key: "#ffe9d2",
    keyStrength: 2.1,
    haze: { color: "#d3a184", from: 12, to: 80 },
    picture: { exposure: 1.15, contrast: 1.08, shadows: { hue: 235, tint: 28 }, highlights: { hue: 32, tint: 18 }, saturation: 4, vignette: 1.6 },
  },
  floor: {
    stone: "floor", tile: 2.15,
    tint: [2.5, 2.2, 1.9], roughness: 0.82, stains: 1, polish: 1, wear: 1,
    border: "diamonds", centre: "star8", colors: { band: "#743425", line: "#c5b496", accent: "#2b6567" },
  },
  load: () => import("../arena/haveli"),
};

const MINAR: ArenaConfig = {
  id: "minar",
  name: "Minar-e-Pakistan",
  urduName: "مینارِ پاکستان",
  city: "Lahore",
  province: "Punjab",
  landmark: "The national monument in Greater Iqbal Park, where the Lahore Resolution was passed in 1940.",
  picture: new URL("../assets/arenas/minar.webp", import.meta.url).href,
  camera: { height: 1.25, lookAt: 1.58 },
  light: {
    skylight: new URL("../assets/arenas/minar/skylight.env", import.meta.url).href,
    skylightTurn: (-52 * Math.PI) / 180,
    skylightStrength: 0.72,
    toSun: [0.78, 0.5, -0.45],
    sun: "#ffce94",
    sunStrength: 10.5,
    key: "#ffe6cf",
    keyStrength: 1.2,
    haze: { color: "#d9b08c", from: 80, to: 600 },
    picture: { exposure: 1, contrast: 1.12, shadows: { hue: 235, tint: 20 }, highlights: { hue: 34, tint: 18 }, saturation: 6, vignette: 1.5 },
  },
  floor: {
    stone: "octagons", tile: 2.4, tint: [0.95, 0.92, 0.88], roughness: 0.75, stains: 0.6, polish: 0.5, wear: 0.4,
    border: "stars", centre: "star5", colors: { band: "#1f4a38", line: "#f0e4c8", accent: "#a2512f" },
  },
  load: () => import("../arena/minar"),
};

const BADSHAHI: ArenaConfig = {
  id: "badshahi",
  name: "Badshahi Mosque",
  urduName: "بادشاہی مسجد",
  city: "Lahore",
  province: "Punjab",
  landmark: "The Mughal mosque of 1673: red sandstone, three marble domes and a vast courtyard.",
  picture: new URL("../assets/arenas/badshahi.webp", import.meta.url).href,
  camera: { height: 1.25, lookAt: 1.58 },
  light: {
    skylight: new URL("../assets/arenas/badshahi/skylight.env", import.meta.url).href,
    skylightTurn: (-65 * Math.PI) / 180,
    skylightStrength: 1.3,
    toSun: [0.62, 0.72, -0.6],
    sun: "#ffeccb",
    sunStrength: 9.6,
    key: "#fff3e4",
    keyStrength: 0.6,
    haze: { color: "#c3c9d2", from: 80, to: 600 },
    picture: { exposure: 1, contrast: 1.1, shadows: { hue: 225, tint: 16 }, highlights: { hue: 36, tint: 12 }, saturation: 0, vignette: 1.4 },
  },
  floor: {
    stone: "sandstone", tile: 2.7, tint: [1.02, 0.98, 0.94], roughness: 0.82, stains: 0.6, polish: 0.4, wear: 0.4,
    border: "stars", centre: "star8", colors: { band: "#6d2f24", line: "#efe0c6", accent: "#2f5f5a" },
  },
  load: () => import("../arena/badshahi"),
};

const FAISAL: ArenaConfig = {
  id: "faisal",
  name: "Faisal Mosque",
  urduName: "فیصل مسجد",
  city: "Islamabad",
  province: "Islamabad Capital Territory",
  landmark: "A white tent of concrete between four slim minarets, at the foot of the Margalla Hills.",
  picture: new URL("../assets/arenas/faisal.webp", import.meta.url).href,
  camera: { height: 1.25, lookAt: 1.58 },
  light: {
    skylight: new URL("../assets/arenas/faisal/skylight.env", import.meta.url).href,
    skylightTurn: 0,
    skylightStrength: 0.8,
    toSun: [-0.55, 0.6, -0.55],
    sun: "#ffd2b8",
    sunStrength: 3.2,
    key: "#ffe3cc",
    keyStrength: 2,
    haze: { color: "#b9a9b4", from: 80, to: 700 },
    picture: { exposure: 1, contrast: 1.1, shadows: { hue: 240, tint: 22 }, highlights: { hue: 24, tint: 14 }, saturation: 6, vignette: 1.5 },
  },
  floor: {
    stone: "marble", tile: 2.4, tint: [0.4, 0.41, 0.45], roughness: 0.42, stains: 0.4, polish: 0.9, wear: 0.2,
    border: "diamonds", centre: "star8", colors: { band: "#2d3f56", line: "#e9e2d6", accent: "#a98a4e" },
  },
  load: () => import("../arena/faisal"),
};

const MONUMENT: ArenaConfig = {
  id: "monument",
  name: "Pakistan Monument",
  urduName: "یادگارِ پاکستان",
  city: "Islamabad",
  province: "Islamabad Capital Territory",
  landmark: "Four large petals for the provinces and three small ones for the territories, around a star.",
  picture: new URL("../assets/arenas/monument.webp", import.meta.url).href,
  camera: { height: 1.25, lookAt: 1.58 },
  light: {
    skylight: new URL("../assets/arenas/monument/skylight.env", import.meta.url).href,
    skylightTurn: (-50 * Math.PI) / 180,
    skylightStrength: 0.8,
    toSun: [0.5, 0.65, -0.6],
    sun: "#ffd9ae",
    sunStrength: 4.6,
    key: "#ffe2bf",
    keyStrength: 2.4,
    haze: { color: "#5d6d8c", from: 80, to: 700 },
    picture: { exposure: 1, contrast: 1.1, shadows: { hue: 230, tint: 24 }, highlights: { hue: 32, tint: 20 }, saturation: 5, vignette: 1.6 },
  },
  floor: {
    stone: "granite", tile: 2.4, tint: [0.85, 0.85, 0.88], roughness: 0.42, stains: 0.4, polish: 0.9, wear: 0.25,
    border: "stars", centre: "star5", colors: { band: "#4a2a22", line: "#e3cda4", accent: "#24513f" },
  },
  load: () => import("../arena/monument"),
};

export const ARENAS: ArenaConfig[] = [MINAR, BADSHAHI, FAISAL, MONUMENT, HAVELI];

// Planned for later. They have no files yet, so the menu shows them as not ready.
export const PLANNED_ARENAS: ArenaInfo[] = [
  { id: "mazar-e-quaid", name: "Mazar-e-Quaid", urduName: "مزارِ قائد", city: "Karachi", province: "Sindh", landmark: "The white marble mausoleum of Muhammad Ali Jinnah and its terraces." },
  { id: "swat", name: "Swat Valley", urduName: "وادیِ سوات", city: "Swat", province: "Khyber Pakhtunkhwa", landmark: "Green slopes, a mountain river and snow on the peaks." },
  { id: "hingol", name: "Hingol Coast", urduName: "ہنگول", city: "Hingol", province: "Balochistan", landmark: "Wind-carved rocks beside the Makran coast road." },
];

export function findArena(id: string | null | undefined): ArenaConfig {
  return ARENAS.find((arena) => arena.id === id) ?? ARENAS[0];
}
