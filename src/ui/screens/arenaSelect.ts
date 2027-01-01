import type { ArenaConfig } from "../../arena/arenaConfig";
import { ARENAS, PLANNED_ARENAS } from "../../data/arenas";
import { el, setText, urdu } from "../dom";
import type { Screen } from "./screen";

interface Options {
  chosen: ArenaConfig;
  done(arena: ArenaConfig): void;
  back(): void;
}

// The picture of the arena that has the focus fills the whole screen.
export function makeArenaSelect({ chosen, done, back }: Options): Screen {
  const picture = el("div", { class: "arena-picture" });
  const urduName = el("div");
  const name = el("h2");
  const place = el("p", { class: "about" });
  const landmark = el("p");

  const show = (arena: ArenaConfig) => {
    // The new picture fades in over the old one.
    const next = el("img", { src: arena.picture, alt: "" });
    picture.append(next);
    while (picture.children.length > 2) picture.firstElementChild!.remove();
    urduName.replaceChildren(urdu(arena.urduName, "painted"));
    setText(name, arena.name);
    setText(place, `${arena.city}, ${arena.province}`);
    setText(landmark, arena.landmark);
  };

  const items = ARENAS.map((arena) =>
    el(
      "li", {},
      el("button", {
        class: "menu-item", type: "button", autofocus: arena === chosen,
        onfocus: () => show(arena), onpointerenter: ((event: Event) => (event.currentTarget as HTMLElement).focus()) as EventListener, onclick: () => done(arena),
      }, arena.name, el("small", {}, arena.city)),
    ),
  );
  const planned = PLANNED_ARENAS.map(({ name, province }) => el("li", { class: "planned" }, name, el("small", {}, `${province}, coming later`)));
  show(chosen);

  return {
    element: el(
      "main",
      { class: "screen side-screen arena-select" },
      picture,
      el("h1", { class: "screen-title" }, urdu("میدان چنیں", "painted"), el("span", {}, "Choose the arena")),
      el("ul", { class: "menu" }, ...items, ...planned),
      el("section", { class: "arena-card", "aria-live": "polite" }, urduName, name, place, landmark),
      el("button", { class: "button back", type: "button", onclick: back }, "Back"),
    ),
    back,
  };
}
