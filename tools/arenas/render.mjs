// Calculates all pictures of one arena. The place itself is described in places/.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Worker } from "node:worker_threads";
import { cutUp, develop, encode } from "./layers.mjs";
import { clamp, mix } from "./noise.mjs";
import { readHdr, Sky } from "./sky.mjs";
import { compile } from "./tree.mjs";

const CHANNELS = 16, SIDES = 1.15; // how far the pictures reach to each side, unless the layer says so

// folder: where the .hdr skies are. quick: small and grainy, to try things out.
export async function renderPlace(name, { folder, quick = false, threads = 3, only = null, log = console.log }) {
  const start = Date.now(), lap = (what) => log(`${((Date.now() - start) / 1000).toFixed(1)}s ${what}`);
  const file = pathToFileURL(path.join(import.meta.dirname, "places", `${name}.mjs`)).href, place = { ...await import(file) }, { light, camera } = place;
  const { data, layers: names, triangles } = compile(sortIntoBands(place), place.paints); lap(`${triangles} triangles`);
  const hdr = readHdr(path.join(folder, light.hdr)), shared = new Float32Array(new SharedArrayBuffer(hdr.data.byteLength)); shared.set(hdr.data);
  const picture = { ...hdr, data: shared }, sky = new Sky(picture, light.sky), size = quick ? 0.36 : 1;
  const workers = Array.from({ length: threads }, () => new Worker(new URL("./worker.mjs", import.meta.url), { workerData: { place: file, data, sky: picture } }));
  // Lets all helpers work on the same job until every row is done.
  const share = (job) => { const next = new Int32Array(new SharedArrayBuffer(4)); return Promise.all(workers.map((w) => new Promise((done, failed) => { w.once("message", done); w.once("error", failed); w.postMessage({ ...job, next }); }))).then(() => workers.forEach((w) => w.removeAllListeners("error"))); };

  const trace = async (layer, area, density, samples) => {
    const width = Math.ceil((area.right - area.left) * density), height = Math.ceil((area.top - area.bottom) * density * (area.tall ?? 1)), sums = new Float32Array(new SharedArrayBuffer(width * height * CHANNELS * 4));
    await share({ kind: "trace", sums, width, height, left: area.left, top: area.top, density, tall: area.tall ?? 1, samples, layer: names.indexOf(layer.name), ground: layer.ground ?? null, back: layer.back ?? 0 });
    return { width, height, sums };
  };

  const done = [], samples = (layer) => (quick ? 6 : (layer.samples ?? 14));
  const picture_ = async (layer, area, density, tracedAs, more) => { const traced = await trace({ ...layer, name: tracedAs }, area, density, samples(layer)); done.push({ layer, area, density, ...more, ...await finish(traced, { layer, area, density, place, sky, share, quick, samples: samples(layer) }) }); };
  try {
    for (const layer of place.layers) {
      if (only && !only.includes(layer.name)) continue;
      const density = (layer.density ?? 1100) * size;
      if (layer.sky) done.push(paintSky(layer, density, sky));
      else if (layer.ground !== undefined) {
        const area = { left: -1.05, right: 1.05, top: 1 / (layer.near + layer.back), bottom: 1 / (layer.far + layer.back) }; area.tall = (layer.rows ?? 1000) / density * size / (area.top - area.bottom);
        await picture_(layer, area, density, layer.name);
      } else for (const band of names.filter((n) => n.split("/")[0] === layer.name)) for (const area of await findIslands(layer, band, density)) await picture_(layer, area, density, band, layer.boxes ? { boxes: layer.boxes } : { at: place.bands[band] });
      lap(`${layer.name}: ${done.filter((d) => d.layer === layer).map((d) => `${d.width}x${d.height}`).slice(0, 6).join(" ")}`);
    }
  } finally { for (const w of workers) w.terminate(); }

  // First a tiny picture, to see where there is anything at all. Gives a tight frame for each group of things.
  async function findIslands(layer, band, density) {
    const side = layer.side ?? SIDES, whole = { left: -side, right: side, top: layer.up ?? 0.62, bottom: layer.down ?? -0.32 }, k = 8 / density, { width, height, sums } = await trace({ ...layer, name: band }, whole, density / 8, 3), seen = new Uint8Array(width * height), found = [];
    const has = (x, y) => x >= 0 && y >= 0 && x < width && y < height && !seen[y * width + x] && sums[(y * width + x) * CHANNELS + 13] > 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (!has(x, y)) continue; const box = [x, y, x + 1, y + 1], todo = [[x, y]]; seen[y * width + x] = 1;
      while (todo.length) { const [i, j] = todo.pop(); box[0] = Math.min(box[0], i); box[1] = Math.min(box[1], j); box[2] = Math.max(box[2], i + 1); box[3] = Math.max(box[3], j + 1); for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (has(i + a, j + b)) { seen[(j + b) * width + i + a] = 1; todo.push([i + a, j + b]); } }
      found.push([box[0] - 1.5, box[1] - 1.5, box[2] + 1.5, box[3] + 1.5]);
    }
    for (let again = true; again;) { again = false; for (let i = 0; i < found.length; i++) for (let j = i + 1; j < found.length; j++) { const [p, q] = [found[i], found[j]]; if (layer.boxes || (p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3])) { found[i] = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])]; found.splice(j--, 1); again = true; } } }
    return found.map(([x0, y0, x1, y1]) => ({ left: whole.left + x0 * k, right: whole.left + x1 * k, top: whole.top - y0 * k, bottom: Math.max(whole.bottom, whole.top - y1 * k) }));
  }
  return { place, pictures: done, light, camera, lap };
}

