import { CHORD_TIME, HOLD_BUFFER, STEP } from "../config";
import type { AttackButton, AttackData, AttackName, ComboRules, FighterRules, FrameSpan, MeterRules, MoveId } from "../data/fighterConfig";
import type { Commands } from "../input/commands";

// If several are pressed on the same update, the first one here wins.
const ATTACK_ORDER: AttackButton[] = ["special", "low", "kick", "heavy", "light"];

const BLOCKED_PUSH = 0.5; // a blocked attack pushes half as far

// One fighter's health, meter, current attack, combo and stun. All times are counted in
// logic updates ("frames"), which always run 60 times per second.
export class CombatState {
  readonly maxHp: number;
  hp: number;
  meter = 0;
  attackName: AttackName | null = null;
  attackButton: AttackButton | null = null; // the key that started it
  attackFrame = 0; // 0 on the update where the attack starts
  hasHit = false; // each attack may connect only once
  chainStep = -1; // position in the combo chain, or -1 for other attacks
  stepIn = 0; // metres the attack carries the fighter while it starts; negative = backwards
  stun: "hit" | "block" | null = null;
  hitBy: AttackData | null = null; // the attack that caused the last stun
  buffered: AttackButton | null = null; // the last attack pressed, until used or too old
  freezeLeft = 0; // frames left of the short stop after an impact
  hitsTaken = 0; // hits in the combo this fighter is caught in
  refusedPresses = 0; // counts attacks pressed without enough meter, for the HUD
  impacts = 0; // hits and blocks so far, so the drawing notices each new one

  readonly combo: ComboRules;
  readonly meterRules: MeterRules;
  private attacks: Partial<Record<AttackName, AttackData>>; // command moves included
  private cheapest: Record<AttackButton, number>; // meter needed for anything a button can do
  private chainAttacks: AttackData[]; // the chain with its changes filled in
  private hitFrame = -1; // attackFrame when this attack hit, -1 if it hasn't
  private inAir = false; // the attack started in the air and the fighter hasn't landed yet
  private bufferLeft = 0;
  private bufferAge = 0; // updates since the waiting button was pressed
  private holdLeft = 0; // extra frames while the button stays down

  private stunLeft = 0;
  private stunLength = 1;
  private pushSpeed = 0;
  private wasDown: Record<AttackButton, boolean> = {
    light: false,
    heavy: false,
    kick: false,
    low: false,
    special: false,
  };

  constructor({ stats, attacks, moves, combo, meter }: FighterRules) {
    this.maxHp = stats.maxHp;
    this.hp = stats.maxHp;
    this.attacks = { ...attacks, ...Object.fromEntries(moves.map(({ id, attack }) => [id, attack])) };
    const costOf = (button: AttackButton) =>
      Math.min(attacks[button].meterCost ?? 0, ...moves.filter(({ input, attack }) => input.button === button && !attack.onlyAsAnswer).map(({ attack }) => attack.meterCost ?? 0));
    this.cheapest = { light: costOf("light"), heavy: costOf("heavy"), kick: costOf("kick"), low: costOf("low"), special: costOf("special") };
    this.combo = combo;
    this.meterRules = meter;
    this.chainAttacks = combo.chain.map(({ attack, changes }) => ({ ...attacks[attack], ...changes }));
  }

  get attack(): AttackData | null {
    if (!this.attackName) return null;
    // A command move inside a chain keeps its own rules.
    const step = isMove(this.attackName) ? undefined : this.chainAttacks[this.chainStep];
    return step ?? this.dataOf(this.attackName);
  }

  get attackIsActive(): boolean {
    const attack = this.attack;
    if (!attack) return false;
    const activeFrame = this.attackFrame - attack.startup;
    return activeFrame >= 0 && activeFrame < attack.active;
  }

  get knockedOut(): boolean {
    return this.hp <= 0;
  }

  // Knockback speed right now: strongest at first, fading out during the stun.
  get push(): number {
    return this.pushSpeed * (this.stunLeft / this.stunLength);
  }

  // How much of the stun is still to come: 1 at the impact, 0 at the end.
  get stunRemaining(): number {
    return this.stun ? this.stunLeft / this.stunLength : 0;
  }

