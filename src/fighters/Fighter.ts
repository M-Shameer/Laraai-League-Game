import { CombatState } from "../combat/CombatState";
import {
  AIR_CONTROL,
  APEX_AIR_CONTROL,
  APEX_GRAVITY,
  APEX_SPEED,
  BACK_LUNGE,
  CHORD_TIME,
  COYOTE_TIME,
  DASH_COOLDOWN,
  DASH_LUNGE,
  DASH_SPEED,
  DASH_STEER,
  DASH_TIME,
  FALL_GRAVITY,
  GRAVITY,
  HOLD_BUFFER,
  JUMP_CUT,
  JUMP_CUT_FROM,
  JUMP_SPEED,
  JUMP_STEER,
  MOVE_BUFFER,
  START_RATE,
  STEP,
  STOP_RATE,
  TURN_RATE,
} from "../config";
import type { AttackButton, AttackData, AttackName, ButtonMoves, CommandMove, FighterRules, FighterStats, InputDirection, MoveId } from "../data/fighterConfig";
import type { Commands } from "../input/commands";

type Move = "jump" | "dash";

// The rules of a fighter: position and movement, no 3D code.
// Health, meter, attacks, combos and stun are kept in CombatState.
// FighterBody.ts reads these values and draws them.
export class Fighter {
  x: number;
  y = 0; // height of the feet above the floor
  facing: 1 | -1; // 1 = looking right, -1 = looking left
  crouching = false;
  readonly stats: FighterStats;
  combat: CombatState; // a new one for every round
  private readonly buttons: ButtonMoves;

  // Position at the previous update, used to draw smoothly between updates.
  previousX: number;
  previousY = 0;

  private velocityX = 0;
  private velocityY = 0;
  private jumpTime = -1; // updates since the jump while it can still be cut short, or -1
  private groundLeft = COYOTE_TIME; // updates in which a jump still works after leaving the floor
  private sinceHeld: Record<InputDirection, number> = { forward: 999, back: 999, down: 999 }; // updates
  private dashTimeLeft = 0;
  private dashCooldown = 0;
  private dashDirection = 1;
  heldDirection = 0; // what the player asks for: -1, 0 or 1
  private holdsBlock = false; // the block key is down
  private steerLeft = 0; // frames in which a late direction still counts
  private wasDown: Record<Move, boolean> = { jump: false, dash: false };
  private waiting: Record<Move, number> = { jump: 0, dash: 0 }; // frames a press is remembered
  private holdLeft: Record<Move, number> = { jump: 0, dash: 0 }; // extra while the key stays down

  constructor(
    private rules: FighterRules,
    startX: number,
  ) {
    this.stats = rules.stats;
    this.combat = new CombatState(rules);
    this.buttons = rules.buttons;
    this.x = startX;
    this.previousX = startX;
    this.facing = startX < 0 ? 1 : -1;
  }

  // Back to the start for the next round, with full health. The special meter stays.
  reset(startX: number): void {
    const { meter } = this.combat;
    this.combat = new CombatState(this.rules);
    this.combat.meter = meter;
    this.x = this.previousX = startX;
    this.y = this.previousY = 0;
    this.facing = startX < 0 ? 1 : -1;
    this.crouching = false;
    this.velocityX = this.velocityY = 0;
    this.jumpTime = -1;
    this.sinceHeld = { forward: 999, back: 999, down: 999 };
    this.dashTimeLeft = this.dashCooldown = this.steerLeft = 0;
    this.heldDirection = 0;
    this.waiting = { jump: 0, dash: 0 };
  }

  // A press that is remembered until the rules allow it. Only for the key display.
  get waitingFor(): AttackButton | Move | null {
    return this.combat.buffered ?? (this.waiting.jump > 0 ? "jump" : this.waiting.dash > 0 ? "dash" : null);
  }

  // Before the fight starts: only notices which keys are down, so holding one isn't a press.
  watch(commands: Commands): void {
    this.readMoves(commands);
    this.waiting = { jump: 0, dash: 0 };
    this.combat.watch(commands);
  }

