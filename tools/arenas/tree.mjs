// Finds out very quickly what a ray hits: everything is sorted into boxes inside boxes.
// The whole scene ends up in plain number lists that all helpers can share.

const shared = (Type, count) => new Type(new SharedArrayBuffer(Math.max(1, count) * Type.BYTES_PER_ELEMENT));

// boxes: six numbers for each item (least x, y, z, most x, y, z). Items that are close
// together end up in the same box, so most of them never have to be checked.
function buildTree(boxes, count, most) {
  const order = new Int32Array(count).map((_, i) => i), middle = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) middle[i * 3 + k] = (boxes[i * 6 + k] + boxes[i * 6 + 3 + k]) / 2;
  const bounds = new Float32Array(count * 12 + 12), links = new Int32Array(count * 4 + 4), BINS = 14;
  let used = 1; const todo = [[0, 0, count]];
  const sizes = new Int32Array(BINS), bin = new Float32Array(BINS * 6), left = new Float32Array(BINS), leftCount = new Int32Array(BINS);
  const area = (b, o) => { const x = b[o + 3] - b[o], y = b[o + 4] - b[o + 1], z = b[o + 5] - b[o + 2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  while (todo.length) {
    const [node, from, to] = todo.pop(), o = node * 6, lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30];
    for (let k = 0; k < 3; k++) { bounds[o + k] = 1e30; bounds[o + 3 + k] = -1e30; }
    for (let i = from; i < to; i++) { const b = order[i] * 6, m = order[i] * 3; for (let k = 0; k < 3; k++) { if (boxes[b + k] < bounds[o + k]) bounds[o + k] = boxes[b + k]; if (boxes[b + 3 + k] > bounds[o + 3 + k]) bounds[o + 3 + k] = boxes[b + 3 + k]; if (middle[m + k] < lo[k]) lo[k] = middle[m + k]; if (middle[m + k] > hi[k]) hi[k] = middle[m + k]; } }
    const n = to - from;
    let best = 1e30, axis = -1, cut = 0;
    if (n > most) for (let k = 0; k < 3; k++) {
      const wide = hi[k] - lo[k]; if (wide < 1e-9) continue;
      const scale = (BINS - 1e-3) / wide; sizes.fill(0); for (let b = 0; b < BINS; b++) for (let j = 0; j < 3; j++) { bin[b * 6 + j] = 1e30; bin[b * 6 + 3 + j] = -1e30; }
      for (let i = from; i < to; i++) { const t = order[i], b = ((middle[t * 3 + k] - lo[k]) * scale) | 0; sizes[b]++; for (let j = 0; j < 3; j++) { if (boxes[t * 6 + j] < bin[b * 6 + j]) bin[b * 6 + j] = boxes[t * 6 + j]; if (boxes[t * 6 + 3 + j] > bin[b * 6 + 3 + j]) bin[b * 6 + 3 + j] = boxes[t * 6 + 3 + j]; } }
      const grow = new Float32Array(6); const reset = () => { grow[0] = grow[1] = grow[2] = 1e30; grow[3] = grow[4] = grow[5] = -1e30; }, join = (b) => { for (let j = 0; j < 3; j++) { if (bin[b * 6 + j] < grow[j]) grow[j] = bin[b * 6 + j]; if (bin[b * 6 + 3 + j] > grow[3 + j]) grow[3 + j] = bin[b * 6 + 3 + j]; } };
      reset(); let c = 0; for (let b = 0; b + 1 < BINS; b++) { if (sizes[b]) join(b); c += sizes[b]; left[b] = area(grow, 0); leftCount[b] = c; }
      reset(); c = 0; for (let b = BINS - 1; b > 0; b--) { if (sizes[b]) join(b); c += sizes[b]; const cost = left[b - 1] * leftCount[b - 1] + area(grow, 0) * c; if (leftCount[b - 1] && c && cost < best) { best = cost; axis = k; cut = b; } }
    }
    if (n <= most || (axis < 0 && n < 9)) { links[node * 2] = from; links[node * 2 + 1] = n; continue; }
    let middleAt;
    if (axis < 0) middleAt = (from + to) >> 1;
    else { const scale = (BINS - 1e-3) / (hi[axis] - lo[axis]); let i = from, j = to - 1; while (i <= j) { if ((((middle[order[i] * 3 + axis] - lo[axis]) * scale) | 0) < cut) i++; else { const t = order[i]; order[i] = order[j]; order[j--] = t; } } middleAt = i; }
    links[node * 2] = used; links[node * 2 + 1] = 0; todo.push([used, from, middleAt], [used + 1, middleAt, to]); used += 2;
  }
  return { bounds: bounds.slice(0, used * 6), links: links.slice(0, used * 2), order };
}

