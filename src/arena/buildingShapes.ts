import type { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Point, Ring, ShapeWriter } from "../graphics/ShapeWriter";

// Pieces of old city architecture. Each one only adds shapes to a ShapeWriter, so a
// whole street still becomes a handful of draw calls. All fronts look at the camera (-Z).

const FRONT: Point = [0, 0, -1];
const ARCH_STEPS = 24;

export interface Arch {
  x: number; // middle
  width: number;
  spring: number; // height at which the curve starts
  rise: number; // height of the curve itself
}

interface WallOptions {
  from: number;
  to: number;
  bottom: number;
  top: number;
  z: number;
  color: Color3;
}

// Less light reaches the foot of a wall and the corner below its cornice.
export function wallShade(y: number, bottom: number, top: number): number {
  const foot = Math.min(1, (y - bottom) / 1.1);
  const head = Math.min(1, (top - y) / 0.5);
  return (0.5 + 0.5 * foot) * (0.72 + 0.28 * head);
}

export function wall(out: ShapeWriter, { from, to, bottom, top, z, color }: WallOptions): void {
  if (to - from < 0.01) return;
  const rows = 9;
  out.sheet(rows, 1, FRONT, "wood", (row, column) => {
    const t = row / (rows - 1);
    // More rows near the ends, where the shade changes.
    const y = bottom + (top - bottom) * (0.5 - 0.5 * Math.cos(t * Math.PI));
    const x = from + (to - from) * column;
    return { at: [x, y, z], uv: tileUv(out, x, y), color: color.scale(wallShade(y, bottom, top)) };
  });
}

// A wall with one arched opening, and the thickness of the wall inside it.
export function archWall(out: ShapeWriter, options: WallOptions, arch: Arch, depth: number): void {
  const { bottom, top, z, color } = options;
  const left = arch.x - arch.width / 2;
  const right = arch.x + arch.width / 2;
  wall(out, { ...options, to: left });
  wall(out, { ...options, from: right });
  const curve = archCurve(arch);
  out.sheet(2, ARCH_STEPS, FRONT, "wood", (row, column) => {
    const [x, low] = curve[column];
    const y = row === 0 ? low : top;
    return { at: [x, y, z], uv: tileUv(out, x, y), color: color.scale(wallShade(y, bottom, top)) };
  });
  const path: [number, number][] = [[left, bottom], ...curve, [right, bottom]];
  const inward = ([x, y]: Point): Point => [arch.x - x, arch.spring - y, 0];
  out.sheet(2, path.length - 1, inward, "wood", (row, column) => {
    const [x, y] = path[column];
    return { at: [x, y, z + row * depth], uv: [(z + row * depth) / 2, y / 2], color: color.scale(row === 0 ? 0.6 : 0.25) };
  });
}

// The filling of an arch: a door, a window or the back of a niche.
export function archPanel(out: ShapeWriter, arch: Arch, bottom: number, z: number, paint: (x: number, y: number) => Color3): void {
  const curve = archCurve(arch);
  const rows = 8;
  out.sheet(rows, ARCH_STEPS, FRONT, "wood", (row, column) => {
    const [x, high] = curve[column];
    const y = bottom + ((high - bottom) * row) / (rows - 1);
    return { at: [x, y, z], uv: tileUv(out, x, y), color: paint(x, y) };
  });
}

// The raised edge that follows an arch.
export function archFrame(out: ShapeWriter, arch: Arch, bottom: number, z: number, thickness: number, color: Color3): void {
  const curve = archCurve(arch);
  const path: Point[] = [
    [curve[0][0], bottom, z],
    ...curve.map(([x, y]): Point => [x, y, z]),
    [curve[ARCH_STEPS][0], bottom, z],
  ];
  out.tube(path, path.map(() => thickness), color, { surface: "wood", sides: 6 });
}

// The pointed battlements on top of old city walls.
export function battlements(out: ShapeWriter, from: number, to: number, bottom: number, z: number, color: Color3): void {
  const count = Math.round((to - from) / 0.42);
  const step = (to - from) / count;
  const outline: [number, number][] = [[-0.38, 0], [-0.38, 0.55], [-0.2, 0.8], [0, 1], [0.2, 0.8], [0.38, 0.55], [0.38, 0]];
  for (let i = 0; i < count; i++) {
    const x = from + step * (i + 0.5);
    out.sheet(2, outline.length - 1, FRONT, "wood", (row, column) => {
      const [across, up] = outline[column];
      const y = bottom + (row === 0 ? 0 : up * 0.42);
      return { at: [x + across * step, y, z], uv: tileUv(out, x + across * step, y), color: color.scale(0.75 + up * 0.3) };
    });
    // Their thickness: the evening sun catches it from behind.
    const over = ([px, py]: Point): Point => [px - x, py - bottom, 0];
    out.sheet(2, outline.length - 1, over, "wood", (row, column) => {
      const [across, up] = outline[column];
      const at: Point = [x + across * step, bottom + up * 0.42, z + row * 0.22];
      return { at, uv: [at[0] / 2, at[2] / 2], color };
    });
  }
}

// An onion dome with its neck and golden tip.
export function dome(out: ShapeWriter, [x, y, z]: Point, radius: number, color: Color3, tip: Color3): void {
  const outline: [number, number][] = [
    [0.82, 0], [0.84, 0.16], [0.92, 0.24], [1.03, 0.55], [1.02, 0.85], [0.86, 1.18], [0.58, 1.48], [0.3, 1.7], [0.1, 1.86], [0, 1.95],
  ];
  const rings = outline.map(([wide, up]): Ring => ({
    at: [x, y + up * radius, z],
    size: [wide * radius, wide * radius],
    color: color.scale(0.72 + 0.28 * Math.min(1, up)),
  }));
  out.loft(rings, { surface: "wood", sides: 20 });
  out.loft(
    [[0.07, 1.84], [0.03, 2], [0.09, 2.1], [0.03, 2.2], [0.05, 2.28], [0, 2.55]].map(([wide, up]): Ring => ({
      at: [x, y + up * radius, z], size: [wide * radius, wide * radius], color: tip,
    })),
    { surface: "wood", sides: 8 },
  );
}

// A round column or tower. Each step is [radius, height].
export function column(out: ShapeWriter, [x, y, z]: Point, steps: [number, number][], color: Color3, sides = 14): void {
  out.loft(steps.map(([radius, up]): Ring => ({ at: [x, y + up, z], size: [radius, radius], color: color.scale(0.7 + 0.3 * Math.min(1, up / 0.6)) })), { surface: "wood", sides });
}

// A rope that sags between two points; returns places along it.
export function rope(from: Point, to: Point, sag: number, count: number): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t), from[2] + (to[2] - from[2]) * t];
  });
}

// A pointed arch with the small scallops of Mughal gateways.
function archCurve({ x, width, spring, rise }: Arch): [number, number][] {
  return Array.from({ length: ARCH_STEPS + 1 }, (_, i) => {
    const across = -Math.cos((i / ARCH_STEPS) * Math.PI);
    const curve = Math.pow(1 - Math.pow(Math.abs(across), 1.9), 0.62);
    const scallop = Math.abs(Math.sin((i / ARCH_STEPS) * Math.PI * 5)) * 0.07 * (1 - Math.abs(across));
    return [x + (across * width) / 2, spring + rise * (curve - scallop + 0.07 * (1 - Math.abs(across)))];
  });
}

function tileUv(out: ShapeWriter, x: number, y: number): [number, number] {
  return [x / out.tile, y / out.tile];
}
