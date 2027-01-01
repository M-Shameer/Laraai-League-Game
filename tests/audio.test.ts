import { existsSync, readFileSync, readdirSync } from "node:fs";
import { checkSounds, chooseSounds, SOUND_EVENTS, SOUND_FOLDERS, type SoundEntry } from "../src/audio/soundRegistry";
import { ARENAS } from "../src/data/arenas";
import { FIGHTERS } from "../src/data/fighters";
import { soundFrameOf, soundOf } from "../src/data/moves";
import type { AttackName } from "../src/data/fighterConfig";
import { check } from "./helpers";

// The list of sounds: every line is right, every file is there and nothing in the game is silent.

const FOLDER = "public/assets/audio/";
const { sounds } = JSON.parse(readFileSync(`${FOLDER}sounds.json`, "utf8")) as { sounds: SoundEntry[] };
const owners = [...FIGHTERS, ...ARENAS].map(({ id }) => id);

const problems = checkSounds(sounds, owners);
check(problems.length === 0, `sounds.json: ${problems.join("; ")}`);
for (const { id, file } of sounds) check(existsSync(FOLDER + file), `${id}: the file ${file} exists`);
for (const folder of SOUND_FOLDERS) {
  for (const file of readdirSync(FOLDER + folder)) check(sounds.some((sound) => sound.file === `${folder}/${file}`), `${folder}/${file} is used`);
}
for (const event of SOUND_EVENTS) check(chooseSounds(sounds, event, undefined, () => 0).length > 0, `${event} has a sound`);

for (const fighter of FIGHTERS) {
  const names = [...Object.keys(fighter.attacks), ...fighter.moves.map(({ id }) => id)] as AttackName[];
  for (const name of names) {
    check(chooseSounds(sounds, soundOf(fighter, name), fighter.id, () => 0).length > 0, `${fighter.name}, ${name}: has a sound (${soundOf(fighter, name)})`);
    check(soundFrameOf(fighter, name) >= 0, `${fighter.name}, ${name}: knows when it sounds`);
  }
}

// Choosing: an own sound comes first, layers play together and switched off ones never play.
const make = (id: string, event: string, more: Partial<SoundEntry> = {}): SoundEntry => ({ id, file: "ui/a.ogg", event, volume: 1, rate: 1, loop: false, enabled: true, ...more });
const list = [make("a", "block"), make("b", "block"), make("c", "block", { layer: "metal" }), make("d", "block@x"), make("e", "counter", { enabled: false })];
const ids = (event: string, owner?: string) => chooseSounds(list, event, owner, (count) => count - 1).map(({ id }) => id).join();
check(ids("block") === "b,c", "one sound of each layer");
check(ids("block", "x") === "d", "a fighter's own sound");
check(ids("block", "y") === "b,c", "the normal sound for others");
check(ids("counter") === "", "a sound that is switched off");
check(checkSounds([make("a", "nothing"), make("a", "block", { volume: 9, file: "x/y.ogg" })], []).length === 4, "mistakes in the list are found");
