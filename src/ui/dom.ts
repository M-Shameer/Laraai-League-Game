type Child = Node | string | null | undefined | false;

// Makes an element with its attributes and children. Attributes are written as in HTML;
// functions are listeners, such as { onclick: () => ... }.
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number | boolean | EventListener | null | undefined> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined || value === false) continue;
    if (typeof value === "function") element.addEventListener(name.replace(/^on/, ""), value);
    else element.setAttribute(name, value === true ? "" : String(value));
  }
  element.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

// Urdu is written from right to left and needs its own font and much higher lines.
export function urdu(text: string, className = ""): HTMLElement {
  return el("span", { class: `urdu ${className}`.trim(), lang: "ur", dir: "rtl" }, text);
}

// Changing text makes the browser lay out the page again, so only do it when it is different.
export function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

// Sets or removes data-name, which the style sheets look at.
export function setState(element: HTMLElement, name: string, isOn: boolean): void {
  if (element.hasAttribute(`data-${name}`) !== isOn) element.toggleAttribute(`data-${name}`, isOn);
}

// Plays the animation that belongs to data-name from the start, also if it is still running.
export function replay(element: HTMLElement, name: string): void {
  element.removeAttribute(`data-${name}`);
  void element.offsetWidth; // makes the browser notice that it was gone
  element.setAttribute(`data-${name}`, "");
}
