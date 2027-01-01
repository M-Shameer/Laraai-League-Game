import { ACTIONS, defaultMaps, findUser, keyName, loadMaps, rebind, saveMaps, whyNotAllowed } from "../src/input/bindings";
import { PlayerKeys } from "../src/input/PlayerKeys";
import { check } from "./helpers";

// The chosen keys: no key may ever do two things, and bad stored data is ignored.

const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) },
});

function doubles(maps: ReturnType<typeof defaultMaps>): string[] {
  const all = maps.flatMap((map) => ACTIONS.flatMap((action) => map[action]));
  return all.filter((code, i) => all.indexOf(code) !== i);
}

const start = defaultMaps();
check(doubles(start).length === 0, "the normal keys have no doubles");
check(start.every((map) => ACTIONS.every((action) => map[action].length > 0)), "every action has a key");
check(start.every((map) => ACTIONS.every((action) => map[action].every((code) => !whyNotAllowed(code)))), "the normal keys are allowed");

// A free key
const free = rebind(start, 0, "dash", "KeyC");
check(free.maps[0].dash.join() === "KeyC" && free.swapped === null, "a free key is simply taken");
check(start[0].dash.join() === "KeyE", "the old maps stay as they were");

// A key somebody else uses: the two swap
const swapped = rebind(start, 0, "light", "KeyI");
check(swapped.maps[0].light.join() === "KeyI" && swapped.maps[1].light.join() === "KeyF", "a used key swaps");
check(swapped.swapped?.player === 1 && swapped.swapped.action === "light", "and it says with whom");
check(doubles(swapped.maps).length === 0, "no doubles after a swap");

// The second key of an action that has two
const second = rebind(start, 1, "block", "Slash");
check(second.maps[1].dash.join() === "KeyJ" && second.maps[1].block.join() === "Slash", "an action with two keys keeps the other one");
check(doubles(second.maps).length === 0, "no doubles after taking a second key");

// The key it already has
const same = rebind(start, 0, "block", "Space");
check(same.maps[0].block.join() === "Space" && same.swapped === null, "choosing its own key is fine");

// Many random changes
const codes = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((letter) => `Key${letter}`);
let maps = defaultMaps();
let seed = 7;
const pick = (count: number) => (seed = (seed * 48271) % 2147483647) % count;
let bad = 0;
for (let i = 0; i < 2000; i++) {
  maps = rebind(maps, pick(2), ACTIONS[pick(ACTIONS.length)], codes[pick(codes.length)]).maps;
  if (doubles(maps).length > 0 || maps.some((map) => ACTIONS.some((action) => map[action].length === 0))) bad++;
}
check(bad === 0, `2000 random changes: ${bad} with doubles or actions without a key`);

// Keys that are kept for something else
for (const code of ["Escape", "ShiftLeft", "ShiftRight", "ControlLeft", "AltRight", "MetaLeft", "F5", "Tab"]) {
  check(whyNotAllowed(code) !== null, `${code} is refused`);
}
check(whyNotAllowed("KeyA") === null && whyNotAllowed("Numpad4") === null, "letters and number keys are allowed");
check(findUser(start, "KeyA")?.player === 0 && findUser(start, "KeyZ") === null, "finds who uses a key");

// Stored and read again
check(JSON.stringify(loadMaps()) === JSON.stringify(start), "normal keys when nothing is stored");
saveMaps(swapped.maps);
check(JSON.stringify(loadMaps()) === JSON.stringify(swapped.maps), "stored keys come back");
const broken = ["", "null", "5", "[]", "[{},{}]", JSON.stringify([start[0], start[0]]), JSON.stringify([{ ...start[0], jump: ["ShiftLeft"] }, start[1]]), JSON.stringify([{ ...start[0], jump: [] }, start[1]])];
for (const text of broken) {
  store.set("keys", text);
  check(JSON.stringify(loadMaps()) === JSON.stringify(start), `bad stored keys are ignored: ${text.slice(0, 20)}`);
}

// New keys work at once and old ones don't
const keys = new PlayerKeys(start[0]);
keys.press("KeyF");
keys.useMap(free.maps[0]);
check(!keys.read().light, "changing the keys lets go of everything");
keys.press("KeyC");
check(keys.read().dash && !keys.uses("KeyE"), "the new key works and the old one doesn't");

check(keyName("KeyQ") === "Q" && keyName("ArrowLeft") === "←" && keyName("Numpad4") === "Num 4", "names of keys");
