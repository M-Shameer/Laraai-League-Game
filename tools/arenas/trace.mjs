// Follows light through a scene: the sun, the sky and lamps, and the light that everything
// throws onto its neighbours. This is far too slow for a game, so it is done once, here.
import { makeTracer } from "./tree.mjs";

const TURN = Math.PI * 2;

// What a paint function gets and fills in.
// Given: x, y, z (metres), u, v (place on the surface), nx, ny, nz (which way it faces), seed.
// To fill in: r, g, b (colour, 0 to 1), and if wanted glow (light it gives off), mirror (0 to 1:
// how much it reflects), metal, thin (0 to 1: light shines through, for leaves).
export function makeShader({ data, paints, sky, sun, lamps = [] }) {
  const tracer = makeTracer(data), { hit } = tracer, { corners, skin, paint, thing } = data, list = Object.values(paints);
  const s = { x: 0, y: 0, z: 0, u: 0, v: 0, nx: 0, ny: 0, nz: 0, r: 0, g: 0, b: 0, glow: [0, 0, 0], mirror: 0, metal: 0, thin: 0, seed: 0, far: 0, relief: null };
  const face = [0, 0, 0], triangle = { id: 0, thing: 0 }, light = [0, 0, 0], sunWay = sun.toSun.map((v) => v / Math.hypot(...sun.toSun));
  const across = Math.abs(sunWay[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], sunU = unit(cross(across, sunWay)), sunV = cross(sunWay, sunU);

  // Raises and lowers the surface: height(u, v) in metres. Only the light notices it.
  s.relief = (height, reach = 0.004) => {
    const o = triangle.id * 9, q = triangle.id * 15, t = triangle.thing * 8, du1 = skin[q + 11] - skin[q + 9], dv1 = skin[q + 12] - skin[q + 10], du2 = skin[q + 13] - skin[q + 9], dv2 = skin[q + 14] - skin[q + 10], det = du1 * dv2 - du2 * dv1;
    if (Math.abs(det) < 1e-12) return;
    const here = height(s.u, s.v), a = ((height(s.u + reach, s.v) - here) / reach), b = ((height(s.u, s.v + reach) - here) / reach), c = thing[t + 4], e = thing[t + 5];
    const T = [0, 0, 0], B = [0, 0, 0]; for (let k = 0; k < 3; k++) { T[k] = (corners[o + 3 + k] * dv2 - corners[o + 6 + k] * dv1) / det; B[k] = (corners[o + 6 + k] * du1 - corners[o + 3 + k] * du2) / det; }
    const x = T[0] * a + B[0] * b, y = T[1] * a + B[1] * b, z = T[2] * a + B[2] * b;
    s.nx -= x * c + z * e; s.ny -= y; s.nz -= -x * e + z * c;
    const l = Math.hypot(s.nx, s.ny, s.nz) || 1; s.nx /= l; s.ny /= l; s.nz /= l;
  };

  // Fills s with the look of the place that was just hit.
  function look(ox, oy, oz, dx, dy, dz) {
    const { far, triangle: t, u, v } = hit, w = 1 - u - v, q = t * 15, o = t * 9, k = hit.thing * 8, c = thing[k + 4], e = thing[k + 5];
    s.x = ox + dx * far; s.y = oy + dy * far; s.z = oz + dz * far; s.far = far; s.seed = thing[k + 6];
    s.u = skin[q + 9] * w + skin[q + 11] * u + skin[q + 13] * v; s.v = skin[q + 10] * w + skin[q + 12] * u + skin[q + 14] * v;
    let x = corners[o + 4] * corners[o + 8] - corners[o + 5] * corners[o + 7], y = corners[o + 5] * corners[o + 6] - corners[o + 3] * corners[o + 8], z = corners[o + 3] * corners[o + 7] - corners[o + 4] * corners[o + 6];
    let l = Math.hypot(x, y, z) || 1, fx = (x * c + z * e) / l, fy = y / l, fz = (-x * e + z * c) / l; if (fx * dx + fy * dy + fz * dz > 0) { fx = -fx; fy = -fy; fz = -fz; }
    face[0] = fx; face[1] = fy; face[2] = fz;
    x = skin[q] * w + skin[q + 3] * u + skin[q + 6] * v; y = skin[q + 1] * w + skin[q + 4] * u + skin[q + 7] * v; z = skin[q + 2] * w + skin[q + 5] * u + skin[q + 8] * v; l = Math.hypot(x, y, z);
    if (l > 1e-6) { let nx = (x * c + z * e) / l, ny = y / l, nz = (-x * e + z * c) / l; if (nx * fx + ny * fy + nz * fz < 0) { nx = -nx; ny = -ny; nz = -nz; } s.nx = nx; s.ny = ny; s.nz = nz; } else { s.nx = fx; s.ny = fy; s.nz = fz; }
    s.glow[0] = s.glow[1] = s.glow[2] = 0; s.mirror = s.metal = s.thin = 0; triangle.id = t; triangle.thing = hit.thing;
    list[paint[t]](s);
  }

  // Light that falls straight onto s: from the sun (added to out) and one of the lamps (added to lit).
  function direct(random, out, lit = out) {
    const lift = 1e-3 + s.far * 2e-5, px = s.x + face[0] * lift, py = s.y + face[1] * lift, pz = s.z + face[2] * lift;
    if (sun.light[0] + sun.light[1] + sun.light[2] > 0) {
      const a = random() * TURN, r = Math.sqrt(random()) * sun.size, x = sunWay[0] + (sunU[0] * Math.cos(a) + sunV[0] * Math.sin(a)) * r, y = sunWay[1] + (sunU[1] * Math.cos(a) + sunV[1] * Math.sin(a)) * r, z = sunWay[2] + (sunU[2] * Math.cos(a) + sunV[2] * Math.sin(a)) * r;
      let shine = s.nx * x + s.ny * y + s.nz * z; const front = face[0] * x + face[1] * y + face[2] * z; let behind = false;
      if (s.thin > 0 && front < 0) { shine = -front * s.thin; behind = true; }
      if (shine > 0 && (front > 0 || behind)) {
        const k = behind ? -2 : 0; // light through a leaf starts on its other side
        if (!tracer.blocked(px + face[0] * lift * k, py + face[1] * lift * k, pz + face[2] * lift * k, x, y, z)) { shine /= Math.PI; out[0] += sun.light[0] * shine; out[1] += sun.light[1] * shine; out[2] += sun.light[2] * shine; }
      }
    }
    if (lamps.length) {
      // One lamp at a time, strong ones more often.
      let all = 0; for (let i = 0; i < lamps.length; i++) { all += power(lamps[i], px, py, pz); chance[i] = all; }
      if (all > 0) {
        const pick = random() * all; let i = 0; while (chance[i] < pick && i < lamps.length - 1) i++;
        const lamp = lamps[i], own = chance[i] - (i ? chance[i - 1] : 0); let x = lamp.at[0] + (random() - 0.5) * lamp.size - px, y = lamp.at[1] + (random() - 0.5) * lamp.size - py, z = lamp.at[2] + (random() - 0.5) * lamp.size - pz;
        const far = Math.hypot(x, y, z) || 1e-3; x /= far; y /= far; z /= far; const n = s.nx * x + s.ny * y + s.nz * z, front = face[0] * x + face[1] * y + face[2] * z, k = n > 0 && front > 0 ? n : s.thin > 0 ? Math.abs(front) * s.thin : 0;
        if (k > 0 && !tracer.blocked(px, py, pz, x, y, z, far - lamp.size * 0.7)) { const w = (k * cone(lamp, -x, -y, -z) * all) / (own * Math.PI * Math.max(0.05, far * far)); for (let c = 0; c < 3; c++) lit[c] += lamp.light[c] * w; }
      }
    }
  }
  const chance = new Float64Array(lamps.length);
  const cone = (lamp, x, y, z) => { if (!lamp.aim) return 1; const c = lamp.aim[0] * x + lamp.aim[1] * y + lamp.aim[2] * z, t = (c - lamp.wide) / (1 - lamp.wide); return t <= 0 ? 0 : t * t * (3 - 2 * t); };
  const power = (lamp, x, y, z) => { const dx = lamp.at[0] - x, dy = lamp.at[1] - y, dz = lamp.at[2] - z, far = dx * dx + dy * dy + dz * dz, l = Math.sqrt(far) || 1e-3, n = (s.nx * dx + s.ny * dy + s.nz * dz) / l; if (n <= -0.05 && !s.thin) return 0; const spot = cone(lamp, -dx / l, -dy / l, -dz / l); return spot <= 0 ? 0 : ((lamp.light[0] + lamp.light[1] + lamp.light[2]) * spot * Math.max(0.05, n)) / Math.max(0.05, far); };

  // How bright it is in one direction, seen from a place. Used for light that bounced once.
  const seen = [0, 0, 0];
  function radiance(ox, oy, oz, dx, dy, dz, random, out, ambient) {
    if (!tracer.closest(ox, oy, oz, dx, dy, dz)) { sky.light(dx, dy, dz, out); return 1e9; }
    look(ox, oy, oz, dx, dy, dz); const far = hit.far;
    seen[0] = seen[1] = seen[2] = 0; direct(random, seen);
    // Light that bounced more often is only estimated: the sky from that side, dimmed by its surroundings.
    sky.light(s.nx * 0.6, Math.max(0.12, s.ny * 0.6 + 0.4), s.nz * 0.6, light);
    out[0] = s.r * (seen[0] + light[0] * ambient) + s.glow[0]; out[1] = s.g * (seen[1] + light[1] * ambient) + s.glow[1]; out[2] = s.b * (seen[2] + light[2] * ambient) + s.glow[2];
    return far;
  }

  return { tracer, s, face, look, direct, radiance };
}

function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function unit(a) { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }
