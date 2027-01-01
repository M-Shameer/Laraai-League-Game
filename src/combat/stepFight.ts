import type { AttackData, AttackName } from "../data/fighterConfig";
import type { Fighter } from "../fighters/Fighter";
import { fixSpacing } from "../fighters/spacing";
import { NO_COMMANDS, type Commands } from "../input/commands";
import { getHitbox, getHurtbox, getOverlapBox } from "./boxes";

const BLOCKED_IMPACT = 0.5; // a blocked attack feels half as heavy

// Tells the visuals that an attack landed: where, which way and how heavily.
export interface HitEvent {
  attacker: Fighter;
  defender: Fighter;
  attackName: AttackName;
  x: number;
  y: number;
  blocked: boolean;
  countered: boolean; // caught by the defender, who strikes back
  direction: number; // -1 or 1, away from the attacker
  impact: number; // length of the freeze in frames
}

interface Hit extends HitEvent {
  attack: AttackData;
}

// One logic update of the whole fight. Returns the attacks that landed.
export function stepFight(
  a: Fighter,
  b: Fighter,
  commandsA: Commands,
  commandsB: Commands,
): HitEvent[] {
  // After a knockout nobody can act, but falls and animations still finish.
  const over = a.combat.knockedOut || b.combat.knockedOut;
  if (over) commandsA = commandsB = NO_COMMANDS;

  // Both fighters always freeze together.
  if (a.combat.freezeLeft > 0) {
    a.hold(commandsA);
    b.hold(commandsB);
    return [];
  }

  a.update(commandsA);
  b.update(commandsB);
  fixSpacing(a, b);
  if (over) return [];

  // Find both hits before applying either, so attacks that land on the same
  // frame both count and neither player gets an advantage.
  const hits = [findHit(a, b), findHit(b, a)].filter((hit) => hit !== null);
  for (const hit of hits) {
    applyHit(hit);
    const freeze = Math.max(a.combat.freezeLeft, hit.impact);
    a.combat.freezeLeft = b.combat.freezeLeft = freeze;
  }
  return hits;
}

function applyHit({ attacker, defender, attack, blocked, direction }: Hit): void {
  const from = attacker.combat;
  const to = defender.combat;
  const { answer } = to;
  if (answer) {
    from.hasHit = true;
    defender.answer(answer, attacker);
    return;
  }
  const hpBefore = to.hp;
  from.landAttack(blocked);
  defender.takeHit(attack, from.scaleDamage(attack.damage, to.hitsTaken), direction, blocked);

  const lost = hpBefore - to.hp;
  // An attack that costs meter must not pay for the next one.
  if (!attack.meterCost) from.gainMeter(lost * from.meterRules.perDamageDealt);
  to.gainMeter(lost * to.meterRules.perDamageTaken);
  if (to.knockedOut) from.clearBuffer(); // no follow-up on a beaten opponent
}

function findHit(attacker: Fighter, defender: Fighter): Hit | null {
  const { attack, attackName, hasHit } = attacker.combat;
  const hitbox = getHitbox(attacker);
  if (!attack || !attackName || !hitbox || hasHit || attack.harmless) return null;
  if (defender.combat.untouchable) return null;
  // The combo limit: no attack can hit again until the defender has recovered.
  if (defender.combat.hitsTaken >= attacker.combat.combo.maxHits) return null;

  const contact = getOverlapBox(hitbox, getHurtbox(defender));
  if (!contact) return null;
  const countered = defender.combat.answer !== null;
  const blocked = !countered && defender.canBlock(attack);
  // An attack that goes all the way round pushes an opponent behind it backwards.
  const isBehind = (defender.x - attacker.x) * attacker.facing < 0;
  const direction = attack.hitbox.back && isBehind ? -attacker.facing : attacker.facing;
  return {
    attacker,
    attackName,
    defender,
    attack,
    blocked,
    countered,
    direction,
    impact: Math.ceil(attack.impact * (blocked ? BLOCKED_IMPACT : 1)),
    x: (contact.left + contact.right) / 2,
    y: (contact.bottom + contact.top) / 2,
  };
}
