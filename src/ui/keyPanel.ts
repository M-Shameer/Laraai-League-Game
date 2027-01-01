import type { Fighter } from "../fighters/Fighter";
import { ACTION_NAMES, ACTIONS, keyName } from "../input/bindings";
import type { KeyAction, KeyMap } from "../input/keyMaps";
import type { PlayerKeys } from "../input/PlayerKeys";
import { el, setText } from "./dom";
import "./keyPanel.css";

const KEPT = 30; // results used for the average
const GIVE_UP = 700; // milliseconds without the action before a press counts as unused

interface Press {
  action: KeyAction;
  time: number; // when the browser got the key, not when we saw it
  waits: boolean; // the fighter couldn't act yet, so waiting is part of the rules
  actedAt: number; // -1 = not yet
}

interface Panel {
  fighter: Fighter;
  keys: PlayerKeys;
  map: KeyMap;
  sent: Set<string>; // keys that are down according to the browser
  presses: Press[]; // still waiting for their action
  delays: number[]; // key to screen, only for presses that could act at once
  last: string;
  lines: Record<LineName, HTMLElement>;
}

const LINES = { sent: "Keyboard sends", used: "Game uses", action: "Doing", waiting: "Waiting", delay: "Key to screen" };
type LineName = keyof typeof LINES;

// Shows for both players which keys arrive and what the game makes of them. When a key is
// missing in the first line, the keyboard or Windows never sent it. When it is there but
// not in the second line, the mistake is in the game. The game plays the same without it.
export class KeyPanel {
  readonly element: HTMLElement;
  private panels: Panel[];
  private lastEvent = el("p", {}, "No key yet");
  private isOpen = true;

  constructor(fighters: Fighter[], keys: PlayerKeys[], maps: KeyMap[]) {
    this.panels = fighters.map((fighter, i) => {
      const lines = Object.fromEntries(Object.keys(LINES).map((name) => [name, el("dd")])) as Panel["lines"];
      return { fighter, keys: keys[i], map: maps[i], sent: new Set<string>(), presses: [], delays: [], last: "", lines };
    });
    this.element = el(
      "aside", { class: "key-panel", "aria-label": "Key display" },
      ...this.panels.map(({ lines }, i) =>
        el("section", {}, el("h2", {}, `Player ${i + 1}`), el("dl", {}, ...Object.entries(LINES).flatMap(([name, label]) => [el("dt", {}, label), lines[name as LineName]]))),
      ),
      this.lastEvent,
    );
    window.addEventListener("keydown", this.onDown, true);
    window.addEventListener("keyup", this.onUp, true);
    window.addEventListener("blur", this.onBlur);
  }

  close(): void {
    this.isOpen = false;
    window.removeEventListener("keydown", this.onDown, true);
    window.removeEventListener("keyup", this.onUp, true);
    window.removeEventListener("blur", this.onBlur);
    this.element.remove();
  }

  // Call after every logic update.
  step(): void {
    const now = performance.now();
    for (const { presses, fighter } of this.panels) {
      const press = presses.find((entry) => entry.actedAt < 0 && isDoing(fighter, entry.action));
      if (press) press.actedAt = now;
    }
  }

  // Call after a frame has been drawn.
  drawn(): void {
    if (!this.isOpen) return;
    const now = performance.now();
    for (const panel of this.panels) {
      const { fighter, keys, map, sent, lines } = panel;
      for (const press of panel.presses) if (press.actedAt >= 0) finish(panel, press, now);
      panel.presses = panel.presses.filter((press) => press.actedAt < 0 && now - press.time <= GIVE_UP);
      const used = ACTIONS.filter((action) => map[action].some((code) => keys.held.includes(code)));
      setText(lines.sent, [...sent].map(keyName).join(" + ") || "nothing");
      setText(lines.used, used.map((action) => ACTION_NAMES[action].toLowerCase()).join(" + ") || "nothing");
      setText(lines.action, describe(fighter));
      setText(lines.waiting, fighter.waitingFor ?? "nothing");
      const average = panel.delays.reduce((sum, delay) => sum + delay, 0) / (panel.delays.length || 1);
      setText(lines.delay, panel.last ? `${panel.last}, average ${average.toFixed(0)} ms` : "press a key");
    }
  }

  private onDown = (event: KeyboardEvent): void => {
    if (event.repeat) return;
    setText(this.lastEvent, `Last event: ${event.code || event.key} down`);
    for (const panel of this.panels) {
      const action = ACTIONS.find((name) => panel.map[name].includes(event.code));
      if (!action) continue;
      panel.sent.add(event.code);
      panel.presses.push({ action, time: event.timeStamp, waits: isBusy(panel.fighter), actedAt: -1 });
    }
  };

  private onUp = (event: KeyboardEvent): void => {
    setText(this.lastEvent, `Last event: ${event.code || event.key} up`);
    for (const { sent } of this.panels) sent.delete(event.code);
  };

  private onBlur = (): void => {
    setText(this.lastEvent, "Last event: the window lost the keyboard");
    for (const { sent } of this.panels) sent.clear();
  };
}

function finish(panel: Panel, { action, time, waits }: Press, now: number): void {
  const delay = now - time;
  panel.last = `${ACTION_NAMES[action].toLowerCase()} ${delay.toFixed(0)} ms${waits ? " (had to wait)" : ""}`;
  if (waits) return;
  panel.delays.push(delay);
  if (panel.delays.length > KEPT) panel.delays.shift();
}

// In these states the rules make a new action wait, however quick the keyboard is.
function isBusy({ combat, onGround, dashing }: Fighter): boolean {
  return !!combat.attack || !!combat.stun || combat.freezeLeft > 0 || !onGround || dashing;
}

function isDoing(fighter: Fighter, action: KeyAction): boolean {
  const { combat, onGround, crouching, dashing, guarding, heldDirection } = fighter;
  const canWalk = !combat.attack && !combat.stun && combat.freezeLeft === 0;
  if (action === "left") return canWalk && heldDirection < 0; // also when the opponent is in the way
  if (action === "right") return canWalk && heldDirection > 0;
  if (action === "jump") return !onGround;
  if (action === "crouch") return crouching;
  if (action === "dash") return dashing;
  if (action === "block") return guarding;
  return combat.attackButton === action && combat.attackFrame <= 1;
}

function describe(fighter: Fighter): string {
  const { combat, onGround, crouching, dashing, guarding, x, previousX } = fighter;
  if (combat.knockedOut) return "knocked out";
  if (combat.stun === "hit") return "hit";
  if (combat.stun === "block") return "blocked an attack";
  if (combat.attack) {
    const { startup, active } = combat.attack;
    const phase = combat.attackFrame <= startup ? "starting" : combat.attackFrame <= startup + active ? "can hit" : "recovering";
    return `${combat.attackName}, ${phase}`;
  }
  if (!onGround) return "in the air";
  if (dashing) return "dashing";
  if (guarding) return crouching ? "crouching guard" : "guard";
  if (crouching) return "crouching";
  return x !== previousX ? "walking" : "standing";
}
