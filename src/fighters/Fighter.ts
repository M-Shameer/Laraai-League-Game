import {
  CROUCH_HEIGHT,
  DASH_COOLDOWN,
  DASH_SPEED,
  DASH_TIME,
  GRAVITY,
  JUMP_SPEED,
  STEP,
} from "../config";
import type { FighterStats } from "../data/fighters";
import type { Commands } from "../input/commands";

// The rules of a fighter: position and movement only, no 3D code.
// FighterBody.ts reads these values and draws them.
export class Fighter {
  x: number;
  y = 0; // height of the feet above the floor
  facing: 1 | -1; // 1 = looking right, -1 = looking left
  crouching = false;

  // Position at the previous update, used to draw smoothly between updates.
  previousX: number;
  previousY = 0;

  private velocityX = 0;
  private velocityY = 0;
  private dashTimeLeft = 0;
  private dashCooldown = 0;
  private dashDirection = 1;
  private jumpWasDown = false;
  private dashWasDown = false;

  constructor(
    readonly stats: FighterStats,
    startX: number,
  ) {
    this.x = startX;
    this.previousX = startX;
    this.facing = startX < 0 ? 1 : -1;
  }

  get onGround(): boolean {
    return this.y === 0;
  }

  get dashing(): boolean {
    return this.dashTimeLeft > 0;
  }

  get height(): number {
    return this.stats.height * (this.crouching ? CROUCH_HEIGHT : 1);
  }

  // Runs exactly 60 times per second.
  update(commands: Commands): void {
    this.previousX = this.x;
    this.previousY = this.y;

    // Jump and dash happen once per press, not again and again while held.
    const jumpPressed = commands.jump && !this.jumpWasDown;
    const dashPressed = commands.dash && !this.dashWasDown;
    this.jumpWasDown = commands.jump;
    this.dashWasDown = commands.dash;

    // -1 = left, 1 = right, 0 = neither (or both together)
    const direction = Number(commands.right) - Number(commands.left);

    if (this.dashTimeLeft > 0) {
      this.dashTimeLeft -= STEP;
      if (this.dashTimeLeft <= 0) this.dashCooldown = DASH_COOLDOWN;
    } else if (this.dashCooldown > 0) {
      this.dashCooldown -= STEP;
    }

    // In the air the fighter keeps the speed it jumped with, like most fighting games.
    if (this.onGround) {
      const canDash = !this.dashing && this.dashCooldown <= 0 && !commands.crouch;
      if (dashPressed && canDash) {
        this.dashTimeLeft = DASH_TIME;
        this.dashDirection = direction || this.facing; // no direction = dash forward
      }

      this.crouching = commands.crouch && !this.dashing;

      if (this.dashing) {
        this.velocityX = this.dashDirection * DASH_SPEED;
      } else if (this.crouching) {
        this.velocityX = 0;
      } else {
        this.velocityX = direction * this.stats.walkSpeed;
      }

      if (jumpPressed && !this.crouching && !this.dashing) {
        this.velocityY = JUMP_SPEED;
      }
    }

    this.velocityY -= GRAVITY * STEP;
    this.x += this.velocityX * STEP;
    this.y += this.velocityY * STEP;

    if (this.y <= 0) {
      this.y = 0;
      this.velocityY = 0;
    }
  }
}
