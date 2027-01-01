import { DASH_TIME, JUMP_SPEED, STEP } from "../config";
import type { AttackData, BodyPose, Expression, FighterConfig, FighterLook, FullBodyPose, LimbSweep, Pose } from "../data/fighterConfig";
import { posesOf } from "../data/moves";
import type { Fighter } from "./Fighter";
import { FootPlanter } from "./FootPlanter";
import { ANKLE, solveLeg } from "./legs";
import { arc, clamp, lerp, mix, smooth, Spring, wrap } from "./poseMath";

const BLEND_SPEED = 26; // higher = quicker change from one pose to the next
const MAX_TOE_DROP = 0.4; // radians; keeps the foot level in a high kick
const FULL_TURN = Math.PI * 2;
const COIL = 0.6; // radians a spinning attack turns back before it goes
const FULL_LANDING = 14; // metres per second: a fall from a full jump; slower ones land softer
const LEAN_BY_SPEED = 0.1; // radians for each metre per second...
const LEAN_BY_PUSH = 0.009; // ...and for each metre per second, each second, of speeding up
const MOST_PUSH = 34;
const SPIN_HOP = 0.035; // a fast spin leaves the floor this much (fraction of height)
const SPIN_FAST = 9; // radians per second
const SQUASH = 0.075; // how much flatter the body gets on a hard landing
const STRETCH = 0.03; // and longer when it takes off
const LANDING_TIME = 0.27; // seconds to recover after a jump (visual only)
const HOP_LANDING = 0.6; // a hop back lands this much softer than a jump
const HOP_HEIGHT = 0.07; // fraction of height; the rules still count it as on the floor
const BRAKE_TIME = 0.24; // seconds to stop after a dash
const FALL_TIME = 0.5; // seconds to hit the floor after a knockout
const FOLLOW_PART = 0.5; // how much of the recovery shows the follow-through
const OVERSHOOT = 0.08; // a strike goes this much too far, then settles
const SETTLE_FRAMES = 5; // ...within this many frames
const BODY_HIT_HEIGHT = 0.55; // hits below this part of the height fold the body
const BLINK_EVERY = 2.9; // seconds
const MOOD_SPEED = 7; // how quickly the pose after a round is taken; higher = quicker
const ARMS_OUT = 0.22; // radians the upper arms are kept away from the body

// How the feet are moved during a chained attack, added to its poses.

// "won" and "lost" are for after a round.
export type Mood = "fighting" | "won" | "lost";

// Chooses the pose for each frame by watching a Fighter. It has no 3D code and never
// changes the Fighter, so the same animator can drive another kind of model later.
export class FighterAnimator {
  pose: Pose = {};
  hipsForward = 0;
  turn = 0; // rotation of the whole body around itself, in radians
  twist = 0; // rotation of the chest only
  armsOut = ARMS_OUT; // how far the arms are held away from the body, in radians
  leftHand = 0; // 0 = fist, 1 = open
  rightHand = 0;
  fall = 0; // 0 = standing, 1 = lying on the floor after a knockout
  hop = 0; // drawn this much above the floor, as a fraction of height
  footfalls = 0; // counts the feet that came down while walking, for the sound of the steps
  offFloor = 0; // how high the lowest foot is, fraction of height: a hop, or uneven ground
  squash = 0; // 0.05 = 5% flatter and a little wider; negative = longer
  visible = 1; // 0 = gone; for moves that fade
  sweep: LimbSweep | null = null; // limbs that are swinging right now
  face: Record<Expression, number> = { blink: 0, angry: 0, shout: 0, hurt: 0, smile: 0 };
  mood: Mood = "fighting";

  // How strongly each movement shows right now, from 0 to 1.
  private moving = 0;
  private dashing = 0;
  private crouching = 0;
  private airborne = 0;
  private blocking = 0;
  private hurt = 0; // can go above 1 for heavy attacks
  private recoil = 0; // pushed back while blocking
  private gesturing = 0;
  private attacking = 0;
  private attackPose: BodyPose = {};
  private isReturning = false; // the end of an attack: back into the stance
  private shown: FullBodyPose | null = null; // the last pose, before reactions
  private chainFrom: BodyPose = {}; // where a chained attack takes over
  private lastChainStep = -1;

