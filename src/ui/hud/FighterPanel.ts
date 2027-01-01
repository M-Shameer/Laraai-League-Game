import type { FighterConfig } from "../../data/fighterConfig";
import type { Fighter } from "../../fighters/Fighter";
import { el, replay, setState, setText, urdu } from "../dom";
import { makeStar } from "./star";

const CRITICAL = 0.25; // of the full health
const REFUSED_TIME = 1.1; // seconds that "not enough power" stays

// Face, name, health and special meter of one player. It only reads the fighter.
export class FighterPanel {
  readonly element: HTMLElement;
  private health = el("i", { class: "fill" });
  private lost = el("i", { class: "lost" });
  private percent = el("b", { class: "percent" });
  private healthBar: HTMLElement;
  private power = el("i", { class: "fill" });
  private powerBar: HTMLElement;
  private specialText = el("span");
  private shownHealth = -1;
  private shownPower = -1;
  private wins: HTMLElement;
  private shownWins = -1;
  private refused = 0;
  private refusedLeft = 0;

  constructor(
    private fighter: Fighter,
    { name, urduName, portrait, accent }: FighterConfig,
    player: 1 | 2,
    specialKey: string,
    private roundsToWin: number,
  ) {
    const { special, meterRules } = fighter.combat;
    const parts = Math.max(1, Math.round(meterRules.max / (special.meterCost ?? meterRules.max)));
    this.healthBar = el(
      "div",
      { class: "bar health", role: "meter", "aria-label": `${name}: health`, "aria-valuemin": 0, "aria-valuemax": 100, style: "--parts: 4" },
      this.lost, this.health, el("i", { class: "marks" }), this.percent,
    );
    this.powerBar = el(
      "div",
      { class: "bar power", role: "meter", "aria-label": `${name}: special power`, "aria-valuemin": 0, "aria-valuemax": 100, style: `--parts: ${parts}` },
      this.power, el("i", { class: "marks" }),
    );
    this.wins = el("ol", { class: "wins" }, ...Array.from({ length: roundsToWin }, () => el("li", {}, makeStar())));
    this.element = el(
      "section",
      { class: "panel", "data-side": player, style: `--accent: ${accent}`, "aria-label": `Player ${player}: ${name}` },
      el("div", { class: "portrait" }, el("img", { src: portrait, alt: "" })),
      el(
        "div",
        { class: "plate" },
        el("div", { class: "names" }, el("span", { class: "player" }, `P${player}`), el("span", { class: "name" }, name), urdu(urduName)),
        this.healthBar,
        el("div", { class: "power-row" }, this.powerBar, el("p", { class: "special" }, el("kbd", { class: "key" }, specialKey), " ", this.specialText), this.wins),
      ),
    );
  }

  // Call once per drawn frame.
  update(frameSeconds: number): void {
    const { combat } = this.fighter;
    const health = combat.hp / combat.maxHp;
    const power = combat.meter / combat.meterRules.max;
    const cost = combat.special.meterCost ?? 0;
    const isReady = combat.meter >= cost;

    if (health !== this.shownHealth) {
      setState(this.element, "refilling", health > this.shownHealth);
      if (health < this.shownHealth) replay(this.element, "hit");
      this.shownHealth = health;
      this.health.style.scale = `${health} 1`;
      this.lost.style.scale = `${health} 1`;
      const percent = Math.ceil(health * 100); // never 0 while the fighter is still standing
      setText(this.percent, `${percent}%`);
      this.healthBar.setAttribute("aria-valuenow", String(percent));
      setState(this.element, "critical", health <= CRITICAL);
    }
    if (power !== this.shownPower) {
      this.shownPower = power;
      this.power.style.scale = `${power} 1`;
      this.powerBar.setAttribute("aria-valuenow", String(Math.floor(power * 100)));
      setState(this.element, "ready", isReady);
    }

    if (combat.refusedPresses > this.refused) {
      this.refusedLeft = REFUSED_TIME;
      replay(this.element, "refused");
    }
    this.refused = combat.refusedPresses;
    if (this.refusedLeft > 0) {
      this.refusedLeft -= frameSeconds;
      if (this.refusedLeft <= 0) this.element.removeAttribute("data-refused");
    }
    const special = combat.special.name ?? "Special";
    setText(this.specialText, this.refusedLeft > 0 ? "Not enough power" : isReady ? `${special} ready` : special);
  }

  showWins(count: number): void {
    if (count === this.shownWins) return;
    this.shownWins = count;
    this.wins.setAttribute("aria-label", `${count} of ${this.roundsToWin} rounds won`);
    [...this.wins.children].forEach((star, i) => star.toggleAttribute("data-won", i < count));
  }
}
