// Lets the arrow keys and W, A, S, D move between the buttons of a menu. Enter and the
// space bar press the button that has the focus; the browser does that by itself.

const WAYS: Record<string, [x: number, y: number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
};

export function moveFocus(container: HTMLElement, event: KeyboardEvent): void {
  const way = WAYS[event.code];
  if (!way || event.ctrlKey || event.altKey || event.metaKey) return;
  event.preventDefault();
  const buttons = [...container.querySelectorAll<HTMLElement>("button:not(:disabled)")].filter((button) => button.offsetParent !== null);
  const current = buttons.find((button) => button === document.activeElement);
  const next = current ? findNext(current, buttons, way) : buttons[0];
  next?.focus();
  next?.scrollIntoView({ block: "nearest" });
}

// The closest button that way. Buttons in the same row or column come first.
function findNext(current: HTMLElement, buttons: HTMLElement[], [x, y]: [number, number]): HTMLElement | null {
  const from = middle(current);
  let best: HTMLElement | null = null;
  let least = Infinity;
  for (const button of buttons) {
    if (button === current) continue;
    const to = middle(button);
    const ahead = (to.x - from.x) * x + (to.y - from.y) * y;
    const aside = Math.abs((to.x - from.x) * y) + Math.abs((to.y - from.y) * x);
    if (ahead < 4) continue;
    const cost = ahead + aside * 2.5;
    if (cost < least) [best, least] = [button, cost];
  }
  return best;
}

function middle(element: HTMLElement): { x: number; y: number } {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}