  private time: number;
  private fallTime = 0;
  private stepCycle = 0; // 0 to 1 = one left step and one right step
  private speed = 0; // metres per second, positive = towards the opponent
  private lean = new Spring(16, 0.38); // leans into a movement and settles after it
  private push = 0; // how fast the speed changes right now, smoothed
  private flatten = new Spring(24, 0.42);
  // A hit swings the body and then settles, on top of the pose for being hit.
  private shock = { torso: new Spring(15, 0.24), head: new Spring(19, 0.2), arms: new Spring(12, 0.24), twist: new Spring(14, 0.26) };
  private seenImpacts = 0;
  private spinHop = 0;
  private lastTurn = 0;
  private fallSpeed = 0; // metres per second, before touching the floor
  private airSpeed = 0; // 1 = just jumped, 0 = highest point, -1 = about to land
  private airDrift = 0; // -1 = jumping backwards, 1 = forwards
  private landingTime = LANDING_TIME; // seconds since touching the floor
  private landingForce = 1;
  private wasOnGround = true;
  private dashTime = 0;
  private dashIsBack = false;
  private brakeLeft = 0;
  private reaction: BodyPose = {};
  private stillTime = 0;
  private gesturePose: BodyPose = {};
  private moodShown = 0; // 0 to 1
  private moodTime = 0;
  private moodPose: BodyPose = {};
  private planter = new FootPlanter();
  private lastFeet = ""; // what moved the feet in the last frame
  private lastX: number;

  private look: FighterLook;

  private under = { left: 0, right: 0 }; // height of the floor under each foot, fraction of height

  // groundAt: how high the floor is at a place, or null while it is flat everywhere.
  constructor(
    private fighter: Fighter,
    private config: FighterConfig,
    private groundAt: () => ((x: number) => number) | null = () => null,
  ) {
    this.look = config.look;
    this.seenImpacts = fighter.combat.impacts;
    this.lastX = fighter.x;
    this.time = fighter.stats.height; // so two fighters don't breathe and blink together
  }

  // A knocked out fighter has reached the floor.
  get lying(): boolean {
    return this.fallTime >= 1;
  }

  // drawnX: where the fighter is drawn this frame.
  // blend: how far we are between the last two logic updates (0 to 1).
  update(drawnX: number, blend: number, frameSeconds: number): void {
    const f = this.fighter;
    this.time += frameSeconds;

    const { stun, attack, freezeLeft } = f.combat;
    const movingSeconds = freezeLeft > 0 ? 0 : frameSeconds; // nothing swings on during a freeze
    const travelled = (drawnX - this.lastX) * f.facing;
    this.lastX = drawnX;
    if (movingSeconds > 0) {
      const speed = travelled / movingSeconds;
      const push = Math.max(-MOST_PUSH, Math.min(MOST_PUSH, (speed - this.speed) / movingSeconds));
      this.push += (push - this.push) * (1 - Math.exp(-18 * movingSeconds));
      this.speed = speed;
    }
    const isMoving = f.onGround && !stun && !attack && Math.abs(f.x - f.previousX) / STEP > 0.1;
    const isStaggering = f.onGround && stun === "hit" && !f.combat.knockedOut && Math.abs(this.speed) > 0.6;
    const ease = 1 - Math.exp(-BLEND_SPEED * frameSeconds);
    this.moving += (Number(isMoving) - this.moving) * ease;
    this.dashing += (Number(f.dashing) - this.dashing) * ease;
    this.crouching += (Number(f.crouching) - this.crouching) * ease;
    this.airborne += (Number(!f.onGround) - this.airborne) * ease;
    this.blocking += (Number(f.guarding || stun === "block") - this.blocking) * ease;
    this.updateReactions(ease, frameSeconds);
    this.updateDash(isMoving, movingSeconds);
    this.updateAir(movingSeconds);
    this.updateAttack(blend, ease);
    this.updateGesture(isMoving, ease, movingSeconds);
    this.updateMood(frameSeconds);
    this.updateFace(ease);
    // Leans into the way it speeds up and away from a stop, like anything on two legs.
    this.lean.update(-(this.speed * LEAN_BY_SPEED + (f.onGround ? this.push * LEAN_BY_PUSH : 0)) * this.look.motion.sway, movingSeconds);
    this.updateShock(movingSeconds);
    this.flatten.update(0, movingSeconds);
    this.squash = this.flatten.value;

    // Steps follow the distance travelled, not time, so planted feet don't slide.
    // Walking backwards plays the steps in reverse.
    const { walkStride, dashStride } = this.look.motion;
    const stride = lerp(walkStride, dashStride, this.dashing);
    const { frontFoot } = this.look.motion;
    // Start walking at the moment of the step in which the feet are where they stand now.
    if (!isMoving && !isStaggering) this.stepCycle = (0.5 - frontFoot / stride) / 2;
    else {
      const before = this.stepCycle;
      this.stepCycle = wrap(before + travelled / f.stats.height / (stride * 2));
      // The left foot comes down at 0 and the right one at 0.5.
      if (isMoving && Math.floor(before * 2) !== Math.floor(this.stepCycle * 2)) this.footfalls++;
    }

    // Start from idle, then mix in each movement by its strength.
    const { block, crouchBlock, dash, fallen } = this.look;
    const idle = this.idlePose();
    const steps = this.stepPose(idle, stride);
    let body = mix(idle, { ...idle, ...this.gesturePose }, this.gesturing);
    body = { ...mix(body, steps, this.moving), ...pickFeet(isMoving || isStaggering ? steps : idle) };
    body = mix(body, this.dashIsBack ? { ...idle, ...dash.back } : { ...steps, ...dash.forward }, this.dashing);
    body = mix(body, { ...idle, ...dash.stop }, smooth(this.brakeLeft / BRAKE_TIME) * (1 - this.moving));
    body = mix(body, this.crouchPose(idle), this.crouching);
    body = mix(body, this.airPose(idle), this.airborne);
    body = this.addLanding(body, idle);
    const guard = mix({ ...body, ...block }, { ...body, ...crouchBlock }, this.crouching);
    body = mix(body, guard, this.blocking);
    const { leftFoot, rightFoot } = body;
    body = mix(body, { ...idle, ...this.attackPose }, this.attacking);
    if (this.isReturning) Object.assign(body, { leftFoot, rightFoot }); // the planter steps there
    if (this.moodShown > 0.001) body = mix(body, { ...idle, ...this.moodPose }, this.moodShown);
    this.shown = { ...body };
    this.addLean(body);
    this.addHitReaction(body);
    const isHeld = (attack && !this.isReturning) || f.dashing || stun === "block" || f.combat.knockedOut;
    const feet = !f.onGround ? "air" : isMoving || isStaggering ? "steps" : isHeld ? "pose" : "rest";
    const travelledHeights = travelled / f.stats.height;
    const lowest = Math.min(body.leftLift, body.rightLift);
    if (feet === "rest") this.planter.settle(body, travelledHeights, movingSeconds);
    else if (feet === "pose" && !f.dashing && !f.combat.knockedOut) this.planter.hold(body, travelledHeights, movingSeconds);
    else this.planter.follow(body, feet !== this.lastFeet, travelledHeights, movingSeconds);
    this.lastFeet = feet;
    this.standOnGround(body, drawnX);
    this.offFloor = f.onGround ? Math.min(body.leftLift, body.rightLift) - lowest + this.hopInSpin(movingSeconds) : 0;
    this.applyBody(mix(body, { ...idle, ...fallen }, clamp(this.fall)));
  }

  // A dash forward ends by braking, a dash back is a hop that lands softly.
  private updateDash(isMoving: boolean, seconds: number): void {
    const f = this.fighter;
    this.brakeLeft = Math.max(0, this.brakeLeft - seconds);
    if (f.dashing) {
      if (this.dashTime === 0) this.dashIsBack = this.speed < 0;
      this.dashTime += seconds;
      this.brakeLeft = 0;
    } else if (this.dashTime > 0) {
      const endedByItself = f.onGround && !f.combat.attack && !f.combat.stun;
      if (endedByItself && this.dashIsBack) this.land(HOP_LANDING);
      else if (endedByItself && !isMoving) this.brakeLeft = BRAKE_TIME;
      this.dashTime = 0;
    }
    this.hop = this.dashIsBack ? arc(this.dashTime / DASH_TIME) * HOP_HEIGHT : 0;
  }

