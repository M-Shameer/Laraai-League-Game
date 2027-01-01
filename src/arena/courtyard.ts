import type { Color3 } from "@babylonjs/core/Maths/math.color";
import { ARENA_HALF_WIDTH } from "../config";
import { linear, type Point } from "../graphics/ShapeWriter";
import { type Arch, archFrame, archPanel, archWall, battlements, column, dome, wall } from "./buildingShapes";
import { ARENA_HALF_DEPTH, type ArenaWriters, GROUND } from "./layout";
import { band, banner, panel, rosette } from "./ornaments";

const WHITE = linear("#ffffff");
const OCHRE = linear("#a9835c");
const ROSE = linear("#92604c");
const CREAM = linear("#c9b28f");
const TEAL = linear("#2c6a66");
const MAROON = linear("#6b2a24");
const LAMP_LIGHT = linear("#ffb45e");
const GOLD = linear("#d8a748");

// The platform's edge, the ground, the boundary wall, the gate and the two houses.
export function buildCourtyard(writers: ArenaWriters): void {
  buildGround(writers);
  buildGate(writers);
  buildBoundaryWall(writers, -6.6, -2.9);
  buildBoundaryWall(writers, 2.9, 6.6);
  buildCorner(writers, -7.01, 6.5, OCHRE);
  buildCorner(writers, 7.01, 5.1, ROSE);
  buildLeftHouse(writers);
  buildRightHouse(writers);
}

// The houses stand in front of the boundary wall. This closes the gap between them.
function buildCorner({ brick, plaster }: ArenaWriters, x: number, houseTop: number, color: Color3): void {
  brick.box([x, 1.3, 8.72], [0.8, 3.2, 1.2], WHITE.scale(0.55), { shade: 0.5 });
  plaster.box([x, (2.9 + houseTop) / 2, 8.72], [0.8, houseTop - 2.9, 1.2], color.scale(0.6), { shade: 0.7 });
}

function buildGround({ brick }: ArenaWriters): void {
  // Brick paving. More corners near the platform and the walls, where the light changes.
  const [edgeX, edgeZ] = [ARENA_HALF_WIDTH + 0.55, ARENA_HALF_DEPTH + 0.55];
  const aside = [0, 0.18, 0.45, 1, 2.4, 5, 15];
  const xs = [...aside.map((far) => -edgeX - far).reverse(), ...aside.map((far) => edgeX + far)];
  const zs = [-16, -edgeZ - 1, -edgeZ - 0.4, -edgeZ, edgeZ, edgeZ + 0.35, edgeZ + 1, 6.2, 7.2, 8, 9.2];
  brick.sheet(zs.length, xs.length - 1, [0, 1, 0], "wood", (row, column) => {
    const at: Point = [xs[column], GROUND, zs[row]];
    return { at, uv: [at[0] / 2, at[2] / 2], color: WHITE.scale(groundLight(at[0], at[2], edgeX, edgeZ)) };
  });
}

// The platform and the walls keep light away from the ground next to them. The sun stands
// on the right, so the left side of the platform has the wider shade.
function groundLight(x: number, z: number, edgeX: number, edgeZ: number): number {
  const reach = x < 0 ? 1.1 : 0.6;
  const fromPlatform = Math.hypot(Math.max(0, Math.abs(x) - edgeX) / reach, Math.max(0, Math.abs(z) - edgeZ) / 0.7);
  const fromWall = Math.min(1, Math.max(0, (9.2 - z) / 3));
  return (0.36 + 0.5 * Math.min(1, fromPlatform)) * (0.35 + 0.65 * fromWall);
}

function buildBoundaryWall({ brick, plaster, tiles, glow }: ArenaWriters, from: number, to: number): void {
  const z = 9;
  const top = 2.7;
  const middle = (from + to) / 2;
  for (const [a, b] of [[from, middle], [middle, to]]) {
    const niche: Arch = { x: (a + b) / 2, width: 1.1, spring: 1.15, rise: 0.62 };
    archWall(brick, { from: a, to: b, bottom: GROUND, top, z, color: WHITE }, niche, 0.35);
    archPanel(plaster, niche, GROUND, z + 0.34, (_, y) => ROSE.scale(0.32 + 0.3 * Math.max(0, 1 - Math.abs(y - 1) / 0.9)));
    archFrame(plaster, niche, GROUND, z - 0.02, 0.045, CREAM.scale(0.7));
    // A small oil lamp in every niche.
    glow.blob([niche.x, 0.94, z + 0.12], [{ at: [niche.x, 0.94, z + 0.12], size: [0.035, 0.07, 0.035] }], LAMP_LIGHT.scale(5), { rows: 6, columns: 8 });
    plaster.box([niche.x, 0.83, z + 0.14], [0.4, 0.05, 0.3], CREAM.scale(0.7));
  }
  plaster.box([middle, top + 0.06, z + 0.08], [to - from, 0.14, 0.34], CREAM.scale(0.8), { shade: 0.6 });
  plaster.box([middle, GROUND + 0.12, z - 0.03], [to - from, 0.26, 0.12], OCHRE.scale(0.5), { shade: 0.5 });
  battlements(plaster, from, to, top + 0.13, z, OCHRE.scale(0.85));
  band(tiles, "lotus", from, to, top - 0.16, 0.26, z - 0.015, 0.62);
}