  get onGround(): boolean {
    return this.y === 0;
  }

  get dashing(): boolean {
    return this.dashTimeLeft > 0;
  }

  get height(): number {
    return this.crouching ? this.stats.crouchHeight : this.stats.height;
  }

  // The block key, or holding away from the opponent, guards on the ground: standing, or
  // crouching together with the crouch key.
  get guarding(): boolean {
    const free = !this.combat.attack && this.combat.stun !== "hit" && !this.dashing;
    return free && this.onGround && (this.holdsBlock || this.heldDirection === -this.facing);
  }

  // A standing guard only stops mid attacks, a crouching guard only low ones.
  canBlock(attack: AttackData): boolean {
    return this.guarding && attack.level === (this.crouching ? "low" : "mid");
  }

  takeHit(attack: AttackData, damage: number, direction: number, blocked: boolean): void {
    this.combat.takeHit(attack, damage, direction, blocked);
    this.waiting = { jump: 0, dash: 0 };
    this.steerLeft = 0;
    this.endDash();
  }

  // Catches an attack instead of being hurt by it, and strikes back.
  answer(name: MoveId, attacker: Fighter): void {
    if (attacker.x !== this.x) this.facing = attacker.x > this.x ? 1 : -1;
    this.combat.startAnswer(name);
  }

  private endDash(): void {
    if (!this.dashing) return;
    this.dashTimeLeft = 0;
    this.dashCooldown = DASH_COOLDOWN;
  }

  // Lets remembered presses get older. A key that is still held down lasts longer.
  private ageMoves(commands: Commands): void {
    for (const move of ["jump", "dash"] as const) {
      if (this.waiting[move] === 0) continue;
      const isLast = this.waiting[move] === 1;
      if (isLast && commands[move] && this.holdLeft[move] > 0) this.holdLeft[move]--;
      else this.waiting[move]--;
    }
  }

  // Jump and dash happen once per press, not again and again while held. A press
  // that comes a little too early is remembered, like the attack buttons.
  private readMoves(commands: Commands): void {
    for (const move of ["jump", "dash"] as const) {
      if (commands[move] && !this.wasDown[move]) {
        this.waiting[move] = MOVE_BUFFER + 1;
        this.holdLeft[move] = HOLD_BUFFER;
      }
      this.wasDown[move] = commands[move];
    }
  }

  // Runs instead of update() during the short freeze after an impact.
  // Nothing moves, but the buttons still count.
  hold(commands: Commands): void {
    this.previousX = this.x;
    this.previousY = this.y;
    this.readMoves(commands);
    this.noteDirections(commands);
    this.combat.readAttack(commands);
    this.combat.freezeLeft--;
  }

