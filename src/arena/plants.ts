import { Color3 } from "@babylonjs/core/Maths/math.color";
import { linear, type Point, type ShapeWriter } from "../graphics/ShapeWriter";
import { column } from "./buildingShapes";
import { type ArenaWriters, GROUND } from "./layout";

const LEAF_GREENS = ["#3c5a2e", "#4b6a35", "#2f4a2b", "#5c7338"].map(linear);
const BLOSSOMS = ["#93405f", "#a8557a", "#7d3350"].map(linear);
const BARK = linear("#5b4636");
const POT = linear("#8a4e34");

// The same "random" numbers every time, so the arena always looks the same.
function makeDice(seed: number): (from: number, to: number) => number {
  let state = seed;
  return (from, to) => {
    state = (state * 16807) % 2147483647;
    return from + (state / 2147483647) * (to - from);
  };
}
type Dice = ReturnType<typeof makeDice>;

// A leaf folded along its middle. loose: metres the wind can move its tip.
function leaf(out: ShapeWriter, root: Point, way: Point, facing: Point, size: number, color: Color3, loose: number): void {
  const length = Math.hypot(...way) || 1;
  const [a, b, c] = way.map((value) => value / length);
  const side: Point = [b * facing[2] - c * facing[1], c * facing[0] - a * facing[2], a * facing[1] - b * facing[0]];
  const at = (forward: number, sideways: number, up: number): Point => [
    root[0] + (a * forward + side[0] * sideways + facing[0] * up) * size,
    root[1] + (b * forward + side[1] * sideways + facing[1] * up) * size,
    root[2] + (c * forward + side[2] * sideways + facing[2] * up) * size,
  ];
  out.sheet(2, 2, facing, "wood", (row, col) => {
    const middle = col === 1;
    return {
      at: middle ? at(row, 0, 0) : at(0.45, (col - 1) * 0.3, 0.12),
      uv: [0, 0],
      color: color.scale(middle ? 0.7 + row * 0.35 : 1),
      loose: loose * (middle ? row : 0.6),
    };
  });
}

// Leaves all over a rounded cloud, darker inside and below.
function foliage(out: ShapeWriter, middle: Point, radius: Point, count: number, size: number, dice: Dice, light = 1): void {
  for (let i = 0; i < count; i++) {
    const turn = dice(0, Math.PI * 2);
    const lift = dice(-0.75, 1);
    const flat = Math.sqrt(1 - lift * lift);
    const way: Point = [Math.cos(turn) * flat, lift, Math.sin(turn) * flat];
    const far = dice(0.55, 1) ** 0.6;
    const root = middle.map((value, k) => value + way[k] * radius[k] * far) as Point;
    const hang: Point = [way[0] + dice(-0.7, 0.7), way[1] * 0.5 + dice(-0.9, 0.3), way[2] + dice(-0.7, 0.7)];
    const shade = light * (0.35 + 0.65 * far) * (0.65 + 0.35 * lift);
    leaf(out, root, hang, way, size * dice(0.7, 1.25), LEAF_GREENS[i % LEAF_GREENS.length].scale(shade), 0.05);
  }
}

export function pottedPlant({ plaster, loose }: ArenaWriters, x: number, z: number, size: number, seed: number): void {
  const pot: [number, number][] = [[0.17, 0], [0.24, 0.3], [0.28, 0.32], [0.28, 0.39], [0.22, 0.39], [0, 0.34]];
  column(plaster, [x, GROUND, z], pot, POT, 14);
  const dice = makeDice(seed);
  for (let i = 0; i < 6; i++) {
    const stem: Point = [x + dice(-0.22, 0.22) * size, GROUND + 0.4 + dice(0.45, 0.85) * size, z + dice(-0.16, 0.16) * size];
    loose.tube([[x, GROUND + 0.34, z], stem], [0.016, 0.008], BARK, { surface: "wood", sides: 4 });
  }
  foliage(loose, [x, GROUND + 0.4 + 0.5 * size, z], [0.36 * size, 0.46 * size, 0.32 * size], 110, 0.17, dice, 0.85);
}

// A flowering creeper. It follows the path and hangs down from it.
export function creeper(out: ShapeWriter, path: Point[], count: number, spread: number, seed: number): void {
  const dice = makeDice(seed);
  out.tube(path, path.map((_, i) => 0.03 * (1 - i / path.length) + 0.008), BARK, { surface: "wood", sides: 5 });
  for (let i = 0; i < count; i++) {
    const place = dice(0, path.length - 1.001);
    const [from, to] = [path[Math.floor(place)], path[Math.floor(place) + 1]];
    const t = place % 1;
    const drop = Math.abs(dice(-1, 1)) ** 1.6 * spread;
    const root: Point = [
      from[0] + (to[0] - from[0]) * t + dice(-0.5, 0.5) * spread,
      from[1] + (to[1] - from[1]) * t - drop + dice(0, 0.25) * spread,
      from[2] + (to[2] - from[2]) * t - dice(0.02, 0.22),
    ];
    const facing: Point = [dice(-0.5, 0.5), dice(0, 0.7), -1];
    const blooms = i % 6 === 0;
    const light = 0.95 - (drop / spread) * 0.35;
    if (blooms) {
      const color = BLOSSOMS[i % BLOSSOMS.length].scale(light);
      for (let petal = 0; petal < 3; petal++) {
        const turn = dice(0, 0.6) + (petal * Math.PI * 2) / 3;
        leaf(out, root, [Math.cos(turn), Math.sin(turn), -0.2], facing, 0.12, color, 0.03);
      }
    } else {
      leaf(out, root, [dice(-0.8, 0.8), dice(-1, 0.1), -0.25], facing, dice(0.13, 0.22), LEAF_GREENS[i % 4].scale(light), 0.04);
    }
  }
}

// An old tree behind the wall. Its crown breaks the straight lines of the roofs.
export function tree(out: ShapeWriter, [x, y, z]: Point, height: number, seed: number): void {
  const dice = makeDice(seed);
  const fork: Point = [x + 0.25, y + height * 0.5, z];
  out.tube([[x, y, z], [x - 0.08, y + height * 0.25, z], fork], [0.32, 0.23, 0.18], BARK, { surface: "wood", sides: 9 });
  const crowns: [across: number, up: number, deep: number, radius: number][] = [
    [-1.5, 0.74, -0.2, 1.05], [-0.4, 0.95, 0.3, 1.25], [1.1, 0.84, 0.1, 1.15], [2, 0.66, -0.3, 0.8], [0.35, 0.72, -0.7, 0.95],
  ];
  for (const [across, up, deep, radius] of crowns) {
    const middle: Point = [x + across, y + height * up, z + deep];
    out.tube([fork, [(fork[0] + middle[0]) / 2, (fork[1] + middle[1]) / 2 + 0.1, z + deep / 2], middle], [0.13, 0.08, 0.03], BARK, { surface: "wood", sides: 6 });
    foliage(out, middle, [radius, radius * 0.72, radius * 0.8], 210, 0.36, dice, 0.75);
  }
}