  // Speed while an attack starts: a small step in, or carried on by walking. Some moves
  // travel by themselves on top of that.
  get stepInSpeed(): number {
    const { attack } = this;
    if (!attack) return 0;
    const step = this.attackFrame < attack.startup ? this.stepIn / (attack.startup * STEP) : 0;
    const { travel } = attack;
    return travel && this.isWithin(travel) ? step + travel.distance / ((travel.to - travel.from) * STEP) : step;
  }

  // For moves that do more than hit; see AttackData.
  get untouchable(): boolean {
    return this.isWithin(this.attack?.invulnerable);
  }

  // The attack that answers a hit right now, or null.
  get answer(): MoveId | null {
    const counter = this.attack?.counter;
    return counter && this.isWithin(counter) ? counter.answer : null;
  }

  // Moving right through the opponent.
  get passing(): boolean {
    return Boolean(this.attack?.travel?.through) && this.isWithin(this.attack?.travel);
  }

  // The first update after such a move: time to turn round.
  get hasPassed(): boolean {
    const travel = this.attack?.travel;
    return Boolean(travel?.through) && this.attackFrame === travel!.to;
  }

  private isWithin(span: FrameSpan | undefined): boolean {
    return Boolean(span) && this.attackFrame >= span!.from && this.attackFrame < span!.to;
  }

  // True when the next attack of the chain was pressed and may start now.
  get canChain(): boolean {
    if (!this.attackName || this.hitFrame < 0 || !this.buffered) return false;
    const sinceHit = this.attackFrame - this.hitFrame;
    const { from, to } = this.combo.window;
    return sinceHit >= from && sinceHit <= to && this.buffered === this.nextInChain;
  }

  // The button that continues the combo.
  private get nextInChain(): AttackButton | null {
    return this.chainStep < 0 ? null : (this.combo.chain[this.chainStep + 1]?.attack ?? null);
  }

  // The button that started the combo or continued it last, for moves that only come after it.
  get chainButton(): AttackButton | null {
    return this.combo.chain[this.chainStep]?.attack ?? null;
  }

  // Moves the current attack or stun forward by one frame.
  advance(): void {
    if (this.attack) {
      const { startup, active, recovery } = this.attack;
      // The recovery of an air attack waits for the landing.
      if (!this.inAir || this.attackFrame < startup + active) this.attackFrame++;
      if (this.attackFrame >= startup + active + recovery) this.attackName = null;
    }
    if (this.stun) {
      if (this.stunLeft === 0) this.stun = null;
      else this.stunLeft--;
    }
  }

  // Touching the floor ends an air attack, whatever it was doing.
  land(): void {
    if (!this.inAir) return;
    this.inAir = false;
    if (this.attack) this.attackFrame = this.attack.startup + this.attack.active;
  }

  get special(): AttackData {
    return this.dataOf("special");
  }

  startupOf(name: AttackName): number {
    return this.dataOf(name).startup;
  }

  // How much meter an attack needs. It is spent when the attack starts.
  meterCost(name: AttackName): number {
    return this.dataOf(name).meterCost ?? 0;
  }

  private dataOf(name: AttackName): AttackData {
    const attack = this.attacks[name];
    if (!attack) throw new Error(`No attack called ${name}`);
    return attack;
  }

  // One press gives one attack, however long the button is held.
  // An attack that is too expensive counts as not pressed.
  private readPress(commands: Commands): AttackButton | null {
    let pressed: AttackButton | null = null;
    for (const name of ATTACK_ORDER) {
      const isNew = commands[name] && !this.wasDown[name];
      this.wasDown[name] = commands[name];
      if (pressed || !isNew) continue;
      if (this.meter >= this.cheapest[name]) pressed = name;
      else this.refusedPresses++;
    }
    return pressed;
  }

  // Reads the attack buttons and remembers a press for a short time, so one that
  // comes a little too early still counts, and for longer while the button is still
  // held down. While frozen, presses don't get older.
  readAttack(commands: Commands): void {
    this.bufferAge++;
    if (this.freezeLeft === 0 && this.buffered) {
      if (this.bufferLeft > 0) this.bufferLeft--;
      else if (this.holdLeft > 0 && commands[this.buffered]) this.holdLeft--;
      else this.buffered = null;
    }
    const pressed = this.readPress(commands);
    if (!pressed) return;
    // Pressing the third attack early must not erase the waiting second one.
    const keepWaiting = this.buffered !== null && this.buffered === this.nextInChain;
    if (keepWaiting && pressed !== this.buffered) return;
    this.remember(pressed);
  }