  // Runs exactly 60 times per second.
  update(commands: Commands): void {
    this.previousX = this.x;
    this.previousY = this.y;

    this.ageMoves(commands);
    this.readMoves(commands);
    this.noteDirections(commands);

    // -1 = left, 1 = right, 0 = neither (or both together)
    const direction = Number(commands.right) - Number(commands.left);
    this.heldDirection = direction;
    this.holdsBlock = commands.block;

    if (this.dashTimeLeft > 0) {
      this.dashTimeLeft -= STEP;
      if (this.dashTimeLeft <= 0) this.dashCooldown = DASH_COOLDOWN;
    } else if (this.dashCooldown > 0) {
      this.dashCooldown -= STEP;
    }

    const { combat } = this;
    combat.advance();
    // A combo ends when the fighter can block again: out of stun and on the floor.
    if (!combat.stun && this.onGround) combat.hitsTaken = 0;
    combat.readAttack(commands);
    this.finishCombination(commands, direction);
    this.tryAttack(commands, direction);

    if (this.onGround) this.groundLeft = COYOTE_TIME;
    else if (this.groundLeft > 0) this.groundLeft--;
    this.cutJump(commands);

    if (combat.stun) {
      this.velocityX = combat.push;
    } else if (combat.attack) {
      if (this.onGround) this.velocityX = this.facing * combat.stepInSpeed;
    } else if (this.groundLeft > 0 && this.waiting.jump > 0) {
      // Also works from a crouch or out of a dash.
      this.waiting.jump = 0;
      this.endDash();
      this.crouching = false;
      this.velocityX = direction * this.stats.walkSpeed;
      this.velocityY = JUMP_SPEED;
      this.jumpTime = 0;
      this.groundLeft = 0;
      this.steerLeft = JUMP_STEER;
    } else if (this.onGround) {
      if (this.waiting.dash > 0 && !this.dashing && this.dashCooldown <= 0) {
        this.waiting.dash = 0;
        this.dashTimeLeft = DASH_TIME;
        this.dashDirection = direction || this.facing; // no direction = dash forward
        this.steerLeft = direction ? 0 : DASH_STEER;
      }

      this.crouching = commands.crouch && !this.dashing;

      if (this.dashing) {
        if (this.steerLeft > 0) {
          this.steerLeft--;
          if (direction) this.dashDirection = direction;
        }
        this.velocityX = this.dashDirection * DASH_SPEED;
      } else {
        this.walk(this.crouching || this.holdsBlock ? 0 : direction);
      }
    } else if (this.steerLeft > 0) {
      // Fingers never land together: a direction just after the jump still counts.
      this.steerLeft--;
      if (direction) this.velocityX = direction * this.stats.walkSpeed;
    } else if (direction) {
      // The jump keeps its direction; holding another one only bends it a little.
      const by = (Math.abs(this.velocityY) < APEX_SPEED ? APEX_AIR_CONTROL : AIR_CONTROL) * STEP * direction;
      const { walkSpeed } = this.stats;
      this.velocityX = Math.max(-walkSpeed, Math.min(walkSpeed, this.velocityX + by));
    }

    this.velocityY -= gravityAt(this.velocityY) * STEP;
    this.x += this.velocityX * STEP;
    this.y += this.velocityY * STEP;

    if (this.y <= 0) {
      if (this.previousY > 0) combat.land();
      this.y = 0;
      this.velocityY = 0;
      this.jumpTime = -1;
    }
  }

  // Letting go of the jump key while rising makes it a short hop.
  private cutJump(commands: Commands): void {
    if (this.jumpTime < 0) return;
    this.jumpTime++;
    if (this.velocityY <= 0 || this.combat.stun) this.jumpTime = -1;
    else if (!commands.jump && this.jumpTime >= JUMP_CUT_FROM) {
      this.velocityY *= JUMP_CUT;
      this.jumpTime = -1;
    }
  }

  // Quick to start and quicker to stop, but never from one speed to another at once.
  private walk(direction: number): void {
    const { walkSpeed } = this.stats;
    const target = direction * walkSpeed;
    const now = Math.max(-walkSpeed, Math.min(walkSpeed, this.velocityX)); // a dash ends here
    const rate = direction === 0 ? STOP_RATE : now * direction < 0 ? TURN_RATE : START_RATE;
    this.velocityX = target + (now - target) * Math.exp(-rate * STEP);
    if (Math.abs(this.velocityX - target) < 0.12) this.velocityX = target;
  }

