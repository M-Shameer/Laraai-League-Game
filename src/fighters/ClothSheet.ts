import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { GlbMesh } from "../graphics/readGlb";

const STEP = 1 / 90; // seconds; longer frames are cut into steps of at most this
const LONGEST_FRAME = 1 / 20;
const GRAVITY = 16; // a real one looks stiff on cloth this coarse, so it is a little stronger
const AIR = 3.2; // how quickly the air slows the cloth down
const CARRIED = 0.36; // how much of the fighter's own movement the cloth stays behind
const TOP_SPEED = 5.5; // metres per second; keeps a dash or a knockback from tearing it away
const HANGS = 0.15; // the cloth always points down at least this much: it never flies over the head
const ROUNDS = 5; // times all threads are put back to their length in each step
const FINER = 2; // drawn points between two simulated ones
const FOLDS = 9; // folds round the hem
const FOLD_DEPTH = 0.032; // metres
const FLOOR = 0.012;

// A part of the body that the cloth can't go through: a rounded stick between two joints.
export interface BodyPart {
  from: TransformNode;
  to: TransformNode;
  radius: number;
  beyond?: number; // reaches this much past `to`, as a part of the length
}

interface Thread {
  a: number;
  b: number;
  length: number;
  give: number; // 1 = holds its length, less = only resists a little (for bending)
}

// A big loose piece of cloth, such as a cloak: a net of points joined by threads that keep
// their length. The top row is sewn to the shoulders; everything below moves by itself and
// slides over the body. Drawn finer than it is calculated, with folds added.
export class ClothSheet {
  private rows: number;
  private columns: number;
  private at: Float32Array; // places of the points, measured from the fighter's root
  private before: Float32Array;
  private speed: Float32Array;
  private pinned: Float32Array; // the top row, measured from the joint it is sewn to
  private drop: Float32Array; // how far each point may be from the top of its column
  private threads: Thread[] = [];
  private drawnRows: number;
  private drawnColumns: number;
  private positions: Float32Array;
  private normals: Float32Array;
  private lastRoot: Vector3 | null = null;
  private lastSide = 1;
  private toRoot = new Matrix();
  private ends: { a: Vector3; b: Vector3 }[];

  // source: a mesh whose points lie in rows from top to bottom. place: where the joint is
  // while the body stands straight.
  constructor(
    private root: TransformNode,
    private joint: TransformNode,
    place: readonly [number, number, number],
    source: GlbMesh,
    private mesh: Mesh,
    private body: BodyPart[],
  ) {
    const { rows, columns } = source.extras.sheet as { rows: number; columns: number };
    this.rows = rows;
    this.columns = columns;
    this.at = Float32Array.from(source.attributes.POSITION);
    this.before = this.at.slice();
    this.speed = new Float32Array(this.at.length);
    this.pinned = this.at.slice(0, columns * 3).map((v, i) => v - place[i % 3]);
    this.drop = new Float32Array(rows * columns);
    this.ends = body.map(() => ({ a: new Vector3(), b: new Vector3() }));
    this.weave();
    this.drawnRows = (rows - 1) * FINER + 1;
    this.drawnColumns = (columns - 1) * FINER + 1;
    this.positions = new Float32Array(this.drawnRows * this.drawnColumns * 3);
    this.normals = new Float32Array(this.positions.length);
  }