  private updateAir(seconds: number): void {
    const f = this.fighter;
    this.landingTime += seconds;
    if (!f.onGround) {
      // These keep their last value after landing, so nothing snaps while blending out.
      if (this.wasOnGround && !f.combat.stun) this.flatten.kick(-STRETCH * 40);
      this.fallSpeed = Math.max(0, (f.previousY - f.y) / STEP);
      this.airSpeed = Math.max(-1, Math.min(1, (f.y - f.previousY) / STEP / JUMP_SPEED));
      this.airDrift = Math.max(-1, Math.min(1, this.speed / f.stats.walkSpeed));
    } else if (!this.wasOnGround) {
      const force = Math.min(1.1, this.fallSpeed / FULL_LANDING);
      this.land(force);
      this.flatten.kick(SQUASH * 40 * force);
    }
    this.wasOnGround = f.onGround;
  }

  // The body gives way to a blow: a push that swings back by itself. Harder and higher hits
  // throw the head, lower ones fold the body.
  private updateShock(seconds: number): void {
    const { combat, height } = this.fighter;
    const { torso, head, arms, twist } = this.shock;
    if (combat.impacts !== this.seenImpacts) {
      this.seenImpacts = combat.impacts;
      const { hitBy, stun } = combat;
      if (hitBy) {
        const force = hitBy.impact * (stun === "block" ? 0.35 : 1);
        const isHigh = (hitBy.hitbox.bottom + hitBy.hitbox.top) / 2 > height * BODY_HIT_HEIGHT;
        const way = isHigh ? 1 : -0.7;
        torso.kick(way * force * 0.24);
        head.kick(way * force * 0.5);
        arms.kick(force * 0.55);
        twist.kick(force * 0.35);
      }
    }
    for (const spring of [torso, head, arms, twist]) spring.update(0, seconds);
  }

  private land(force: number): void {
    this.landingTime = 0;
    this.landingForce = force;
  }

  private updateGesture(isMoving: boolean, ease: number, seconds: number): void {
    const { combat, onGround, crouching, guarding, dashing } = this.fighter;
    const isBusy = isMoving || !onGround || crouching || guarding || dashing || combat.attack || combat.stun;
    this.stillTime = isBusy ? 0 : this.stillTime + seconds;

    const gesture = this.look.idleGesture;
    let time = this.stillTime - (gesture?.after ?? 0);
    if (!gesture || time < 0) {
      this.gesturing -= this.gesturing * ease;
      return;
    }
    this.gesturing = 1;
    let from: BodyPose = {};
    for (const step of gesture.steps) {
      if (time < step.time) {
        const idle = this.idlePose();
        this.gesturePose = mix({ ...idle, ...from }, { ...idle, ...step.pose }, smooth(time / step.time));
        return;
      }
      time -= step.time;
      from = step.pose;
    }
    this.stillTime = 0; // finished: wait again
  }

  // The winner celebrates and the loser hangs their head, once they stand still.
  private updateMood(seconds: number): void {
    const { combat, onGround } = this.fighter;
    const isShown = this.mood !== "fighting" && onGround && !combat.attack && !combat.stun && !combat.knockedOut;
    this.moodShown += (Number(isShown) - this.moodShown) * (1 - Math.exp(-MOOD_SPEED * seconds));
    if (!isShown) {
      this.moodTime = 0;
      return;
    }
    this.moodTime += seconds;
    this.moodPose = this.mood === "lost" ? this.look.defeat : this.celebrate(this.moodTime);
  }

