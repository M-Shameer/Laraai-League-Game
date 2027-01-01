export const ANKLE = 0.045; // ankle height above the floor, as a fraction of height

// Finds the hip and knee angles that put the ankle at a given place.
// forward and down are measured from the hip; thigh and shin are equally long.
export function solveLeg(
  forward: number,
  down: number,
  legLength: number,
): { hip: number; knee: number } {
  const distance = Math.min(Math.hypot(forward, down), legLength);
  const bend = Math.acos(distance / legLength); // 0 = straight leg
  return { hip: Math.atan2(forward, down) + bend, knee: -2 * bend };
}