  // Starts the attack that was pressed, if the rules allow it now.
  private tryAttack(commands: Commands, direction: number): void {
    const { combat } = this;
    if (!combat.buffered) return;
    if (combat.canChain) {
      combat.startNextInChain(this.findMove(combat.buffered, true)?.id);
      this.crouching = combat.attackName === "low";
      return;
    }
    if (combat.attack || combat.stun) return;
    // Jump and attack together: first the jump, then the attack in the air.
    if (this.onGround && this.waiting.jump > 0) return;
    const name = this.moveFor(combat.buffered, commands);
    if (!name) return;
    // Too close to the floor for an air attack to come out: wait and attack after landing.
    if (!this.onGround && combat.startupOf(name) >= this.airTimeLeft) return;
    if (combat.meter < combat.meterCost(name)) return combat.refuse();

    const dashed = this.dashing ? this.dashDirection : 0;
    this.endDash();
    combat.startAttack(name, !this.onGround);
    if (!this.onGround) return;
    this.crouching = combat.attackName === "low"; // stays this way until the attack ends
    this.carryAttack(dashed || direction, dashed ? DASH_LUNGE : 1);
    if (this.rankOf(name) > 0 && combat.attackName !== "low") combat.lunge(1, dashed ? DASH_LUNGE : 1);
  }

  // Updates until the feet touch the floor again.
  private get airTimeLeft(): number {
    let { velocityY: speed, y } = this;
    let updates = 0;
    for (; y > 0 && updates < 200; updates++) {
      speed -= gravityAt(speed) * STEP;
      y += speed * STEP;
    }
    return updates;
  }

  // What a button does in this position.
  private moveFor(button: AttackButton, commands: Commands): AttackName | null {
    if (!this.onGround) return this.buttons.air[button] ?? null;
    return this.findMove(button)?.id ?? ((commands.crouch && this.buttons.crouch[button]) || button);
  }

  // How many keys besides its button an attack needs. More keys win over fewer.
  private rankOf(name: AttackName): number {
    const move = this.rules.moves.find(({ id }) => id === name);
    if (move) return move.input.directions.length;
    return Object.values(this.buttons.crouch).includes(name) && name !== this.combat.attackButton ? 0.5 : 0;
  }

  // The command move that fits the directions held now and just before.
  private findMove(button: AttackButton, inChain = false): CommandMove | null {
    let best: CommandMove | null = null;
    for (const move of this.rules.moves) {
      const { input, attack } = move;
      if (input.button !== button || attack.onlyAsAnswer) continue;
      if (inChain ? input.after !== this.combat.chainButton : input.after) continue;
      const last = input.directions[input.directions.length - 1];
      const fits = this.sinceHeld[last] === 0 && input.directions.every((way) => this.sinceHeld[way] < input.within);
      if (fits && input.directions.length > (best?.input.directions.length ?? 0)) best = move;
    }
    return best;
  }

  // Remembers when each direction was held last, as seen from this fighter.
  private noteDirections(commands: Commands): void {
    const way = (Number(commands.right) - Number(commands.left)) * this.facing;
    const held: Record<InputDirection, boolean> = { forward: way > 0, back: way < 0, down: commands.crouch };
    for (const name of ["forward", "back", "down"] as const) this.sinceHeld[name] = held[name] ? 0 : this.sinceHeld[name] + 1;
  }

  private carryAttack(direction: number, factor: number): void {
    const forward = direction * this.facing;
    if (forward) this.combat.lunge(forward, forward < 0 ? factor * BACK_LUNGE : factor);
  }

  // Fingers never land together, so the first updates of an attack still listen to the
  // other keys of a combination.
  private finishCombination(commands: Commands, direction: number): void {
    const { combat } = this;
    const { attackButton: button, attackName } = combat;
    const isNew = attackName && combat.attackFrame <= CHORD_TIME && combat.chainStep <= 0;
    if (!isNew || !button || !this.onGround) return;
    const better = this.moveFor(button, commands);
    const isBetter = better !== null && better !== attackName && this.rankOf(better) > this.rankOf(attackName);
    if (isBetter || (this.waiting.jump > 0 && button !== "special")) combat.takeBack();
    else if (combat.stepIn === 0) this.carryAttack(direction, 1);
  }
}

// Metres per second, each second. Lighter at the top of a jump and heavier on the way down.
function gravityAt(speed: number): number {
  if (Math.abs(speed) < APEX_SPEED) return GRAVITY * APEX_GRAVITY;
  return speed < 0 ? GRAVITY * FALL_GRAVITY : GRAVITY;
}
