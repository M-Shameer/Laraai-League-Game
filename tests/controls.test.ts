import { HOLD_BUFFER } from "../src/config";
import type { AttackButton, AttackName } from "../src/data/fighterConfig";
import type { KeyAction } from "../src/input/keyMaps";
import { check, CONFIGS, forEverySide, MAPS } from "./helpers";

// Presses keys the way a browser reports them and checks what the fighters do.
// It can't tell whether a real keyboard blocks some keys: the keyboard check on the
// Controls screen is for that.

const FAR = 5; // metres between the fighters: nobody can reach
const NEAR = 1;
const CLOSE = 0.8;
// What a button does while a direction is held: a command move or the plain attack.
function attackWith(player: number, way: "toward" | "away", button: AttackButton): AttackName {
  const direction = way === "toward" ? "forward" : "back";
  const move = CONFIGS[player].moves.find(({ input }) => input.button === button && !input.after && input.directions.join() === direction);
  return move?.id ?? button;
}

const LATE = [0, 1, 2, 3]; // updates between the two keys: fingers never land together

// 1. Movement + every attack button, in either order, and walking on afterwards
for (const attack of ["light", "heavy", "kick"] as const) {
  for (const way of ["toward", "away"] as const) {
    for (const delay of LATE) {
      for (const attackFirst of [false, true]) {
        forEverySide(FAR, (duel, player, name, ways) => {
          const me = duel.fighters[player];
          const what = `${name}: ${way} + ${attack}, ${attackFirst ? "direction" : "attack"} ${delay} later`;
          const x = me.x;
          duel.press(player, attackFirst ? attack : ways[way]);
          duel.run(delay);
          duel.press(player, attackFirst ? ways[way] : attack);
          duel.run(1);
          const wanted = attackWith(player, way, attack);
          check(me.combat.attackName === wanted, `${what}: gives ${wanted}`);
          check(duel.until(() => !me.combat.attack) > 0, `${what}: the attack ends`);
          const moved = (me.x - x) * (ways[way] === "right" ? 1 : -1);
          // A command move always steps forward, also one with "away" in it.
          const steps = wanted !== attack && way === "away" ? -moved : moved;
          check(steps > 0.05, `${what}: steps the right way (${moved.toFixed(2)} m)`);
          const after = me.x;
          duel.run(3);
          check(me.x !== after, `${what}: walks on afterwards`);
        });
      }
    }
  }
}

// 2. Direction + jump, both ways and in either order
for (const way of ["toward", "away"] as const) {
  for (const delay of LATE) {
    for (const jumpFirst of [false, true]) {
      forEverySide(FAR, (duel, player, name, ways) => {
        const me = duel.fighters[player];
        const x = me.x;
        duel.press(player, jumpFirst ? "jump" : ways[way]);
        duel.run(delay);
        duel.press(player, jumpFirst ? ways[way] : "jump");
        duel.run(10);
        const moved = (me.x - x) * (ways[way] === "right" ? 1 : -1);
        check(!me.onGround && moved > 0.3, `${name}: jumps ${way}, keys ${delay} apart`);
      });
    }
  }
}

// 3. Movement + jump + attack: a jump that way with an attack in the air
for (const [attack, airAttack] of [["light", "airPunch"], ["kick", "airKick"]] as const) {
  for (const delay of LATE) {
    forEverySide(FAR, (duel, player, name, { toward }) => {
      const me = duel.fighters[player];
      const x = me.x;
      const names: (AttackName | null)[] = [];
      duel.press(player, toward, "jump");
      duel.run(delay);
      duel.press(player, attack);
      for (let i = 0; i < 40; i++) {
        duel.run(1);
        names.push(me.combat.attackName);
      }
      check(names.includes(airAttack), `${name}: ${toward} + jump + ${attack} ${delay} later gives ${airAttack}`);
      check(Math.abs(me.x - x) > 0.5, `${name}: and still jumps ${toward}`);
    });
  }
}

