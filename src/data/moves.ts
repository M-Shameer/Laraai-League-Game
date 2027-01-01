import type { AttackEffectSet, AttackName, AttackPoses, FighterConfig, InputDirection } from "./fighterConfig";

const SWING = 4; // frames from the start of a swing to its loudest moment

// Where the drawing and the sound of an attack are written down: in the move itself for a
// command move, in the look for the others.
export function posesOf({ look, moves }: FighterConfig, name: AttackName): AttackPoses {
  const move = moves.find(({ id }) => id === name);
  return move ? move.poses : look.attacks[name as keyof typeof look.attacks];
}

export function effectsOf({ look, moves }: FighterConfig, name: AttackName): AttackEffectSet | undefined {
  const move = moves.find(({ id }) => id === name);
  return move ? move.effects : look.effects[name as keyof typeof look.effects];
}

// The event name of the sound an attack makes when it starts to swing.
export function soundOf({ sounds, moves }: FighterConfig, name: AttackName): string {
  const move = moves.find(({ id }) => id === name);
  return sounds?.[name] ?? move?.sound ?? `attack.${move?.input.button ?? (name.startsWith("air") ? "air" : name)}`;
}

// The frame of an attack in which that sound starts: just before the blow arrives.
export function soundFrameOf({ attacks, moves }: FighterConfig, name: AttackName): number {
  const move = moves.find(({ id }) => id === name);
  const { startup } = move ? move.attack : attacks[name as keyof typeof attacks];
  return move?.soundAt ?? Math.max(0, startup - SWING);
}

export const DIRECTION_NAMES: Record<InputDirection, string> = { forward: "Forward", back: "Back", down: "Down" };
