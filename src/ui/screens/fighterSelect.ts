import type { FighterConfig } from "../../data/fighterConfig";
import { FIGHTERS, PLANNED_FIGHTERS } from "../../data/fighters";
import { keyName } from "../../input/bindings";
import type { KeyMap } from "../../input/keyMaps";
import { el, setState, setText, urdu } from "../dom";
import type { Screen } from "./screen";

interface Options {
  chosen: [FighterConfig, FighterConfig];
  keys: KeyMap[];
  changed(chosen: [FighterConfig, FighterConfig]): void; // to show them in the arena
  done(chosen: [FighterConfig, FighterConfig]): void;
  back(): void;
}

// Both players choose at the same time, each with their own keys. A mouse works too.
export function makeFighterSelect({ chosen: first, keys, changed, done, back }: Options): Screen {
  const chosen: [FighterConfig, FighterConfig] = [...first];
  const isReady = [false, false];

  const tiles = FIGHTERS.map((fighter) =>
    el(
      "button",
      { class: "tile", type: "button", style: `--accent: ${fighter.accent}`, "aria-label": `Choose ${fighter.name}`, onclick: () => pickWithMouse(fighter) },
      el("img", { src: fighter.portrait, alt: "" }),
      el("span", { class: "tile-name" }, fighter.name),
      el("span", { class: "mark mark-1" }, "P1"),
      el("span", { class: "mark mark-2" }, "P2"),
    ),
  );
  const planned = PLANNED_FIGHTERS.map(({ name, urduName }) =>
    el("div", { class: "tile planned" }, urdu(urduName), el("span", { class: "tile-name" }, name), el("span", { class: "quiet" }, "Coming later")),
  );
  const cards = [makeCard(1), makeCard(2)];
  const element = el(
    "main",
    { class: "screen fighter-select" },
    el("h1", { class: "screen-title" }, urdu("کھلاڑی چنیں", "painted"), el("span", {}, "Choose your fighters")),
    cards[0].element,
    cards[1].element,
    el("div", { class: "tiles" }, ...tiles, ...planned),
    el("button", { class: "button back", type: "button", onclick: back }, "Back"),
  );
  show();

  function makeCard(player: 1 | 2) {
    const side = player - 1;
    const [urduLine, name, about, text, stats, hint] = ["div", "h2", "p", "p", "dl", "p"].map((tag) => el(tag as "p"));
    const ready = el("button", { class: "button", type: "button", onclick: () => setReady(side, !isReady[side]) });
    about.className = "about";
    stats.className = "stats";
    hint.className = "quiet";
    const card = el("section", { class: "card", "data-side": player, "aria-live": "polite" }, urduLine, name, about, text, stats, ready, hint);
    return {
      element: card,
      show(): void {
        const fighter = chosen[side];
        card.style.setProperty("--accent", fighter.accent);
        urduLine.replaceChildren(urdu(fighter.urduName, "painted"));
        setText(name, fighter.name);
        setText(about, `${fighter.title}, ${fighter.home}`);
        setText(text, fighter.description);
        stats.replaceChildren(
          ...Object.entries(rate(fighter)).flatMap(([label, value]) => [
            el("dt", {}, label),
            el("dd", {}, el("span", { class: "stat", role: "img", "aria-label": `${Math.round(value * 100)} percent` }, el("i", { style: `scale: ${value.toFixed(2)} 1` }))),
          ]),
        );
        setText(ready, isReady[side] ? "Ready" : `Player ${player}: take ${fighter.name}`);
        ready.setAttribute("aria-pressed", String(isReady[side]));
        const map = keys[side];
        setText(hint, isReady[side] ? `${keyName(map.light[0])} to change` : `${keyName(map.left[0])} and ${keyName(map.right[0])} to choose, ${keyName(map.light[0])} when ready`);
        setState(card, "ready", isReady[side]);
      },
    };
  }

  function show(): void {
    for (const card of cards) card.show();
    tiles.forEach((tile, i) => {
      setState(tile, "p1", chosen[0] === FIGHTERS[i]);
      setState(tile, "p2", chosen[1] === FIGHTERS[i]);
    });
  }

  function choose(side: number, fighter: FighterConfig): void {
    if (chosen[side] === fighter || isReady[side]) return;
    chosen[side] = fighter;
    show();
    changed(chosen);
  }

  function setReady(side: number, ready: boolean): void {
    isReady[side] = ready;
    show();
    if (isReady[0] && isReady[1]) done(chosen);
  }

  // With a mouse, the first click is for player 1 and the next one for player 2.
  function pickWithMouse(fighter: FighterConfig): void {
    const side = isReady[0] ? 1 : 0;
    if (isReady[side]) return;
    choose(side, fighter);
    setReady(side, true);
  }

  return {
    element,
    back,
    onKey(event) {
      for (const [side, map] of keys.entries()) {
        const step = map.left.includes(event.code) ? -1 : map.right.includes(event.code) ? 1 : 0;
        if (step !== 0) {
          const next = (FIGHTERS.indexOf(chosen[side]) + step + FIGHTERS.length) % FIGHTERS.length;
          choose(side, FIGHTERS[next]);
          return true;
        }
        if (map.light.includes(event.code) && !event.repeat) {
          setReady(side, !isReady[side]);
          return true;
        }
      }
      return false;
    },
  };
}

// Compares a fighter with the best one in each point, from the numbers the rules use.
function rate(fighter: FighterConfig): Record<string, number> {
  const measures: Record<string, (config: FighterConfig) => number> = {
    Health: ({ stats }) => stats.maxHp,
    Speed: ({ stats }) => stats.walkSpeed,
    Reach: ({ attacks }) => Math.max(attacks.light.hitbox.reach, attacks.heavy.hitbox.reach, attacks.kick.hitbox.reach),
    Power: ({ attacks }) => attacks.heavy.damage + attacks.special.damage,
  };
  return Object.fromEntries(
    Object.entries(measures).map(([name, measure]) => [name, measure(fighter) / Math.max(...FIGHTERS.map(measure))]),
  );
}
