// Reads a 3D model in the GLB format (glTF 2.0), which Blender and most other tools can
// save. It knows what the fighters need: bones, skinned meshes, face shapes and pictures
// inside the file. Compressed files (Draco, KTX2) are not supported.

export interface GlbBone {
  name: string;
  parent: string | null;
  at: [number, number, number]; // measured from its parent
}

export interface GlbMesh {
  name: string;
  attributes: Record<string, Float32Array>; // POSITION, NORMAL, TEXCOORD_0, ...
  sizes: Record<string, number>; // numbers per point of each attribute
  indices: Uint32Array;
  shapes: { name: string; positions: Float32Array; normals: Float32Array | null }[];
  extras: Record<string, unknown>;
}

export interface GlbModel {
  bones: GlbBone[];
  meshes: GlbMesh[];
  images: Record<string, Blob>;
  notes: Record<string, unknown>; // extra facts that the file's maker wrote down
}

interface Accessor {
  bufferView?: number; // left out: all zero, except for what `sparse` lists
  sparse?: { count: number; indices: { bufferView: number; byteOffset?: number; componentType: number }; values: { bufferView: number; byteOffset?: number } };
  byteOffset?: number;
  componentType: number;
  count: number;
  type: string;
  normalized?: boolean;
}

// The parts of the file's table of contents that are used here.
interface Contents {
  asset: { extras?: Record<string, unknown> };
  nodes: { name?: string; children?: number[]; translation?: [number, number, number]; mesh?: number }[];
  meshes: {
    name?: string;
    primitives: { attributes: Record<string, number>; indices: number; targets?: Record<string, number>[] }[];
    extras?: Record<string, unknown> & { targetNames?: string[] };
  }[];
  skins: { joints: number[] }[];
  accessors: Accessor[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
  images?: { name?: string; mimeType: string; bufferView: number }[];
}

const NUMBER_TYPES: Record<number, { bytes: number; most: number; read: (view: DataView, at: number) => number }> = {
  5120: { bytes: 1, most: 127, read: (view, at) => view.getInt8(at) },
  5121: { bytes: 1, most: 255, read: (view, at) => view.getUint8(at) },
  5122: { bytes: 2, most: 32767, read: (view, at) => view.getInt16(at, true) },
  5123: { bytes: 2, most: 65535, read: (view, at) => view.getUint16(at, true) },
  5125: { bytes: 4, most: 4294967295, read: (view, at) => view.getUint32(at, true) },
  5126: { bytes: 4, most: 1, read: (view, at) => view.getFloat32(at, true) },
};
const SIZES: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const DIRECTIONS = ["POSITION", "NORMAL"]; // these change with the axes

export async function readGlb(url: string): Promise<GlbModel> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
  return parseGlb(await response.arrayBuffer());
}

export function parseGlb(file: ArrayBuffer): GlbModel {
  const header = new DataView(file);
  if (header.getUint32(0, true) !== 0x46546c67) throw new Error("This is not a GLB file");
  const textLength = header.getUint32(12, true);
  const contents: Contents = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, textLength)));
  const start = 28 + textLength; // the numbers and pictures come after the text

  const readList = ({ bufferView, byteOffset = 0, componentType, count, type, normalized }: Omit<Accessor, "bufferView" | "sparse"> & { bufferView: number }) => {
    const { byteOffset: viewOffset = 0, byteStride } = contents.bufferViews[bufferView];
    const size = SIZES[type];
    const { bytes, most, read: readNumber } = NUMBER_TYPES[componentType];
    const stride = byteStride ?? size * bytes;
    const from = start + viewOffset + byteOffset;
    if (componentType === 5126 && stride === size * 4) return new Float32Array(file.slice(from, from + count * stride));
    const values = new Float32Array(count * size);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < size; k++) values[i * size + k] = readNumber(header, from + i * stride + k * bytes) / (normalized ? most : 1);
    }
    return values;
  };
  const read = (index: number) => {
    const { bufferView, sparse, ...list } = contents.accessors[index];
    const size = SIZES[list.type];
    const values = bufferView === undefined ? new Float32Array(list.count * size) : readList({ ...list, bufferView });
    if (sparse) {
      const places = readList({ ...sparse.indices, count: sparse.count, type: "SCALAR" });
      const changed = readList({ ...list, ...sparse.values, count: sparse.count });
      places.forEach((place, i) => values.set(changed.subarray(i * size, (i + 1) * size), place * size));
    }
    return { size, values };
  };
  const readDirections = (index: number) => swapAxes(read(index).values);

  const names = contents.nodes.map((node, i) => node.name ?? `bone${i}`);
  const parents = new Map<number, number>();
  contents.nodes.forEach((node, i) => node.children?.forEach((child) => parents.set(child, i)));
  const bones = contents.skins[0].joints.map((node): GlbBone => {
    const [x, y, z] = contents.nodes[node].translation ?? [0, 0, 0];
    const parent = parents.get(node);
    return { name: names[node], parent: parent === undefined ? null : names[parent], at: [z, y, x] };
  });

  const meshes = contents.meshes.flatMap(({ name = "mesh", primitives, extras = {} }) =>
    primitives.map(({ attributes, indices, targets = [] }): GlbMesh => {
      const result: GlbMesh = { name, attributes: {}, sizes: {}, indices: Uint32Array.from(read(indices).values), shapes: [], extras };
      for (const [key, index] of Object.entries(attributes)) {
        const { size, values } = read(index);
        result.sizes[key] = size;
        result.attributes[key] = DIRECTIONS.includes(key) ? swapAxes(values) : values;
      }
      result.shapes = targets.map((target, i) => ({
        name: extras.targetNames?.[i] ?? `shape${i}`,
        positions: readDirections(target.POSITION),
        normals: target.NORMAL === undefined ? null : readDirections(target.NORMAL),
      }));
      return result;
    }),
  );

  const images: Record<string, Blob> = {};
  contents.images?.forEach(({ name, mimeType, bufferView }, i) => {
    const { byteOffset = 0, byteLength } = contents.bufferViews[bufferView];
    images[name ?? `image${i}`] = new Blob([new Uint8Array(file, start + byteOffset, byteLength)], { type: mimeType });
  });
  return { bones, meshes, images, notes: contents.asset.extras ?? {} };
}

// A glTF model looks along +Z with its left side at +X. Ours look along +X with the left
// side at +Z, so the two change places. That also turns right-handed axes into left-handed.
function swapAxes(values: Float32Array): Float32Array {
  for (let i = 0; i < values.length; i += 3) {
    const x = values[i];
    values[i] = values[i + 2];
    values[i + 2] = x;
  }
  return values;
}
