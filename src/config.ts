// All the numbers you may want to tune live here.
// Distances are in metres, speeds in metres per second, times in seconds.

export const STEP = 1 / 60; // one logic update

export const ARENA_HALF_WIDTH = 9; // fighters stay between -9 and +9
export const START_X = 2.5; // starting distance from the centre

export const GRAVITY = 32;
export const JUMP_SPEED = 11;

export const DASH_SPEED = 13;
export const DASH_TIME = 0.18;
export const DASH_COOLDOWN = 0.35; // wait after a dash ends

export const CROUCH_HEIGHT = 0.6; // crouching = 60% of standing height
