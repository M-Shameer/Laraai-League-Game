import { ARENA_HALF_WIDTH } from "../config";
import { linear, type Point, type Ring, type ShapeWriter } from "../graphics/ShapeWriter";
import { column, rope } from "./buildingShapes";
import { ARENA_HALF_DEPTH, type ArenaWriters, GROUND } from "./layout";
import { band, panel } from "./ornaments";
import { creeper, pottedPlant, tree } from "./plants";

const BULB = linear("#ffbf73").scale(6);
const DARK = linear("#241a16");
const CLAY = linear("#9a5636");
const FLAGS = ["#b8862f", "#2f716b", "#c2ab86", "#8a3a30"].map(linear);

// The things that say whose courtyard this is: strings of paper flags and bulbs, a tea
// stall, clay pots, plants, and the tangle of wires Ustaad Bijli looks after.
export function buildDecorations(writers: ArenaWriters): void {
  const { plaster, glow, wood, loose } = writers;
  flags(loose, [-6.9, 5.5, 7.2], [-1.6, 4.6, 8.2], 0.7);
  flags(loose, [1.6, 4.6, 8.2], [7, 5, 7.4], 0.6);
  flags(loose, [-13.5, 5.2, 6.6], [-6.9, 5.4, 7.2], 0.8);
  flags(loose, [7, 5, 7.4], [14, 4.9, 6.6], 0.8);
  bulbs(plaster, glow, [-7.4, 4.6, 6.4], [0, 4.5, 6.8], 0.8);
  bulbs(plaster, glow, [0, 4.5, 6.8], [7.4, 4.5, 6.6], 0.8);
  bulbs(plaster, glow, [-15, 4.4, 6], [-7.4, 4.6, 6.4], 0.7);
  bulbs(plaster, glow, [7.4, 4.5, 6.6], [15, 4.4, 6], 0.7);

  // Lamp posts on the back corners show where the fighting floor ends.
  for (const side of [-1, 1]) {
    lampPost(writers, side * (ARENA_HALF_WIDTH + 0.2), ARENA_HALF_DEPTH + 0.1);
    barrier(writers, side * (ARENA_HALF_WIDTH + 0.2));
  }
  frontStep(writers);

  electricPole(plaster, wood, -7.1, 6.9);
  teaStall(writers, 8.9, 7.3);
  potGroup(writers, -4.6, 8.3);
  potGroup(writers, 4.2, 8.4);
  potGroup(writers, -11.2, 7.3);
  pottedPlant(writers, -3.45, 8, 1, 3);
  pottedPlant(writers, 3.4, 8, 1.1, 19);
  pottedPlant(writers, 11.2, 7.5, 1.2, 7);
  pottedPlant(writers, 14.3, 7.5, 1.1, 53);
  pottedPlant(writers, -10.2, 7.4, 1.15, 31);
  pottedPlant(writers, -13.7, 7.5, 1, 77);
  creeper(loose, [[7.3, GROUND, 7.95], [7.15, 1.3, 7.95], [6.8, 2.5, 8], [6.1, 3.05, 8.85], [5, 3, 8.9], [4.1, 2.75, 8.9]], 420, 0.75, 5);
  creeper(loose, [[-13.6, GROUND, 8], [-13.5, 1.6, 8], [-13.2, 3, 7.95], [-12.4, 3.5, 7.95], [-11.8, 3.3, 7.95]], 260, 0.6, 41);
  tree(loose, [-4.9, -0.4, 11.5], 6.4, 23);
  bed(writers, -10.9, 5.8);
}

function flags(out: ShapeWriter, from: Point, to: Point, sag: number): void {
  const places = rope(from, to, sag, 21);
  out.tube(places, places.map(() => 0.012), DARK, { surface: "wood", sides: 4 });
  places.slice(1, -1).forEach(([x, y, z], i) => {
    const color = FLAGS[i % FLAGS.length].scale(0.8);
    const lean = ((i * 7) % 5) * 0.03 - 0.06; // no two hang exactly the same
    out.sheet(2, 1, [0, 0, -1], "cloth", (row, column) => ({
      at: [x + (column - 0.5) * 0.2 * (1 - row) + lean * row, y - row * 0.3, z + lean * row],
      uv: [column * 0.1, row * 0.1],
      color: color.scale(1 - row * 0.25),
      loose: row * 0.09,
    }));
  });
}

function bulbs(cable: ShapeWriter, glow: ShapeWriter, from: Point, to: Point, sag: number): void {
  const places = rope(from, to, sag, 13);
  cable.tube(places, places.map(() => 0.014), DARK, { surface: "wood", sides: 4 });
  for (const [x, y, z] of places) glow.blob([x, y - 0.09, z], [{ at: [x, y - 0.09, z], size: [0.045, 0.06, 0.045] }], BULB, { rows: 5, columns: 6 });
}

