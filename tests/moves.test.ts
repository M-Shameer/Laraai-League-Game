import { FIGHTERS } from "../src/data/fighters";
import { check, type Duel, forEverySide } from "./helpers";
import type { CommandMove } from "../src/data/fighterConfig";
import type { KeyAction } from "../src/input/keyMaps";

// Every combination move of every fighter, for both players and on both sides.

const NEAR = 1.05;
type Ways = { toward: KeyAction; away: KeyAction };
const keyFor = (way: CommandMove["input"]["directions"][number], { toward, away }: Ways): KeyAction =>
  way === "forward" ? toward : way === "back" ? away : "crouch";

// Presses the keys of a move, each a little after the one before.
function enter(duel: Duel, player: number, { input }: CommandMove, ways: Ways, gap = 2): void {
  const me = duel.fighters[player];
  if (input.after) {
    duel.press(player, input.after);
    duel.until(() => me.combat.hasHit);
    duel.release(player, input.after);
    duel.run(1);
  }
  input.directions.forEach((way, i) => {
    duel.press(player, keyFor(way, ways));
    if (i < input.directions.length - 1) duel.run(gap);
  });
  duel.press(player, input.button);
}

for (const config of FIGHTERS) {
  const pair = [config, config];
  for (const move of config.moves) {
    const { id, attack, input } = move;
    if (attack.onlyAsAnswer) continue;
    const what = `${config.name}, ${move.name}`;

    forEverySide(NEAR, (duel, player, name, ways) => {
      const [me, other] = [duel.fighters[player], duel.fighters[1 - player]];
      me.combat.meter = 100;
      enter(duel, player, move, ways);
      const hpBefore = other.combat.hp;
      const hits = duel.run(1);
      check(me.combat.attackName === id || duel.until(() => me.combat.attackName === id, 20) > 0, `${name}: ${what} starts`);
      check(me.combat.meter <= 100 - (attack.meterCost ?? 0), `${name}: ${what} takes its meter`);
      let frames = 0;
      while (me.combat.attackName === id && frames++ < 100) hits.push(...duel.run(1));
      const mine = hits.filter((hit) => hit.attackName === id);
      check(frames < 100, `${name}: ${what} ends`);
      check(mine.length === (attack.harmless ? 0 : 1), `${name}: ${what} hits ${mine.length} times`);
      if (!attack.harmless) check(other.combat.hp < hpBefore, `${name}: ${what} hurts`);
    }, pair);

    // Without meter nothing happens.
    if (attack.meterCost) {
      forEverySide(4, (duel, player, name, ways) => {
        const me = duel.fighters[player];
        me.combat.meter = attack.meterCost! - 1;
        enter(duel, player, move, ways);
        check(duel.until(() => me.combat.attack !== null, 12) < 0, `${name}: ${what} needs its meter`);
      }, pair);
    }

    // The keys of one move never land together: the button may even come first.
    if (input.directions.length === 1 && !input.after) {
      for (const late of [1, 2, 3]) {
        forEverySide(4, (duel, player, name, ways) => {
          const me = duel.fighters[player];
          me.combat.meter = 100;
          duel.press(player, input.button);
          duel.run(late);
          duel.press(player, keyFor(input.directions[0], ways));
          duel.run(2);
          check(me.combat.attackName === id, `${name}: ${what}, direction ${late} later`);
          check(me.combat.meter === 100 - (attack.meterCost ?? 0), `${name}: ${what}, direction ${late} later, is paid for once`);
        }, pair);
      }
    }

    // Down too long ago isn't part of the move any more.
    if (input.directions.length === 2) {
      forEverySide(4, (duel, player, name, ways) => {
        const me = duel.fighters[player];
        me.combat.meter = 100;
        duel.press(player, "crouch");
        duel.run(3);
        duel.release(player, "crouch");
        duel.run(input.within + 2);
        duel.press(player, ways.toward, input.button);
        duel.run(5);
        check(me.combat.attackName !== id && me.combat.attack !== null, `${name}: ${what} doesn't come from an old press`);
      }, pair);
    }
  }

  // The plain buttons still give the plain attacks.
  for (const button of ["light", "heavy", "kick", "low", "special"] as const) {
    forEverySide(4, (duel, player, name) => {
      const me = duel.fighters[player];
      me.combat.meter = 100;
      duel.press(player, button);
      duel.run(5);
      check(me.combat.attackName === button, `${name}: ${config.name}, ${button} alone`);
    }, pair);
  }

  // The whole combination: light, forward + light, heavy.
  forEverySide(NEAR, (duel, player, name, { toward }) => {
    const me = duel.fighters[player];
    const seen: string[] = [];
    const link = config.moves.find(({ input }) => input.after === "light")!;
    const keys = [["light"], [toward, "light"], ["heavy"]] as KeyAction[][];
    for (const [i, step] of keys.entries()) {
      if (i > 0) duel.until(() => me.combat.hasHit);
      if (i === 2) duel.release(player, toward);
      duel.press(player, ...step);
      const before = me.combat.chainStep;
      duel.until(() => me.combat.chainStep !== before, 20); // the freeze after a hit comes first
      if (me.combat.attackName) seen.push(me.combat.attackName);
      duel.release(player, step[step.length - 1]);
    }
    check(seen.join() === ["light", link.id, "heavy"].join(), `${name}: ${config.name}, combination gives ${seen}`);
    check(duel.fighters[1 - player].combat.hp < me.combat.maxHp, `${name}: ${config.name}, combination hurts`);
  }, pair);
}

// Siyah Saaya's three tricks.
const SAAYA = FIGHTERS.find(({ id }) => id === "siyah-saaya")!;
forEverySide(1, (duel, player, name, { away }) => {
  const [me, other] = [duel.fighters[player], duel.fighters[1 - player]];
  me.combat.meter = 100;
  duel.press(1 - player, "heavy");
  duel.run(4);
  duel.press(player, away, "special");
  const hits = duel.run(70);
  check(hits.some((hit) => hit.countered && hit.attacker === other), `${name}: Shadow Counter catches a blow`);
  check(me.combat.hp === me.combat.maxHp, `${name}: and isn't hurt`);
  check(other.combat.hp < other.combat.maxHp, `${name}: and strikes back`);
}, [SAAYA, SAAYA]);
forEverySide(1.2, (duel, player, name, { toward }) => {
  const [me, other] = [duel.fighters[player], duel.fighters[1 - player]];
  me.combat.meter = 100;
  const side = Math.sign(other.x - me.x);
  duel.press(player, toward, "special");
  duel.run(1);
  duel.release(player, toward);
  duel.run(20);
  check(Math.sign(other.x - me.x) === -side, `${name}: Shadow Step ends behind the opponent`);
  check(me.facing === -side, `${name}: and looks at them`);
}, [SAAYA, SAAYA]);
forEverySide(1, (duel, player, name) => {
  const me = duel.fighters[player];
  me.combat.meter = 100;
  duel.press(player, "crouch", "special");
  duel.run(4);
  duel.press(1 - player, "light");
  const hits = duel.run(20);
  check(hits.length === 0 && me.combat.hp === me.combat.maxHp, `${name}: nothing touches the Shadow Veil`);
}, [SAAYA, SAAYA]);