// The gate in the middle: the tallest arch, with wooden doors and small domes.
function buildGate({ brick, plaster, wood, tiles, glow }: ArenaWriters): void {
  const z = 8.7;
  const top = 4.5;
  const arch: Arch = { x: 0, width: 2.9, spring: 1.85, rise: 1.45 };
  archWall(plaster, { from: -2.9, to: 2.9, bottom: GROUND, top, z, color: ROSE }, arch, 0.75);
  archFrame(plaster, arch, GROUND, z - 0.03, 0.07, CREAM.scale(0.85));
  // Doors: planks with iron bands, and a lit window above them.
  archPanel(wood, { ...arch, rise: 0.001, spring: 2.02 }, GROUND, z + 0.6, (x) => TEAL.scale(Math.abs(x) < 0.04 ? 0.2 : 1.25 + 0.2 * Math.cos(x * 22)));
  for (const x of [-0.72, 0.72]) for (const y of [0.25, 0.95, 1.65]) wood.box([x, y, z + 0.58], [1.32, 0.09, 0.05], linear("#5a3a24"));
  // Evening light behind a fan-shaped window.
  const fan: Arch = { ...arch, spring: 2.02, rise: 1.24, width: 2.7 };
  archPanel(glow, fan, 2.02, z + 0.62, (x, y) => LAMP_LIGHT.scale(0.25 + 0.75 * Math.exp(-(x * x + (y - 2.2) ** 2) * 1.1)));
  const bar = linear("#2f1d13");
  for (let i = 1; i < 8; i++) {
    const angle = (i / 8) * Math.PI;
    wood.tube([[0, 2.04, z + 0.58], [Math.cos(angle) * 1.5, 2.04 + Math.sin(angle) * 1.5, z + 0.58]], [0.022, 0.022], bar, { surface: "wood", sides: 4 });
  }
  for (const radius of [0.42, 0.88]) {
    const bow = Array.from({ length: 13 }, (_, i): Point => [Math.cos((i / 12) * Math.PI) * radius, 2.04 + Math.sin((i / 12) * Math.PI) * radius, z + 0.57]);
    wood.tube(bow, bow.map(() => 0.024), bar, { surface: "wood", sides: 4 });
  }
  wood.box([0, 2.04, z + 0.52], [2.9, 0.12, 0.16], linear("#4a2f1e"));

  // Painted panels beside and above the arch.
  for (const side of [-1, 1]) {
    for (const [name, y, height] of [["flowers", 0.62, 1.28], ["lattice", 2.06, 1.28], ["stars", 3.36, 0.74]] as const) {
      plaster.box([side * 2.15, y, z - 0.02], [0.88, height + 0.14, 0.08], CREAM.scale(0.62), { shade: 0.8 });
      panel(tiles, name, [side * 2.15, y, z - 0.065], 0.74, height, 0.78);
    }
    rosette(tiles, [side * 1.24, 3.02, z - 0.02], 0.27, 0.8);
    // Slim towers at the corners.
    column(plaster, [side * 2.95, GROUND, z], [[0.3, 0], [0.3, 0.3], [0.22, 0.4], [0.22, 4.9], [0.34, 5.02], [0.34, 5.14], [0.2, 5.2]], ROSE.scale(0.9));
    for (const y of [1.3, 2.7, 4.1]) column(plaster, [side * 2.95, y, z], [[0.22, 0], [0.27, 0.04], [0.27, 0.1], [0.22, 0.14]], CREAM.scale(0.8));
    dome(plaster, [side * 2.95, 5.15, z], 0.3, CREAM.scale(0.85), GOLD);
  }
  band(tiles, "lotus", -2.72, 2.72, 4.29, 0.28, z - 0.015, 0.75);
  banner(tiles, [0, 3.83, z - 0.09], 3.1, 0.6, 0.95);
  // Brass studs and a ring on each door.
  for (const door of [-1, 1]) {
    for (const y of [0.25, 0.95, 1.65]) {
      for (let i = 0; i < 5; i++) {
        const stud: Point = [door * (0.2 + i * 0.26), y, z + 0.55];
        wood.blob(stud, [{ at: stud, size: [0.032, 0.032, 0.02] }], GOLD.scale(0.55), { rows: 4, columns: 6, surface: "wood" });
      }
    }
    const ring = Array.from({ length: 11 }, (_, i): Point => [door * 0.2 + Math.sin(i * 0.628) * 0.08, 1.2 + Math.cos(i * 0.628) * 0.08, z + 0.54]);
    wood.tube(ring, ring.map(() => 0.014), GOLD.scale(0.7), { surface: "wood", sides: 5 });
  }
  brick.box([0, top + 0.05, z + 0.3], [5.7, 0.16, 0.8], WHITE.scale(0.7));
  plaster.box([0, top + 0.18, z + 0.24], [5.9, 0.12, 0.9], CREAM.scale(0.85), { shade: 0.6 });
  for (const x of [-1.5, 0, 1.5]) dome(plaster, [x, top + 0.24, z + 0.4], x === 0 ? 0.52 : 0.36, CREAM.scale(0.9), GOLD);
}

