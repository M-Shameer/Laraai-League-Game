import type { HitEvent } from "../combat/stepFight";
import { ARENA_HALF_WIDTH } from "../config";
import type { FighterConfig } from "../data/fighterConfig";
import { soundFrameOf, soundOf } from "../data/moves";
import type { FighterBody } from "../fighters/FighterBody";
import type { Match, Phase } from "../match/Match";
import type { SoundPlayer } from "./SoundPlayer";

const POWERFUL = 8; // hits with at least this impact sound heavy
const FULL_LANDING = 14; // metres per second
const WIDTH = 0.6; // how far apart left and right sound

interface Seen {
  inAir: boolean;
  dashing: boolean;
  lying: boolean;
  footfalls: number;
  refused: number;
  meterFull: boolean;
  fallSpeed: number;
}

// Listens to a fight and turns what happens into sound events. It only watches, so the rules
// never depend on it.
export class FightSounds {
  private seen: Seen[];
  private phase: Phase | null = null;
  private round = 0;
  private called = false;

  constructor(
    private player: SoundPlayer,
    private match: Match,
    private bodies: FighterBody[],
    private configs: FighterConfig[],
  ) {
    this.seen = bodies.map(({ footfalls }) => ({ inAir: false, dashing: false, lying: false, footfalls, refused: 0, meterFull: false, fallSpeed: 0 }));
  }

  // Call after every logic update.
  step(hits: HitEvent[]): void {
    this.watchRound();
    this.bodies.forEach((body, i) => this.watchFighter(body, this.seen[i], this.configs[i]));
    for (const { attacker, blocked, countered, attackName, impact, x } of hits) {
      const owner = this.configs[this.match.fighters.indexOf(attacker)].id;
      const strength = attackName === "special" ? "special" : impact >= POWERFUL ? "heavy" : "light";
      this.play(countered ? "counter" : blocked ? "block" : `hit.${strength}`, x, owner, blocked ? 0.6 + impact * 0.08 : 1);
    }
  }

  private watchRound(): void {
    const { match } = this;
    const { phase, round, isCalling, result } = match;
    if (phase === "intro" && (this.phase !== "intro" || this.round !== round)) {
      this.player.play("round.start");
      this.called = false;
    }
    if (isCalling && !this.called) {
      this.called = true;
      this.player.play("round.fight");
    }
    if (phase === "roundOver" && this.phase !== "roundOver") this.player.play(result?.by === "ko" ? "round.ko" : "round.time");
    this.phase = phase;
    this.round = round;
  }

  private watchFighter(body: FighterBody, seen: Seen, config: FighterConfig): void {
    const { fighter: f } = body;
    const { combat } = f;
    const { id } = config;
    const { attackName, attackFrame, freezeLeft } = combat;
    if (attackName && freezeLeft === 0 && attackFrame === soundFrameOf(config, attackName)) this.play(soundOf(config, attackName), f.x, id);

    if (seen.inAir && f.onGround) this.play("move.land", f.x, id, 0.35 + 0.65 * Math.min(1, seen.fallSpeed / FULL_LANDING));
    if (!seen.inAir && !f.onGround && !combat.stun) this.play("move.jump", f.x, id);
    seen.inAir = !f.onGround;
    if (!f.onGround) seen.fallSpeed = Math.max(0, (f.previousY - f.y) * 60);
    if (f.dashing && !seen.dashing) this.play("move.dash", f.x, id);
    seen.dashing = f.dashing;
    if (body.footfalls !== seen.footfalls) this.play("move.step", f.x, id);
    seen.footfalls = body.footfalls;
    if (body.lying && !seen.lying) this.play("move.fall", f.x, id);
    seen.lying = body.lying;

    if (combat.refusedPresses > seen.refused) this.play("ui.refused", f.x);
    seen.refused = combat.refusedPresses;
    const isFull = combat.meter >= combat.meterRules.max;
    if (isFull && !seen.meterFull) this.play("meter.full", f.x);
    seen.meterFull = isFull;
  }

  private play(event: string, x: number, owner?: string, volume = 1): void {
    this.player.play(event, { owner, volume, pan: (x / ARENA_HALF_WIDTH) * WIDTH });
  }
}
