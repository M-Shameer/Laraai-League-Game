// Calculates the music and the effects that were made for this game:
//   node tools/audio/build.mjs            all of them
//   node tools/audio/build.mjs fight      only one
// The other sounds are recordings; AUDIO_GUIDE.md says where they come from.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { toOgg } from "./ogg.mjs";
import * as pieces from "./pieces.mjs";
import { RATE } from "./synth.mjs";

const PLACES = {
  fight: ["music/fight.ogg", 112000], menu: ["music/menu.ogg", 96000], victory: ["music/victory.ogg", 96000], wind: ["environment/wind.ogg", 48000],
  electric: ["fighters/ustaad_spark.ogg", 64000], vanish: ["fighters/saaya_vanish.ogg", 64000], guard: ["fighters/saaya_guard.ogg", 64000], full: ["ui/meter_full.ogg", 64000],
};
const EXTRA = 0.25; // seconds a loop goes on before its start and after its end, so the seam is never at the edge of the file

const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PLACES);
const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public/assets/audio");
const tracks = names.map((name) => {
  const track = pieces[name](), more = track.wraps ? Math.round(EXTRA * RATE) : 0;
  const widen = (side) => { const out = new Float32Array(side.length + more * 2); for (let i = 0; i < out.length; i++) out[i] = side[(((i - more) % side.length) + side.length) % side.length]; return out; };
  if (more) console.log(`${name}: loopStart ${EXTRA}, loopEnd ${(EXTRA + track.length / RATE).toFixed(4)}`);
  return { left: widen(track.left), right: widen(track.right), bitrate: PLACES[name][1] };
});
(await toOgg(tracks)).forEach((file, i) => { const to = path.join(folder, PLACES[names[i]][0]); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, file); console.log(`${PLACES[names[i]][0]}: ${(tracks[i].left.length / RATE).toFixed(2)} s, ${(file.length / 1024).toFixed(0)} kB`); });
