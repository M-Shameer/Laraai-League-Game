// The shape of the data that describes one fighter.

export interface FighterConfig extends FighterRules {
  id: string; // short and unique; used in saved choices
  name: string;
  urduName: string;
  title: string; // one line under the name
  home: string; // city and province
  description: string;
  accent: string; // the fighter's colour in menus and on the health bar
  portrait: string; // address of a picture of the face, looking right
  model: string; // address of the GLB file; made with tools/characters
  look: FighterLook; // used only for drawing
  // Which sound an attack makes when it swings, by the event names in sounds.json. Attacks
  // that aren't listed use "attack.<button>". Command moves name theirs themselves.
  sounds?: Partial<Record<AttackName, string>>;
}

// The part that decides a fight.
export interface FighterRules {
  stats: FighterStats;
  attacks: Record<BasicAttack, AttackData>;
  buttons: ButtonMoves;
  moves: CommandMove[]; // extra attacks: a button together with directions
  combo: ComboRules;
  meter: MeterRules;
}

export interface FighterStats {
  height: number;
  width: number; // body size used for collision
  crouchHeight: number; // metres; matches the top of the head in the crouched pose
  hurtWidth: number; // how wide a target the fighter is for attacks
  walkSpeed: number;
  maxHp: number;
}

// The attack keys of a player.
export type AttackButton = "light" | "heavy" | "kick" | "low" | "special";

// "low" is done crouching and the air attacks while jumping; the others from standing.
// "special" costs meter and is what makes each fighter unique.
export type BasicAttack = AttackButton | "airPunch" | "airKick";
export type MoveId = `move-${string}`;
export type AttackName = BasicAttack | MoveId;

// Directions are seen from the fighter: "forward" is always towards the opponent.
export type InputDirection = "forward" | "back" | "down";

// An attack that needs directions as well as a button, such as down, forward + heavy. If
// several fit, the one with the most directions wins.
export interface CommandMove {
  id: MoveId;
  name: string; // shown in the list of moves
  input: {
    directions: InputDirection[]; // in this order; holding them all at once is fine too
    button: AttackButton;
    within: number; // frames in which all directions must have been held
    // Only as the next hit after this attack of the combo; the combo then carries on.
    after?: AttackButton;
  };
  attack: AttackData; // the cost in meter, damage, range and all times
  poses: AttackPoses;
  effects?: AttackEffectSet;
  sound?: string; // event name in sounds.json; "attack.<button>" if left out
  soundAt?: number; // the frame in which it starts; just before the blow if left out
}

// The same key can do something else in the air or while crouching, so that pressing two
// keys together always gives a move. A key that isn't listed for the air waits for the
// landing; one that isn't listed for crouching stands up and does its normal attack.
export interface ButtonMoves {
  air: Partial<Record<AttackButton, AttackName>>;
  crouch: Partial<Record<AttackButton, AttackName>>;
}

// The rules of one attack. Times are in frames (60 per second).
export interface AttackData {
  name?: string; // shown on screen; only the special needs one
  meterCost?: number; // meter needed and spent to start it; free if left out
  // For moves that are more than a hit. All of these are frames since the attack started.
  invulnerable?: FrameSpan; // nothing can hit the fighter
  // Being hit now does no harm; the fighter answers with this attack at once.
  counter?: FrameSpan & { answer: MoveId };
  // Moves this many metres forward, also right through the opponent; then turns to face them.
  travel?: FrameSpan & { distance: number; through?: boolean };
  harmless?: boolean; // never hits anybody: a stance or a disappearing act
  onlyAsAnswer?: boolean; // can't be started with keys
  level: "mid" | "low"; // mid: blocked standing. low: blocked crouching.
  startup: number; // before it can hit
  active: number; // while it can hit; an air attack also ends when the fighter lands
  recovery: number; // after, when the fighter still can't act; in the air: after landing
  damage: number;
  hitstun: number; // how long the opponent can't act
  blockstun: number;
  knockback: number; // starting push speed, metres per second
  impact: number; // how heavy it feels: both fighters freeze for this many frames
  lunge?: number; // metres it is carried along when started while walking
  // Metres. Starts at the body's centre; heights are measured from the feet.
  // back: how far it also reaches behind, for attacks that go all the way round.
  hitbox: { reach: number; back?: number; bottom: number; top: number };
}

export interface FrameSpan {
  from: number;
  to: number;
}

// Attacks that can follow each other without waiting for the recovery to end.
// A chain only continues after a hit; blocked and missed attacks end it.
export interface ComboRules {
  chain: ChainStep[]; // in order; the first one is the normal attack
  // When the next attack may start, in frames after the previous one hit.
  // To always connect: window.to + next startup must not be more than the hitstun.
  window: { from: number; to: number };
  bufferFrames: number; // how long any attack pressed too early is remembered
  damageScaling: number[]; // for the 1st, 2nd, 3rd... hit; the last one repeats
  // Later attacks pass through the opponent until they have recovered and landed.
  maxHits: number;
}

export interface ChainStep {
  attack: AttackButton;
  changes?: Partial<AttackData>; // what is different when used as this step
  stepIn?: number; // metres moved forward during startup, to stay in range
}

// The special meter. It fills by damage; blocked attacks give nothing, and
// an attack that costs meter doesn't refill it for the attacker.
export interface MeterRules {
  max: number;
  perDamageDealt: number;
  perDamageTaken: number;
}

// How a fighter moves and what it does on screen. The shape, clothes and face are in the model.
export interface FighterLook {
  proportions: Proportions;
  stance: BodyPose; // how the upper body is held; motion places the legs
  motion: MotionStyle;
  jump: JumpPoses;
  dash: DashPoses;
  idleGesture?: IdleGesture;
  attacks: Record<BasicAttack, AttackPoses>;
  // Different poses for chain steps: 1 is the second attack, 2 the third.
  // A step that isn't listed uses the normal poses of its attack.
  chainAttacks: Partial<Record<number, AttackPoses>>;
  // Extra effects on top of the normal hit flash. Any attack can have them; leave out the
  // ones that don't.
  effects: Partial<Record<BasicAttack, AttackEffectSet>>;
  block: BodyPose;
  crouchBlock: BodyPose; // on top of the crouch pose
  // Added on top of the current pose, more for attacks with more impact.
  hitReaction: BodyPose; // hit high: the head snaps back
  bodyHitReaction: BodyPose; // hit in the belly: folds forward
  lowHitReaction: BodyPose; // for low attacks: the legs are taken away
  fallen: BodyPose; // lying on the floor after a knockout
  victory: Celebration; // after winning a round
  defeat: BodyPose; // after losing on time
  // Player 2 wears other colours when both choose the same fighter: every strong colour of
  // the clothes moves this many degrees round the colour circle.
  otherColors: number;
}

// What the winner of a round does. Each pose is reached after its own time.
export interface Celebration {
  steps: { pose: BodyPose; time: number }[];
  repeat: number; // how many of the last steps go on and on; 0 = stay in the last pose
  holds?: AttackName; // shows the thing that belongs to this attack
}

// Face shapes that every model has.
export type Expression = "blink" | "angry" | "shout" | "hurt" | "smile";

// The skeleton. All of these are fractions of the fighter's height, and the torso fills
// whatever the legs and head leave over. After a change, build the model again with
// tools/characters: it is sewn to fit these numbers.
export interface Proportions {
  head: number;
  legs: number;
  arms: number; // shoulder to wrist
  shoulders: number; // distance between the shoulder joints
  hips: number; // distance between the hip joints
  waist: number; // thickness of the belly
  limbs: number; // thickness of arms and legs
}

// How a fighter moves. Lengths are fractions of height, angles are in radians.
// This only changes the drawing; speeds and collision are in FighterStats.
export interface MotionStyle {
  hips: number; // standing hip height: lower = knees more bent
  frontFoot: number; // standing foot positions, measured from the body's centre
  backFoot: number;
  breathSpeed: number;
  bounce: number; // how far the body bobs up and down while standing
  weightShift: number;
  walkStride: number; // length of one step
  dashStride: number;
  stepHeight: number;
  armSwing: number;
  walkLean: number; // negative leans forward
  dashLean: number;
  crouchHips: number;
  crouchLean: number;
  sway: number; // how much the body leans and settles when it speeds up or stops
}

