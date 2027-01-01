import { keyName } from "../../input/bindings";
import type { KeyAction, KeyMap } from "../../input/keyMaps";
import { el, setState, setText } from "../dom";

// Many keyboards can't send every combination of keys: the wires inside are shared, so a
// third key may never reach the computer. No program can repair that, but this check shows
// which combinations of the chosen keys arrive.

interface Combination {
  label: string;
  keys: [player: number, action: KeyAction][];
}

const FOR_EACH_PLAYER: [label: string, actions: KeyAction[]][] = [
  ["Walk + light punch", ["right", "light"]],
  ["Walk + heavy punch", ["right", "heavy"]],
  ["Walk back + block", ["left", "block"]],
  ["Crouch + block", ["crouch", "block"]],
  ["Crouch + low attack", ["crouch", "low"]],
  ["Jump forward + kick", ["right", "jump", "kick"]],
  ["Dash + direction", ["left", "dash"]],
];

export function makeKeyboardCheck(maps: KeyMap[]) {
  const combinations: Combination[] = [0, 1].flatMap((player) =>
    FOR_EACH_PLAYER.map(([label, actions]) => ({ label: `Player ${player + 1}: ${label.toLowerCase()}`, keys: actions.map((action): [number, KeyAction] => [player, action]) })),
  );
  combinations.push(
    { label: "Both walk and punch", keys: [[0, "right"], [0, "light"], [1, "left"], [1, "light"]] },
    { label: "One jumps in, the other crouches and blocks", keys: [[0, "right"], [0, "jump"], [1, "crouch"], [1, "block"]] },
  );

  const held = new Set<string>();
  const rows = combinations.map(({ label, keys }) => {
    const codes = keys.map(([player, action]) => maps[player][action][0]);
    const caps = codes.map((code) => el("kbd", { class: "key" }, keyName(code)));
    const state = el("span", { class: "check-state" }, "Not tried");
    const row = el("li", {}, el("span", { class: "check-label" }, label), el("span", { class: "caps" }, ...caps), state);
    return { row, codes, caps, state, works: false };
  });
  const count = el("p", { role: "status" });
  const element = el(
    "section", { class: "keyboard-check" },
    el("h2", {}, "Check your keyboard"),
    el("p", {}, "Hold the keys of one line together. A key lights up when it reaches the game. If you hold a key and it stays dark, this keyboard can't send that combination: choose other keys, or connect a second keyboard."),
    count,
    el("ul", { class: "checks" }, ...rows.map(({ row }) => row)),
  );

  const show = () => {
    for (const line of rows) {
      line.caps.forEach((cap, i) => setState(cap, "held", held.has(line.codes[i])));
      if (!line.works && line.codes.every((code) => held.has(code))) line.works = true;
      setState(line.row, "works", line.works);
      setText(line.state, line.works ? "Works" : "Not tried");
    }
    setText(count, `${rows.filter(({ works }) => works).length} of ${rows.length} work.`);
  };
  show();

  return {
    element,
    press(code: string): void {
      held.add(code);
      show();
    },
    release(code: string): void {
      held.delete(code);
      show();
    },
    clear(): void {
      held.clear();
      show();
    },
  };
}
