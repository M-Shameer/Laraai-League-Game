import { el, setText } from "./dom";

// While another window or the address bar has the keyboard, the game gets no keys at
// all. That feels like broken controls, so say what is wrong and how to fix it.
export function createFocusNotice(): void {
  const notice = el("p", { class: "focus-notice", role: "status" });
  document.body.append(notice);
  const update = () => setText(notice, document.hasFocus() ? "" : "Keyboard is off. Click the game to play.");
  window.addEventListener("focus", update);
  window.addEventListener("blur", update);
  update();
}
