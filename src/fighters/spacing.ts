import { ARENA_HALF_WIDTH } from "../config";
import type { Fighter } from "./Fighter";

// Runs after both fighters move: keeps them inside the arena,
// stops them overlapping, and turns them to face each other.
export function fixSpacing(a: Fighter, b: Fighter): void {
  keepInArena(a);
  keepInArena(b);

  // How far each one must move so they only just touch.
  let overlap = getOverlap(a, b);
  if (overlap > 0) {
    // Which side is A on? If both are at the same spot, use where A is looking.
    const side = Math.sign(a.x - b.x) || -a.facing;

    // Share the push equally...
    a.x += (side * overlap) / 2;
    b.x -= (side * overlap) / 2;

    // ...but if a wall blocks one of them, the other moves the rest of the way.
    const aBlocked = keepInArena(a);
    keepInArena(b);
    overlap = getOverlap(a, b);
    if (overlap > 0) {
      if (aBlocked) b.x -= side * overlap;
      else a.x += side * overlap;
    }
  }

  if (a.x !== b.x) {
    // An attack keeps going the way it started, even if the opponent jumps over. Only a move
    // that went through the opponent turns round.
    const side = a.x < b.x ? 1 : -1;
    if (!a.combat.attack || a.combat.hasPassed) a.facing = side;
    if (!b.combat.attack || b.combat.hasPassed) b.facing = side === 1 ? -1 : 1;
  }
}

// Returns true if the fighter was pushed back by a wall.
function keepInArena(fighter: Fighter): boolean {
  const limit = ARENA_HALF_WIDTH - fighter.stats.width / 2;
  const allowedX = Math.max(-limit, Math.min(limit, fighter.x));
  const blocked = allowedX !== fighter.x;
  fighter.x = allowedX;
  return blocked;
}

function getOverlap(a: Fighter, b: Fighter): number {
  // One is fully above the other, so a fighter can jump over.
  const passingOver = a.y >= b.y + b.height || b.y >= a.y + a.height;
  if (passingOver || a.combat.passing || b.combat.passing) return 0;

  const touchingDistance = (a.stats.width + b.stats.width) / 2;
  return Math.max(0, touchingDistance - Math.abs(a.x - b.x));
}
