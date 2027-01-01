import { stepFight, type HitEvent } from "../combat/stepFight";
import { FIGHT_CALL, INTRO_TIME, KO_TIME, MAX_ROUNDS, SLOW_MOTION, SLOW_TIME, START_X, TIME_UP_TIME } from "../config";
import type { FighterRules } from "../data/fighterConfig";
import { Fighter } from "../fighters/Fighter";
import { NO_COMMANDS, type Commands } from "../input/commands";

export type Side = 0 | 1; // 0 = player 1, 1 = player 2

// intro: "Round 1", nobody can act yet. roundOver: somebody won the round.
export type Phase = "intro" | "fight" | "roundOver" | "matchOver";

export interface RoundResult {
  winner: Side | null; // null = a draw
  by: "ko" | "time";
}

export interface MatchRules {
  roundSeconds: number;
  roundsToWin: number;
}

// The rules around the fight: rounds, the clock and who has won. No 3D and no screen code.
export class Match {
  readonly fighters: [Fighter, Fighter];
  readonly wins: [number, number] = [0, 0];
  round = 1;
  phase: Phase = "intro";
  phaseTime = 0; // updates since the phase began
  result: RoundResult | null = null; // of the round that has just ended
  private clock: number; // updates left in this round
  private slowStep = 0; // position between two updates in slow motion

  constructor(
    players: [FighterRules, FighterRules],
    readonly rules: MatchRules,
  ) {
    this.fighters = [new Fighter(players[0], -START_X), new Fighter(players[1], START_X)];
    this.clock = rules.roundSeconds * 60;
  }

  get secondsLeft(): number {
    return Math.ceil(this.clock / 60);
  }

  // Who won the whole match, once it is over. null = a draw.
  get winner(): Side | null {
    const [a, b] = this.wins;
    return a === b ? null : a > b ? 0 : 1;
  }

  // Shows "Fight!" instead of the number of the round.
  get isCalling(): boolean {
    return this.phase === "intro" && this.phaseTime >= INTRO_TIME - FIGHT_CALL;
  }

  // A knockout plays in slow motion for a moment.
  get isSlow(): boolean {
    return this.phase === "roundOver" && this.result?.by === "ko" && this.phaseTime < SLOW_TIME;
  }

  // How fast the fight plays right now; 1 = normal.
  get speed(): number {
    return this.isSlow ? 1 / SLOW_MOTION : 1;
  }

  // Runs 60 times per second. Returns the attacks that landed.
  step(commands: [Commands, Commands]): HitEvent[] {
    if (this.isSlow) {
      this.slowStep = (this.slowStep + 1) % SLOW_MOTION;
      if (this.slowStep !== 0) return [];
    } else {
      this.slowStep = 0;
    }
    this.phaseTime++;
    const [a, b] = this.fighters;

    if (this.phase === "fight") {
      const hits = stepFight(a, b, ...commands);
      this.clock--;
      this.checkEnd();
      return hits;
    }

    stepFight(a, b, NO_COMMANDS, NO_COMMANDS);
    if (this.phase === "intro") {
      // Keys that are already down don't count as pressed when the fight starts.
      a.watch(commands[0]);
      b.watch(commands[1]);
      if (this.phaseTime >= INTRO_TIME) this.enter("fight");
    } else if (this.phase === "roundOver" && this.phaseTime >= (this.result?.by === "ko" ? KO_TIME : TIME_UP_TIME)) {
      const isOver = Math.max(...this.wins) >= this.rules.roundsToWin || this.round >= MAX_ROUNDS;
      if (isOver) this.enter("matchOver");
      else this.nextRound();
    }
    return [];
  }

  // How far the picture is between two updates. In slow motion one update is spread out.
  drawnPart(blend: number): number {
    return this.isSlow ? (this.slowStep + blend) / SLOW_MOTION : blend;
  }

  // Counts the round when somebody is down or the time is up.
  private checkEnd(): void {
    const [a, b] = this.fighters.map(({ combat }) => combat);
    if (a.knockedOut || b.knockedOut) {
      this.endRound({ winner: a.knockedOut && b.knockedOut ? null : a.knockedOut ? 1 : 0, by: "ko" });
    } else if (this.clock <= 0) {
      // Compared as a part of the whole, so a fighter with more health has no advantage.
      const lead = a.hp / a.maxHp - b.hp / b.maxHp;
      this.endRound({ winner: Math.abs(lead) < 1e-9 ? null : lead > 0 ? 0 : 1, by: "time" });
    }
  }

  private endRound(result: RoundResult): void {
    this.result = result;
    if (result.winner !== null) this.wins[result.winner]++;
    this.enter("roundOver");
  }

  private nextRound(): void {
    this.round++;
    this.result = null;
    this.clock = this.rules.roundSeconds * 60;
    this.fighters[0].reset(-START_X);
    this.fighters[1].reset(START_X);
    this.enter("intro");
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }
}
