// One full page of the menus. App shows one at a time and passes it the keyboard.
export interface Screen {
  element: HTMLElement;
  // Returns true if it used the key. Otherwise the arrow keys move between the buttons,
  // and Escape goes back.
  onKey?(event: KeyboardEvent): boolean;
  back?(): void;
  close?(): void; // called when the screen goes away
}