  private celebrate(time: number): BodyPose {
    const { steps, repeat } = this.look.victory;
    const all = steps.reduce((sum, step) => sum + step.time, 0);
    const looped = steps.slice(steps.length - repeat).reduce((sum, step) => sum + step.time, 0);
    if (time > all && looped > 0) time = all + ((time - all) % looped);
    let from: BodyPose = {};
    for (let i = 0; ; i++) {
      if (i >= steps.length && repeat === 0) return from;
      const step = steps[i < steps.length ? i : steps.length - repeat + ((i - steps.length) % repeat)];
      if (time < step.time) {
        const idle = this.idlePose();
        return mix({ ...idle, ...from }, { ...idle, ...step.pose }, smooth(time / step.time));
      }
      time -= step.time;
      from = step.pose;
    }
  }

  // Shouts while striking, winces when hit and blinks now and then.
  private updateFace(ease: number): void {
    const { combat, guarding } = this.fighter;
    const { attack, attackIsActive, stun, knockedOut } = combat;
    const isHurt = stun === "hit" || knockedOut;
    const isTense = attack || guarding || stun === "block";
    const isHappy = this.mood === "won" && !isHurt && !attack;
    const target: typeof this.face = {
      blink: this.fall > 0.5 || (!isHurt && this.time % BLINK_EVERY < 0.11) ? 1 : 0,
      hurt: isHurt ? 1 : this.mood === "lost" ? 0.45 : 0,
      shout: attackIsActive && attack && !isHurt ? Math.min(1, 0.35 + attack.impact * 0.08) : 0,
      angry: isHurt || isHappy ? 0 : isTense ? 1 : 0.3,
      smile: isHappy ? 1 : 0,
    };
    // Expressions come at once and fade slowly.
    for (const name in target) {
      const part = name as Expression;
      const change = target[part] - this.face[part];
      this.face[part] += change * (part === "blink" ? 0.7 : change > 0 ? Math.min(1, ease * 2) : ease * 0.4);
    }
  }

  // A hit or block shows at full strength on the very frame it lands, then wears off
  // with the stun, so you can see when the fighter is able to act again.
  private updateReactions(ease: number, frameSeconds: number): void {
    const { stun, stunRemaining, hitBy, knockedOut, freezeLeft } = this.fighter.combat;
    const force = 0.6 + (hitBy?.impact ?? 0) * 0.08;
    const shown = smooth(Math.min(1, stunRemaining * 1.8));
    if (stun === "hit") this.reaction = this.pickReaction();

    if (knockedOut) this.hurt = force;
    else if (stun === "hit") this.hurt = force * shown;
    else this.hurt -= this.hurt * ease;
    if (stun === "block") this.recoil = force * shown;
    else this.recoil -= this.recoil * ease;

    if (knockedOut && this.fighter.onGround && freezeLeft === 0) {
      this.fallTime += frameSeconds / FALL_TIME;
      const bounce = arc((this.fallTime - 1) / 0.5) * 0.09; // once, after hitting the floor
      this.fall = Math.min(1, this.fallTime ** 2) - bounce;
    }
  }

  // Which way the body gives in depends on where the attack lands on this fighter.
  private pickReaction(): BodyPose {
    const { hitReaction, bodyHitReaction, lowHitReaction } = this.look;
    const { hitBy } = this.fighter.combat;
    if (!hitBy) return hitReaction;
    if (hitBy.level === "low") return lowHitReaction;
    const middle = (hitBy.hitbox.bottom + hitBy.hitbox.top) / 2;
    return middle / this.fighter.height < BODY_HIT_HEIGHT ? bodyHitReaction : hitReaction;
  }

