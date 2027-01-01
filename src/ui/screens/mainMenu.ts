import { el, urdu } from "../dom";
import type { Screen } from "./screen";

interface Choices {
  fight(): void;
  moves(): void;
  controls(): void;
  settings(): void;
}

export function makeMainMenu({ fight, moves, controls, settings }: Choices): Screen {
  const item = (text: string, onclick: () => void, isFirst = false) =>
    el("li", {}, el("button", { class: "menu-item", type: "button", onclick, autofocus: isFirst }, text));
  return {
    element: el(
      "main",
      { class: "screen side-screen main-menu" },
      el("h1", { class: "title" }, urdu("لڑائی لیگ", "painted"), el("span", {}, "Laraai League")),
      el("ul", { class: "menu" }, item("Fight", fight, true), item("Moves", moves), item("Controls", controls), item("Settings", settings)),
      el("p", { class: "quiet" }, "Two players on one keyboard."),
    ),
  };
}
