import { FIGHT_CALL, INTRO_TIME, KO_TIME, MAX_ROUNDS, SLOW_MOTION, SLOW_TIME, START_X, TIME_UP_TIME } from "../src/config";
import type { BasicAttack } from "../src/data/fighterConfig";
import { NO_COMMANDS, type Commands } from "../src/input/commands";
import { Match, type Phase, type Side } from "../src/match/Match";
import { check, CONFIGS } from "./helpers";

// Rounds, the clock and who wins.

const nothing: [Commands, Commands] = [NO_COMMANDS, NO_COMMANDS];
const start = (roundSeconds = 60, roundsToWin = 2) => new Match([CONFIGS[0], CONFIGS[1]], { roundSeconds, roundsToWin });

// Runs until the phase changes to this one. Returns how many updates it took.
function runTo(match: Match, phase: Phase, commands = nothing, limit = 8000): number {
  for (let i = 1; i <= limit; i++) {
    match.step(commands);
    if (match.phase === phase) return i;
  }
  return -1;
}

// Hits the other fighter directly, as an attack would.
function hit(match: Match, side: Side, damage: number, attack: BasicAttack = "heavy"): void {
  match.fighters[side].takeHit(CONFIGS[1 - side].attacks[attack], damage, 1, false);
}

// The intro: nobody can act, and keys that are held don't fire when the fight starts
{
  const match = start();
  const held: [Commands, Commands] = [{ ...NO_COMMANDS, right: true, light: true, jump: true }, { ...NO_COMMANDS, special: true }];
  check(match.phase === "intro" && match.secondsLeft === 60 && match.round === 1, "a match starts with the intro of round 1");
  let calls = 0;
  let acted = false;
  for (let i = 1; i < INTRO_TIME; i++) {
    match.step(held);
    if (match.isCalling) calls++;
    if (match.fighters.some((f) => Math.abs(f.x) !== START_X || f.combat.attack || !f.onGround)) acted = true;
  }
  check(!acted && match.phase === "intro", "nobody acts during the intro");
  check(calls === FIGHT_CALL, `"Fight!" is shown at the end of the intro (${calls})`);
  check(match.secondsLeft === 60, "the clock stands still during the intro");
  match.step(held);
  check(match.phase === "fight", "then the fight begins");
  match.step(held);
  const [a, b] = match.fighters;
  check(a.x > -START_X && !a.combat.attack && a.onGround && !b.combat.attack, "held keys: walking works, but nothing fires by itself");
  check(b.combat.refusedPresses === 0, "a held special isn't refused at the start");
  match.step(nothing);
  match.step([{ ...NO_COMMANDS, light: true }, NO_COMMANDS]);
  check(a.combat.attackName === "light", "a new press attacks");
}

// The clock
{
  const match = start(30);
  runTo(match, "fight");
  for (let i = 0; i < 59; i++) match.step(nothing);
  check(match.secondsLeft === 30, "still 30 just before a second is over");
  match.step(nothing);
  match.step(nothing);
  check(match.secondsLeft === 29, "29 after a second");
  hit(match, 1, 10);
  match.fighters[1].combat.meter = 30;
  const updates = runTo(match, "roundOver");
  check(updates + 61 === 30 * 60, `a round of 30 seconds lasts 1800 updates (${updates + 61})`);
  check(match.result?.winner === 0 && match.result.by === "time" && match.wins.join() === "1,0", "more health wins when the time is up");
  check(match.secondsLeft === 0, "the clock shows 0");
  check(runTo(match, "intro") === TIME_UP_TIME, "the next round starts after the time-up part");
  check(match.round === 2 && match.secondsLeft === 30 && match.result === null, "round 2 has a full clock");
  const [a, b] = match.fighters;
  check(b.combat.hp === b.combat.maxHp && a.x === -START_X && b.x === START_X, "both start again with full health");
  check(b.combat.meter === 30, "the special meter stays");
}

// Compared as a share of the full health, so more health is no advantage on time
{
  const match = start(5);
  runTo(match, "fight");
  const [a, b] = match.fighters.map((f) => f.combat);
  hit(match, 0, a.maxHp * 0.3);
  hit(match, 1, b.maxHp * 0.2);
  runTo(match, "roundOver");
  check(match.result?.winner === 1, "the larger share of health wins");
}