  // Attack poses follow the rule frames exactly, so the arm or leg is
  // fully out when the attack can hit. Only the fade-out after an interruption is eased.
  private updateAttack(blend: number, ease: number): void {
    const { attack, attackName, attackFrame, chainStep, freezeLeft } = this.fighter.combat;
    if (attack && chainStep > 0 && chainStep !== this.lastChainStep) this.chainFrom = this.shown ?? {};
    this.lastChainStep = attack ? chainStep : -1;
    this.sweep = null;
    this.isReturning = false;
    this.visible = 1;
    if (!attack || !attackName) {
      this.attacking -= this.attacking * ease;
      this.settleTurn(ease);
      return;
    }
    const isMove = attackName.startsWith("move-");
    const { windup, strike, follow = {}, turns, trail, fade } = (isMove ? null : this.look.chainAttacks[chainStep]) ?? posesOf(this.config, attackName);
    if (freezeLeft > 0) blend = 1; // hold still during an impact freeze
    const frame = Math.max(0, attackFrame - 1 + blend); // smooth between updates
    if (fade) this.visible = lerp(1, fade.visible, smooth((frame - fade.from) / 4) * (1 - smooth((frame - fade.to + 4) / 4)));
    const startup = frame / attack.startup;
    const recovery = (frame - attack.startup - attack.active) / attack.recovery;
    // The windup is already on its way in the first frame and is quickest at the start,
    // so a key press is answered at once. The strike still lands on its rule frame.
    const windupLeft = 1 - Math.min(1, (frame + 1) / (attack.startup / 2 + 1));
    const windupShown = 1 - windupLeft ** 2;
    if (trail && startup > 0.5 && recovery < 0.2) this.sweep = trail;


    if (turns) this.turn = this.spinTurn(turns, frame, attack);
    else this.settleTurn(ease);

    if (startup < 0.5 && chainStep > 0) {
      // Go straight from the previous attack into this one, without passing idle.
      const idle = this.idlePose();
      this.attackPose = mix({ ...idle, ...this.chainFrom }, { ...idle, ...windup }, windupShown);
      this.attacking = 1;
    } else if (startup < 0.5) {
      this.attackPose = windup;
      this.attacking = windupShown;
    } else if (startup < 1) {
      const idle = this.idlePose();
      this.attackPose = mix({ ...idle, ...windup }, { ...idle, ...strike }, (startup * 2 - 1) ** 2);
      this.attacking = 1;
    } else {
      const idle = this.idlePose();
      const strikePose = { ...idle, ...strike };
      const tooFar = OVERSHOOT * (1 - clamp((frame - attack.startup) / Math.min(attack.active, SETTLE_FRAMES)));
      for (const part of ["torso", "twist", "hipsForward"] as const) {
        strikePose[part] += (strikePose[part] - (windup[part] ?? idle[part])) * tooFar;
      }
      const swung = smooth(recovery / FOLLOW_PART);
      this.attackPose = mix(strikePose, { ...strikePose, ...follow }, swung);
      this.attacking = 1 - smooth((recovery - FOLLOW_PART) / (1 - FOLLOW_PART));
      this.isReturning = recovery > FOLLOW_PART;
    }
  }

  // Coils back a little, then whirls round. The first turn ends exactly on the first
  // active frame, facing the opponent; the rest slows down into the recovery.
  private spinTurn(turns: number, frame: number, { startup, active, recovery }: AttackData): number {
    const go = startup / 3;
    if (frame < go) return -COIL * smooth(frame / go);
    if (frame < startup) return lerp(-COIL, FULL_TURN, (frame - go) / (startup - go));
    const left = 1 - Math.min(1, (frame - startup) / (active + recovery * 0.4));
    return lerp(FULL_TURN, turns * FULL_TURN, 1 - left ** 2);
  }

  // Back to facing forward by the shortest way, also when a spin is interrupted.
  private settleTurn(ease: number): void {
    const wholeTurns = Math.round(this.turn / FULL_TURN);
    this.turn = (this.turn - wholeTurns * FULL_TURN) * (1 - ease);
  }

  // The head stays level and the arms lag behind. Attacks have their own body movement.
  private addLean(body: FullBodyPose): void {
    const lean = this.lean.value * (1 - this.attacking);
    body.torso += lean;
    body.head -= lean * 0.6;
    body.leftShoulder += lean;
    body.rightShoulder += lean;
  }

  private addHitReaction(body: FullBodyPose): void {
    for (const key in this.reaction) {
      const part = key as keyof FullBodyPose;
      body[part] += (this.reaction[part] ?? 0) * this.hurt;
    }
    const { torso, head, arms, twist } = this.shock;
    body.torso += torso.value;
    body.head += head.value;
    body.twist += twist.value;
    body.leftShoulder += arms.value;
    body.rightShoulder += arms.value * 0.8;
    body.leftElbow += Math.abs(arms.value) * 0.4;
    body.torso += 0.2 * this.recoil;
    body.hipsForward -= 0.06 * this.recoil;
  }

