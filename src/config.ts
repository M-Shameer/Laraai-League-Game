// All the numbers you may want to tune live here.
// Distances are in metres, speeds in metres per second, times in seconds.

export const STEP = 1 / 60; // one logic update

export const ARENA_HALF_WIDTH = 9; // fighters stay between -9 and +9
export const START_X = 2.5; // starting distance from the centre

// A match. The player can choose other round times in the settings.
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_ROUNDS = 5; // draws don't count, but a match must end some time
// How long the parts around a round last, in logic updates (60 per second).
export const INTRO_TIME = 130;
export const FIGHT_CALL = 40; // the last part of the intro: "Fight!"
export const KO_TIME = 170;
export const TIME_UP_TIME = 150;
export const SLOW_TIME = 24; // this much of the knockout plays slowly...
export const SLOW_MOTION = 3; // ...this many times slower

export const GRAVITY = 32;
export const JUMP_SPEED = 11;
// The feel of a jump: quick up, a moment at the top, quick down.
export const FALL_GRAVITY = 2; // falling is this many times heavier
export const APEX_SPEED = 1.8; // rising or falling slower than this counts as the top
export const APEX_GRAVITY = 0.55; // lighter at the top
export const JUMP_CUT = 0.5; // letting go of jump while rising keeps this much of the speed
export const JUMP_CUT_FROM = 3; // but not in the first updates, so every jump leaves the floor
export const COYOTE_TIME = 6; // updates after leaving the floor in which a jump still works
export const AIR_CONTROL = 3; // metres per second gained each second by holding a direction
export const APEX_AIR_CONTROL = 7;

// Walking doesn't change speed at once. Each second it closes the gap to the wanted speed
// this many times over: fast at first, then gently. Higher = more direct.
export const START_RATE = 24;
export const STOP_RATE = 34;
export const TURN_RATE = 40; // from one direction into the other

export const DASH_SPEED = 13;
export const DASH_TIME = 0.18;
export const DASH_COOLDOWN = 0.35; // wait after a dash ends

// Forgiving input. Times are in logic updates ("frames", 60 per second).
// Fighters set how long an attack press is remembered (combo.bufferFrames).
export const MOVE_BUFFER = 6; // a jump or dash pressed this much too early (0.1 s) still happens
export const HOLD_BUFFER = 20; // extra time for any button that is still held down
export const JUMP_STEER = 5; // a direction pressed this soon after a jump still counts
export const DASH_STEER = 4; // the same for a dash
// Two fingers never land at exactly the same time. In these first updates of an attack the
// other key of a combination still counts: jump, crouch or a direction.
export const CHORD_TIME = 3;

// Attacking while moving carries the fighter along (AttackData.lunge).
export const BACK_LUNGE = 0.6; // backwards this much as far as forwards
export const DASH_LUNGE = 1.7; // out of a dash this much further

// Camera shake after a hit. Only visual; players who ask their system for
// reduced motion get none.
export const SHAKE_PER_IMPACT = 0.008; // metres for each frame of an attack's impact
export const SHAKE_MAX = 0.1;
export const SHAKE_TIME = 0.22;
