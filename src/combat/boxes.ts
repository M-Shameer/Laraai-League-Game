import type { Fighter } from "../fighters/Fighter";

// A flat rectangle in the arena, in metres.
export interface Box {
  left: number;
  right: number;
  bottom: number;
  top: number;
}

// Where a fighter can be hit. Separate from the wider body used for spacing.
export function getHurtbox(f: Fighter): Box {
  const half = f.stats.hurtWidth / 2;
  return { left: f.x - half, right: f.x + half, bottom: f.y, top: f.y + f.height };
}

// Where a fighter's attack can hit. Only exists during the active frames.
export function getHitbox(f: Fighter): Box | null {
  const { attack, attackIsActive } = f.combat;
  if (!attack || !attackIsActive) return null;
  const { reach, back = 0, bottom, top } = attack.hitbox;
  const front = f.x + f.facing * reach;
  const rear = f.x - f.facing * back;
  return {
    left: Math.min(rear, front),
    right: Math.max(rear, front),
    bottom: f.y + bottom,
    top: f.y + top,
  };
}

// The shared part of two boxes, or null if they don't touch.
export function getOverlapBox(a: Box, b: Box): Box | null {
  const left = Math.max(a.left, b.left);
  const right = Math.min(a.right, b.right);
  const bottom = Math.max(a.bottom, b.bottom);
  const top = Math.min(a.top, b.top);
  return left < right && bottom < top ? { left, right, bottom, top } : null;
}