  private remember(button: AttackButton): void {
    this.buffered = button;
    this.bufferLeft = this.combo.bufferFrames;
    this.holdLeft = HOLD_BUFFER;
    this.bufferAge = 0;
  }

  // The waiting attack costs more than there is. A direction that makes it a cheaper move
  // may still come, so this waits a moment before it says no.
  refuse(): void {
    if (this.bufferAge < CHORD_TIME) return;
    this.refusedPresses++;
    this.clearBuffer();
  }

  clearBuffer(): void {
    this.buffered = null;
  }

  // Notices which buttons are down without doing anything, before the fight starts.
  watch(commands: Commands): void {
    this.readPress(commands);
    this.refusedPresses = 0;
  }

  // Starts the attack for the waiting button. name: what that button does right now.
  startAttack(name: AttackName, inAir: boolean): void {
    this.attackButton = this.buffered;
    this.beginAttack(name, name === this.combo.chain[0]?.attack ? 0 : -1);
    this.inAir = inAir;
  }

  // Only call when canChain is true. move: a command move that takes the place of this step.
  startNextInChain(move: MoveId | null = null): void {
    if (!this.buffered) return;
    this.attackButton = this.buffered;
    this.beginAttack(move ?? this.buffered, this.chainStep + 1);
    this.stepIn = this.combo.chain[this.chainStep]?.stepIn ?? 0;
  }

  // Carries the attack along. direction: 1 = forwards, -1 = backwards.
  lunge(direction: number, factor: number): void {
    this.stepIn = direction * factor * (this.attack?.lunge ?? 0);
  }

  // The other key of a combination came a moment later: the attack has only just begun,
  // so take it back, with its meter, and let the button wait for what it now means.
  takeBack(): void {
    if (this.attackName) this.meter = Math.min(this.meterRules.max, this.meter + this.meterCost(this.attackName));
    if (this.attackButton) this.remember(this.attackButton);
    this.attackName = null;
  }

  private beginAttack(name: AttackName, chainStep: number): void {
    this.attackName = name;
    this.chainStep = chainStep;
    this.stepIn = 0;
    this.inAir = false;
    this.attackFrame = 0;
    this.hasHit = false;
    this.hitFrame = -1;
    this.meter = Math.max(0, this.meter - this.meterCost(name));
    this.clearBuffer();
  }

  // Turns a hit that was just caught into an attack of its own.
  startAnswer(name: MoveId): void {
    this.attackButton = null;
    this.beginAttack(name, -1);
    this.lunge(1, 1);
  }

  // Called when this fighter's attack reaches the opponent.
  landAttack(blocked: boolean): void {
    this.hasHit = true;
    if (!blocked) this.hitFrame = this.attackFrame;
  }

  // Damage after combo scaling, for an opponent already hit this many times in a row.
  scaleDamage(damage: number, hitsBefore: number): number {
    const { damageScaling } = this.combo;
    const scale = damageScaling[Math.min(hitsBefore, damageScaling.length - 1)] ?? 1;
    return Math.max(1, Math.round(damage * scale));
  }

  gainMeter(amount: number): void {
    this.meter = Math.min(this.meterRules.max, this.meter + amount);
  }

  // damage: after scaling. direction: which way to be pushed, -1 or 1.
  takeHit(attack: AttackData, damage: number, direction: number, blocked: boolean): void {
    if (!blocked) {
      this.hp = Math.max(0, this.hp - damage);
      this.hitsTaken++;
    }
    this.impacts++;
    this.attackName = null; // being hit interrupts an attack
    this.clearBuffer();
    this.stun = blocked ? "block" : "hit";
    this.hitBy = attack;
    this.stunLength = blocked ? attack.blockstun : attack.hitstun;
    this.stunLeft = this.stunLength;
    this.pushSpeed = direction * attack.knockback * (blocked ? BLOCKED_PUSH : 1);
  }
}

function isMove(name: AttackName): name is MoveId {
  return name.startsWith("move-");
}