// 4. Crouch + attack: the low attacks, in either order
for (const attack of ["low", "light", "kick"] as const) {
  for (const delay of LATE) {
    forEverySide(NEAR, (duel, player, name) => {
      const me = duel.fighters[player];
      const wanted = CONFIGS[player].buttons.crouch[attack] ?? attack;
      duel.press(player, "crouch");
      duel.run(delay);
      duel.press(player, attack);
      duel.run(1);
      check(me.combat.attackName === wanted, `${name}: crouch + ${attack} ${delay} later is ${wanted}`);
      check(duel.run(25).some((hit) => hit.attacker === me && !hit.blocked), `${name}: and it hits`);
    });
  }
}

// 5. Guarding, with the block key and by holding away. Standing stops mids, crouching lows.
for (const guard of [["block"], ["away"], ["block", "away"], ["block", "toward"]]) {
  for (const isLow of [false, true]) {
    for (const attack of ["low", "heavy"] as const) {
      forEverySide(CLOSE, (duel, player, name, ways) => {
        const me = duel.fighters[player];
        const keys = guard.map((key) => (key === "block" ? key : ways[key as "away" | "toward"]));
        // At the last moment: whoever holds away for longer walks out of reach instead.
        duel.press(1 - player, attack);
        duel.run(CONFIGS[1 - player].attacks[attack].startup - 1);
        duel.press(player, ...(isLow ? ["crouch" as const] : []), ...keys);
        const hits = duel.run(30);
        const what = `${name}: ${isLow ? "crouch + " : ""}${guard.join(" + ")} against ${attack}`;
        const shouldBlock = (attack === "low") === isLow;
        check(hits.length === 1 && hits[0].blocked === shouldBlock, `${what}: ${shouldBlock ? "blocked" : "hit"}`);
        check((me.combat.hp === me.combat.maxHp) === shouldBlock, `${what}: health`);
      });
    }
  }
}

// 6. Dash + direction, both ways, in either order, and an attack out of a dash
for (const way of ["toward", "away"] as const) {
  for (const delay of LATE) {
    forEverySide(FAR, (duel, player, name, ways) => {
      const me = duel.fighters[player];
      const x = me.x;
      duel.press(player, "dash");
      duel.run(delay);
      duel.press(player, ways[way]);
      const wasDashing = duel.until(() => me.dashing, 3) > 0;
      duel.run(6);
      const moved = (me.x - x) * (ways[way] === "right" ? 1 : -1);
      check(wasDashing && moved > 0.4, `${name}: dashes ${way}, direction ${delay} later (${moved.toFixed(2)} m)`);
    });
  }
}
forEverySide(FAR, (duel, player, name, { toward }) => {
  const me = duel.fighters[player];
  duel.press(player, toward, "dash");
  duel.run(4);
  duel.press(player, "heavy");
  duel.run(1);
  check(me.combat.attackName === attackWith(player, "toward", "heavy") && !me.dashing, `${name}: attacks out of a dash at once`);
});

// 7. Four keys per player at the same moment
forEverySide(FAR, (duel, player, name, { toward, away }) => {
  const [me, other] = [duel.fighters[player], duel.fighters[1 - player]];
  const low = CONFIGS[player].buttons.crouch.kick ?? "kick";
  // My away is their forward, and with crouch that is the start of a rising move.
  const rise = CONFIGS[1 - player].moves.find(({ input }) => input.button === "heavy" && input.directions.join() === "down,forward")?.id;
  duel.press(player, toward, "crouch", "dash", "kick");
  duel.press(1 - player, away, "crouch", "dash", "heavy");
  duel.run(1);
  check(me.combat.attackName === low && other.combat.attackName === rise, `${name}: both players press 4 keys at once`);
});