function lampPost({ stone, plaster, glow }: ArenaWriters, x: number, z: number): void {
  const pale = linear("#ffffff");
  stone.box([x, 0.12, z], [0.5, 0.84, 0.5], pale, { shade: 0.5 });
  column(plaster, [x, 0.5, z], [[0.2, 0], [0.2, 0.06], [0.11, 0.14], [0.09, 0.9], [0.14, 0.96], [0.2, 1.02], [0.2, 1.08], [0.02, 1.08]], linear("#a58a68"), 10);
  glow.blob([x, 1.76, z], [{ at: [x, 1.76, z], size: [0.1, 0.13, 0.1] }], linear("#ffb866").scale(4.5), { rows: 8, columns: 10 });
  for (const [dx, dz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) plaster.box([x + dx, 1.76, z + dz], [0.025, 0.34, 0.025], DARK);
  column(plaster, [x, 1.93, z], [[0.24, 0], [0.2, 0.05], [0.06, 0.2], [0.02, 0.32], [0, 0.34]], linear("#6b4a2c"), 10);
}

function electricPole(out: ShapeWriter, wood: ShapeWriter, x: number, z: number): void {
  column(wood, [x, GROUND, z], [[0.13, 0], [0.12, 1], [0.09, 6.6], [0, 6.62]], linear("#4d3a2c"), 9);
  for (const y of [5.6, 6.1]) wood.box([x, y, z - 0.06], [1.5, 0.1, 0.1], linear("#4d3a2c"));
  for (const y of [5.7, 6.2]) for (const side of [-0.6, -0.25, 0.25, 0.6]) column(out, [x + side, y, z - 0.06], [[0.03, 0], [0.06, 0.03], [0.03, 0.07], [0.055, 0.1], [0.02, 0.14]], linear("#c9b99f"), 6);
  out.box([x + 0.3, 4.6, z - 0.12], [0.5, 0.62, 0.34], linear("#5e6a68"), { shade: 0.6 });
  const ends: Point[] = [[-20, 6.4, 7], [-16, 5.6, 9], [6, 6.3, 9.4], [9, 6, 8.6], [20, 6.6, 7]];
  ends.forEach((end, i) => {
    const wire = rope([x + (i % 2 ? 0.6 : -0.6), 5.9 + (i % 3) * 0.2, z], end, 0.5 + (i % 3) * 0.2, 12);
    out.tube(wire, wire.map(() => 0.013), DARK, { surface: "wood", sides: 3 });
  });
}

function teaStall({ plaster, wood, tiles, loose, glow }: ArenaWriters, x: number, z: number): void {
  const plank = linear("#6d472c");
  wood.box([x, 0.18, z], [2.5, 0.94, 0.7], plank, { shade: 0.5 });
  wood.box([x, 0.7, z - 0.04], [2.7, 0.08, 0.86], linear("#8a5f3b"));
  for (const i of [-1, 0, 1]) panel(tiles, "lorry", [x + i * 0.8, 0.2, z - 0.36], 0.7, 0.7, 0.85);
  for (const side of [-1, 1]) wood.box([x + side * 1.22, 1.35, z - 0.3], [0.07, 2.4, 0.07], plank.scale(0.8));

  // The striped awning.
  loose.sheet(5, 14, [0, 1, -1], "cloth", (row, column) => {
    const t = row / 4;
    const y = 2.72 - t * 0.55 - Math.sin(t * Math.PI) * 0.08 + (row === 4 ? Math.abs(Math.sin(column * Math.PI * 0.5)) * -0.12 : 0);
    const color = column % 4 < 2 ? FLAGS[3] : FLAGS[2];
    return { at: [x - 1.5 + (column / 14) * 3, y, z + 0.5 - t * 1.35], uv: [column / 5, t], color: color.scale(0.95 - t * 0.2), loose: t ** 3 * 0.03 };
  });
  // A big kettle, a stack of cups and a hanging lamp.
  const steel = linear("#8f8a83");
  column(plaster, [x - 0.6, 0.74, z], [[0.2, 0], [0.24, 0.08], [0.22, 0.26], [0.1, 0.36], [0.05, 0.4], [0, 0.46]], steel, 14);
  plaster.tube([[x - 0.4, 0.86, z], [x - 0.26, 0.98, z], [x - 0.2, 1.12, z]], [0.05, 0.035, 0.022], steel, { surface: "wood" });
  for (let i = 0; i < 5; i++) column(plaster, [x + 0.35 + (i % 3) * 0.16, 0.74, z - 0.12 + (i % 2) * 0.2], [[0.035, 0], [0.055, 0.1], [0.05, 0.1], [0, 0.03]], linear("#c4b49a"), 8);
  glow.blob([x + 0.1, 1.95, z - 0.1], [{ at: [x + 0.1, 1.95, z - 0.1], size: [0.07, 0.1, 0.07] }], BULB.scale(0.8), { rows: 6, columns: 8 });
  plaster.tube([[x + 0.1, 2.6, z - 0.1], [x + 0.1, 2.04, z - 0.1]], [0.01, 0.01], DARK, { surface: "wood", sides: 4 });
}

function potGroup({ plaster }: ArenaWriters, x: number, z: number): void {
  const shape: [number, number][] = [[0.1, 0], [0.2, 0.06], [0.27, 0.2], [0.24, 0.34], [0.12, 0.43], [0.11, 0.48], [0.15, 0.53], [0.13, 0.53], [0, 0.45]];
  [[0, 0, 1], [0.5, -0.15, 0.8], [0.25, 0.12, 0.7, 0.5]].forEach(([dx, dz, size, up = 0], i) => {
    column(plaster, [x + dx, GROUND + up, z + dz], shape.map(([radius, y]) => [radius * size, y * size]), CLAY.scale(0.7 + i * 0.12), 14);
  });
}

// Low stone posts with a rope: the ends of the fighting floor.
function barrier({ plaster, stone }: ArenaWriters, x: number): void {
  const post: [number, number][] = [[0.13, 0], [0.13, 0.08], [0.085, 0.13], [0.075, 0.46], [0.11, 0.5], [0.11, 0.55], [0.06, 0.59], [0.085, 0.65], [0.05, 0.72], [0, 0.74]];
  const places = [-3.4, -1.1, 1.2];
  for (const z of places) {
    stone.box([x, 0.02, z], [0.34, 0.06, 0.34], linear("#ffffff"), { shade: 0.6 });
    column(plaster, [x, 0.04, z], post, linear("#b39a78"), 12);
  }
  for (const [from, to] of [[-3.4, -1.1], [-1.1, 1.2], [1.2, ARENA_HALF_DEPTH + 0.1]]) {
    const line = rope([x, 0.52, from], [x, 0.52, to], 0.13, 11);
    plaster.tube(line, line.map(() => 0.024), linear("#7a2f28"), { surface: "wood", sides: 6 });
  }
}

// Tiles and small oil lamps along the step in front.
function frontStep({ plaster, tiles, glow }: ArenaWriters): void {
  const z = -ARENA_HALF_DEPTH;
  band(tiles, "diamonds", -ARENA_HALF_WIDTH - 0.3, ARENA_HALF_WIDTH + 0.3, -0.075, 0.12, z - 0.4, 0.8);
  for (let i = 0; i < 12; i++) {
    const x = -8.25 + i * 1.5;
    column(plaster, [x, GROUND + 0.15, z - 0.62], [[0.04, 0], [0.085, 0.045], [0.075, 0.045], [0, 0.025]], CLAY, 10);
    const flame: Point = [x + 0.03, GROUND + 0.25, z - 0.62];
    glow.blob(flame, [{ at: flame, size: [0.018, 0.045, 0.018] }], BULB.scale(0.9), { rows: 5, columns: 6 });
  }
}

// A charpai: the woven bed found in every courtyard.
function bed({ wood, plaster }: ArenaWriters, x: number, z: number): void {
  const frame = linear("#7a4d2c");
  for (const dx of [-0.95, 0.95]) for (const dz of [-0.45, 0.45]) column(wood, [x + dx, GROUND, z + dz], [[0.05, 0], [0.035, 0.1], [0.06, 0.3], [0.045, 0.52], [0, 0.55]], frame, 8);
  for (const dz of [-0.45, 0.45]) wood.box([x, 0.1, z + dz], [1.9, 0.07, 0.07], frame);
  for (const dx of [-0.95, 0.95]) wood.box([x + dx, 0.1, z], [0.07, 0.07, 0.9], frame);
  plaster.box([x, 0.12, z], [1.84, 0.03, 0.86], linear("#b79b6d"));
  const roll: Ring[] = [0, 0.12, 0.7, 0.82].map((along, i) => ({ at: [x + 0.62, 0.25, z - 0.41 + along], size: i % 3 === 0 ? [0.03, 0.03] : [0.15, 0.13], color: FLAGS[1].scale(0.8) }));
  plaster.loft(roll, { axis: "side", sides: 12 });
}
