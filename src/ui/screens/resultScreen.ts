import type { Stage } from "../../match/Stage";
import { el, urdu } from "../dom";
import type { Screen } from "./screen";

interface Choices {
  again(): void;
  fighters(): void;
  arena(): void;
  menu(): void;
}

// After the match: who won, next to the winner in the arena.
export function makeResultScreen({ match, players }: Stage, { again, fighters, arena, menu }: Choices): Screen {
  const { winner, wins } = match;
  const item = (text: string, onclick: () => void, isFirst = false) =>
    el("li", {}, el("button", { class: "menu-item", type: "button", onclick, autofocus: isFirst }, text));
  const headline =
    winner === null
      ? [urdu("مقابلہ برابر", "painted"), el("span", {}, "Nobody wins this one")]
      : [urdu(players[winner].urduName, "painted"), el("span", {}, `${players[winner].name} wins`)];
  const score = winner === null ? `${wins[0]} : ${wins[1]}` : `Player ${winner + 1}, ${wins[winner]} rounds to ${wins[1 - winner]}`;
  return {
    element: el(
      "main",
      // The menu stands on the side of the loser, so the winner is never covered.
      { class: "screen side-screen result", "data-side": winner === 0 ? "right" : "left" },
      el("h1", { class: "title" }, ...headline),
      el("p", { class: "about" }, score),
      el("ul", { class: "menu" }, item("Fight again", again, true), item("Choose fighters", fighters), item("Choose the arena", arena), item("Main menu", menu)),
    ),
  };
}