// 8. Holding one key while others are pressed and released
forEverySide(FAR, (duel, player, name, { toward, away }) => {
  const [me, other] = [duel.fighters[player], duel.fighters[1 - player]];
  const forward = toward === "right" ? 1 : -1;
  duel.press(player, toward, "crouch");
  duel.press(1 - player, away);
  duel.run(5);
  duel.release(player, "crouch");
  duel.run(2);
  const x = [me.x, other.x];
  duel.run(3);
  check(me.x !== x[0] && !me.crouching, `${name}: walks on after releasing crouch`);
  check(other.x !== x[1], `${name}: the other player isn't affected`);
  duel.press(player, away);
  duel.run(2);
  duel.release(player, away);
  duel.run(1);
  const before = me.x;
  duel.run(3);
  check((me.x - before) * forward > 0, `${name}: goes back to the direction still held`);
  // Quick taps of an attack button while the direction stays down
  let attacks = 0;
  for (let i = 0; i < 90; i++) {
    if (i % 6 === 0) duel.press(player, "light");
    if (i % 6 === 3) duel.release(player, "light");
    duel.run(1);
    if (me.combat.attackName && me.combat.attackFrame === 0) attacks++;
  }
  check(attacks >= 4, `${name}: quick taps give ${attacks} attacks in 1.5 seconds`);
  const end = me.x;
  duel.until(() => !me.combat.attack);
  duel.run(3);
  check((me.x - end) * forward > 0 || Math.abs(me.x - other.x) < 1, `${name}: and the direction is still held`);
});

// 9. Losing the window: nothing stays stuck, and held keys work again afterwards
for (const event of ["blur", "visibilitychange", "pagehide"]) {
  forEverySide(FAR, (duel, player, name, { toward }) => {
    const me = duel.fighters[player];
    const held = MAPS[player][toward][0];
    duel.press(player, toward, "light", "block");
    duel.run(3);
    duel.send(event);
    duel.run(60);
    const x = me.x;
    duel.run(10);
    check(me.x === x && !me.combat.attack && !me.guarding, `${name}: nothing is stuck after ${event}`);
    duel.send("keydown", held, true); // still held: the keyboard only sends repeats
    duel.send("keydown", MAPS[player].light[0], true);
    duel.run(3);
    check(me.x !== x, `${name}: a held direction works again after ${event}`);
    check(!me.combat.attack, `${name}: a held attack button doesn't attack by itself after ${event}`);
    duel.send("keyup", held);
    duel.run(8); // braking takes a moment
    const stopped = me.x;
    duel.run(3);
    check(me.x === stopped, `${name}: stops when released after ${event}`);
  });
}

// 10. Holding a button gives one attack, and none starts before the recovery is over
forEverySide(FAR, (duel, player, name) => {
  const me = duel.fighters[player];
  const { startup, active, recovery } = CONFIGS[player].attacks.light;
  let starts = 0;
  duel.press(player, "light");
  for (let i = 0; i < 120; i++) {
    duel.send("keydown", MAPS[player].light[0], true);
    duel.run(1);
    if (me.combat.attackName && me.combat.attackFrame === 0) starts++;
  }
  check(starts === 1, `${name}: holding the button gives ${starts} attacks`);

  duel.release(player, "light");
  duel.run(1);
  duel.press(player, "light");
  duel.run(1);
  duel.release(player, "light");
  duel.run(startup + active + recovery - 6);
  duel.press(player, "kick");
  duel.run(1);
  duel.release(player, "kick");
  check(duel.until(() => me.combat.attackName === "kick") === 5, `${name}: an early press waits for the recovery`);
});

// 11. A press far too early only counts while the button is still held
for (const isHeld of [true, false]) {
  forEverySide(FAR, (duel, player, name) => {
    const me = duel.fighters[player];
    const { startup, active, recovery } = CONFIGS[player].attacks.heavy;
    duel.press(player, "heavy");
    duel.run(1 + startup + active + recovery - HOLD_BUFFER);
    duel.press(player, "jump");
    duel.run(3);
    if (!isHeld) duel.release(player, "jump");
    const jumped = duel.until(() => !me.onGround) > 0;
    check(jumped === isHeld, `${name}: early jump, button ${isHeld ? "held" : "released"}`);
  });
}

// 12. A tap shorter than one update is never lost
for (const action of ["light", "heavy", "kick", "low", "jump", "dash"] as KeyAction[]) {
  forEverySide(FAR, (duel, player, name) => {
    const me = duel.fighters[player];
    duel.press(player, action);
    duel.release(player, action);
    const isDoing = () => me.combat.attackName === action || (action === "jump" && !me.onGround) || (action === "dash" && me.dashing);
    check(duel.until(isDoing, 2) > 0, `${name}: a very short tap of ${action} counts`);
  });
}