  // Points, colours and triangles of the finer net that is drawn. Call before making the mesh.
  static refine(source: GlbMesh): GlbMesh {
    const { rows, columns } = source.extras.sheet as { rows: number; columns: number };
    const [high, wide] = [(rows - 1) * FINER + 1, (columns - 1) * FINER + 1];
    const attributes: Record<string, Float32Array> = {};
    for (const [name, values] of Object.entries(source.attributes)) {
      const size = source.sizes[name];
      const finer = new Float32Array(high * wide * size);
      for (let r = 0; r < high; r++) {
        for (let c = 0; c < wide; c++) {
          const [r0, c0] = [Math.min(rows - 2, Math.floor(r / FINER)), Math.min(columns - 2, Math.floor(c / FINER))];
          const [down, side] = [r / FINER - r0, c / FINER - c0];
          for (let k = 0; k < size; k++) {
            const get = (row: number, column: number) => values[((r0 + row) * columns + c0 + column) * size + k];
            const upper = get(0, 0) * (1 - side) + get(0, 1) * side;
            const lower = get(1, 0) * (1 - side) + get(1, 1) * side;
            finer[(r * wide + c) * size + k] = upper * (1 - down) + lower * down;
          }
        }
      }
      attributes[name] = finer;
    }
    const indices: number[] = [];
    for (let r = 0; r < high - 1; r++) {
      for (let c = 0; c < wide - 1; c++) {
        const i = r * wide + c;
        indices.push(i, i + 1, i + wide + 1, i, i + wide + 1, i + wide);
      }
    }
    return { ...source, attributes, indices: Uint32Array.from(indices) };
  }

  // Call after the pose is set.
  update(seconds: number): void {
    this.root.computeWorldMatrix(true);
    const world = this.root.getWorldMatrix();
    world.invertToRef(this.toRoot);
    this.followBody();

    const place = this.root.getAbsolutePosition();
    const moved = this.lastRoot ? place.subtract(this.lastRoot) : Vector3.Zero();
    const isJump = moved.lengthSquared() > 0.3; // put somewhere else, such as for a new round
    this.lastRoot = place.clone();
    const side = world.m[0] < 0 ? -1 : 1;
    if (side !== this.lastSide) moved.setAll(0); // turned round: the cloak swings, not flies
    this.lastSide = side;

    const time = Math.min(seconds, LONGEST_FRAME);
    if (time > 0 && !isJump) {
      const down = Vector3.TransformNormal(new Vector3(0, -GRAVITY, 0), this.toRoot);
      const behind = Vector3.TransformNormal(moved.scale(-CARRIED), this.toRoot);
      const steps = Math.ceil(time / STEP);
      for (let i = 0; i < steps; i++) this.step(time / steps, down, behind.scale(1 / steps), world);
    } else {
      this.sewOn();
    }
    this.draw();
  }

