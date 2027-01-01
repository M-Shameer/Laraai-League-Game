import type { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { type Arena, createArena } from "../arena/createArena";
import type { ArenaConfig } from "../arena/arenaConfig";
import { FightCamera } from "../arena/FightCamera";
import { FightSounds } from "../audio/FightSounds";
import type { SoundPlayer } from "../audio/SoundPlayer";
import type { HitEvent } from "../combat/stepFight";
import { warmUp } from "../core/warmUp";
import type { FighterConfig } from "../data/fighterConfig";
import { AttackEffects } from "../fighters/AttackEffects";
import { FighterBody } from "../fighters/FighterBody";
import { loadFighterModel } from "../fighters/FighterModel";
import { GroundDust } from "../fighters/GroundDust";
import { HitSparks } from "../fighters/HitSparks";
import { ImpactParticles } from "../fighters/ImpactParticles";
import { Graphics } from "../graphics/Graphics";
import type { QualityProfile } from "../graphics/quality";
import type { Commands } from "../input/commands";
import { Match, type MatchRules } from "./Match";

const POWERFUL = 7; // hits with at least this impact blur the picture on high quality
const CONTACT_NUMBERS = 3 * 4; // three soft shadows for each fighter, four numbers each
const CHEER_AFTER = 55; // updates after the end of a round before the winner celebrates

export type Players = [FighterConfig, FighterConfig];

// Everything that is drawn for a fight: one arena, two fighters, the camera and the effects.
// The menus show a stage too, as their background. It draws a Match and never changes it.
export class Stage {
  readonly camera: FightCamera;
  sounds: SoundPlayer | null = null; // nobody hears the menus' background
  match!: Match;
  players!: Players;
  private graphics: Graphics;
  private arena!: Arena;
  private bodies: FighterBody[] = [];
  private particles!: ImpactParticles;
  private sparks!: HitSparks;
  private effects!: AttackEffects;
  private dust!: GroundDust;
  private fightSounds: FightSounds | null = null;
  private quality: QualityProfile | null = null;
  private round = 0;

  private constructor(
    private scene: Scene,
    readonly arenaConfig: ArenaConfig,
  ) {
    this.camera = new FightCamera(scene, arenaConfig.camera);
    this.graphics = new Graphics(scene, this.camera.camera, arenaConfig.light);
  }

  static async load(engine: Engine, arena: ArenaConfig, players: Players, rules: MatchRules, quality: QualityProfile): Promise<Stage> {
    const scene = new Scene(engine);
    scene.skipPointerMovePicking = true; // nothing in the scene is clicked
    try {
      const stage = new Stage(scene, arena);
      // The arena comes after the fighters: what is drawn first hides what is behind it, and
      // hidden walls and sky cost nothing.
      await stage.setFighters(players, rules);
      stage.arena = await createArena(scene, arena);
      stage.setQuality(quality);
      stage.draw(1, 0);
      await stage.prepare();
      return stage;
    } catch (error) {
      scene.dispose();
      throw error;
    }
  }

  // Starts a new match, also with other fighters in the same arena.
  async setFighters(players: Players, rules: MatchRules): Promise<void> {
    const models = await Promise.all(players.map(({ model }) => loadFighterModel(model)));
    const isSame = this.players?.every((player, i) => player === players[i]);
    this.match = new Match(players, rules);
    this.players = players;
    this.round = 1;
    for (const body of this.bodies) body.dispose();
    const shake = (impact: number) => this.camera.shake(impact);
    const { scene, match } = this;
    this.bodies = players.map(
      (player, i) => new FighterBody(match.fighters[i], player, models[i], scene, this.graphics.shadows, i === 1 && player === players[0], () => this.groundAt),
    );
    if (!this.particles) {
      this.particles = new ImpactParticles(scene);
      this.sparks = new HitSparks(scene, this.particles);
    }
    this.effects?.dispose();
    this.effects = new AttackEffects(scene, this.particles, shake, players.map((config, i) => ({ fighter: match.fighters[i], config })));
    this.dust = new GroundDust(this.particles, shake, this.bodies);
    this.fightSounds = null;
    if (this.quality) {
      this.setQuality(this.quality);
      if (!isSame) await this.prepare();
    }
  }

  // Puts both fighters this far from the middle, for the menus.
  arrange(x: number): void {
    this.match.fighters.forEach((fighter, i) => fighter.reset(i === 0 ? -x : x));
    for (const body of this.bodies) body.reset();
  }

  // One update of the rules, 60 times per second. Returns the attacks that landed.
  step(commands: [Commands, Commands]): HitEvent[] {
    const { match } = this;
    const hits = match.step(commands);
    if (match.round !== this.round) {
      this.round = match.round;
      for (const body of this.bodies) body.reset();
    }
    this.setMoods();
    for (const hit of hits) {
      const isStopped = hit.blocked || hit.countered;
      this.sparks.show({ ...hit, blocked: isStopped });
      this.bodies.find(({ fighter }) => fighter === hit.defender)?.flash(isStopped);
      if (isStopped) continue;
      this.camera.shake(hit.impact);
      if (hit.impact >= POWERFUL) this.graphics.impact(hit.x, hit.y, hit.impact / 10);
    }
    this.effects.step(hits);
    this.dust.step();
    if (this.sounds) {
      this.fightSounds ??= new FightSounds(this.sounds, match, this.bodies, this.players);
      this.fightSounds.step(hits);
    }
    return hits;
  }

  // Draws one picture. blend: how far we are between the last two updates (0 to 1).
  draw(blend: number, frameSeconds: number): void {
    const { match, arena } = this;
    const [a, b] = match.fighters;
    const part = match.drawnPart(blend);
    const seconds = frameSeconds * match.speed; // a knockout plays slowly
    this.drawBodies(part, seconds);
    this.bodies.forEach((body, i) => {
      if (arena) body.writeContacts(arena.contacts, i * CONTACT_NUMBERS);
    });
    this.sparks.update(seconds);
    this.effects.update(seconds);
    this.particles.update(seconds);
    arena?.update(frameSeconds);
    this.camera.update(a, b, frameSeconds);
    this.graphics.follow((a.x + b.x) / 2, Math.abs(a.x - b.x) / 2);
    this.graphics.update(frameSeconds);
    this.scene.render();
  }

  private drawBodies(part: number, seconds: number): void {
    for (const body of this.bodies) body.draw(part, seconds);
    this.bodies.forEach((body, i) => body.finish(this.bodies[1 - i], seconds));
  }

  // Nothing is prepared for the first time during a fight, not even clothes that fade.
  private async prepare(): Promise<void> {
    const fading = this.bodies.filter(({ fades }) => fades);
    if (fading.length > 0) {
      for (const body of fading) body.setVisible(0.5);
      await warmUp(this.scene);
      for (const body of fading) body.setVisible(1);
    }
    await warmUp(this.scene);
  }

  // Only for floors that aren't flat; the feet are fine without it otherwise.
  private get groundAt(): ((x: number) => number) | null {
    const ground = this.arena?.ground;
    return !ground || ground.isFlat ? null : (x) => ground.heightAt(x);
  }

  setQuality(profile: QualityProfile): void {
    this.quality = profile;
    this.graphics.setQuality(profile);
    this.arena.setDetail(profile.surfaceDetail);
    this.arena.setReflections(profile.reflections, this.bodies.flatMap(({ meshes }) => meshes));
    for (const body of this.bodies) body.setDetail(profile.surfaceDetail);
  }

  dispose(): void {
    this.graphics.dispose();
    this.scene.dispose();
  }

  // Tells the bodies who may celebrate. They wait until the fall is over.
  private setMoods(): void {
    const { phase, phaseTime, result } = this.match;
    const isOver = phase === "matchOver" || (phase === "roundOver" && phaseTime > CHEER_AFTER);
    this.bodies.forEach((body, i) => {
      if (!isOver || !result || result.winner === null) body.mood = "fighting";
      else body.mood = result.winner === i ? "won" : "lost";
    });
  }
}