// Things of one layer that are nearly equally far away share a card.
function sortIntoBands(place) {
  const things = place.build(), out = []; place.bands = {};
  for (const layer of place.layers) {
    const own = things.filter((t) => t.layer === layer.name); if (layer.sky || layer.ground !== undefined || layer.boxes) { out.push(...own); continue; }
    const far = (t) => (t.card ?? t.at?.[2] ?? 0) + place.camera.distance; own.sort((a, b) => far(b) - far(a)); let start = 0, name = "", sum = 0, n = 0;
    own.forEach((t, i) => { if (!i || far(t) < start * (1 - (layer.band ?? 0.05))) { start = far(t); name = `${layer.name}/${i}`; sum = n = 0; } sum += far(t); n++; place.bands[name] = sum / n - place.camera.distance; out.push({ ...t, layer: name }); });
  }
  return [...out, ...things.filter((t) => !place.layers.some((l) => l.name === t.layer))]; // the rest only throws shadows
}

function paintSky(layer, density, sky) {
  const area = { left: -SIDES, right: SIDES, top: layer.up, bottom: layer.down }, width = Math.ceil((area.right - area.left) * density), height = Math.ceil((area.top - area.bottom) * density), color = new Float32Array(width * height * 3), out = [0, 0, 0];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const a = area.left + (x + 0.5) / density, b = Math.max(0.004, area.top - (y + 0.5) / density), l = Math.hypot(a, b, 1);
    sky.look(a / l, b / l, 1 / l, out); layer.change?.(out, a, b); color.set(out, (y * width + x) * 3);
  }
  return { layer, at: layer.at, area, density, width, height, color, cover: new Float32Array(width * height).fill(1), solid: true };
}

