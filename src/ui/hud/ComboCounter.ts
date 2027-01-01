import type { Fighter } from "../../fighters/Fighter";
import { el, replay, setState, setText } from "../dom";

const STAYS = 0.9; // seconds after the combo ended

// Counts the hits a player lands without a break.
export class ComboCounter {
  readonly element: HTMLElement;
  private hits = el("b");
  private damage = el("p");
  private shown = 0;
  private timeLeft = 0;
  private healthBefore: number;
  private startHealth: number;

  // victim: the fighter who takes the hits
  constructor(
    private victim: Fighter,
    player: 1 | 2,
  ) {
    this.element = el("div", { class: "combo", "data-side": player }, this.hits, " ", el("span", {}, "hits"), this.damage);
    this.healthBefore = this.startHealth = victim.combat.hp;
  }

  update(frameSeconds: number): void {
    const { hitsTaken, hp } = this.victim.combat;
    if (hitsTaken === 0) this.startHealth = hp;
    if (hitsTaken >= 2 && hitsTaken !== this.shown) {
      this.shown = hitsTaken;
      this.timeLeft = STAYS;
      setText(this.hits, String(hitsTaken));
      replay(this.element, "pop");
    }
    if (hitsTaken >= 2) {
      this.timeLeft = STAYS;
      if (hp !== this.healthBefore) setText(this.damage, `${Math.round(this.startHealth - hp)} damage`);
    } else {
      this.timeLeft -= frameSeconds;
      if (this.timeLeft <= 0) this.shown = 0;
    }
    this.healthBefore = hp;
    setState(this.element, "shown", this.timeLeft > 0 && this.shown >= 2);
  }
}
