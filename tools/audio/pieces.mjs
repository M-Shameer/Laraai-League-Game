// The music and the effects that were composed for this game. Change the notes, then run build.mjs.
import { band, bass, clap, dholHigh, dholLow, flute, noise, pluck, random, RATE, reed, shaker, swell, Track } from "./synth.mjs";

const D = 146.83; // the home note
// Sa Re Ga Ma Pa Dha Ni of a bright folk scale with a flat seventh: 0 to 6, 7 is Sa again.
const SCALE = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 16 / 9];
const note = (step, home = D) => home * SCALE[((step % 7) + 7) % 7] * 2 ** Math.floor(step / 7);

// Bhangra: eight strokes in a bar with a swing. L = the deep skin, h = the thin one, B = both.
const CHAAL = "Bhhh hLLh".replace(" ", "");
const FILL = "BhLhLLBB";

export function fight() {
  const rnd = random(7), beat = 60 / 106, bars = 16, track = new Track(bars * 4 * beat, true), drums = new Track(track.length / RATE, true);
  const time = (bar, eighth) => (bar * 4 + Math.floor(eighth / 2) + (eighth % 2 ? 0.62 : 0)) * beat; // the second of each pair comes late
  for (let bar = 0; bar < bars; bar++) {
    const pattern = bar % 8 === 7 ? FILL : CHAAL;
    for (let i = 0; i < 8; i++) {
      const at = time(bar, i) + (rnd() - 0.5) * 0.006, s = pattern[i], strong = i % 4 === 0 ? 1 : 0.8;
      if (s !== "h") drums.add(dholLow(rnd, strong), at, 0.95, -0.08);
      if (s !== "L") drums.add(dholHigh(rnd, strong * (0.8 + rnd() * 0.25), i % 2 === 0), at, 0.78, 0.16);
      drums.add(shaker(rnd, i % 2 ? 0.55 : 1), time(bar, i), 0.5, 0.45);
      if (bar % 8 === 7 && i > 3) drums.add(dholHigh(rnd, 0.6), time(bar, i) + beat * 0.25, 0.32, 0.16);
    }
    if (bar >= 4) for (const b of [1, 3]) drums.add(clap(rnd), (bar * 4 + b) * beat, 0.5, -0.3);
    const root = [0, 0, 3, 0, 0, 0, 4, 0][bar % 8];
    for (const [i, length] of [[0, 1.1], [3, 0.5], [5, 0.9]]) track.add(bass(note(root, D / 2), beat * length), time(bar, i), 0.5);
  }
  // The tumbi repeats one catchy figure; the reed organ answers in the second half.
  const riff = [7, 7, 8, 7, 5, 4, 5, 7], turn = [4, 5, 7, 5, 4, 2, 1, 0];
  for (let bar = 0; bar < bars; bar++) {
    const line = bar % 4 === 3 ? turn : riff, rest = bar < 2 ? 3 : -1;
    line.forEach((n, i) => { if (i === rest) return; track.add(pluck(note(n + 7), 0.45, rnd, 0.75, 0.991), time(bar, i), i % 2 ? 0.6 : 0.78, 0.3); });
  }
  const song = [[7, 1.5], [8, 0.5], [9, 1], [8, 1], [7, 1.5], [5, 0.5], [4, 2], [5, 1], [7, 1], [5, 1], [4, 1], [2, 1.5], [1, 0.5], [0, 2]];
  for (const start of [8, 12]) { let at = start * 4; for (const [n, length] of song) { track.add(reed(note(n), beat * length * 0.94), at * beat, 0.3, -0.35); if (start === 12) track.add(reed(note(n + 2), beat * length * 0.94), at * beat, 0.17, -0.2); at += length; } }
  track.room(0.22, 0.7); drums.room(0.13, 0.5);
  for (const side of ["left", "right"]) for (let i = 0; i < track.length; i++) track[side][i] = track[side][i] * 0.75 + drums[side][i];
  return track.finish(0.75, 1.5);
}

export function menu() {
  const rnd = random(21), beat = 60 / 76, bars = 12, track = new Track(bars * 4 * beat, true);
  // A drone of four strings, like a tanpura
  for (let i = 0; i < bars * 4; i++) { const n = [4 - 7, 0, 0, -7][i % 4]; track.add(pluck(note(n), 3.4, rnd, 0.35, 0.9985), i * beat, 0.24, i % 2 ? 0.25 : -0.25); }
  const line = [[7, 1], [9, 1], [11, 2], [10, 0.5], [9, 0.5], [8, 1], [7, 2], [5, 1], [7, 1], [8, 1], [9, 1], [8, 1.5], [7, 0.5], [7, 2]];
  let at = 8; // two bars of drone first
  for (let round = 0; round < 2; round++) for (const [n, length] of line) { track.add(flute(note(n), beat * length * 0.97, rnd), at * beat, round ? 0.24 : 0.2, -0.15); at += length; }
  for (let bar = 0; bar < bars; bar++) {
    // A santoor runs up and down, and a soft drum keeps the time.
    [0, 2, 4, 7, 9, 7, 4, 2].forEach((n, i) => { if ((bar + i) % 5 === 4) return; track.add(pluck(note(n + 7) * 1.001, 1.4, rnd, 0.42, 0.9965), (bar * 4 + i / 2) * beat, 0.15, 0.4 - i * 0.1); });
    if (bar > 1) for (const [b, kind] of [[0, "L"], [1, "h"], [1.5, "h"], [2, "L"], [2.5, "L"], [3, "h"]]) track.add(kind === "L" ? dholLow(rnd, 0.5) : dholHigh(rnd, 0.4, false), (bar * 4 + b) * beat, kind === "L" ? 0.5 : 0.24, 0.05);
  }
  track.room(0.42, 1.8);
  return track.finish(0.6, 1.1);
}

