import type { KeyMap } from "../../input/keyMaps";
import { keyName } from "../../input/bindings";
import type { Stage } from "../../match/Stage";
import { el, setState, setText } from "../dom";
import { Announcer } from "./Announcer";
import { ComboCounter } from "./ComboCounter";
import { FighterPanel } from "./FighterPanel";
import "./hud.css";
import { makeStar } from "./star";

const LATE = 10; // the clock turns red in the last seconds

// Everything on the screen during a fight. It reads the match and never changes it.
export class Hud {
  readonly element: HTMLElement;
  private panels: FighterPanel[];
  private parts: { update(frameSeconds: number): void }[];
  private seconds = el("b");
  private timer: HTMLElement;

  constructor(
    private stage: Stage,
    keys: KeyMap[],
  ) {
    const { match, players } = stage;
    const [a, b] = match.fighters;
    const { roundsToWin } = match.rules;
    this.panels = [
      new FighterPanel(a, players[0], 1, keyName(keys[0].special[0]), roundsToWin),
      new FighterPanel(b, players[1], 2, keyName(keys[1].special[0]), roundsToWin),
    ];
    const combos = [new ComboCounter(b, 1), new ComboCounter(a, 2)];
    const announcer = new Announcer(match, players);
    this.parts = [...this.panels, ...combos, announcer];

    this.timer = el("div", { class: "timer", role: "timer", "aria-label": "Seconds left" }, makeStar(`fill="#0d2a33" stroke="#fff3d9" stroke-width="3.4" stroke-linejoin="round"`), this.seconds);
    this.element = el(
      "div",
      { class: "hud" },
      el("div", { class: "hud-top" }, this.panels[0].element, this.timer, this.panels[1].element),
      ...combos.map(({ element }) => element),
      announcer.element,
      el("p", { class: "hud-hint" }, el("kbd", { class: "key" }, "Esc"), " Pause and controls"),
    );
    this.update(0);
  }

  // Call once per drawn frame.
  update(frameSeconds: number): void {
    const { match } = this.stage;
    for (const part of this.parts) part.update(frameSeconds);
    setText(this.seconds, String(match.secondsLeft));
    setState(this.timer, "late", match.secondsLeft <= LATE);
    this.panels.forEach((panel, side) => panel.showWins(match.wins[side]));
  }
}
