import type { ButtonMoves } from "../fighterConfig";

// What the attack keys do in the air and while crouching. The same for everyone so far.
export const STANDARD_BUTTONS: ButtonMoves = {
  air: { light: "airPunch", heavy: "airPunch", kick: "airKick", low: "airKick" },
  crouch: { light: "low", kick: "low" },
};