export function victory() {
  const rnd = random(5), beat = 60 / 120, track = new Track(5.2);
  for (let i = 0; i < 12; i++) track.add(dholHigh(rnd, 0.35 + i * 0.05), (i * beat) / 6, 0.4, 0.1); // a roll
  const hits = [2, 3, 3.67, 4.33, 5, 6];
  for (const b of hits) { track.add(dholLow(rnd), b * beat, 0.95); track.add(dholHigh(rnd), b * beat, 0.45, 0.15); track.add(clap(rnd), b * beat, 0.4, -0.25); }
  for (const [n, b, length] of [[4, 2, 0.95], [7, 3, 0.62], [8, 3.67, 0.62], [9, 4.33, 0.62], [11, 5, 0.95], [14, 6, 2.6]]) for (const [more, gain] of [[0, 0.26], [-3, 0.14], [-7, 0.14]]) { track.add(reed(note(n + more), beat * length, { release: 0.2 }), b * beat, gain, more / 12); track.add(pluck(note(n + more + 7), 1.2, rnd, 0.7, 0.995), b * beat, gain, 0.3); }
  track.room(0.3, 1.3);
  return track.finish(0.8, 1.3);
}

// Wind over an open square. It comes and goes in whole waves, so it can repeat.
export function wind() {
  const rnd = random(3), seconds = 16, track = new Track(seconds, true);
  for (const [side, shift] of [["left", 0], ["right", 1.7]]) {
    const extra = 2 * RATE, raw = noise(seconds + 2, rnd, () => 1), low = band(raw, 210, 0.7), high = band(raw, 620, 1.4), out = track[side];
    for (let i = 0; i < track.length; i++) {
      const t = i / RATE, w = (2 * Math.PI * t) / seconds, gust = 0.55 + 0.25 * Math.sin(w * 2 + shift) + 0.2 * Math.sin(w * 5 + shift * 2);
      const at = (list) => { const x = Math.min(1, i / extra); return i < extra ? list[i] * Math.sqrt(x) + list[i + track.length] * Math.sqrt(1 - x) : list[i]; };
      out[i] = at(low) * gust + at(high) * gust ** 3 * 0.7;
    }
  }
  return track.finish(0.5);
}

const single = (sound, seconds = sound.length / RATE) => { const track = new Track(seconds); track.add(sound, 0); return track; };

// A crackling spark: many tiny discharges over a mains hum
export function electric() {
  const rnd = random(11); let hold = 0, spark = 0;
  const crackle = swell(0.55, (t) => { if (rnd() < 0.012) spark = (rnd() * 2 - 1) * 1.6; spark *= 0.93; return (spark + (rnd() - 0.5) * 0.3 * Math.abs(spark)) * Math.exp(-t * 4.5); });
  const hum = swell(0.55, (t) => { hold = Math.sign(Math.sin(Math.PI * 200 * t)) * (0.5 + 0.5 * Math.sin(Math.PI * 2 * 37 * t)); return hold * 0.22 * Math.exp(-t * 6); });
  const track = single(crackle); track.add(band(hum, 900, 0.7), 0, 1.6); return track.finish(0.8, 1.6);
}
// Air that is sucked in and closes: the disappearing
export function vanish() {
  const rnd = random(13), air = noise(0.6, rnd, (t) => (t < 0.32 ? (t / 0.32) ** 2 : Math.exp(-(t - 0.32) * 16)));
  const track = single(band(air, 700, 0.8)); track.add(band(air, 2600, 2.2), 0, 0.5);
  let p = 0; track.add(swell(0.5, (t) => { p += (2 * Math.PI * (70 + 160 * Math.exp(-t * 9))) / RATE; return Math.sin(p) * Math.exp(-t * 9) * Math.min(1, t * 200); }), 0.1, 0.6);
  track.room(0.4, 0.9); return track.finish(0.8);
}
// A low glassy tone that waits
export function guard() {
  const parts = [[1, 1], [1.5, 0.5], [2.76, 0.4], [4.1, 0.16]];
  const track = new Track(1.1); track.add(swell(1.0, (t) => parts.reduce((s, [r, a]) => s + a * Math.sin(2 * Math.PI * 196 * r * t) * Math.exp(-t * 3 * r), 0) * Math.min(1, t * 60)), 0);
  track.room(0.5, 1.2); return track.finish(0.6);
}
// The meter is full: two quick rising plucks
export function full() {
  const rnd = random(17), track = new Track(0.9); track.add(pluck(note(11), 0.6, rnd, 0.6, 0.994), 0, 0.7); track.add(pluck(note(14), 0.8, rnd, 0.6, 0.995), 0.09, 0.9);
  track.room(0.3, 0.7); return track.finish(0.6);
}