// things: [{ shape, layer, at, turn, scale, seed }]. paints: { name: function }, all that are used.
export function compile(things, paints) {
  const names = Object.values(paints), shapes = [...new Set(things.map((t) => t.shape))], parts = [];
  let triangles = 0, nodes = 0;
  for (const shape of shapes) {
    const n = shape.triangles.length / 3, boxes = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { let a = 1e30, b = -1e30; for (let c = 0; c < 3; c++) { const v = shape.at[shape.triangles[i * 3 + c] * 3 + k]; if (v < a) a = v; if (v > b) b = v; } boxes[i * 6 + k] = a - 1e-5; boxes[i * 6 + 3 + k] = b + 1e-5; }
    const tree = buildTree(boxes, n, 4), map = shape.list.map((fn) => { const i = names.indexOf(fn); if (i < 0) throw new Error(`A paint is missing in the list of this place: ${fn.name || fn}`); return i; });
    parts.push({ shape, tree, map, n, triangles, nodes }); triangles += n; nodes += tree.links.length / 2;
  }
  const data = {
    bounds: shared(Float32Array, nodes * 6), links: shared(Int32Array, nodes * 2), corners: shared(Float32Array, triangles * 9), skin: shared(Float32Array, triangles * 15), paint: shared(Uint8Array, triangles),
    thing: shared(Float32Array, things.length * 8), root: shared(Int32Array, things.length), layer: shared(Uint8Array, things.length),
  };
  for (const { shape, tree, map, n, triangles: t0, nodes: n0 } of parts) {
    data.bounds.set(tree.bounds, n0 * 6);
    for (let i = 0; i < tree.links.length / 2; i++) { const count = tree.links[i * 2 + 1]; data.links[(n0 + i) * 2] = tree.links[i * 2] + (count ? t0 : n0); data.links[(n0 + i) * 2 + 1] = count; }
    for (let i = 0; i < n; i++) {
      const t = tree.order[i], ids = [0, 1, 2].map((c) => shape.triangles[t * 3 + c]), P = ids.map((p) => [shape.at[p * 3], shape.at[p * 3 + 1], shape.at[p * 3 + 2]]), o = (t0 + i) * 9, q = (t0 + i) * 15;
      for (let k = 0; k < 3; k++) { data.corners[o + k] = P[0][k]; data.corners[o + 3 + k] = P[1][k] - P[0][k]; data.corners[o + 6 + k] = P[2][k] - P[0][k]; }
      ids.forEach((p, c) => { for (let k = 0; k < 3; k++) data.skin[q + c * 3 + k] = shape.normals[p * 3 + k]; data.skin[q + 9 + c * 2] = shape.uv[p * 2]; data.skin[q + 10 + c * 2] = shape.uv[p * 2 + 1]; });
      data.paint[t0 + i] = map[shape.paints[t]];
    }
  }
  const boxes = new Float32Array(things.length * 6), layers = [...new Set(things.map((t) => t.layer))];
  things.forEach(({ shape, layer, at = [0, 0, 0], turn = 0, scale = 1, seed = 0 }, i) => {
    const part = parts.find((p) => p.shape === shape), [c, s] = [Math.cos(turn), Math.sin(turn)], b = part.tree.bounds;
    data.thing.set([...at, scale, c, s, seed, 0], i * 8); data.root[i] = part.nodes; data.layer[i] = layers.indexOf(layer);
    const lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30];
    for (let k = 0; k < 8; k++) { const p = [b[k & 1 ? 3 : 0], b[k & 2 ? 4 : 1], b[k & 4 ? 5 : 2]].map((v) => v * scale), w = [at[0] + p[0] * c + p[2] * s, at[1] + p[1], at[2] - p[0] * s + p[2] * c]; for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], w[j]); hi[j] = Math.max(hi[j], w[j]); } }
    boxes.set([...lo, ...hi], i * 6);
  });
  const top = buildTree(boxes, things.length, 1);
  data.topBounds = shared(Float32Array, top.bounds.length); data.topBounds.set(top.bounds);
  data.topLinks = shared(Int32Array, top.links.length); data.topLinks.set(top.links);
  data.topOrder = shared(Int32Array, top.order.length); data.topOrder.set(top.order);
  return { data, layers, triangles };
}

