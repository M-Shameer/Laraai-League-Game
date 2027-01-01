import { ACTION_NAMES, ACTIONS, defaultMaps, keyName, rebind, whyNotAllowed } from "../../input/bindings";
import type { KeyAction, KeyMap } from "../../input/keyMaps";
import { el, setText, urdu } from "../dom";
import { makeKeyboardCheck } from "./keyboardCheck";
import type { Screen } from "./screen";

interface Options {
  maps: KeyMap[];
  changed(maps: KeyMap[]): void;
  back(): void;
}

// Shows the keys of both players, changes them, and checks what the keyboard can send.
export function makeControlsScreen({ maps: first, changed, back }: Options): Screen {
  let maps = first;
  let waiting: { player: number; action: KeyAction; button: HTMLButtonElement } | null = null;
  let check: ReturnType<typeof makeKeyboardCheck> | null = null;

  const message = el("p", { class: "message", role: "status" }, "Choose a key to change it.");
  const undo = el("button", { class: "button", type: "button", hidden: true }, "Undo");
  const side = el("div", { class: "controls-side" });

  const buttons = ACTIONS.map((action) =>
    [0, 1].map((player) => {
      const button = el("button", { class: "button key-button", type: "button", onclick: () => listen(player, action, button) });
      return button;
    }),
  );
  const table = el(
    "table", { class: "key-table" },
    el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Action"), el("th", { scope: "col" }, "Player 1"), el("th", { scope: "col" }, "Player 2"))),
    el("tbody", {}, ...ACTIONS.map((action, i) => el("tr", {}, el("th", { scope: "row" }, ACTION_NAMES[action]), el("td", {}, buttons[i][0]), el("td", {}, buttons[i][1])))),
  );

  function show(): void {
    ACTIONS.forEach((action, i) =>
      buttons[i].forEach((button, player) => {
        const isWaiting = waiting?.button === button;
        const names = maps[player][action].map(keyName).join(" or ");
        setText(button, isWaiting ? "Press a key" : names);
        button.setAttribute("aria-label", `Player ${player + 1}, ${ACTION_NAMES[action]}: ${isWaiting ? "press a key" : names}`);
        button.toggleAttribute("data-waiting", isWaiting);
      }),
    );
  }

  function listen(player: number, action: KeyAction, button: HTMLButtonElement): void {
    waiting = { player, action, button };
    setText(message, `Press the new key for ${ACTION_NAMES[action].toLowerCase()} of player ${player + 1}. Esc keeps the old one.`);
    undo.hidden = true;
    show();
  }

  function use(next: KeyMap[], text: string): void {
    const before = maps;
    maps = next;
    changed(maps);
    setText(message, text);
    undo.hidden = false;
    undo.onclick = () => {
      maps = before;
      changed(maps);
      setText(message, "The old keys are back.");
      undo.hidden = true;
      show();
      buttons[0][0].focus();
    };
    show();
  }

  function setKey(code: string): void {
    if (!waiting) return;
    const { player, action } = waiting;
    waiting = null;
    const reason = whyNotAllowed(code);
    if (code === "Escape" || reason) {
      setText(message, code === "Escape" ? "Nothing changed." : `${keyName(code)} can't be used: ${reason}.`);
      show();
      return;
    }
    const { maps: next, swapped } = rebind(maps, player, action, code);
    const text = `Player ${player + 1}: ${ACTION_NAMES[action].toLowerCase()} is now ${keyName(code)}.`;
    use(next, swapped ? `${text} ${ACTION_NAMES[swapped.action]} of player ${swapped.player + 1} got ${keyName(next[swapped.player][swapped.action][0])}.` : text);
  }

  function setCheck(isOn: boolean): void {
    check = isOn ? makeKeyboardCheck(maps) : null;
    side.replaceChildren(check?.element ?? help(maps));
    setText(checkButton, isOn ? "Stop the check" : "Check my keyboard");
    checkButton.setAttribute("aria-pressed", String(isOn));
    if (isOn) checkButton.focus();
  }

  const release = (event: KeyboardEvent) => check?.release(event.code);
  const clear = () => check?.clear();
  window.addEventListener("keyup", release);
  window.addEventListener("blur", clear);

  const checkButton = el("button", { class: "button", type: "button", onclick: () => setCheck(!check) });
  const element = el(
    "main",
    { class: "screen controls" },
    el("h1", { class: "screen-title" }, urdu("کنٹرولز", "painted"), el("span", {}, "Controls")),
    table,
    side,
    el("div", { class: "message-row" }, message, undo),
    el(
      "div", { class: "actions" },
      el("button", { class: "button back", type: "button", onclick: back, autofocus: true }, "Back"),
      el("button", { class: "button", type: "button", onclick: () => use(defaultMaps(), "Both players have the normal keys again.") }, "Use the normal keys"),
      checkButton,
    ),
  );
  show();
  setCheck(false);

  return {
    element,
    back,
    onKey(event) {
      if (waiting) {
        event.preventDefault();
        if (!event.repeat) setKey(event.code);
        return true;
      }
      if (check && event.code !== "Escape" && event.code !== "Tab") {
        event.preventDefault();
        check.press(event.code);
        return true;
      }
      if (check && event.code === "Escape") {
        setCheck(false);
        return true;
      }
      return false;
    },
    close: () => {
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", clear);
    },
  };
}

// What pressing keys together does.
function help(maps: KeyMap[]): HTMLElement {
  const keys = (player: number, ...actions: KeyAction[]) => el("span", { class: "caps" }, ...actions.map((action) => el("kbd", { class: "key" }, keyName(maps[player][action][0]))));
  const line = (what: string, ...actions: KeyAction[]) => el("li", {}, el("span", {}, what), keys(0, ...actions), keys(1, ...actions));
  return el(
    "section", { class: "help" },
    el("h2", {}, "Keys together"),
    el(
      "ul", {},
      line("Combo", "light", "light", "heavy"),
      line("Attack while walking or dashing", "right", "heavy"),
      line("Low kick", "crouch", "kick"),
      line("Kick in the air", "jump", "kick"),
      line("Block standing, against punches and kicks", "block"),
      line("Block crouching, against low attacks", "crouch", "block"),
    ),
    el("p", { class: "quiet" }, "Holding away from the opponent blocks too. The special needs a full part of the power bar, which fills when you give or take damage."),
  );
}
