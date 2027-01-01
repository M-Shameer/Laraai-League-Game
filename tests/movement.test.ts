import { check, forEverySide } from "./helpers";
import { APEX_SPEED } from "../src/config";
import { USTAAD_BIJLI } from "../src/data/fighters";

const HARD = USTAAD_BIJLI.attacks.heavy;

// How jumping, falling, starting and stopping feel, in numbers.

forEverySide(6, (duel, player, name, { toward }) => {
  const me = duel.fighters[player];

  // The longer the key is held, the higher the jump.
  const jump = (held: number) => {
    let top = 0;
    let updates = 0;
    let [up, slow] = [0, 0];
    duel.press(player, "jump");
    do {
      if (updates === held) duel.release(player, "jump");
      duel.run(1);
      if (me.y > me.previousY) up++;
      if (Math.abs(me.y - me.previousY) * 60 < APEX_SPEED) slow++;
      top = Math.max(top, me.y);
      updates++;
    } while (!me.onGround && updates < 100);
    duel.release(player, "jump");
    duel.run(60);
    return { top, updates, up, down: updates - up, slow };
  };
  const [short, middle, full] = [jump(1), jump(9), jump(60)];
  check(short.top < middle.top && middle.top < full.top, `${name}: jump height follows the key (${[short, middle, full].map(({ top }) => top.toFixed(2)).join(", ")} m)`);
  check(short.top < full.top * 0.5 && short.top > 0.2, `${name}: a tap is a real short hop`);
  check(full.down < full.up, `${name}: falls faster than it rises (${full.up} up, ${full.down} down)`);
  check(full.slow >= 5 && full.slow <= 14, `${name}: a moment at the top, not floating (${full.slow} updates)`);

  // A jump pressed just before landing happens at once; one much earlier doesn't.
  for (const early of [2, 5, 14]) {
    duel.press(player, "jump");
    duel.run(1);
    duel.release(player, "jump");
    const length = short.updates - early;
    duel.run(length - 1);
    duel.press(player, "jump");
    duel.run(1);
    duel.release(player, "jump");
    duel.until(() => me.onGround, 30);
    const again = duel.until(() => !me.onGround, 3) > 0;
    check(again === early <= 5, `${name}: jump ${early} updates before landing`);
    duel.until(() => me.onGround);
    duel.run(60);
  }

  // Coyote time: the floor is gone, but a jump still works for a moment.
  for (const late of [3, 12]) {
    me.y = me.previousY = 1.2;
    duel.run(late);
    const y = me.y;
    duel.press(player, "jump");
    duel.run(3);
    duel.release(player, "jump");
    check(me.y > y === late <= 6, `${name}: jump ${late} updates after leaving the floor`);
    duel.until(() => me.onGround);
    duel.run(60);
  }

  // Not while hurt.
  me.takeHit(HARD, 1, 0, false);
  duel.press(player, "jump");
  duel.run(6);
  check(me.combat.stun === "hit" && me.onGround, `${name}: no jump in hitstun`);
  duel.release(player, "jump");
  duel.run(40);

  // Speeds up and brakes smoothly, and quickly.
  const speeds: number[] = [];
  const measure = (updates: number) => {
    for (let i = 0; i < updates; i++) {
      duel.run(1);
      speeds.push(Math.abs(me.x - me.previousX) * 60);
    }
  };
  duel.press(player, toward);
  measure(12);
  const { walkSpeed } = me.stats;
  check(speeds[0] > walkSpeed * 0.25 && speeds[0] < walkSpeed * 0.8, `${name}: moves at once, but not at full speed`);
  check(speeds.every((speed, i) => i === 0 || speed >= speeds[i - 1] - 1e-9), `${name}: only gets faster`);
  check(Math.abs(speeds[11] - walkSpeed) < 0.01, `${name}: reaches full speed in 12 updates`);
  duel.release(player, toward);
  const from = me.x;
  speeds.length = 0;
  measure(10);
  check(speeds[9] === 0 && Math.abs(me.x - from) < 0.12, `${name}: stops within ${(Math.abs(me.x - from) * 100).toFixed(0)} cm`);
});