// From sums of light to a picture: takes the grain out, then adds the haze of the air.
async function finish({ width, height, sums }, { layer, area, density, place, sky, share, quick, samples }) {
  const n = width * height, { camera, light } = place, isGround = layer.ground !== undefined;
  const make = (k) => new Float32Array(new SharedArrayBuffer(n * k * 4)), guide = make(7); let soft = make(3), other = make(3);
  const way = (x, y) => {
    const a = area.left + (x + 0.5) / density, b = area.top - (y + 0.5) / (density * (area.tall ?? 1));
    if (!isGround) return [a, b, 1];
    return [a / b, layer.ground - camera.height, 1 / b - layer.back + camera.distance];
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, o = i * CHANNELS, g = i * 7, hits = sums[o + 13]; if (!hits) continue;
    const l = Math.hypot(sums[o + 9], sums[o + 10], sums[o + 11]) || 1, far = sums[o + 12] / hits, d = way(x, y), k = far / Math.hypot(...d);
    for (let c = 0; c < 3; c++) { guide[g + c] = sums[o + 9 + c] / l; guide[g + 3 + c] = d[c] * k; soft[i * 3 + c] = sums[o + 6 + c] / Math.max(1e-4, sums[o + c]); }
    guide[g + 6] = far;
  }
  for (const gap of quick ? [1, 2, 4] : [1, 2, 4, 8]) { await share({ kind: "denoise", from: soft, to: other, guide, width, height, gap }); [soft, other] = [other, soft]; }

  const color = new Float32Array(n * 3), cover = new Float32Array(n), mirror = new Float32Array(n), air = [0, 0, 0], { haze } = light;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, o = i * CHANNELS, hits = sums[o + 13]; if (!hits) continue;
    const far = sums[o + 12] / hits, d = way(x, y), l = Math.hypot(...d), rise = (d[1] / l) * far;
    // Thicker near the ground: the average between the camera and the place.
    const thick = haze.density * (Math.abs(rise) < 0.1 ? 1 : (haze.height * (1 - Math.exp(-rise / haze.height))) / rise), fog = haze.most * (1 - Math.exp(-far * thick));
    sky.light(d[0] / l, 0.045, d[2] / l, air);
    for (let c = 0; c < 3; c++) color[i * 3 + c] = mix((sums[o + 3 + c] + sums[o + c] * soft[i * 3 + c]) / hits, air[c] * haze.tint[c], fog);
    cover[i] = hits / samples; mirror[i] = sums[o + 14] / hits;
  }
  layer.after?.({ color, cover, mirror, width, height, way });
  return { width, height, color, cover, mirror, solid: isGround };
}

// The whole view as the game will show it, for a quick look. zoom: 1 = the view of a fight.
export function preview({ place, pictures, camera }, { width = 1366, height = 768, exposure = 1, x: moved = 0 } = {}) {
  const out = new Uint8Array(width * height * 3), half = Math.tan(0.375), tilt = (camera.height - camera.lookAt) / camera.distance, list = pictures, c = [0, 0, 0];
  const read = (p, a, b, tall = 1) => { // mixes a picture over c
    const fx = (a - p.area.left) * p.density - 0.5, fy = (p.area.top - b) * p.density * tall - 0.5; if (fx < 0 || fy < 0 || fx >= p.width - 1 || fy >= p.height - 1) return 0;
    const xi = fx | 0, yi = fy | 0, u = fx - xi, v = fy - yi, i = yi * p.width + xi, j = i + p.width, weights = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v], ids = [i, i + 1, j, j + 1]; let alpha = 0; const sum = [0, 0, 0];
    ids.forEach((id, k) => { const w = weights[k] * p.cover[id]; alpha += w; for (let m = 0; m < 3; m++) sum[m] += p.color[id * 3 + m] * w; }); for (let m = 0; m < 3; m++) c[m] = c[m] * (1 - alpha) + sum[m]; return alpha;
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const a = ((x + 0.5) / width - 0.5) * 2 * half * (width / height), b = (0.5 - (y + 0.5) / height) * 2 * half - tilt; c.fill(0);
    for (const p of list) {
      if (p.layer.ground !== undefined) { if (b < 0) { const t = (p.layer.ground - camera.height) / b, deep = t - camera.distance + p.layer.back; read(p, (a * t + moved) / deep, 1 / deep, p.area.tall); } continue; }
      const deep = (p.at ?? p.layer.at ?? 60) + camera.distance; read(p, a + moved / deep, b);
    }
    const shown = develop(c, exposure); for (let k = 0; k < 3; k++) out[(y * width + x) * 3 + k] = Math.round(shown[k] * 255);
  }
  return { width, height, bytes: out };
}

export { clamp, cutUp, encode, fs };
