import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Point, ShapeWriter } from "../graphics/ShapeWriter";

// Painted tiles, a stone lattice and the banner. All of them are parts of one picture,
// assets/ornament_color.webp, so every ornament in the arena is a single draw call.
const PICTURE_SIZE = 1024;
const EDGE = 1.5; // pixels left out all around, so a neighbour never shines through
const FRONT: Point = [0, 0, -1];

// Panels are shown once, bands run on for ever. [left, top, width, height] in pixels.
const PANELS = {
  flowers: [0, 0, 320, 560], // a vase in a pointed arch
  lattice: [320, 0, 320, 560], // a stone window with a star pattern
  stars: [640, 0, 384, 384],
  rosette: [640, 384, 192, 192],
  lorry: [832, 384, 192, 192], // painted like the lorries and rickshaws of Lahore
  banner: [0, 820, 1024, 204],
} satisfies Record<string, Box>;
const BANDS = {
  lotus: [0, 580, 1024, 96],
  vine: [0, 680, 1024, 96],
  diamonds: [0, 780, 1024, 32],
} satisfies Record<string, Box>;
type Box = [left: number, top: number, width: number, height: number];

const DAYLIGHT = new Color3(1, 1, 1);

// across and up go from 0 to 1.
function findUv([left, top, width, height]: Box, across: number, up: number): [number, number] {
  const x = left + EDGE + (width - EDGE * 2) * across;
  const y = top + height - EDGE - (height - EDGE * 2) * up;
  return [x / PICTURE_SIZE, 1 - y / PICTURE_SIZE];
}

// A flat panel. at is its middle.
export function panel(out: ShapeWriter, name: keyof typeof PANELS, [x, y, z]: Point, width: number, height: number, light = 1): void {
  out.sheet(2, 1, FRONT, "wood", (row, column) => ({
    at: [x + (column - 0.5) * width, y + (row - 0.5) * height, z],
    uv: findUv(PANELS[name], column, row),
    color: DAYLIGHT.scale(light * (0.8 + row * 0.2)),
  }));
}

export function rosette(out: ShapeWriter, [x, y, z]: Point, radius: number, light = 1): void {
  out.sheet(2, 20, FRONT, "wood", (row, column) => {
    const angle = (column / 20) * Math.PI * 2;
    const [across, up] = [Math.cos(angle) * row, Math.sin(angle) * row];
    return {
      at: [x + across * radius, y + up * radius, z - 0.02 * (1 - row)],
      uv: findUv(PANELS.rosette, 0.5 + across * 0.48, 0.5 + up * 0.48),
      color: DAYLIGHT.scale(light),
    };
  });
}

// A strip that repeats along a wall. y is its middle.
export function band(out: ShapeWriter, name: keyof typeof BANDS, from: number, to: number, y: number, height: number, z: number, light = 1): void {
  const [, , pixelsWide, pixelsHigh] = BANDS[name];
  const length = (height * pixelsWide) / pixelsHigh; // metres until the picture repeats
  out.sheet(2, 1, FRONT, "wood", (row, column) => ({
    at: [from + (to - from) * column, y + (row - 0.5) * height, z],
    uv: [((to - from) * column) / length, findUv(BANDS[name], 0, row)[1]],
    color: DAYLIGHT.scale(light),
  }));
}

// Cloth with the name of the league, tied at its upper corners.
export function banner(out: ShapeWriter, [x, y, z]: Point, width: number, height: number, light: number): void {
  out.sheet(5, 24, FRONT, "wood", (row, column) => {
    const [across, up] = [column / 24, row / 4];
    const sag = Math.sin(across * Math.PI) * 0.07;
    const wave = Math.sin(across * 17 + up * 1.4) * 0.035 * (1.2 - up);
    return {
      at: [x + (across - 0.5) * width, y + (up - 0.5) * height - sag, z + wave],
      uv: findUv(PANELS.banner, across, up),
      color: DAYLIGHT.scale(light * (0.9 + Math.sin(across * 17 + 0.9) * 0.16)),
    };
  });
}
