import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { GROUND } from "./layout";

// The surroundings of a landmark arena. tools/arenas/ has calculated them with real light
// and shadows and saved them as pictures. Here every tree, lamp and building is put up at its
// real distance, so near and far things move against each other when the camera moves. That
// looks like a detailed 3D place, but costs only a few draw calls.

// Written by the tool, one file per arena.
export interface BackdropData {
  camera: { height: number; distance: number }; // where the pictures were taken from
  sheets: Sheet[]; // the sky, the ground and what the ground reflects
  things: { range: number; size: Size; piece: number; cards: Card[] }; // everything that stands
}

type Size = [width: number, height: number]; // pixels
type Piece = [x: number, y: number, wide: number, high: number]; // counted in pieces
type Box = [x: number, z: number, wide: number, deep: number, high: number]; // metres
type Area = { left: number; right: number; top: number; bottom: number }; // seen one metre in front of the camera

interface Sheet {
  name: string; // also the name of its files
  range: number; // how bright white is
  size: Size;
  area: Area;
  at?: number; // upright: metres behind the fighters
  ground?: number; // the ground: its height...
  back?: number; // ...and how far behind the camera's middle point it was seen from
  mirrored?: boolean; // the view upside down, seen in polished ground
  piece: number; // pixels
  full: Piece[]; // nothing shines through
  partly: Piece[];
}

interface Card {
  area: Area;
  place: [x: number, y: number, width: number, height: number]; // where it is on the sheet, in pixels
  at?: number;
  full?: Piece[];
  partly?: Piece[];
  boxes?: Box[]; // long walls and hedges: the picture is thrown onto these boxes
}

type Corner = [x: number, y: number, z: number, u: number, v: number];
type Quad = { corners: Corner[]; far: number };

const FIRST_DRAWN = -1000; // see-through parts are drawn before sparks and dust

// files: the addresses of the pictures, by file name.
export function makeBackdrop(scene: Scene, data: BackdropData, files: Record<string, string>): Mesh[] {
  const load = (file: string) => {
    const address = Object.entries(files).find(([name]) => name.endsWith(`/${file}.webp`))?.[1];
    if (!address) throw new Error(`The picture ${file}.webp is missing`);
    return loadPicture(address, scene);
  };
  const meshes: Mesh[] = [];
  const add = (name: string, range: number, full: Quad[], partly: Quad[]) => {
    const picture = load(name);
    if (full.length > 0) meshes.push(makeMesh(name, full, makeMaterial(name, range, picture, scene), scene));
    if (partly.length === 0) return;
    const material = makeMaterial(name, range, picture, scene);
    material.opacityTexture = load(`${name}_mask`);
    material.opacityTexture.getAlphaFromRGB = true;
    material.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
    const mesh = makeMesh(`${name}Edges`, partly, material, scene);
    mesh.alphaIndex = FIRST_DRAWN + meshes.length;
    meshes.push(mesh);
  };

  for (const sheet of data.sheets) {
    const place = sheet.ground === undefined || sheet.mirrored ? standing(sheet, data) : lying(sheet);
    const cut = (pieces: Piece[]) => pieces.flatMap((piece) => cutSheet(sheet, piece, place));
    add(sheet.name, sheet.range, cut(sheet.full), cut(sheet.partly));
  }
  const { range, size, piece, cards } = data.things;
  const all = cards.flatMap((card) => (card.boxes ? card.boxes.flatMap((box) => wrapBox(card, box, size, data)) : cutCard(card, card.partly!, size, piece, data)));
  all.sort((a, b) => b.far - a.far); // from far to near, so that near edges mix with what is behind them
  add("things", range, cards.flatMap((card) => cutCard(card, card.full ?? [], size, piece, data)), all);
  return meshes;
}

type Place = (a: number, b: number) => [x: number, y: number, z: number];

// Every point lies where the camera saw it, at the distance of the picture.
function standing({ at = 0, mirrored, ground = 0 }: Pick<Sheet, "at" | "mirrored" | "ground">, { camera }: BackdropData): Place {
  const far = at + camera.distance;
  return (a, b) => {
    const y = camera.height + b * far;
    return [a * far, mirrored ? 2 * ground - y : y, at];
  };
}

// The ground, seen from a point further back so that it reaches past the fighters.
function lying({ ground = 0, back = 0 }: Sheet): Place {
  return (a, b) => [a / b, ground, 1 / b - back];
}

