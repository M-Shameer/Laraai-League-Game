// Head and neck of a fighter, cut from the free human body and placed on our skeleton.
import { joint, shape, shapeDetails, toMetres } from "./human.mjs";
import { SURFACES } from "./mesh.mjs";
import { clamp, mixp, step } from "./math.mjs";

// The part of the skin picture that shows the head: [left, top, width, height] in 0..1.
export const SKIN_CROP = [0.64, 0.17, 0.36, 0.69];

// human: already shaped. size: metres from the neck pivot to the crown.
// expressions: { blink: { "eye-left-closure": 1, ... } }
// covered(p): parts of the skull that are never seen, under a turban for example. p in heads.
// chest: { deep, place }: the skin in the neck opening, so many metres down. place(i): where point
// i lies on the body that wears the clothes, seen from the neck. Head and body come from the same
// free body, so the neck can turn from one into the other without a seam.
export function cutHead(human, { size, looks, expressions = {}, covered = null, chest }) {
  const rest = toMetres(human);
  const neck = joint(human, rest, "joint-neck");
  const isBody = human.faces.filter((f) => f.group === "body");
  const y = (i) => rest[i * 3 + 1], z = (i) => rest[i * 3 + 2];
  const cut = neck[1] - 0.062;
  const isChest = (i) => { const p = chest.place(i); return p[0] > -0.03 && p[1] > -chest.deep && p[1] < 0.02 && Math.abs(p[2]) < 0.12; };
  const faces = isBody.filter((f) => f.v.every((i) => (y(i) > cut && Math.abs(z(i)) < 0.115) || isChest(i)));
  let crown = -Infinity;
  for (const f of faces) for (const i of f.v) crown = Math.max(crown, y(i));
  const k = size / (crown - neck[1]);
  // The skull sits a little in front of the spine; the pivot of the neck is below its middle.
  // Below the pivot the neck becomes the body, a little thinner, so it stays inside the clothes.
  const toHead = (points, i) => {
    const p = [(points[i * 3] - neck[0]) * k, (points[i * 3 + 1] - neck[1]) * k, points[i * 3 + 2] * k], own = step(-0.055, 0.012, p[1]);
    if (own === 1) return p;
    const [bx, by, bz] = chest.place(i), thin = 0.96;
    return mixp([bx * thin, by, bz * thin], p, own);
  };

  const seen = covered ? faces.filter((f) => !f.v.every((i) => covered(toHead(rest, i).map((x) => x / size)))) : faces;

  const shapes = Object.entries(expressions).map(([name, units]) => {
    const moved = { ...human, v: human.v.slice() };
    for (const [unit, amount] of Object.entries(units)) {
      if (unit.includes("/")) shapeDetails(moved, { [unit]: amount });
      else for (const [look, part] of Object.entries(looks)) shape(moved, `expression/units/${look}/${unit}`, amount * part);
    }
    return { name, points: toMetres(moved) };
  });
  return { human, rest, faces: seen, k, neck, toHead, shapes, crown };
}

// How much a point (in head space) turns with the head; the rest stays with the chest.
export const headPart = (at, size) => step(-size * 0.12, size * 0.32, at[1] + Math.max(0, -at[0]) * 0.25);

// Adds the head to a mesh. Returns the places of all points for each expression.
export function addHead(mesh, head, { at, size, uvOf }) {
  const { human, faces, rest, toHead, shapes } = head;
  const ids = new Map(), first = mesh.points.length;
  const places = shapes.map(() => []);
  const idOf = (v, t) => {
    const key = v * 65536 + t;
    if (ids.has(key)) return ids.get(key);
    const p = toHead(rest, v), w = headPart(p, size);
    const { uv, color = [1, 1, 1], surface = SURFACES.skin } = uvOf(human.vt[t * 2], 1 - human.vt[t * 2 + 1], p);
    const id = mesh.point(p.map((x, i) => x + at[i]), { uv, color, surface, bones: [["head", w], ["torso", 1 - w]] });
    shapes.forEach((s, i) => { places[i][id] = toHead(s.points, v).map((x, j) => x + at[j]); });
    ids.set(key, id);
    return id;
  };
  for (const f of faces) {
    const c = f.v.map((v, i) => idOf(v, f.t[i]));
    mesh.quad(c[0], c[1], c[2], c[3]);
  }
  return { first, places };
}
export const inCrop = (u, v) => [clamp((u - SKIN_CROP[0]) / SKIN_CROP[2]), clamp((v - SKIN_CROP[1]) / SKIN_CROP[3])];