// A draw on time counts for nobody, and the match still ends
{
  const match = start(5);
  let rounds = 0;
  while (match.phase !== "matchOver" && rounds < 20) {
    runTo(match, "roundOver");
    rounds++;
    for (let i = 0; i < TIME_UP_TIME && match.phase === "roundOver"; i++) match.step(nothing);
  }
  check(rounds === MAX_ROUNDS && match.winner === null && match.wins.join() === "0,0", `only draws: ends after ${rounds} rounds without a winner`);
}

// Knockouts, for both players
for (const loser of [0, 1] as const) {
  const winner = (1 - loser) as Side;
  const match = start();
  for (let round = 1; round <= 2; round++) {
    runTo(match, "fight");
    match.fighters[winner].combat.meter = 50;
    hit(match, loser, 10_000);
    match.step(nothing);
    check(match.phase === "roundOver" && match.result?.winner === winner && match.result.by === "ko", `KO of player ${loser + 1} in round ${round}`);
    check(match.wins[winner] === round, "and it is counted once");
    check(match.isSlow, "in slow motion");
    const clock = match.secondsLeft;
    const [me] = [match.fighters[winner]];
    const x = me.x;
    match.step([{ ...NO_COMMANDS, right: true, light: true }, { ...NO_COMMANDS, left: true, light: true }]);
    for (let i = 0; i < 60; i++) match.step([{ ...NO_COMMANDS, right: true, light: true }, { ...NO_COMMANDS, left: true, light: true }]);
    check(me.x === x && !me.combat.attack, "nobody can act after a knockout");
    check(match.secondsLeft === clock, "the clock stands still after a knockout");
    if (round === 1) {
      runTo(match, "intro");
      check(match.fighters[winner].combat.meter >= 50, "the meter goes along to the next round");
      check(match.fighters[loser].combat.hp > 0 && !match.fighters[loser].combat.knockedOut, "the loser stands up again");
    }
  }
  check(runTo(match, "matchOver") > 0 && match.winner === winner, `player ${winner + 1} wins the match with 2 rounds`);
  for (let i = 0; i < 1000; i++) match.step(nothing);
  check(match.phase === "matchOver" && match.round === 2, "nothing happens after the end");
}

// Slow motion only stretches the time: nothing is skipped
{
  const match = start();
  runTo(match, "fight");
  hit(match, 1, 10_000);
  match.step(nothing);
  let steps = 0;
  const parts: number[] = [];
  while (match.isSlow) {
    match.step(nothing);
    parts.push(match.drawnPart(0.5));
    steps++;
  }
  check(steps === SLOW_TIME * SLOW_MOTION, `${SLOW_TIME} updates take ${steps}`);
  check(parts.every((part) => part >= 0 && part <= 1), "the picture stays between two updates");
  const rest = runTo(match, "intro");
  check(rest === KO_TIME - SLOW_TIME, "the rest plays at normal speed");
}

// Both down at once: nobody gets the round
{
  const match = start();
  runTo(match, "fight");
  hit(match, 0, 10_000);
  hit(match, 1, 10_000);
  match.step(nothing);
  check(match.result?.winner === null && match.wins.join() === "0,0", "a double knockout is a draw");
}

// Other lengths
{
  const match = start(60, 1);
  runTo(match, "fight");
  hit(match, 1, 10_000);
  check(runTo(match, "matchOver") > 0 && match.winner === 0, "one round is enough when the rules say so");
}

// The same keys always give the same match
{
  const play = () => {
    const match = start(20);
    let seed = 99;
    const roll = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const log: string[] = [];
    const held: [Commands, Commands] = [{ ...NO_COMMANDS }, { ...NO_COMMANDS }];
    for (let i = 0; i < 9000; i++) {
      for (const commands of held) {
        for (const action of Object.keys(commands) as (keyof Commands)[]) if (roll() < 0.05) commands[action] = !commands[action];
      }
      match.step(held);
      if (i % 50 === 0) log.push([match.phase, match.round, ...match.fighters.map((f) => `${f.x.toFixed(6)}/${f.combat.hp}/${f.combat.meter}`)].join(" "));
    }
    return log.join("\n");
  };
  const first = play();
  check(first === play(), "random keys: the same match twice");
  check(new Set(first.split("\n").map((line) => line.split(" ")[0])).size >= 3, "and it went through several phases");
}
