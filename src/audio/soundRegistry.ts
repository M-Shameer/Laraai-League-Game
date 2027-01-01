// The list of sounds is public/assets/audio/sounds.json. AUDIO_GUIDE.md explains how to change it.

export const SOUND_FOLDERS = ["music", "fighters", "attacks", "movement", "impacts", "ui", "environment"];

export interface SoundEntry {
  id: string;
  file: string; // inside public/assets/audio, such as "impacts/punch_1.flac"
  event: string; // when it plays. Several sounds with the same event take turns
  volume: number; // 0 to 1, or a little more for a quiet recording
  rate: number; // 1 = as recorded, 2 = twice as fast and an octave higher
  loop: boolean;
  enabled: boolean;
  layer?: string; // sounds of the same event with different layers play together
  from?: number; // seconds: leaves out the silence at the start
  loopStart?: number; // seconds: the part that repeats
  loopEnd?: number;
}

// Every event the game sends. A fighter or an arena can have its own version:
// "attack.light@dadi-dhamaka" is used instead of "attack.light" for that fighter.
export const SOUND_EVENTS = [
  "music.menu", "music.fight", "music.victory", "ambience",
  "ui.move", "ui.confirm", "ui.back", "ui.refused",
  "round.start", "round.fight", "round.ko", "round.time",
  "move.step", "move.dash", "move.jump", "move.land", "move.fall",
  "attack.light", "attack.heavy", "attack.kick", "attack.low", "attack.air", "attack.special",
  "attack.slap", "move.wing", "move.vanish", "move.counter", "move.answer", "move.electric", "move.stamp",
  "hit.light", "hit.heavy", "hit.special", "block", "counter", "meter.full",
];

// What is wrong with a list, in words. An empty answer means that it is fine.
export function checkSounds(sounds: SoundEntry[], owners: string[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const sound of sounds) {
    const say = (text: string) => problems.push(`${sound.id ?? "a sound without an id"}: ${text}`);
    const [event, owner] = String(sound.event).split("@");
    if (!sound.id) say("needs an id");
    if (seen.has(sound.id)) say("this id is used twice");
    seen.add(sound.id);
    if (!SOUND_FOLDERS.includes(String(sound.file).split("/")[0])) say(`the file must be in one of the folders ${SOUND_FOLDERS.join(", ")}`);
    if (!SOUND_EVENTS.includes(event)) say(`the game has no event "${event}"`);
    if (owner !== undefined && !owners.includes(owner)) say(`there is no fighter or arena "${owner}"`);
    if (!(sound.volume >= 0 && sound.volume <= 4)) say("volume must be between 0 and 4");
    if (!(sound.rate >= 0.25 && sound.rate <= 4)) say("rate must be between 0.25 and 4");
    if (typeof sound.loop !== "boolean" || typeof sound.enabled !== "boolean") say("loop and enabled must be true or false");
  }
  return problems;
}

// The sounds that play for an event: one of each layer. pick chooses between equals.
export function chooseSounds(sounds: SoundEntry[], event: string, owner: string | undefined, pick: (count: number, layer: string) => number): SoundEntry[] {
  const own = sounds.filter((sound) => sound.enabled && sound.event === `${event}@${owner}`);
  const fitting = own.length > 0 ? own : sounds.filter((sound) => sound.enabled && sound.event === event);
  const layers = new Map<string, SoundEntry[]>();
  for (const sound of fitting) layers.set(sound.layer ?? "", [...(layers.get(sound.layer ?? "") ?? []), sound]);
  return [...layers].map(([layer, list]) => list[pick(list.length, layer)]);
}