// closest(): what a ray hits first. The answer is in `hit`. blocked(): only whether it hits
// anything. layer: only things of this layer count; -1 = everything.
export function makeTracer(data) {
  const { bounds, links, corners, thing, root, layer: layerOf, topBounds, topLinks, topOrder } = data;
  const hit = { far: 0, triangle: -1, u: 0, v: 0, thing: -1 }, stack = new Int32Array(96), topStack = new Int32Array(64);

  // One shape. Returns true as soon as something is hit, when only that is wanted.
  function search(start, ox, oy, oz, dx, dy, dz, id, any) {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    let depth = 0, node = start, best = hit.far;
    for (;;) {
      const count = links[node * 2 + 1], first = links[node * 2];
      if (count) {
        for (let t = first; t < first + count; t++) {
          const o = t * 9, ax = corners[o + 3], ay = corners[o + 4], az = corners[o + 5], bx = corners[o + 6], by = corners[o + 7], bz = corners[o + 8];
          const px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz;
          if (det < 1e-14 && det > -1e-14) continue;
          const inv = 1 / det, sx = ox - corners[o], sy = oy - corners[o + 1], sz = oz - corners[o + 2], u = (sx * px + sy * py + sz * pz) * inv;
          if (u < 0 || u > 1) continue;
          const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v = (dx * qx + dy * qy + dz * qz) * inv;
          if (v < 0 || u + v > 1) continue;
          const far = (bx * qx + by * qy + bz * qz) * inv;
          if (far > 0 && far < best) { if (any) return true; best = far; hit.far = far; hit.triangle = t; hit.u = u; hit.v = v; hit.thing = id; }
        }
        if (!depth) return false; node = stack[--depth]; continue;
      }
      // Both halves: the closer one first.
      let o = first * 6, a, b;
      { const x0 = (bounds[o] - ox) * ix, x1 = (bounds[o + 3] - ox) * ix, y0 = (bounds[o + 1] - oy) * iy, y1 = (bounds[o + 4] - oy) * iy, z0 = (bounds[o + 2] - oz) * iz, z1 = (bounds[o + 5] - oz) * iz;
        let near = x0 < x1 ? x0 : x1, far = x0 < x1 ? x1 : x0; const y = y0 < y1 ? y0 : y1, Y = y0 < y1 ? y1 : y0, z = z0 < z1 ? z0 : z1, Z = z0 < z1 ? z1 : z0; if (y > near) near = y; if (z > near) near = z; if (Y < far) far = Y; if (Z < far) far = Z; a = near <= far && far > 0 && near < best ? near : 1e30; }
      o += 6;
      { const x0 = (bounds[o] - ox) * ix, x1 = (bounds[o + 3] - ox) * ix, y0 = (bounds[o + 1] - oy) * iy, y1 = (bounds[o + 4] - oy) * iy, z0 = (bounds[o + 2] - oz) * iz, z1 = (bounds[o + 5] - oz) * iz;
        let near = x0 < x1 ? x0 : x1, far = x0 < x1 ? x1 : x0; const y = y0 < y1 ? y0 : y1, Y = y0 < y1 ? y1 : y0, z = z0 < z1 ? z0 : z1, Z = z0 < z1 ? z1 : z0; if (y > near) near = y; if (z > near) near = z; if (Y < far) far = Y; if (Z < far) far = Z; b = near <= far && far > 0 && near < best ? near : 1e30; }
      if (a === 1e30) { if (b === 1e30) { if (!depth) return false; node = stack[--depth]; } else node = first + 1; }
      else if (b === 1e30) node = first;
      else if (a <= b) { stack[depth++] = first + 1; node = first; } else { stack[depth++] = first; node = first + 1; }
    }
  }

  function walk(ox, oy, oz, dx, dy, dz, only, any) {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    let depth = 1; topStack[0] = 0;
    while (depth) {
      const node = topStack[--depth], o = node * 6;
      const x0 = (topBounds[o] - ox) * ix, x1 = (topBounds[o + 3] - ox) * ix, y0 = (topBounds[o + 1] - oy) * iy, y1 = (topBounds[o + 4] - oy) * iy, z0 = (topBounds[o + 2] - oz) * iz, z1 = (topBounds[o + 5] - oz) * iz;
      const near = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)), far = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1));
      if (near > far || far < 0 || near > hit.far) continue;
      const count = topLinks[node * 2 + 1], first = topLinks[node * 2];
      if (!count) { topStack[depth++] = first; topStack[depth++] = first + 1; continue; }
      for (let i = first; i < first + count; i++) {
        const id = topOrder[i]; if (only >= 0 && layerOf[id] !== only) continue;
        const t = id * 8, size = 1 / thing[t + 3], c = thing[t + 4], s = thing[t + 5], x = (ox - thing[t]) * size, y = (oy - thing[t + 1]) * size, z = (oz - thing[t + 2]) * size, a = dx * size, b = dz * size;
        if (search(root[id], x * c - z * s, y, x * s + z * c, a * c - b * s, dy * size, a * s + b * c, id, any)) return true;
      }
    }
    return false;
  }

  return {
    hit,
    closest(ox, oy, oz, dx, dy, dz, only = -1, far = 1e9) { hit.far = far; hit.triangle = -1; walk(ox, oy, oz, dx, dy, dz, only, false); return hit.triangle >= 0; },
    blocked(ox, oy, oz, dx, dy, dz, far = 1e9) { hit.far = far; return walk(ox, oy, oz, dx, dy, dz, -1, true); },
  };
}
