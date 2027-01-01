import type { SoundPlayer } from "./SoundPlayer";

// Every button of every menu sounds, also of menus that are added later.
export function addMenuSounds(player: SoundPlayer): void {
  let byKey = false;
  document.addEventListener("keydown", () => {
    byKey = true;
    setTimeout(() => (byKey = false)); // only the focus that this key moves
  }, { capture: true });
  document.addEventListener("focusin", ({ target }) => {
    if (byKey && target instanceof HTMLButtonElement) player.play("ui.move");
  });
  document.addEventListener("click", ({ target }) => {
    const button = target instanceof Element ? target.closest("button") : null;
    if (button) player.play(button.classList.contains("back") ? "ui.back" : "ui.confirm");
  }, { capture: true });
}