// A tall family house with a carved wooden balcony.
function buildLeftHouse({ brick, plaster, wood, tiles, glow }: ArenaWriters): void {
  const z = 8.1;
  const [from, to] = [-21, -6.6];
  const doors: Arch[] = [-8.7, -12, -15.3, -18.6].map((x) => ({ x, width: 1.6, spring: 1.5, rise: 0.7 }));
  doors.forEach((arch, i) => {
    const a = i === 0 ? to : (doors[i - 1].x + arch.x) / 2;
    const b = i === doors.length - 1 ? from : (doors[i + 1].x + arch.x) / 2;
    archWall(brick, { from: b, to: a, bottom: GROUND, top: 3, z, color: WHITE }, arch, 0.4);
    archFrame(plaster, arch, GROUND, z - 0.02, 0.055, CREAM.scale(0.75));
    archPanel(wood, arch, GROUND, z + 0.34, (x) => (i % 2 ? MAROON : TEAL).scale(0.5 + 0.12 * Math.cos((x - arch.x) * 20)));
  });
  plaster.box([(from + to) / 2, 3.06, z + 0.02], [to - from, 0.2, 0.36], CREAM.scale(0.8), { shade: 0.6 });
  wall(plaster, { from, to, bottom: 3.16, top: 6.5, z: z + 0.1, color: OCHRE.scale(0.9) });
  plaster.box([(from + to) / 2, 6.55, z + 0.05], [to - from, 0.22, 0.5], CREAM.scale(0.85), { shade: 0.6 });
  battlements(plaster, from, to, 6.66, z, OCHRE);
  band(tiles, "vine", from, to, 3.34, 0.34, z + 0.08, 0.66);
  band(tiles, "lotus", from, to, 6.26, 0.34, z + 0.08, 0.6);
  for (const x of [-10.35, -13.65, -16.95]) rosette(tiles, [x, 2.38, z - 0.02], 0.25, 0.62);
  // The side of the house that looks at the gate.
  plaster.box([to - 0.1, 4.7, z + 1.2], [0.2, 3.5, 2.2], OCHRE.scale(0.55), { shade: 0.7 });

  shutters({ plaster, wood, glow }, -14.6, 4.6, z + 0.1);
  for (const x of [-11, -18.8]) latticeWindow({ plaster, tiles }, x, 4.7, z + 0.1);
  balcony({ wood, glow }, -8.1, 3.35, z + 0.1);
}

// A lower house with a tea stall on the ground floor and a roof terrace.
function buildRightHouse({ brick, plaster, wood, tiles, glow }: ArenaWriters): void {
  const z = 8.3;
  const [from, to] = [6.6, 21];
  const doors: Arch[] = [12.6, 15.8, 19].map((x) => ({ x, width: 1.7, spring: 1.45, rise: 0.65 }));
  wall(brick, { from, to: 11, bottom: GROUND, top: 2.9, z, color: WHITE.scale(0.9) });
  doors.forEach((arch, i) => {
    archWall(brick, { from: i === 0 ? 11 : arch.x - 1.6, to: arch.x + (i === 2 ? 2 : 1.6), bottom: GROUND, top: 2.9, z, color: WHITE }, arch, 0.4);
    archFrame(plaster, arch, GROUND, z - 0.02, 0.055, CREAM.scale(0.75));
    archPanel(wood, arch, GROUND, z + 0.34, (x) => (i % 2 ? TEAL : MAROON).scale(0.5 + 0.12 * Math.cos((x - arch.x) * 20)));
  });
  plaster.box([(from + to) / 2, 2.96, z + 0.02], [to - from, 0.18, 0.34], CREAM.scale(0.8), { shade: 0.6 });
  wall(plaster, { from, to, bottom: 3.05, top: 5.1, z: z + 0.1, color: ROSE.scale(0.95) });
  plaster.box([(from + to) / 2, 5.15, z + 0.05], [to - from, 0.18, 0.46], CREAM.scale(0.85), { shade: 0.6 });
  for (let x = from + 0.3; x < to; x += 0.55) column(plaster, [x, 5.24, z], [[0.09, 0], [0.05, 0.1], [0.1, 0.3], [0.05, 0.46], [0.08, 0.52]], CREAM.scale(0.75), 7);
  plaster.box([(from + to) / 2, 5.82, z], [to - from, 0.1, 0.24], CREAM.scale(0.8));
  band(tiles, "vine", from, to, 3.2, 0.26, z + 0.08, 0.62);
  for (const x of [14.2, 17.4]) rosette(tiles, [x, 2.32, z - 0.02], 0.24, 0.62);
  shutters({ plaster, wood, glow }, 10.9, 4.1, z + 0.1);
  for (const x of [8.2, 13.6, 16.4]) latticeWindow({ plaster, tiles }, x, 4.15, z + 0.1);
}

