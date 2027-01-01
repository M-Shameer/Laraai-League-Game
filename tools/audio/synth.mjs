// Instruments and effects calculated from nothing but numbers: no recording is used.
export const RATE = 48000;
const TAU = Math.PI * 2;

export function random(seed) {
  let s = seed;
  return () => { s = (s + 0x6d2b79f5) | 0; let q = Math.imul(s ^ (s >>> 15), 1 | s); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
}

// Left and right channel. A piece that repeats wraps around: what rings on past the end is
// added to the beginning, so the loop has no seam.
export class Track {
  constructor(seconds, wraps = false) { this.length = Math.round(seconds * RATE); this.wraps = wraps; this.left = new Float32Array(this.length); this.right = new Float32Array(this.length); }
  add(sound, at, gain = 1, pan = 0) {
    const start = Math.round(at * RATE), l = gain * Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2, r = gain * Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
    for (let i = 0; i < sound.length; i++) {
      let k = start + i;
      if (k >= this.length || k < 0) { if (!this.wraps) continue; k = ((k % this.length) + this.length) % this.length; }
      this.left[k] += sound[i] * l; this.right[k] += sound[i] * r;
    }
  }
  // A small courtyard: a few early echoes and a short tail, different on both sides.
  room(amount, seconds = 0.9) {
    const make = (source, taps) => {
      const out = new Float32Array(this.length);
      for (const delay of taps) {
        const d = Math.round(delay * RATE), back = 10 ** (-3 * delay / seconds), line = new Float32Array(this.length);
        let low = 0;
        for (let round = 0; round < (this.wraps ? 2 : 1); round++) for (let i = 0; i < this.length; i++) {
          const k = i - d, before = k >= 0 ? line[k] : this.wraps ? line[k + this.length] : 0, dry = k >= 0 ? source[k] : this.wraps ? source[k + this.length] : 0;
          low += (before - low) * 0.45; line[i] = dry + low * back;
        }
        for (let i = 0; i < this.length; i++) out[i] += line[i] / taps.length;
      }
      return out;
    };
    const l = make(this.left, [0.0297, 0.0371, 0.0411, 0.0533]), r = make(this.right, [0.0313, 0.0359, 0.0437, 0.0509]);
    for (let i = 0; i < this.length; i++) { this.left[i] += l[i] * amount; this.right[i] += r[i] * amount; }
  }
  // Evens out the peaks softly and sets the highest one.
  finish(peak = 0.8, drive = 1) {
    let most = 0;
    for (const side of [this.left, this.right]) for (let i = 0; i < side.length; i++) most = Math.max(most, Math.abs(side[i]));
    for (const side of [this.left, this.right]) for (let i = 0; i < side.length; i++) side[i] = Math.tanh((side[i] / most) * drive) / Math.tanh(drive) * peak;
    return this;
  }
}

const make = (seconds, at) => { const out = new Float32Array(Math.round(seconds * RATE)); for (let i = 0; i < out.length; i++) out[i] = at(i / RATE, i); const fade = Math.min(out.length, 240); for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade; return out; };
// A band of a sound: keeps what is near one pitch
export function band(sound, hz, sharp) {
  const w = TAU * Math.min(0.45, hz / RATE), a = Math.sin(w) / (2 * sharp), out = new Float32Array(sound.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < sound.length; i++) { const x = sound[i], y = (a * x - a * x2 - -2 * Math.cos(w) * y1 - (1 - a) * y2) / (1 + a); x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y; }
  return out;
}
export const noise = (seconds, rnd, shape) => make(seconds, (t) => (rnd() * 2 - 1) * shape(t));

// The dhol: a barrel drum with a deep skin hit by a bent stick and a thin one hit by a light cane.
export function dholLow(rnd, force = 1) {
  const pitch = 68 * (1 + (rnd() - 0.5) * 0.03); let phase = 0, high = 0;
  const knock = band(noise(0.05, rnd, (t) => Math.exp(-t * 120)), 420, 0.8);
  return make(0.62, (t, i) => {
    phase += TAU * pitch * (1 + 0.9 * Math.exp(-t * 34) + 0.12 * Math.exp(-t * 7)) / RATE; high += TAU * pitch * 1.59 * (1 + 0.5 * Math.exp(-t * 40)) / RATE;
    return force * (Math.sin(phase) * Math.exp(-t * 7.5) + 0.35 * Math.sin(high) * Math.exp(-t * 16) + (knock[i] ?? 0) * 1.6) * Math.min(1, t * 900);
  });
}
export function dholHigh(rnd, force = 1, open = true) {
  const pitch = 335 * (1 + (rnd() - 0.5) * 0.04), parts = [[1, 1, 26], [1.51, 0.6, 34], [2.02, 0.5, 42], [2.63, 0.3, 60], [3.4, 0.22, 75]].map(([r, a, d]) => [r * pitch, a, d * (open ? 1 : 2.6), rnd() * 6]);
  const snap = band(noise(0.03, rnd, (t) => Math.exp(-t * 260)), 3600, 0.7);
  return make(0.2, (t, i) => force * (parts.reduce((sum, [hz, a, d, p]) => sum + a * Math.sin(TAU * hz * t + p * 0.1) * Math.exp(-t * d), 0) * 0.42 * Math.min(1, t * 2500) + (snap[i] ?? 0) * 1.7));
}
// The tumbi: one short bright string. Also the santoor, softer, with two strings per note.
export function pluck(hz, seconds, rnd, bright = 0.6, damp = 0.996) {
  const size = RATE / hz - 0.5, line = new Float32Array(Math.ceil(size)), part = line.length - size; let low = 0; // the averaging below delays by half a sample
  for (let i = 0; i < line.length; i++) { low += ((rnd() * 2 - 1) - low) * bright; line[i] = low; }
  let mean = 0; for (const v of line) mean += v / line.length; for (let i = 0; i < line.length; i++) line[i] -= mean;
  let k = 0, last = 0;
  return make(seconds, () => { const a = line[k], b = line[(k + 1) % line.length], now = a + (b - a) * part; const next = damp * (now + last) / 2; last = now; line[k] = next; k = (k + 1) % line.length; return now; });
}
// A reed organ or, with more air, a bamboo flute
export function reed(hz, seconds, { parts = [1, 0.55, 0.5, 0.25, 0.22, 0.12], vibrato = 0.003, attack = 0.04, release = 0.08 } = {}) {
  let phase = 0;
  return make(seconds, (t) => { phase += TAU * hz * (1 + vibrato * Math.sin(TAU * 5.2 * t) * Math.min(1, t * 2)) / RATE; const level = Math.min(1, t / attack) * Math.min(1, Math.max(0, seconds - t) / release); return level * parts.reduce((s, a, i) => s + a * Math.sin(phase * (i + 1)), 0) / 2.2; });
}
export function flute(hz, seconds, rnd) {
  const breath = band(noise(seconds, rnd, (t) => Math.min(1, t * 12) * Math.min(1, Math.max(0, seconds - t) * 10)), hz * 2, 3), tone = reed(hz, seconds, { parts: [1, 0.22, 0.09, 0.03], vibrato: 0.006, attack: 0.07, release: 0.14 });
  return tone.map((v, i) => v + (breath[i] ?? 0) * 0.16);
}
export const clap = (rnd) => { const a = noise(0.16, rnd, (t) => [0, 0.011, 0.023].reduce((s, d) => s + (t >= d ? Math.exp(-(t - d) * (d === 0.023 ? 38 : 260)) : 0), 0)); return band(a, 1500, 0.9); };
export const shaker = (rnd, force) => band(noise(0.05, rnd, (t) => force * Math.min(1, t * 300) * Math.exp(-t * 90)), 7200, 1.1);
export const bass = (hz, seconds) => { let p = 0; return make(seconds, (t) => { p += TAU * hz / RATE; return (Math.sin(p) + 0.32 * Math.sin(2 * p) + 0.1 * Math.sin(3 * p)) * Math.min(1, t * 200) * Math.exp(-t * 2.6) * Math.min(1, Math.max(0, seconds - t) * 40); }); };
export const swell = make;
