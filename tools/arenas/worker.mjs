// One of several helpers that calculate a picture together. Each takes the next free row.
import { parentPort, workerData } from "node:worker_threads";
import { denoiseRow } from "./denoise.mjs";
import { makeRandom } from "./noise.mjs";
import { Sky } from "./sky.mjs";
import { makeShader } from "./trace.mjs";

export const CHANNELS = 16; // numbers for each pixel, see below

const place = await import(workerData.place), { paints, light, camera } = place;
const sky = new Sky(workerData.sky, light.sky), shader = makeShader({ data: workerData.data, paints, sky, sun: light.sun, lamps: light.lamps });

parentPort.on("message", (job) => {
  if (job.kind === "trace") trace(job);
  else for (let y; (y = Atomics.add(job.next, 0, 1)) < job.height;) denoiseRow(job, y);
  parentPort.postMessage("done");
});

// Fills the rows of one layer. Sums for each pixel: colour of the surface (0-2), light from
// the sun (3-5), all other light (6-8), direction of the surface (9-11), distance (12),
// how many rays hit something (13), how much it reflects (14).
function trace({ next, sums, width, height, left, top, density, tall, samples, layer, ground, back }) {
  const { tracer, s, face, look, direct, radiance } = shader, sun = [0, 0, 0], lit = [0, 0, 0], bounce = [0, 0, 0], cx = 0, cy = camera.height, cz = -camera.distance;
  for (let y; (y = Atomics.add(next, 0, 1)) < height;) {
    const random = makeRandom(y * 7919 + layer * 104729 + 13);
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * CHANNELS, j0 = random(), j1 = random(), j2 = random(), j3 = random();
      for (let i = 0; i < samples; i++) {
        const a = left + (x + 0.5 + (((i * 0.7548776662 + j0) % 1) - 0.5) * 1.15) / density, b = top - (y + 0.5 + (((i * 0.569840291 + j1) % 1) - 0.5) * 1.15) / (density * tall);
        let dx = a, dy = b, dz = 1;
        if (ground !== null) { const deep = 1 / b; dx = a * deep; dy = ground - camera.height; dz = deep - back + camera.distance; } // a place on the ground, see layers.mjs
        const l = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz); dx *= l; dy *= l; dz *= l;
        if (!tracer.closest(cx, cy, cz, dx, dy, dz, layer)) { if (i === 3 && sums[o + 13] === 0) break; continue; } // empty places are left early
        look(cx, cy, cz, dx, dy, dz);
        const { r, g, b: blue, nx, ny, nz, far, x: px, y: py, z: pz, metal, mirror } = s, fx = face[0], fy = face[1], fz = face[2];
        sun[0] = sun[1] = sun[2] = lit[0] = lit[1] = lit[2] = 0; direct(random, sun, lit);
        const glow = [s.glow[0], s.glow[1], s.glow[2]], lift = 1e-3 + far * 2e-5;
        // One more ray, to see how much light comes from around.
        const u = (i * 0.7548776662 + j2) % 1, t = ((i * 0.569840291 + j3) % 1) * Math.PI * 2, q = Math.sqrt(u);
        let tx, ty, tz; if (Math.abs(ny) < 0.9) { const k = 1 / Math.hypot(nx, nz); tx = -nz * k; ty = 0; tz = nx * k; } else { const k = 1 / Math.hypot(ny, nz); tx = 0; ty = nz * k; tz = -ny * k; }
        const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, c = Math.cos(t) * q, d = Math.sin(t) * q, e = Math.sqrt(1 - u);
        let wx = tx * c + bx * d + nx * e, wy = ty * c + by * d + ny * e, wz = tz * c + bz * d + nz * e; const front = wx * fx + wy * fy + wz * fz; if (front < 0.01) { wx -= fx * (front - 0.02); wy -= fy * (front - 0.02); wz -= fz * (front - 0.02); const k = 1 / Math.hypot(wx, wy, wz); wx *= k; wy *= k; wz *= k; }
        radiance(px + fx * lift, py + fy * lift, pz + fz * lift, wx, wy, wz, random, bounce, 0.55);
        const most = Math.max(bounce[0], bounce[1], bounce[2]), k = most > 7 ? 7 / most : 1, own = 1 - metal;
        sums[o] += r; sums[o + 1] += g; sums[o + 2] += blue;
        sums[o + 3] += r * sun[0] * own + glow[0]; sums[o + 4] += g * sun[1] * own + glow[1]; sums[o + 5] += blue * sun[2] * own + glow[2];
        sums[o + 6] += r * (lit[0] + bounce[0] * k) * own; sums[o + 7] += g * (lit[1] + bounce[1] * k) * own; sums[o + 8] += blue * (lit[2] + bounce[2] * k) * own;
        sums[o + 9] += nx; sums[o + 10] += ny; sums[o + 11] += nz; sums[o + 12] += far; sums[o + 13] += 1; sums[o + 14] += mirror;
        if (metal > 0) { // polished metal shows its surroundings
          const n = dx * nx + dy * ny + dz * nz; let mx = dx - 2 * n * nx + (random() - 0.5) * 0.25, my = dy - 2 * n * ny + (random() - 0.5) * 0.25, mz = dz - 2 * n * nz + (random() - 0.5) * 0.25; const m = 1 / Math.hypot(mx, my, mz); mx *= m; my *= m; mz *= m;
          const toSun = light.sun.toSun, sunLength = Math.hypot(...toSun), glint = Math.max(0, (mx * toSun[0] + my * toSun[1] + mz * toSun[2]) / sunLength) ** 60 * 2.2;
          radiance(px + fx * lift, py + fy * lift, pz + fz * lift, mx, my, mz, random, bounce, 0.55);
          sums[o + 3] += r * metal * (Math.min(6, bounce[0]) + glint * light.sun.light[0]); sums[o + 4] += g * metal * (Math.min(6, bounce[1]) + glint * light.sun.light[1]); sums[o + 5] += blue * metal * (Math.min(6, bounce[2]) + glint * light.sun.light[2]);
        }
      }
    }
  }
}
