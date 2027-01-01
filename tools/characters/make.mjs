// Puts one fighter together: body, face, skin, clothes, bones. The recipes are in fighters/.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Garment } from "./cloth.mjs";
import { addBrows, addEyes, addLashes, addMouth, Face } from "./face.mjs";
import { writeGlb } from "./glb.mjs";
import { addHead, cutHead } from "./head.mjs";
import { loadHuman, shapeBody, shapeDetails } from "./human.mjs";
import { addLimb, bendHand, FIST, OPEN } from "./limbs.mjs";
import { apply, applyWay, blend, invert, linear, step, sub, unit } from "./math.mjs";
import { Mesh } from "./mesh.mjs";
import { halve, readPng, toWebp } from "./picture.mjs";
import { bakeShade } from "./shade.mjs";
import { thinParts } from "./simplify.mjs";
import { cropToSheet, inside, makeSheet, pointsOnSheet, SHEET, AREAS, toSheet } from "./skinPicture.mjs";
import { makeSkeleton, placesOf } from "./skeleton.mjs";
import { hideSkin, Mannequin } from "./tailor.mjs";

export const CLOTH_TILE = 0.85; // metres of cloth in one copy of the weave; the same as in the game

// source: the folder with the free MakeHuman files. quick: leaves out the pictures.
export async function makeFighter(recipe, { source, out, quick = false, log = console.log }) {
  const start = Date.now(), lap = (what) => log(`${((Date.now() - start) / 1000).toFixed(1)}s ${what}`);
  const { config, body: build, expressions } = recipe, height = config.stats.height, { proportions } = config.look, size = proportions.head * height;
  const human = loadHuman(source);
  shapeBody(human, build); shapeDetails(human, recipe.details);

  const bones = makeSkeleton({ height, proportions });
  const doll = new Mannequin(human, { bones: [...bones], look: config.look, girth: recipe.girth, sewing: recipe.sewing }), { places } = doll;
  lap("body");

  // 1. Skin: everything that uses the painted picture.
  const skin = new Mesh("skin"), at = places.head;
  const chest = { deep: recipe.chest, place: (i) => sub(doll.body.points[i], at) };
  const head = cutHead(human, { size, looks: { caucasian: 0.7, asian: 0.3 }, expressions, covered: recipe.covered, chest });
  const { places: moves } = addHead(skin, head, { at, size, uvOf: (u, v) => {
    for (const area of ["head", "chest"]) if (inside(area, u, v)) return { uv: cropToSheet(area, u, v) };
    return { uv: toSheet("gum", 0.5, 0.5), surface: [0.4, 0, 0] };
  } });
  const face = new Face(head, at, size);
  bones.push(...addEyes(skin, face, toSheet, moves));
  addMouth(skin, face, toSheet, moves);
  const firstLimb = skin.part + 1;
  // Hands are fists; blending to "leftOpen" or "rightOpen" opens them.
  const open = { leftOpen: [], rightOpen: [] }, limbs = recipe.limbs({ places, height }), wrist = places.leftWrist;
  // Inside the sleeve the arm gets thinner, so it never comes through the cloth.
  const slim = (place) => (v) => { const p = place(v), k = 1 - 0.25 * step(wrist[1] + limbs.sleeve, wrist[1] + limbs.sleeve + 0.02, p[1]); return [wrist[0] + (p[0] - wrist[0]) * k, p[1], wrist[2] + (p[2] - wrist[2]) * k]; };
  addLimb(skin, human, doll.body, { ...limbs.hand, place: slim(bendHand(human, doll.body, recipe.fist ?? FIST)), shapes: { Open: slim(bendHand(human, doll.body, OPEN)) }, places: open });
  for (const { lift = 0, inside: k = 1, ...limb } of limbs.others ?? []) addLimb(skin, human, doll.body, { place: (v) => { const [x, y, z] = doll.body.points[v]; return [x * k, y + lift, z * k]; }, ...limb });
  thinParts(skin, Object.fromEntries(Array.from({ length: skin.part - firstLimb + 1 }, (_, i) => [firstLimb + i, 0.55])), [...moves, ...Object.values(open)]);
  const hair = { uv: toSheet("white", 0.5, 0.5) };
  addLashes(skin, face, { color: linear("#120c0a"), places: moves, ...recipe.lashes, ...hair });
  addBrows(skin, face, { places: moves, ...recipe.brows, ...hair });

  // 2. Clothes. Sewing takes a while, so finished pieces are kept until their recipe changes.
  const cloth = new Mesh("cloth"), store = path.join(os.tmpdir(), "fighter-clothes");
  fs.mkdirSync(store, { recursive: true });
  const sewn = (name, options, sew, over) => {
    const key = crypto.createHash("sha1").update(JSON.stringify([build, recipe.details, recipe.girth, recipe.sewing, config.look.stance, proportions, name, options, String(sew), over ? [over.count, over.at[100], over.at[200]] : 0])).digest("hex").slice(0, 16), file = path.join(store, `${key}.json`);
    if (fs.existsSync(file)) { const saved = JSON.parse(fs.readFileSync(file)); const g = new Garment(Float64Array.from(saved.at), saved.triangles); g.zones = saved.zones; g.bones = saved.bones; return g; }
    const g = sew(doll, options, over);
    fs.writeFileSync(file, JSON.stringify({ at: Array.from(g.at, (x) => +x.toFixed(5)), triangles: g.triangles, zones: g.zones, bones: g.bones.map((b) => b.map(([n, w]) => [n, +w.toFixed(4)])) }));
    return g;
  };
  const extra = recipe.dress({ doll, places, height, size, at, face, head, skin, moves, cloth, sewn, bones, hair, strands: (u, v) => toSheet("hair", u, v), tile: CLOTH_TILE, lap }) ?? {};
  if (extra.shirt) hideSkin(skin, extra.shirt, doll, [...moves, ...Object.values(open)]);
  lap("clothes");

  // 3. Soft shadows, worked out in the guard, where arms and legs are as in the game.
  const meshes = [skin, cloth, ...(extra.props ?? [])], straight = meshes.map((m) => m.points.map((p) => p.at));
  const moved = [skin, cloth].map((m) => m.points.map((p) => blend(p.bones.map(([b, w]) => [doll.pose[b] ?? doll.pose[ownerOf(b, bones, doll.pose)], w]))));
  [skin, cloth].forEach((m, k) => m.points.forEach((p, i) => { p.at = apply(moved[k][i], p.at); }));
  // Clothes get their normals from this pose too: standing straight, the inside of an elbow
  // is crumpled, and its normals would point anywhere.
  [skin, cloth].forEach((m, k) => m.normals().forEach((n, i) => { if (m === cloth || m.points[i].sewn) m.points[i].normal = unit(applyWay(invert(moved[k][i]), n)); }));
  bakeShade([skin], [skin, cloth], { reach: 0.055, rays: 26, strength: 0.72, only: (p) => p.surface[0] > 0.1 });
  bakeShade([cloth], [skin, cloth], { reach: 0.08, rays: 26, strength: 0.8 });
  meshes.forEach((m, k) => m.points.forEach((p, i) => { p.at = straight[k][i]; }));
  lap("shade");

  // 4. The picture.
  const images = {};
  if (!quick) {
    const map = pointsOnSheet(skin, (p) => p.uv[0] * SHEET.width < AREAS.head[2] + 1 && p.uv[1] * SHEET.height < AREAS.head[3] + 1);
    const pictures = path.join(source, "zip/skins"), sheet = makeSheet({ ...recipe.skin, base: readPng(path.join(pictures, recipe.skin.base)), mix: recipe.skin.mix && readPng(path.join(pictures, recipe.skin.mix)), map, origin: at, size });
    const [colors, bumps] = await toWebp([{ picture: sheet.colors, quality: 0.86 }, { picture: halve(sheet.bumps), quality: 0.8 }]);
    Object.assign(images, { skin: colors, skinBumps: bumps });
    lap(`picture ${colors.length >> 10} + ${bumps.length >> 10} kB`);
  }
  const morphs = [...head.shapes.map((s, i) => [s.name, moves[i]]), ...Object.entries(open)].map(([name, list]) => ({ name, places: skin.points.map((p, k) => list[k] ?? p.at) }));
  const bytes = writeGlb(out, {
    bones, images, notes: { swings: extra.swings ?? [], license: "Made for this game. Head, hands and feet: MakeHuman base mesh and skins, CC0." },
    meshes: [{ mesh: skin, morphs, ...(!quick && { picture: "skin", bump: "skinBumps" }) }, { mesh: cloth }, ...(extra.props ?? []).map((mesh) => ({ mesh, attack: mesh.attack, sheet: mesh.sheet }))],
  });
  if (process.env.PARTS) for (const mesh of meshes) { const count = new Map(); for (const [a] of mesh.triangles) { const p = mesh.points[a], y = p.at[1] / height, key = `${p.part}`; const c = count.get(key) ?? { n: 0, y }; c.n++; count.set(key, c); } console.log(mesh.name, [...count].filter(([, c]) => c.n > 250).map(([k, c]) => `${k}@${c.y.toFixed(2)}:${c.n}`).join(" "), "small parts", [...count].filter(([, c]) => c.n <= 250).reduce((s, [, c]) => s + c.n, 0)); }
  lap(`${path.basename(out)} ${bytes >> 10} kB, triangles: ${meshes.map((m) => `${m.name} ${m.triangles.length}`).join(", ")}`);
  return { doll, bones, skin, cloth, props: extra.props ?? [] };
}

// Loose ends don't move in the sewing pose; they follow the bone they hang on.
function ownerOf(name, bones, pose) { let b = bones.find((x) => x.name === name); while (b && !pose[b.name]) b = bones.find((x) => x.name === b.parent); return b?.name ?? "hips"; }
