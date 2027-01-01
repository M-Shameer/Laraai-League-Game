// Writes a GLB file (glTF 2.0): bones, skinned meshes, face shapes and pictures in one file.
// glTF looks along +Z with the left side at +X, the game along +X with the left side at +Z,
// so x and z change places. The game swaps them back when it reads the file.
import fs from "node:fs";

const FLOAT = 5126, BYTE = 5120, UBYTE = 5121, UINT = 5125, USHORT = 5123;

export function writeGlb(file, { bones, meshes, images = {}, notes = {} }) {
  const parts = [], views = [], accessors = [];
  let size = 0;
  const addView = (bytes, target, stride) => {
    while (size % 4) { parts.push(Buffer.alloc(1)); size++; }
    views.push({ buffer: 0, byteOffset: size, byteLength: bytes.byteLength, ...(target && { target }), ...(stride && { byteStride: stride }) });
    parts.push(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    size += bytes.byteLength;
    return views.length - 1;
  };
  const addAccessor = (array, componentType, type, count, extra = {}, target = 34962) => {
    accessors.push({ bufferView: addView(array, target), componentType, type, count, ...extra });
    return accessors.length - 1;
  };
  // Directions need less precision: three bytes, and one to fill up.
  const addDirections = (list) => {
    accessors.push({ bufferView: addView(Int8Array.from(list.flatMap((v) => [...v.map((x) => Math.round(Math.max(-1, Math.min(1, x)) * 127)), 0])), 34962, 4), componentType: BYTE, type: "VEC3", count: list.length, normalized: true });
    return accessors.length - 1;
  };
  // Face shapes move only a few points, so only those are written down.
  const addChanges = (list, least, extra = {}) => {
    const moved = list.flatMap((v, i) => (Math.hypot(...v) > least ? [i] : []));
    if (!moved.length) moved.push(0);
    accessors.push({ componentType: FLOAT, type: "VEC3", count: list.length, sparse: { count: moved.length, indices: { bufferView: addView(Uint16Array.from(moved)), componentType: USHORT }, values: { bufferView: addView(Float32Array.from(moved.flatMap((i) => list[i]))) } }, ...extra });
    return accessors.length - 1;
  };
  const range = (list) => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of list) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], Math.fround(p[k])); max[k] = Math.max(max[k], Math.fround(p[k])); }
    return { min, max };
  };
  const swap = ([x, y, z]) => [z, y, x];
  const byte = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));

  const nodes = bones.map((bone) => ({ name: bone.name, translation: swap(bone.at) }));
  bones.forEach((bone, i) => {
    if (bone.parent === null) return;
    const parent = nodes[bones.findIndex((other) => other.name === bone.parent)];
    (parent.children ??= []).push(i);
  });
  const place = new Map();
  for (const bone of bones) { const from = bone.parent === null ? [0, 0, 0] : place.get(bone.parent); place.set(bone.name, bone.at.map((v, k) => v + from[k])); }
  const inverse = new Float32Array(bones.flatMap((bone) => { const [x, y, z] = swap(place.get(bone.name)); return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1]; }));
  const skin = { joints: bones.map((_, i) => i), inverseBindMatrices: addAccessor(inverse, FLOAT, "MAT4", bones.length, {}, undefined), skeleton: 0 };
  const index = new Map(bones.map((bone, i) => [bone.name, i]));

  const imageNames = Object.keys(images);
  const gltfImages = imageNames.map((name) => ({ name, mimeType: "image/webp", bufferView: addView(images[name], undefined) }));
  const gltfMeshes = meshes.map(({ mesh, morphs = [], picture, bump, attack, sheet }) => {
    const { points, triangles } = mesh;
    const at = points.map((p) => swap(p.at));
    const computed = mesh.normals(), normals = points.map((p, i) => p.normal ?? computed[i]);
    const n = points.length;
    const attributes = {
      POSITION: addAccessor(Float32Array.from(at.flat()), FLOAT, "VEC3", n, range(at)),
      NORMAL: addDirections(normals.map(swap)),
      TEXCOORD_0: addAccessor(Float32Array.from(points.flatMap((p) => p.uv)), FLOAT, "VEC2", n),
      COLOR_0: addAccessor(Uint16Array.from(points.flatMap((p) => [...p.color.map((c) => Math.round(Math.max(0, Math.min(1, c)) * 65535)), 65535])), USHORT, "VEC4", n, { normalized: true }),
      _SURFACE: addAccessor(Uint8Array.from(points.flatMap((p) => [...p.surface.map(byte), 0])), UBYTE, "VEC4", n, { normalized: true }),
    };
    const joints = new Uint8Array(n * 4), weights = new Uint8Array(n * 4);
    points.forEach((p, i) => {
      const list = [...p.bones].filter(([, w]) => w > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const total = list.reduce((sum, [, w]) => sum + w, 0);
      let left = 255;
      list.forEach(([name, w], k) => {
        if (!index.has(name)) throw new Error(`No bone ${name}`);
        const value = k === list.length - 1 ? left : Math.min(left, Math.round((w / total) * 255));
        joints[i * 4 + k] = index.get(name); weights[i * 4 + k] = value; left -= value;
      });
    });
    attributes.JOINTS_0 = addAccessor(joints, UBYTE, "VEC4", n);
    attributes.WEIGHTS_0 = addAccessor(weights, UBYTE, "VEC4", n, { normalized: true });
    const small = n < 65536, indices = addAccessor((small ? Uint16Array : Uint32Array).from(triangles.flat()), small ? USHORT : UINT, "SCALAR", triangles.length * 3, {}, 34963);
    // Face shapes: how far each point moves, and how its normal changes.
    const targets = morphs.map(({ places }) => {
      const changed = mesh.normals(places), moved = points.map((p, i) => p.normal ?? changed[i]);
      const by = places.map((p, i) => swap([p[0] - points[i].at[0], p[1] - points[i].at[1], p[2] - points[i].at[2]]));
      const bend = moved.map((m, i) => swap([m[0] - normals[i][0], m[1] - normals[i][1], m[2] - normals[i][2]]));
      return { POSITION: addChanges(by, 5e-5, range(by)), NORMAL: addChanges(bend, 0.02) };
    });
    return {
      name: mesh.name,
      primitives: [{ attributes, indices, material: 0, ...(targets.length && { targets }) }],
      extras: { ...(targets.length && { targetNames: morphs.map((m) => m.name) }), ...(picture && { picture }), ...(bump && { bump }), ...(attack && { attack }), ...(sheet && { sheet }) },
    };
  });
  const roots = bones.flatMap((bone, i) => (bone.parent === null ? [i] : []));
  gltfMeshes.forEach((mesh, i) => { nodes.push({ name: mesh.name, mesh: i, skin: 0 }); roots.push(nodes.length - 1); });

  const json = {
    asset: { version: "2.0", generator: "Laraai League character tool", extras: notes },
    extensionsUsed: ["KHR_mesh_quantization"], extensionsRequired: ["KHR_mesh_quantization"],
    scene: 0, scenes: [{ nodes: roots }], nodes, meshes: gltfMeshes, skins: [skin],
    materials: [{ name: "fighter", doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.8 } }],
    accessors, bufferViews: views, buffers: [{ byteLength: 0 }],
    ...(gltfImages.length && { images: gltfImages }),
  };
  while (size % 4) { parts.push(Buffer.alloc(1)); size++; }
  json.buffers[0].byteLength = size;
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const header = Buffer.alloc(20), second = Buffer.alloc(8);
  header.write("glTF", 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + text.length + size, 8); header.writeUInt32LE(text.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
  second.writeUInt32LE(size, 0); second.writeUInt32LE(0x004e4942, 4);
  fs.writeFileSync(file, Buffer.concat([header, text, second, ...parts]));
  return 28 + text.length + size;
}