// A window with a carved stone screen: the family can look out, but nobody can look in.
function latticeWindow({ plaster, tiles }: Pick<ArenaWriters, "plaster" | "tiles">, x: number, y: number, z: number): void {
  plaster.box([x, y, z - 0.02], [1.04, 1.62, 0.08], CREAM.scale(0.6), { shade: 0.8 });
  panel(tiles, "lattice", [x, y, z - 0.065], 0.88, 1.48, 0.7);
  plaster.box([x, y - 0.84, z - 0.1], [1.24, 0.1, 0.26], CREAM.scale(0.75), { shade: 0.6 });
}

// A pair of open wooden shutters in a plaster frame, with a lamp behind them.
function shutters({ plaster, wood, glow }: Pick<ArenaWriters, "plaster" | "wood" | "glow">, x: number, y: number, z: number): void {
  const arch: Arch = { x, width: 1, spring: y + 0.35, rise: 0.4 };
  archPanel(glow, arch, y - 0.7, z - 0.02, (_, high) => LAMP_LIGHT.scale(0.55 + 0.5 * Math.max(0, 1 - Math.abs(high - y) / 0.8)));
  archFrame(plaster, arch, y - 0.7, z - 0.05, 0.05, CREAM.scale(0.8));
  plaster.box([x, y - 0.76, z - 0.1], [1.3, 0.1, 0.26], CREAM.scale(0.75), { shade: 0.6 });
  for (const side of [-1, 1]) wood.box([x + side * 0.74, y - 0.08, z - 0.2], [0.44, 1.16, 0.04], linear("#4d6b62").scale(0.6), { turn: side * 0.7 });
}

// A jharokha: the closed wooden balcony that old Lahore houses are known for.
function balcony({ wood, glow }: Pick<ArenaWriters, "wood" | "glow">, x: number, bottom: number, z: number): void {
  const dark = linear("#5a3a24");
  const [width, deep, front] = [2.1, 0.8, z - 0.8];
  column(wood, [x, bottom - 0.75, z], [[0.12, 0], [0.4, 0.2], [0.72, 0.5], [1.02, 0.75]], dark.scale(0.7), 18);
  wood.box([x, bottom + 0.05, front + deep / 2], [width + 0.16, 0.12, deep + 0.1], dark, { shade: 0.6 });
  wood.box([x, bottom + 0.42, front + 0.03], [width, 0.66, 0.06], TEAL.scale(0.6), { shade: 0.7 });
  for (let i = 0; i < 5; i++) wood.box([x - 0.84 + i * 0.42, bottom + 0.42, front - 0.02], [0.3, 0.5, 0.05], dark.scale(0.8));
  const opening = (i: number): Arch => ({ x: x - 0.7 + i * 0.7, width: 0.56, spring: bottom + 1.35, rise: 0.28 });
  for (let i = 0; i < 3; i++) {
    archWall(wood, { from: opening(i).x - 0.35, to: opening(i).x + 0.35, bottom: bottom + 0.75, top: bottom + 1.85, z: front, color: dark }, opening(i), 0.08);
    archPanel(glow, opening(i), bottom + 0.75, front + 0.3, (_, y) => LAMP_LIGHT.scale(0.35 + 0.5 * Math.max(0, 1 - Math.abs(y - bottom - 1.3) / 0.6)));
  }
  for (const side of [-1, 1]) wood.box([x + (side * width) / 2, bottom + 0.95, front + deep / 2], [0.07, 1.8, deep], dark.scale(0.55));
  wood.box([x, bottom + 1.92, front + deep / 2 - 0.08], [width + 0.5, 0.1, deep + 0.34], dark, { shade: 0.6 });
  dome(wood, [x, bottom + 1.96, front + deep / 2 + 0.1], 0.52, TEAL.scale(0.75), GOLD);
}