function cutSheet({ size, area, piece, ground, mirrored }: Sheet, [x, y, wide, high]: Piece, place: Place): Quad[] {
  // The ground gets shorter towards the horizon, so it needs many small steps.
  const [rows, columns] = ground !== undefined && !mirrored ? [high, wide] : [1, 1];
  const corner = (column: number, row: number): Corner => {
    const u = Math.min(1, ((x + (wide * column) / columns) * piece) / size[0]);
    const v = Math.min(1, ((y + (high * row) / rows) * piece) / size[1]);
    return [...place(area.left + (area.right - area.left) * u, area.top + (area.bottom - area.top) * v), u, 1 - v];
  };
  return grid(rows, columns, corner);
}

function cutCard({ area, place: [left, top, width, height], at }: Card, pieces: Piece[], size: Size, piece: number, data: BackdropData): Quad[] {
  const place = standing({ at }, data);
  return pieces.flatMap(([x, y, wide, high]) =>
    grid(1, 1, (column, row) => {
      const across = Math.min(width, (x + wide * column) * piece);
      const down = Math.min(height, (y + high * row) * piece);
      const point = place(area.left + ((area.right - area.left) * across) / width, area.top + ((area.bottom - area.top) * down) / height);
      return [...point, (left + across) / size[0], 1 - (top + down) / size[1]];
    }),
  );
}

// The sides of a box that can be seen, in short pieces, each with the part of the picture
// that the camera saw there.
function wrapBox({ area, place: [left, top, width, height] }: Card, [x, z, wide, deep, high]: Box, size: Size, { camera }: BackdropData): Quad[] {
  const corner = (px: number, py: number, pz: number): Corner => {
    const far = pz + camera.distance;
    const across = (px / far - area.left) / (area.right - area.left);
    const down = (area.top - (py - camera.height) / far) / (area.top - area.bottom);
    return [px, py, pz, (left + clamp(across) * width) / size[0], 1 - (top + clamp(down) * height) / size[1]];
  };
  const [x0, x1, y0, y1, z0, z1] = [x - wide / 2, x + wide / 2, GROUND, GROUND + high, z - deep / 2, z + deep / 2];
  const steps = Math.max(1, Math.ceil(Math.log((z1 + camera.distance) / (z0 + camera.distance)) / 0.05)); // finer where it is near
  const along = (i: number) => (z0 + camera.distance) * ((z1 + camera.distance) / (z0 + camera.distance)) ** (i / steps) - camera.distance;
  const wideSteps = Math.ceil(wide / 1.2);
  const across = (i: number) => x0 + (wide * i) / wideSteps;
  return [
    ...grid(steps, 1, (column, row) => corner(x < 0 ? x1 : x0, column ? y1 : y0, along(row))),
    ...grid(steps, wideSteps, (column, row) => corner(across(column), y1, along(row))),
    ...grid(1, wideSteps, (column, row) => corner(across(column), row ? y0 : y1, z0)),
  ];
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

function grid(rows: number, columns: number, corner: (column: number, row: number) => Corner): Quad[] {
  const quads: Quad[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const corners = [corner(c, r), corner(c + 1, r), corner(c + 1, r + 1), corner(c, r + 1)];
      quads.push({ corners, far: (corners[0][2] + corners[2][2]) / 2 });
    }
  }
  return quads;
}

function makeMesh(name: string, quads: Quad[], material: PBRMaterial, scene: Scene): Mesh {
  const data = new VertexData();
  const corners = quads.flatMap((quad) => quad.corners);
  data.positions = corners.flatMap(([x, y, z]) => [x, y, z]);
  data.uvs = corners.flatMap(([, , , u, v]) => [u, v]);
  data.normals = corners.flatMap(() => [0, 0, -1]); // not used for light
  data.indices = quads.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
  return mesh;
}

// The light is already in the picture, so the game adds none.
function makeMaterial(name: string, range: number, picture: Texture, scene: Scene): PBRMaterial {
  const material = new PBRMaterial(name, scene);
  material.unlit = true;
  material.albedoTexture = picture;
  material.albedoColor = new Color3(range, range, range);
  material.backFaceCulling = false;
  material.fogEnabled = false; // haze is in the picture too
  return material;
}

function loadPicture(address: string, scene: Scene): Texture {
  const picture = new Texture(address, scene);
  picture.wrapU = picture.wrapV = Texture.CLAMP_ADDRESSMODE;
  picture.anisotropicFilteringLevel = 4;
  return picture;
}