// The parts of a jump, on top of the idle pose. The animator blends between them by
// how fast the fighter is rising or falling.
export interface JumpPoses {
  rise: BodyPose;
  top: BodyPose;
  fall: BodyPose; // reaching for the floor
  land: BodyPose; // shown for a moment after touching the floor
}

export interface DashPoses {
  forward: BodyPose; // on top of the running steps
  back: BodyPose; // a hop away from the opponent
  stop: BodyPose; // braking after a dash forward
}

// A small habit the fighter shows after standing still for a while.
// Any action or hit cuts it short.
export interface IdleGesture {
  after: number; // seconds
  steps: { pose: BodyPose; time: number }[]; // each is reached after its own time
}

// The body parts that animations control. Lengths are fractions of height,
// angles are in radians. The animator turns foot positions into leg angles.
export interface FullBodyPose {
  hips: number; // height above the floor
  hipsForward: number;
  leftFoot: number; // how far in front of the body's centre
  rightFoot: number;
  leftLift: number; // how far off the floor
  rightLift: number;
  torso: number;
  twist: number; // turns the chest: positive brings the left shoulder forward
  head: number;
  leftShoulder: number;
  rightShoulder: number;
  leftElbow: number;
  rightElbow: number;
  armsOut: number; // both arms away from the body
  leftHand: number; // 0 = fist, 1 = open
  rightHand: number;
}

// Only the parts that differ; the rest keeps its usual pose.
export type BodyPose = Partial<FullBodyPose>;

// The rules decide the timing: windup is reached halfway through startup,
// and strike is reached on the first active frame and held while active.
export interface AttackPoses {
  windup: BodyPose;
  strike: BodyPose;
  // Where the swing ends up during the first half of the recovery. It shows the
  // moment in which the fighter is open to a counter-attack.
  follow?: BodyPose;
  turns?: number; // whole turns of the body around itself, for spinning attacks
  trail?: LimbSweep;
  fade?: FrameSpan & { visible: number }; // 0 = gone, 1 = solid, between these frames
}

export type LimbName = "leftArm" | "rightArm" | "leftLeg" | "rightLeg";

// Limbs that leave a bright sweep while striking.
export interface LimbSweep {
  limbs: LimbName[];
  extend?: number; // makes it longer than the limb, for something held in the hand
}

// Effects are lists of simple building blocks, so a new special attack needs
// only data. onActive plays when the attack comes out, even if it misses,
// measured from the attacker's feet. onHit plays at the contact point.
export interface AttackEffectSet {
  onStart?: Effect[]; // on the first frame, from the feet
  onActive?: Effect[];
  onHit?: Effect[];
}

export type Effect = RingEffect | BurstEffect | ShakeEffect;

// Where an effect starts, in metres from its origin. Both are 0 if left out.
interface EffectPlace {
  forward?: number;
  up?: number;
}

// A ring that grows and fades: a shockwave on the floor or a trail round the body.
export interface RingEffect extends EffectPlace {
  kind: "ring";
  color: string;
  from: number; // radius in metres
  to: number;
  time: number; // seconds
  upright?: boolean; // faces the camera instead of lying flat
}

// Particles thrown out from one point.
export interface BurstEffect extends EffectPlace {
  kind: "burst";
  shape: "chip" | "puff"; // hard spark, or soft dust and steam
  color: string;
  count: number;
  speed: [back: number, front: number]; // sideways, metres per second
  lift: [slowest: number, fastest: number]; // upwards
  gravity: number; // negative makes it rise
  size: number;
  time: number;
}

// Shakes the camera like a hit with this impact.
export interface ShakeEffect {
  kind: "shake";
  impact: number;
}

type Side = "left" | "right";
export type JointName =
  | "hips"
  | "torso"
  | "head"
  | `${Side}${"Shoulder" | "Elbow" | "Wrist" | "Hip" | "Knee" | "Ankle"}`;

// Joint angles in radians; a joint that isn't listed stays straight.
// Arms and legs: positive swings forward. Torso and head: negative leans forward.
export type Pose = Partial<Record<JointName, number>>;
