// Checks the data of every fighter and arena in the lists, so a new one with a mistake is
// found here and not in the middle of a fight.
import { ARENAS, PLANNED_ARENAS } from "../src/data/arenas";
import type { AttackData, AttackName } from "../src/data/fighterConfig";
import { FIGHTERS } from "../src/data/fighters";
import { posesOf } from "../src/data/moves";
import { check } from "./helpers";

const FILES = Object.keys(import.meta.glob("../src/assets/**/*")).map((file) => file.slice(2));
const isInProject = (address: string) => FILES.some((file) => address.endsWith(file));
const areUnique = (ids: string[]) => new Set(ids).size === ids.length;

check(areUnique(FIGHTERS.map(({ id }) => id)), "fighters have different ids");
check(areUnique([...ARENAS, ...PLANNED_ARENAS].map(({ id }) => id)), "arenas have different ids");

for (const fighter of FIGHTERS) {
  const { name, stats, attacks, moves, combo, meter } = fighter;
  check(Boolean(fighter.urduName && fighter.title && fighter.home && fighter.description), `${name}: texts are filled in`);
  check(isInProject(fighter.model) && isInProject(fighter.portrait), `${name}: model and portrait exist`);
  check(stats.crouchHeight < stats.height && stats.hurtWidth <= stats.width, `${name}: sizes make sense`);
  const all = [...Object.entries(attacks), ...moves.map(({ id, attack }) => [id, attack] as const)] as [AttackName, AttackData][];
  for (const [key, attack] of all) {
    const { startup, active, recovery, damage, hitstun, blockstun, hitbox, meterCost, counter, travel, invulnerable } = attack;
    const length = startup + active + recovery;
    check(startup > 0 && active > 0 && recovery > 0, `${name}, ${key}: has startup, active and recovery frames`);
    check(damage > 0 && damage < stats.maxHp / 2 && hitstun >= blockstun, `${name}, ${key}: damage and stun make sense`);
    check(hitbox.reach > 0 && hitbox.top > hitbox.bottom, `${name}, ${key}: can hit something`);
    check((meterCost ?? 0) <= meter.max, `${name}, ${key}: can be paid for`);
    check(Boolean(posesOf(fighter, key)), `${name}, ${key}: has poses`);
    check([counter, travel, invulnerable].every((span) => !span || (span.from < span.to && span.to <= length)), `${name}, ${key}: its special parts happen during the attack`);
    check(!counter || moves.some(({ id }) => id === counter.answer), `${name}, ${key}: the answer to a hit exists`);
  }
  check(areUnique(moves.map(({ id }) => id)), `${name}: moves have different ids`);
  const inputs = moves.filter(({ attack }) => !attack.onlyAsAnswer).map(({ input }) => [input.button, input.after, ...input.directions].join(" "));
  check(areUnique(inputs), `${name}: every move has its own keys`);
  for (const { name: move, input, attack } of moves) {
    check(Boolean(attack.onlyAsAnswer) || (input.directions.length > 0 && input.within > 0), `${name}, ${move}: needs a direction`);
    // A move inside a combo must leave time for the last hit.
    const last = combo.chain[combo.chain.length - 1].attack;
    if (input.after) check(attack.hitstun >= combo.window.to + attacks[last].startup, `${name}, ${move}: the combo can go on`);
  }
  check(combo.chain.length <= combo.maxHits + 1 && combo.damageScaling.every((k) => k > 0 && k <= 1), `${name}: combo ends and gets weaker`);
  check(combo.window.from <= combo.window.to, `${name}: combo window is open`);
}

for (const { name, urduName, city, province, landmark, picture, light, floor } of ARENAS) {
  check(Boolean(urduName && city && province && landmark), `${name}: texts are filled in`);
  check(isInProject(picture) && isInProject(light.skylight), `${name}: picture and light exist`);
  check(light.toSun[1] > 0 && floor.tile > 0, `${name}: sun is above the ground and the floor has a size`);
}