  // Feet that turn with the body would scrape over the floor, so a spin is a low hop.
  private hopInSpin(seconds: number): number {
    if (seconds > 0) {
      const speed = Math.abs(this.turn - this.lastTurn) / seconds;
      this.spinHop += (SPIN_HOP * clamp(speed / SPIN_FAST) - this.spinHop) * (1 - Math.exp(-32 * seconds));
      this.lastTurn = this.turn;
    }
    return this.spinHop;
  }

  // Puts each foot on the floor under it, where the floor isn't flat, and lowers the hips to
  // what the lower foot can reach.
  private standOnGround(body: FullBodyPose, drawnX: number): void {
    const groundAt = this.groundAt();
    this.under.left = this.under.right = 0;
    if (!groundAt || !this.fighter.onGround) return;
    const { facing, stats } = this.fighter;
    const left = groundAt(drawnX + body.leftFoot * stats.height * facing) / stats.height;
    const right = groundAt(drawnX + body.rightFoot * stats.height * facing) / stats.height;
    this.under = { left, right };
    body.leftLift += left;
    body.rightLift += right;
    body.hips += Math.min(left, right);
  }

  private idlePose(): FullBodyPose {
    const { stance, motion: m } = this.look;
    const breath = Math.sin(this.time * m.breathSpeed);
    const shift = Math.sin(this.time * m.breathSpeed * 0.5); // slower than breathing
    const hands = Math.sin(this.time * m.breathSpeed + 0.9); // a little later than the body
    return {
      hips: m.hips + breath * m.bounce,
      hipsForward: shift * m.weightShift,
      leftFoot: m.frontFoot,
      rightFoot: m.backFoot,
      leftLift: 0,
      rightLift: 0,
      torso: (stance.torso ?? 0) + breath * 0.02,
      twist: (stance.twist ?? 0) + shift * 0.08,
      head: (stance.head ?? 0) - breath * 0.015,
      leftShoulder: (stance.leftShoulder ?? 0) + hands * 0.07,
      rightShoulder: (stance.rightShoulder ?? 0) - hands * 0.06,
      leftElbow: (stance.leftElbow ?? 0) + breath * 0.08,
      rightElbow: (stance.rightElbow ?? 0) - breath * 0.08,
      armsOut: stance.armsOut ?? ARMS_OUT,
      leftHand: stance.leftHand ?? 0,
      rightHand: stance.rightHand ?? 0,
    };
  }

  // Walking and dashing: a dash is a longer stride with more lean. Leans the way it goes.
  private stepPose(idle: FullBodyPose, stride: number): FullBodyPose {
    const m = this.look.motion;
    const left = footStep(this.stepCycle);
    const right = footStep(this.stepCycle + 0.5);
    const swing = m.armSwing * (1 + this.dashing * 0.5);
    const lean = lerp(m.walkLean, m.dashLean, this.dashing) * Math.sign(this.speed || 1);
    return {
      ...idle,
      hipsForward: 0,
      leftFoot: left.forward * stride,
      rightFoot: right.forward * stride,
      leftLift: left.lift * m.stepHeight,
      rightLift: right.lift * m.stepHeight,
      torso: idle.torso + lean,
      twist: idle.twist + right.forward * swing, // the chest follows the arms
      head: idle.head - lean * 0.7, // keep looking at the opponent
      // Each arm swings with the opposite leg.
      leftShoulder: idle.leftShoulder + right.forward * 2 * swing,
      rightShoulder: idle.rightShoulder + left.forward * 2 * swing,
    };
  }

  private crouchPose(idle: FullBodyPose): FullBodyPose {
    const m = this.look.motion;
    return {
      ...idle,
      hips: m.crouchHips,
      hipsForward: -0.08, // sit back over the heels
      leftFoot: 0.09,
      rightFoot: -0.05,
      torso: m.crouchLean,
      head: -m.crouchLean * 0.8,
      leftShoulder: idle.leftShoulder + 0.4,
      rightShoulder: idle.rightShoulder + 0.5,
    };
  }

