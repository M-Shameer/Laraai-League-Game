import type { CommandMove, FighterConfig } from "../../data/fighterConfig";
import { keyName } from "../../input/bindings";
import type { KeyAction, KeyMap } from "../../input/keyMaps";
import { el, urdu } from "../dom";
import type { Screen } from "./screen";

interface Options {
  players: [FighterConfig, FighterConfig];
  maps: KeyMap[];
  back(): void;
}

// The moves of both fighters with the keys of each player, read from the fighters' data.
export function makeMovesScreen({ players, maps, back }: Options): Screen {
  return {
    element: el(
      "main",
      { class: "screen controls moves" },
      el("h1", { class: "screen-title" }, urdu("داؤ پیچ", "painted"), el("span", {}, "Moves")),
      ...players.map((fighter, side) => makeList(fighter, maps[side], side)),
      el("p", { class: "quiet moves-note" }, "Keys with a + are held together, the others come one after the other. Forward is always towards the opponent: when the fighters have changed sides, use the other direction."),
      el("div", { class: "actions" }, el("button", { class: "button back", type: "button", onclick: back, autofocus: true }, "Back")),
    ),
    back,
  };
}

function makeList(fighter: FighterConfig, map: KeyMap, side: number): HTMLElement {
  const { attacks, combo, moves } = fighter;
  const forward: KeyAction = side === 0 ? "right" : "left";
  const back: KeyAction = side === 0 ? "left" : "right";
  const cap = (action: KeyAction) => el("kbd", { class: "key" }, keyName(map[action][0]));
  const row = (name: string, cost: number | undefined, ...keys: (Node | string)[]) =>
    el("li", {}, el("span", {}, name, cost ? el("small", {}, `${cost} power`) : null), el("span", { class: "caps" }, ...keys));

  const keysOf = ({ input: { after, directions, button } }: CommandMove) => {
    const keys: (Node | string)[] = after ? [cap(after)] : [];
    directions.forEach((way, i) => {
      keys.push(cap(way === "forward" ? forward : way === "back" ? back : "crouch"));
      if (i === directions.length - 1) keys.push("+");
    });
    return [...keys, cap(button)];
  };

  return el(
    "section", { class: "help", style: `--accent: ${fighter.accent}` },
    el("h2", {}, `Player ${side + 1}: ${fighter.name}`),
    el(
      "ul", {},
      row("Combo", undefined, ...combo.chain.map(({ attack }) => cap(attack))),
      ...moves.filter(({ attack }) => !attack.onlyAsAnswer).map((move) => row(move.name, move.attack.meterCost, ...keysOf(move))),
      row(attacks.special.name ?? "Special", attacks.special.meterCost, cap("special")),
    ),
  );
}
