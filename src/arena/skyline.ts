import type { Color3 } from "@babylonjs/core/Maths/math.color";
import { linear } from "../graphics/ShapeWriter";
import { column, dome } from "./buildingShapes";
import type { ArenaWriters } from "./layout";

const FAR_WALL = linear("#8c6a5a");
const FAR_STONE = linear("#a4705c");
const MARBLE = linear("#c9b6a4");

// The city behind the wall: rooftops, and a great mosque with its minarets.
// It is only seen through haze, so plain shapes are enough.
export function buildSkyline({ far }: ArenaWriters): void {
  // Rooftops in two rows. The numbers follow a fixed pattern, so it looks the same every time.
  for (let i = 0; i < 26; i++) {
    const near = i % 2 === 0;
    const z = near ? 17 + (i % 5) : 27 + (i % 7);
    const x = -30 + i * 2.4 + ((i * 7) % 5) * 0.3;
    const height = (near ? 2.6 : 4) + ((i * 13) % 7) * 0.34;
    if (Math.abs(x) < 4 && near) continue; // keeps the view of the mosque open
    block(far, x, z, 2.2 + ((i * 5) % 4) * 0.5, height, FAR_WALL.scale(0.62 + ((i * 11) % 5) * 0.07));
  }

  const z = 52;
  far.box([0, 3.4, z], [26, 7.6, 4], FAR_STONE, { shade: 0.8 });
  far.box([0, 5, z - 1], [8, 10.4, 4], FAR_STONE.scale(1.06), { shade: 0.8 });
  dome(far, [0, 9.6, z], 3.5, MARBLE, MARBLE);
  for (const side of [-1, 1]) {
    dome(far, [side * 8.2, 6.8, z], 2.6, MARBLE.scale(0.96), MARBLE);
    minaret(far, side * 15, z - 2, 19);
    minaret(far, side * 24, z + 12, 19);
  }
}

function block(far: ArenaWriters["far"], x: number, z: number, width: number, height: number, color: Color3): void {
  far.box([x, height / 2 - 0.4, z], [width, height, 2.4], color, { shade: 0.7 });
  far.box([x + width * 0.22, height - 0.1, z + 0.4], [width * 0.4, 0.9, 1.2], color.scale(0.9));
  far.box([x, height - 0.34, z - 1.2], [width + 0.12, 0.14, 0.14], color.scale(1.2));
}

function minaret(far: ArenaWriters["far"], x: number, z: number, height: number): void {
  column(far, [x, -1, z], [[1.25, 0], [1.05, height * 0.33], [1.4, height * 0.335], [1.4, height * 0.36], [1, height * 0.365], [0.9, height * 0.66], [1.25, height * 0.665], [1.25, height * 0.69], [0.82, height * 0.695], [0.76, height * 0.9], [1.1, height * 0.905], [1.1, height * 0.93]], FAR_STONE, 10);
  dome(far, [x, height * 0.93 - 1, z], 0.85, MARBLE, MARBLE);
}