  // Goes from the rising pose through the highest point to the falling pose, and leans
  // into the direction of the jump with the legs trailing behind.
  private airPose(idle: FullBodyPose): FullBodyPose {
    const { rise, top, fall } = this.look.jump;
    const outer = this.airSpeed > 0 ? rise : fall;
    const pose = mix({ ...idle, ...top }, { ...idle, ...outer }, smooth(Math.abs(this.airSpeed)));
    pose.torso -= this.airDrift * 0.16;
    pose.leftFoot -= this.airDrift * 0.05;
    pose.rightFoot -= this.airDrift * 0.05;
    return pose;
  }

  // Sinks into the knees after touching the floor, then stands up again.
  private addLanding(body: FullBodyPose, idle: FullBodyPose): FullBodyPose {
    const t = this.landingTime / LANDING_TIME;
    const shown = smooth(t / 0.15) * (1 - smooth((t - 0.25) / 0.75)) * this.landingForce;
    if (shown === 0) return body;
    const landing = { ...idle, ...this.look.jump.land };
    // Walking on right away: the feet keep stepping and only the body sinks.
    for (const part of ["leftFoot", "rightFoot", "leftLift", "rightLift"] as const) {
      landing[part] = lerp(landing[part], body[part], this.moving);
    }
    return mix(body, landing, shown * (1 - this.crouching) * (1 - this.moving * 0.5));
  }

  // Turns foot positions into leg angles.
  private applyBody(body: FullBodyPose): void {
    const legLength = this.look.proportions.legs - ANKLE;
    const left = body.leftFoot - body.hipsForward;
    const right = body.rightFoot - body.hipsForward;

    // Lower the hips when a long step would otherwise be out of reach.
    // Stopping just short of a fully straight leg keeps the knees from snapping.
    const reach = legLength * 0.985;
    const hips = Math.min(
      body.hips - ANKLE,
      body.leftLift + Math.sqrt(Math.max(0, reach ** 2 - left ** 2)),
      body.rightLift + Math.sqrt(Math.max(0, reach ** 2 - right ** 2)),
    );
    const leftLeg = solveLeg(left, hips - body.leftLift, legLength);
    const rightLeg = solveLeg(right, hips - body.rightLift, legLength);

    // Feet stay flat on the floor; the toes drop a little when lifted.
    this.pose = {
      torso: body.torso,
      head: body.head,
      leftShoulder: body.leftShoulder,
      rightShoulder: body.rightShoulder,
      leftElbow: Math.max(0, body.leftElbow), // elbows don't bend the other way
      rightElbow: Math.max(0, body.rightElbow),
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      leftAnkle: -leftLeg.hip - leftLeg.knee - toeDrop(body.leftLift - this.under.left),
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      rightAnkle: -rightLeg.hip - rightLeg.knee - toeDrop(body.rightLift - this.under.right),
    };
    this.hipsForward = body.hipsForward;
    this.twist = body.twist;
    this.armsOut = body.armsOut;
    this.leftHand = body.leftHand;
    this.rightHand = body.rightHand;
  }
}

// One foot's path. First half: planted, moving back under the body at a steady speed.
// Second half: lifted and swung forward again. forward goes from 0.5 to -0.5.
function footStep(cycle: number): { forward: number; lift: number } {
  const c = wrap(cycle);
  if (c < 0.5) return { forward: 0.5 - c * 2, lift: 0 };
  const swing = (c - 0.5) * 2 * Math.PI;
  return { forward: -0.5 * Math.cos(swing), lift: Math.sin(swing) };
}

function pickFeet({ leftFoot, rightFoot, leftLift, rightLift }: FullBodyPose) {
  return { leftFoot, rightFoot, leftLift, rightLift };
}

// Toes point down a little when the foot is lifted.
function toeDrop(lift: number): number {
  return Math.min(lift * 5, MAX_TOE_DROP);
}
