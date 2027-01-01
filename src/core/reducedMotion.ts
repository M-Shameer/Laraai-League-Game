const query = window.matchMedia("(prefers-reduced-motion: reduce)");

// True when the player's system asks for less movement on screen.
export function prefersReducedMotion(): boolean {
  return query.matches;
}
