import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { prefersReducedMotion } from "../core/reducedMotion";
import type { AttackName, FighterConfig, LimbName } from "../data/fighterConfig";
import type { Fighter } from "./Fighter";
import { FighterAnimator, type Mood } from "./FighterAnimator";
import type { FighterModel } from "./FighterModel";
import { FighterRig } from "./FighterRig";
import { FighterSkin } from "./FighterSkin";
import { LimbTrail } from "./LimbTrail";

const LIMBS: LimbName[] = ["leftArm", "rightArm", "leftLeg", "rightLeg"];
const FLASH_TIME = 0.09; // seconds
const HIT_FLASH = new Color3(0.3, 0.12, 0.05);
const BLOCK_FLASH = new Color3(0.02, 0.09, 0.2);
const LYING_HEIGHT = 0.16; // metres: half the thickness of a body
const RATTLE = 0.022; // metres a fighter shakes while frozen by a hit

// Draws one fighter: reads the Fighter's values and never changes them.
export class FighterBody {
  private root: TransformNode;
  private rig: FighterRig;
  private animator: FighterAnimator;
  private skin: FighterSkin;
  private trails: LimbTrail[];
  private flashLeft = 0;
  private flashColor = HIT_FLASH;
  private time = 0;

  constructor(
    readonly fighter: Fighter,
    private config: FighterConfig,
    model: FighterModel,
    scene: Scene,
    shadows: ShadowGenerator,
    inOtherColors = false, // when both players chose the same fighter
    private groundAt: () => ((x: number) => number) | null = () => null, // see FighterAnimator
  ) {
    const { name, look } = config;
    this.root = new TransformNode(name, scene);
    this.root.rotation.y = this.targetTurn; // start already facing the opponent
    this.skin = new FighterSkin(scene, shadows, model, inOtherColors ? look.otherColors : 0);
    this.rig = new FighterRig(this.root, fighter.stats.height, model, this.skin);
    this.trails = [new LimbTrail(scene), new LimbTrail(scene)]; // at most two limbs at once
    this.animator = new FighterAnimator(fighter, config, groundAt);
  }

  // A new round: nothing of the last one is left over.
  reset(): void {
    this.animator = new FighterAnimator(this.fighter, this.config, this.groundAt);
    this.root.rotation.y = this.targetTurn;
    this.flashLeft = 0;
    this.skin.glow(Color3.Black());
  }

  dispose(): void {
    for (const trail of this.trails) trail.dispose();
    this.skin.dispose();
    this.root.dispose();
  }

  set mood(mood: Mood) {
    this.animator.mood = mood;
  }

  // A short glow on the fighter who was hit, so it is clear who took it.
  flash(blocked: boolean): void {
    this.flashLeft = FLASH_TIME;
    this.flashColor = blocked ? BLOCK_FLASH : HIT_FLASH;
  }

  // For warming up: the graphics card prepares see-through clothes once, before the fight.
  get fades(): boolean {
    return this.config.moves.some(({ poses }) => poses.fade);
  }

  setVisible(amount: number): void {
    this.skin.setVisible(amount);
  }

  // Places the body. Call for both fighters before finish().
  // blend: how far we are between the last two logic updates (0 to 1).
  draw(blend: number, frameSeconds: number): void {
    const f = this.fighter;
    this.root.position.x = f.previousX + (f.x - f.previousX) * blend;
    this.root.position.y = f.previousY + (f.y - f.previousY) * blend;

    // Ease towards the target so turning doesn't snap.
    const ease = 1 - Math.exp(-20 * frameSeconds);
    this.root.rotation.y += (this.targetTurn - this.root.rotation.y) * ease;

    // Mirrored when looking left. Turning alone would show the back to the camera, and
    // the fighter's own body would hide most of the punches.
    const mirrored = Math.cos(this.root.rotation.y) < 0 ? -1 : 1;

    this.animator.update(this.root.position.x, blend, frameSeconds);
    const { squash } = this.animator;
    this.root.scaling.set(1 + squash * 0.5, 1 - squash, mirrored * (1 + squash * 0.5));
    this.skin.setVisible(this.animator.visible);
    this.rig.setPose(this.animator.pose, this.animator);
    this.rig.showProps(f.combat.attackName ?? this.propInHand);

    // A knocked out fighter tips over backwards.
    this.root.rotation.z = this.animator.fall * 1.5;
    this.root.position.y += this.animator.fall * LYING_HEIGHT + this.animator.hop * f.stats.height;
    this.time += frameSeconds;
    const { freezeLeft, stun } = f.combat;
    if (freezeLeft > 0 && stun === "hit" && !prefersReducedMotion()) {
      this.root.position.x += Math.sin(this.time * 130) * RATTLE;
    }
    this.drawFlash(frameSeconds);
  }

  // Fits the body to the opponent's, then lets clothes and trails follow it.
  finish(opponent: FighterBody, frameSeconds: number): void {
    const { combat, x } = this.fighter;
    const { freezeLeft } = combat;
    this.root.computeWorldMatrix(true);
    if (combat.attack && !combat.passing) {
      const { outline } = opponent.rig;
      const forward = Math.sign(opponent.fighter.x - x) || this.fighter.facing;
      for (const limb of LIMBS) this.rig.shorten(limb, outline, forward);
    }
    this.rig.swingCloth(freezeLeft > 0 ? 0 : frameSeconds);
    this.drawTrails(freezeLeft > 0 ? 0 : frameSeconds); // the sweep hangs in the air on impact
  }

  // Meshes that can be mirrored in the floor.
  get meshes(): Mesh[] {
    return this.skin.meshes;
  }

  get footfalls(): number {
    return this.animator.footfalls;
  }

  get lying(): boolean {
    return this.animator.lying;
  }

  setDetail(on: boolean): void {
    this.skin.setDetail(on);
  }

  // Writes the soft shadows under the feet and the body: x, z, radius and strength of each.
  // They get wider and fainter with height, so a jump really leaves the floor.
  writeContacts(target: Float32Array, start: number): void {
    this.rig.groundPoints.forEach(({ x, y, z }, i) => {
      const isBody = i === 2;
      const above = Math.max(0, y - this.fighter.stats.height * (isBody ? 0.4 : 0.05));
      const radius = (isBody ? 0.52 : 0.17) + above * 0.35;
      target.set([x, z, radius, (isBody ? 0.42 : 0.72) * Math.exp(-above * (isBody ? 1.6 : 6))], start + i * 4);
    });
  }

  private drawFlash(frameSeconds: number): void {
    if (this.flashLeft <= 0) return;
    this.flashLeft -= frameSeconds;
    this.skin.glow(this.flashColor.scale(Math.max(0, this.flashLeft / FLASH_TIME)));
  }

  private drawTrails(frameSeconds: number): void {
    const { sweep } = this.animator;
    this.trails.forEach((trail, i) => {
      const limb = sweep?.limbs[i];
      if (limb && frameSeconds > 0) {
        const { inner, outer } = this.rig.findLimb(limb, sweep.extend);
        trail.add(inner, outer);
      }
      trail.update(frameSeconds);
    });
  }

  // Some winners hold up what they won with.
  private get propInHand(): AttackName | null {
    return this.animator.mood === "won" ? (this.config.look.victory.holds ?? null) : null;
  }

  private get targetTurn(): number {
    return this.fighter.facing === 1 ? 0 : Math.PI;
  }
}
