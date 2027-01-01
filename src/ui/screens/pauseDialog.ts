import { el, urdu } from "../dom";
import { moveFocus } from "../menuKeys";

export type PauseChoice = "resume" | "moves" | "controls" | "settings" | "restart" | "fighters" | "menu";

const CHOICES: [PauseChoice, string][] = [
  ["resume", "Resume"],
  ["moves", "Moves"],
  ["controls", "Controls"],
  ["settings", "Settings"],
  ["restart", "Restart the match"],
  ["fighters", "Choose fighters"],
  ["menu", "Main menu"],
];

// A native dialog: the browser keeps the focus inside it and closes it with Escape.
export function openPauseDialog(chose: (choice: PauseChoice) => void): HTMLDialogElement {
  const dialog = el(
    "dialog",
    { class: "pause", "aria-labelledby": "pause-title" },
    el("h1", { class: "screen-title", id: "pause-title" }, urdu("وقفہ", "painted"), el("span", {}, "Paused")),
    el(
      "form", { method: "dialog" },
      el("ul", { class: "menu" }, ...CHOICES.map(([value, text]) => el("li", {}, el("button", { class: "menu-item", value, autofocus: value === "resume" }, text)))),
    ),
  );
  dialog.addEventListener("keydown", (event) => {
    event.stopPropagation(); // the menus behind it must not react as well
    moveFocus(dialog, event);
  });
  dialog.addEventListener("close", () => {
    const choice = (dialog.returnValue || "resume") as PauseChoice; // Escape gives no value
    dialog.remove();
    chose(choice);
  });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