  // The threads: along the rows and columns, crosswise, and long ones against sharp bends.
  private weave(): void {
    const { rows, columns, at } = this;
    const join = (a: number, b: number, give: number) => {
      this.threads.push({ a: a * 3, b: b * 3, give, length: Math.hypot(at[a * 3] - at[b * 3], at[a * 3 + 1] - at[b * 3 + 1], at[a * 3 + 2] - at[b * 3 + 2]) });
    };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const i = r * columns + c;
        if (r > 0) join(i - columns, i, 1);
        if (r > 0) this.drop[i] = this.drop[i - columns] + this.threads[this.threads.length - 1].length;
        if (c > 0) join(i - 1, i, 0.9);
        if (r > 0 && c > 0) join(i - columns - 1, i, 0.25);
        if (r > 0 && c < columns - 1) join(i - columns + 1, i, 0.25);
        if (r > 1) join(i - columns * 2, i, 0.08);
        if (c > 1) join(i - 2, i, 0.12);
      }
    }
  }

  private followBody(): void {
    this.body.forEach(({ from, to, beyond = 0 }, i) => {
      const { a, b } = this.ends[i];
      from.computeWorldMatrix(true);
      to.computeWorldMatrix(true);
      Vector3.TransformCoordinatesToRef(from.getAbsolutePosition(), this.toRoot, a);
      Vector3.TransformCoordinatesToRef(to.getAbsolutePosition(), this.toRoot, b);
      if (beyond) b.addInPlace(b.subtract(a).scale(beyond));
    });
  }

  private sewOn(): void {
    const joint = this.joint.computeWorldMatrix(true).multiply(this.toRoot);
    const point = new Vector3();
    for (let c = 0; c < this.columns; c++) {
      point.set(this.pinned[c * 3], this.pinned[c * 3 + 1], this.pinned[c * 3 + 2]);
      Vector3.TransformCoordinatesToRef(point, joint, point);
      this.at.set([point.x, point.y, point.z], c * 3);
    }
  }

  private step(seconds: number, down: Vector3, behind: Vector3, world: Matrix): void {
    const { at, before, speed, columns } = this;
    const slower = Math.exp(-AIR * seconds);
    before.set(at);
    this.sewOn();
    for (let i = columns * 3; i < at.length; i += 3) {
      speed[i] = (speed[i] + down.x * seconds) * slower;
      speed[i + 1] = (speed[i + 1] + down.y * seconds) * slower;
      speed[i + 2] = (speed[i + 2] + down.z * seconds) * slower;
      at[i] += speed[i] * seconds + behind.x;
      at[i + 1] += speed[i + 1] * seconds + behind.y;
      at[i + 2] += speed[i + 2] * seconds + behind.z;
    }
    for (let round = 0; round < ROUNDS; round++) {
      this.pullThreads();
      if (round % 2 === 0) this.keepOutside(world);
    }
    this.limitStretch();
    for (let i = columns * 3; i < at.length; i++) speed[i] = Math.max(-TOP_SPEED, Math.min(TOP_SPEED, (at[i] - before[i]) / seconds));
  }

  private pullThreads(): void {
    const { at } = this;
    const sewn = this.columns * 3;
    for (const { a, b, length, give } of this.threads) {
      const x = at[b] - at[a];
      const y = at[b + 1] - at[a + 1];
      const z = at[b + 2] - at[a + 2];
      const now = Math.sqrt(x * x + y * y + z * z);
      if (now < 1e-6) continue;
      const aFree = a >= sewn;
      if (b < sewn) continue;
      const by = ((now - length) / now) * give * (aFree ? 0.5 : 1);
      if (aFree) {
        at[a] += x * by;
        at[a + 1] += y * by;
        at[a + 2] += z * by;
      }
      at[b] -= x * by;
      at[b + 1] -= y * by;
      at[b + 2] -= z * by;
    }
  }

  // Pushes the points out of the body and up from the floor.
  private keepOutside(world: Matrix): void {
    const { at, ends, body } = this;
    const m = world.m;
    for (let i = this.columns * 3; i < at.length; i += 3) {
      for (let p = 0; p < body.length; p++) {
        const { a, b } = ends[p];
        const [ex, ey, ez] = [b.x - a.x, b.y - a.y, b.z - a.z];
        const [px, py, pz] = [at[i] - a.x, at[i + 1] - a.y, at[i + 2] - a.z];
        const t = Math.max(0, Math.min(1, (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez || 1)));
        let [dx, dy, dz] = [px - ex * t, py - ey * t, pz - ez * t];
        const { radius } = body[p];
        const far = dx * dx + dy * dy + dz * dz;
        if (far >= radius * radius) continue;
        // The cloak belongs behind the body, so cloth that got to the middle goes back there.
        if (far < 1e-4) [dx, dy, dz] = [-0.01, 0, 0];
        const by = radius / Math.max(0.01, Math.sqrt(dx * dx + dy * dy + dz * dz));
        at[i] = a.x + ex * t + dx * by;
        at[i + 1] = a.y + ey * t + dy * by;
        at[i + 2] = a.z + ez * t + dz * by;
      }
      const height = at[i] * m[1] + at[i + 1] * m[5] + at[i + 2] * m[9] + m[13];
      if (height < FLOOR) {
        const by = FLOOR - height;
        at[i] += m[1] * by;
        at[i + 1] += m[5] * by;
        at[i + 2] += m[9] * by * (m[10] < 0 === m[0] < 0 ? 1 : -1);
      }
    }
  }

  // However hard it is pulled, no point gets further from the shoulders than its thread, and
  // none rises above them.
  private limitStretch(): void {
    const { at, columns, drop } = this;
    for (let i = columns; i < drop.length; i++) {
      const top = (i % columns) * 3;
      const p = i * 3;
      const [x, z] = [at[p] - at[top], at[p + 2] - at[top + 2]];
      const y = Math.min(at[p + 1] - at[top + 1], -HANGS * drop[i]);
      at[p + 1] = at[top + 1] + y;
      const far = Math.sqrt(x * x + y * y + z * z);
      const most = drop[i] * 1.04;
      if (far <= most) continue;
      const k = most / far;
      at[p] = at[top] + x * k;
      at[p + 1] = at[top + 1] + y * k;
      at[p + 2] = at[top + 2] + z * k;
    }
  }

  private draw(): void {
    const { drawnRows: high, drawnColumns: wide, positions, normals } = this;
    for (let r = 0; r < high; r++) for (let c = 0; c < wide; c++) this.smoothPoint(r, c, (r * wide + c) * 3);
    this.findNormals();
    // Folds: deeper towards the hem, and none where the cloth is sewn on.
    for (let r = 0; r < high; r++) {
      const depth = FOLD_DEPTH * Math.min(1, (r / (high - 1)) * 1.6);
      for (let c = 0; c < wide; c++) {
        const across = c / (wide - 1);
        const fold = depth * Math.sin(across * Math.PI * 2 * FOLDS * 0.5 + Math.sin(across * 11) * 0.8 + (r / high) * 0.6);
        const i = (r * wide + c) * 3;
        for (let k = 0; k < 3; k++) positions[i + k] += normals[i + k] * fold;
      }
    }
    this.findNormals();
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, positions, false);
    this.mesh.updateVerticesData(VertexBuffer.NormalKind, normals, false);
  }

  // A smooth curve through the simulated points (Catmull-Rom, in both directions).
  private smoothPoint(r: number, c: number, target: number): void {
    const { rows, columns, at, positions } = this;
    const r0 = Math.min(rows - 2, Math.floor(r / FINER));
    const c0 = Math.min(columns - 2, Math.floor(c / FINER));
    const down = curve(r / FINER - r0);
    const side = curve(c / FINER - c0);
    let [x, y, z] = [0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const row = Math.max(0, Math.min(rows - 1, r0 + i - 1)) * columns;
      for (let j = 0; j < 4; j++) {
        const share = down[i] * side[j];
        if (share === 0) continue;
        const p = (row + Math.max(0, Math.min(columns - 1, c0 + j - 1))) * 3;
        x += at[p] * share;
        y += at[p + 1] * share;
        z += at[p + 2] * share;
      }
    }
    positions[target] = x;
    positions[target + 1] = y;
    positions[target + 2] = z;
  }

  private findNormals(): void {
    const { drawnRows: high, drawnColumns: wide, positions: p, normals } = this;
    for (let r = 0; r < high; r++) {
      for (let c = 0; c < wide; c++) {
        const i = (r * wide + c) * 3;
        const [left, right] = [i - (c > 0 ? 3 : 0), i + (c < wide - 1 ? 3 : 0)];
        const [up, low] = [i - (r > 0 ? wide * 3 : 0), i + (r < high - 1 ? wide * 3 : 0)];
        const [ax, ay, az] = [p[right] - p[left], p[right + 1] - p[left + 1], p[right + 2] - p[left + 2]];
        const [bx, by, bz] = [p[low] - p[up], p[low + 1] - p[up + 1], p[low + 2] - p[up + 2]];
        const [x, y, z] = [by * az - bz * ay, bz * ax - bx * az, bx * ay - by * ax];
        const size = Math.sqrt(x * x + y * y + z * z) || 1;
        normals[i] = x / size;
        normals[i + 1] = y / size;
        normals[i + 2] = z / size;
      }
    }
  }
}

function curve(t: number): [number, number, number, number] {
  if (t === 0) return [0, 1, 0, 0];
  const [t2, t3] = [t * t, t * t * t];
  return [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2];
}
