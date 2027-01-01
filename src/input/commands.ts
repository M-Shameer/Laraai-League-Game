// What a player wants to do right now.
// Keyboard makes these today; touch and AI will make the same thing later,
// so the fighter never needs to know who is controlling it.

export interface Commands {
  left: boolean;
  right: boolean;
  jump: boolean;
  crouch: boolean;
  dash: boolean;
  block: boolean;
  light: boolean;
  heavy: boolean;
  kick: boolean;
  low: boolean;
  special: boolean;
}

export const NO_COMMANDS: Commands = {
  left: false,
  right: false,
  jump: false,
  crouch: false,
  dash: false,
  block: false,
  light: false,
  heavy: false,
  kick: false,
  low: false,
  special: false,
};
