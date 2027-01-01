import type { ArenaConfig } from "../../arena/arenaConfig";
import type { FighterConfig } from "../../data/fighterConfig";
import { el, urdu } from "../dom";
import type { Screen } from "./screen";

const TIPS = [
  "Low attacks go under a standing block. Crouch and block to stop them.",
  "Light, light, heavy: press the next punch while the last one still lands.",
  "Taking damage fills your power bar too. A bad round can still turn.",
  "After a blocked heavy punch the attacker is open for a moment. Hit back.",
];

export function makeLoadingScreen(arena: ArenaConfig, players: [FighterConfig, FighterConfig]): Screen {
  return {
    element: el(
      "main",
      { class: "screen loading" },
      el("img", { class: "loading-picture", src: arena.picture, alt: "" }),
      el(
        "div", { class: "versus" },
        ...players.map((player, i) =>
          el("div", { class: "versus-side", "data-side": i + 1, style: `--accent: ${player.accent}` }, el("img", { src: player.portrait, alt: "" }), urdu(player.urduName, "painted"), el("p", {}, player.name)),
        ),
      ),
      el("p", { class: "loading-text", role: "status" }, `Loading ${arena.name}…`),
      el("p", { class: "quiet" }, TIPS[Math.floor(Math.random() * TIPS.length)]),
    ),
  };
}
