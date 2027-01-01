import type { FighterConfig } from "../fighterConfig";
import { STANDARD_BUTTONS } from "./buttons.ts";

// Masked, silent and quick: navy layers, silver embroidery and a long cloak. Hits less hard
// than the others, but is hard to catch.
export const SIYAH_SAAYA: FighterConfig = {
  id: "siyah-saaya",
  name: "Siyah Saaya",
  urduName: "سیاہ سایہ",
  title: "The Shadow",
  home: "Unknown",
  description: "Nobody has seen the face behind the veil. Steps through an opponent, turns a blow back on its owner and is gone before the lamps are lit again.",
  accent: "#7f8fd6",
  portrait: new URL("../../assets/fighters/siyah_saaya.webp", import.meta.url).href,
  model: new URL("../../assets/fighters/siyah_saaya.glb", import.meta.url).href,
  stats: { height: 1.8, width: 0.86, crouchHeight: 1.1, hurtWidth: 0.56, walkSpeed: 5, maxHp: 92 },
  attacks: {
    light: { level: "mid", startup: 4, active: 3, recovery: 9, damage: 4, hitstun: 12, blockstun: 8, knockback: 2.6, impact: 4, lunge: 0.3, hitbox: { reach: 0.8, bottom: 1.15, top: 1.45 } },
    heavy: { level: "mid", startup: 11, active: 4, recovery: 19, damage: 11, hitstun: 18, blockstun: 11, knockback: 6, impact: 7, lunge: 0.5, hitbox: { reach: 1.08, bottom: 0.75, top: 1.35 } },
    kick: { level: "mid", startup: 8, active: 4, recovery: 17, damage: 8, hitstun: 16, blockstun: 10, knockback: 4.6, impact: 6, lunge: 0.36, hitbox: { reach: 1.06, bottom: 0.75, top: 1.15 } },
    low: { level: "low", startup: 7, active: 3, recovery: 18, damage: 6, hitstun: 14, blockstun: 9, knockback: 3, impact: 5, lunge: 0.26, hitbox: { reach: 0.98, bottom: 0, top: 0.35 } },
    airPunch: { level: "mid", startup: 5, active: 60, recovery: 6, damage: 5, hitstun: 16, blockstun: 10, knockback: 3, impact: 5, hitbox: { reach: 0.78, bottom: 0.5, top: 1.15 } },
    airKick: { level: "mid", startup: 6, active: 60, recovery: 9, damage: 8, hitstun: 19, blockstun: 12, knockback: 4.4, impact: 7, hitbox: { reach: 0.95, bottom: 0.38, top: 0.82 } },
    // The cloak whips round at full length. It hits in front only, but further than any other blow.
    special: { name: "Veil Strike", meterCost: 100, level: "mid", startup: 13, active: 6, recovery: 25, damage: 21, hitstun: 24, blockstun: 16, knockback: 9, impact: 10, lunge: 0.4, hitbox: { reach: 1.5, bottom: 0.7, top: 1.5 } },
  },
  buttons: STANDARD_BUTTONS,
  moves: [
    // Second hit of a combo: slips in close with the elbow instead of the palm.
    {
      id: "move-elbow",
      name: "Silent Elbow",
      input: { directions: ["forward"], button: "light", within: 1, after: "light" },
      attack: { level: "mid", startup: 5, active: 3, recovery: 18, damage: 6, hitstun: 20, blockstun: 8, knockback: 2, impact: 5, hitbox: { reach: 0.85, bottom: 1.05, top: 1.4 } },
      poses: {
        windup: { torso: 0.05, twist: 0.9, rightShoulder: -0.4, rightElbow: 2.3, leftShoulder: 1.1, leftElbow: 1.2, hipsForward: 0.02, leftFoot: 0.18, rightFoot: -0.1 },
        strike: { torso: -0.3, head: 0.2, twist: -1, rightShoulder: 1.5, rightElbow: 2.35, leftShoulder: -0.3, leftElbow: 1.6, hips: 0.42, hipsForward: 0.16, leftFoot: 0.26, rightFoot: -0.06 },
        follow: { torso: -0.35, twist: -1.1, rightShoulder: 1.2, rightElbow: 2.1 },
        trail: { limbs: ["rightArm"] },
      },
      effects: { onHit: [{ kind: "burst", shape: "puff", color: "#39406e", count: 6, speed: [-1, 3], lift: [-0.5, 1], gravity: 0.4, size: 0.2, time: 0.35 }] },
      sound: "attack.light",
    },
    // A long step and a straight thrust of the palm.
    {
      id: "move-thrust",
      name: "Night Thrust",
      input: { directions: ["forward"], button: "heavy", within: 1 },
      attack: { level: "mid", startup: 14, active: 4, recovery: 21, damage: 12, hitstun: 19, blockstun: 12, knockback: 8, impact: 8, lunge: 0.75, hitbox: { reach: 1.12, bottom: 0.9, top: 1.3 } },
      poses: {
        windup: { torso: 0.2, head: -0.1, twist: 1.05, rightShoulder: -0.7, rightElbow: 2.2, leftShoulder: 1.5, leftElbow: 0.3, hipsForward: -0.1, leftFoot: 0.06, leftLift: 0.09, rightFoot: -0.14, hips: 0.41 },
        strike: { torso: -0.5, head: 0.4, twist: -1.1, rightShoulder: 1.95, rightElbow: 0, rightHand: 1, leftShoulder: -1, leftElbow: 0.5, hips: 0.35, hipsForward: 0.1, leftFoot: 0.32, rightFoot: -0.2 },
        follow: { torso: -0.6, twist: -1.1, rightShoulder: 1.7, rightElbow: 0.3, hips: 0.34 },
        trail: { limbs: ["rightArm"], extend: 0.5 },
      },
      effects: { onHit: [{ kind: "ring", color: "#9aa8ff", from: 0.15, to: 0.7, time: 0.22, upright: true }] },
      sound: "attack.heavy",
    },
    // Rises out of a crouch with the cloak behind; good against a jump.
    {
      id: "move-rise",
      name: "Black Wing",
      input: { directions: ["down", "forward"], button: "heavy", within: 14 },
      attack: { level: "mid", startup: 9, active: 7, recovery: 27, damage: 13, hitstun: 20, blockstun: 11, knockback: 5, impact: 8, lunge: 0.3, hitbox: { reach: 0.85, bottom: 0.9, top: 2.4 } },
      poses: {
        windup: { hips: 0.25, torso: -0.6, head: 0.5, twist: 0.7, leftShoulder: 0.2, leftElbow: 0.6, rightShoulder: -0.8, rightElbow: 0.5, leftFoot: 0.14, rightFoot: -0.12 },
        strike: { hips: 0.5, hipsForward: 0.1, torso: 0.12, head: -0.25, twist: -0.4, armsOut: 0.6, leftShoulder: 2.7, leftElbow: 0.1, rightShoulder: 2.4, rightElbow: 0.2, leftHand: 1, rightHand: 1, leftFoot: 0.14, rightFoot: -0.04 },
        follow: { hips: 0.44, torso: 0.05, leftShoulder: 1.4, leftElbow: 0.6, rightShoulder: 1.1, rightElbow: 0.9, armsOut: 0.7 },
        trail: { limbs: ["leftArm", "rightArm"], extend: 0.3 },
      },
      effects: { onActive: [{ kind: "burst", shape: "puff", color: "#2b3158", count: 9, speed: [-1.6, 1.6], lift: [1, 4], gravity: 1.5, size: 0.32, time: 0.5, forward: 0.3 }] },
      sound: "move.wing",
    },
    // Turns away and lashes out behind the turn with the heel.
    {
      id: "move-crescent",
      name: "Crescent Heel",
      input: { directions: ["back"], button: "heavy", within: 1 },
      attack: { level: "mid", startup: 13, active: 4, recovery: 20, damage: 12, hitstun: 19, blockstun: 12, knockback: 7, impact: 8, lunge: 0.3, hitbox: { reach: 1.2, bottom: 0.95, top: 1.45 } },
      poses: {
        windup: { hips: 0.42, torso: -0.2, twist: 1.1, leftShoulder: 0.9, leftElbow: 1.6, rightShoulder: 0.6, rightElbow: 1.6, rightFoot: -0.06, leftFoot: 0.05 },
        strike: { hips: 0.47, hipsForward: 0.1, torso: 0.55, head: -0.35, twist: 0.2, leftShoulder: -0.6, leftElbow: 0.5, rightShoulder: 0.8, rightElbow: 0.9, armsOut: 0.6, rightFoot: 0.58, rightLift: 0.58, leftFoot: 0.03 },
        follow: { torso: 0.15, rightFoot: 0.2, rightLift: 0.2, twist: 0.3 },
        turns: 1,
        trail: { limbs: ["rightLeg"], extend: 0.15 },
      },
      sound: "attack.kick",
    },
    // Dissolves, walks through the opponent and strikes from behind.
    {
      id: "move-shadow-step",
      name: "Shadow Step",
      input: { directions: ["forward"], button: "special", within: 1 },
      attack: { meterCost: 50, level: "mid", startup: 24, active: 4, recovery: 22, damage: 11, hitstun: 20, blockstun: 12, knockback: 6, impact: 7, invulnerable: { from: 5, to: 17 }, travel: { from: 6, to: 16, distance: 2.3, through: true }, hitbox: { reach: 1.05, bottom: 0.8, top: 1.4 } },
      poses: {
        windup: { hips: 0.36, torso: -0.55, head: 0.5, twist: 0.3, leftShoulder: 0.9, leftElbow: 1.9, rightShoulder: 0.7, rightElbow: 2, armsOut: 0.05, leftFoot: 0.16, rightFoot: -0.16 },
        strike: { hips: 0.4, hipsForward: 0.08, torso: -0.3, head: 0.25, twist: -1, rightShoulder: 1.85, rightElbow: 0, rightHand: 1, leftShoulder: -0.8, leftElbow: 0.6, leftFoot: 0.26, rightFoot: -0.18 },
        follow: { torso: -0.45, twist: -1.2, rightShoulder: 0.9, rightElbow: 0.5 },
        trail: { limbs: ["rightArm"], extend: 0.6 },
        fade: { from: 4, to: 17, visible: 0.12 },
      },
      effects: {
        onStart: [{ kind: "burst", shape: "puff", color: "#1d2244", count: 16, speed: [-1.6, 1.6], lift: [0.4, 2.6], gravity: -0.4, size: 0.5, time: 0.6, up: 0.7 }],
        onActive: [{ kind: "burst", shape: "puff", color: "#1d2244", count: 12, speed: [-1.4, 1.4], lift: [0.2, 2], gravity: -0.3, size: 0.45, time: 0.5, up: 0.7 }],
      },
      sound: "move.vanish",
      soundAt: 0,
    },
    // Waits with an open hand. Whoever hits now is thrown back by their own blow.
    {
      id: "move-counter",
      name: "Shadow Counter",
      input: { directions: ["back"], button: "special", within: 1 },
      attack: { meterCost: 50, level: "mid", startup: 4, active: 22, recovery: 20, damage: 1, hitstun: 1, blockstun: 1, knockback: 0, impact: 0, harmless: true, counter: { from: 3, to: 26, answer: "move-answer" }, hitbox: { reach: 0.1, bottom: 0, top: 0.1 } },
      poses: {
        windup: { hips: 0.43, torso: 0.1, twist: 0.2, leftShoulder: 1.2, leftElbow: 0.9, rightShoulder: -0.3, rightElbow: 1.2, leftHand: 1 },
        strike: { hips: 0.42, hipsForward: -0.05, torso: 0.12, head: -0.12, twist: 0.7, leftShoulder: 1.5, leftElbow: 0.35, leftHand: 1, rightShoulder: -0.5, rightElbow: 1.3, rightHand: 1, armsOut: 0.35 },
      },
      effects: { onStart: [{ kind: "ring", color: "#7f8fd6", up: 1, from: 0.9, to: 0.4, time: 0.35, upright: true }] },
      sound: "move.counter",
      soundAt: 0,
    },
    {
      id: "move-answer",
      name: "Shadow Counter",
      input: { directions: [], button: "special", within: 1 },
      attack: { onlyAsAnswer: true, level: "mid", startup: 5, active: 5, recovery: 22, damage: 15, hitstun: 24, blockstun: 14, knockback: 9, impact: 10, invulnerable: { from: 0, to: 9 }, lunge: 0.4, hitbox: { reach: 1.35, bottom: 0.6, top: 1.6 } },
      poses: {
        windup: { torso: 0.2, twist: 0.9, rightShoulder: -0.8, rightElbow: 1.5, leftShoulder: 1.6, leftElbow: 0.4, leftHand: 1 },
        strike: { torso: -0.4, head: 0.3, twist: -1, rightShoulder: 1.8, rightElbow: 0, rightHand: 1, leftShoulder: 1.2, leftElbow: 0.3, leftHand: 1, hips: 0.38, hipsForward: 0.12, leftFoot: 0.28, rightFoot: -0.18 },
        trail: { limbs: ["rightArm"], extend: 0.8 },
      },
      effects: { onHit: [
        { kind: "ring", color: "#c9d2ff", from: 0.2, to: 1, time: 0.28, upright: true },
        { kind: "burst", shape: "puff", color: "#2b3158", count: 12, speed: [-2, 5], lift: [-1, 3], gravity: 0.5, size: 0.35, time: 0.5 },
      ] },
      sound: "move.answer",
    },
    // Draws the veil around and is untouchable for a moment. No attack: a way out of trouble.
    {
      id: "move-veil",
      name: "Shadow Veil",
      input: { directions: ["down"], button: "special", within: 1 },
      attack: { meterCost: 50, level: "mid", startup: 3, active: 34, recovery: 6, damage: 1, hitstun: 1, blockstun: 1, knockback: 0, impact: 0, harmless: true, invulnerable: { from: 2, to: 38 }, travel: { from: 6, to: 34, distance: -1.4 }, hitbox: { reach: 0.1, bottom: 0, top: 0.1 } },
      poses: {
        windup: { hips: 0.4, torso: -0.2, twist: 0, leftShoulder: 1.6, leftElbow: 1.9, rightShoulder: 1.5, rightElbow: 2, armsOut: 0 },
        strike: { hips: 0.36, torso: -0.35, head: 0.1, twist: 0.2, leftShoulder: 1.75, leftElbow: 1.75, rightShoulder: 1.65, rightElbow: 1.85, armsOut: 0, leftFoot: 0.1, rightFoot: -0.12 },
        fade: { from: 3, to: 36, visible: 0.2 },
      },
      effects: { onStart: [{ kind: "burst", shape: "puff", color: "#1d2244", count: 22, speed: [-2.2, 2.2], lift: [0, 2.4], gravity: -0.2, size: 0.6, time: 0.9, up: 0.6 }] },
      sound: "move.vanish",
      soundAt: 0,
    },
  ],
  combo: {
    chain: [
      { attack: "light" },
      { attack: "light", changes: { startup: 5, hitstun: 20, recovery: 18, knockback: 2 }, stepIn: 0.35 },
      { attack: "heavy", stepIn: 0.32 },
    ],
    window: { from: 3, to: 7 },
    bufferFrames: 8,
    damageScaling: [1, 0.8, 0.6],
    maxHits: 3,
  },
  meter: { max: 100, perDamageDealt: 1.2, perDamageTaken: 0.7 }, // needs its meter more than the others
  look: {
    proportions: { head: 0.15, legs: 0.5, arms: 0.31, shoulders: 0.205, hips: 0.1, waist: 0.12, limbs: 0.055 },
    // Side on, the front hand low and open, the back hand by the veil.
    stance: { torso: -0.1, twist: 0.8, head: 0.06, leftShoulder: 0.85, leftElbow: 0.95, rightShoulder: 0.5, rightElbow: 2.1, leftHand: 0.85, rightHand: 0.35, armsOut: 0.24 },
    motion: {
      hips: 0.458, frontFoot: 0.12, backFoot: -0.15, breathSpeed: 2.6, bounce: 0.007, weightShift: 0.014, walkStride: 0.46, dashStride: 0.7, stepHeight: 0.05,
      armSwing: 0.25, walkLean: -0.12, dashLean: -0.62, crouchHips: 0.155, crouchLean: -0.6, sway: 0.2,
    },
    jump: {
      rise: { hips: 0.49, torso: -0.1, head: -0.1, leftFoot: 0.06, leftLift: 0.1, rightFoot: -0.1, leftShoulder: -0.3, leftElbow: 0.4, rightShoulder: -0.5, rightElbow: 0.4, armsOut: 0.7 },
      top: { hips: 0.44, torso: -0.3, head: 0.2, leftFoot: 0.12, leftLift: 0.16, rightFoot: -0.1, rightLift: 0.06, leftShoulder: 0.3, leftElbow: 0.5, rightShoulder: 0.1, rightElbow: 0.5, armsOut: 1 },
      fall: { hips: 0.48, torso: -0.2, head: 0.25, leftFoot: 0.12, leftLift: 0.04, rightFoot: -0.08, leftShoulder: 0.6, leftElbow: 0.4, rightShoulder: 0.4, rightElbow: 0.4, armsOut: 1.1 },
      land: { hips: 0.22, hipsForward: 0.02, torso: -0.75, head: 0.6, leftFoot: 0.16, rightFoot: -0.18, leftShoulder: 0.7, leftElbow: 0.2, rightShoulder: -0.8, rightElbow: 0.2, armsOut: 0.5 },
    },
    dash: {
      forward: { hips: 0.37, torso: -0.85, head: 0.7, twist: 0.3, leftShoulder: -0.6, leftElbow: 0.2, rightShoulder: -0.8, rightElbow: 0.2, armsOut: 0.35 },
      back: { hips: 0.4, torso: -0.35, head: 0.25, hipsForward: -0.06, leftFoot: 0.16, leftLift: 0.07, rightFoot: -0.14, leftShoulder: 1.3, leftElbow: 0.9, rightShoulder: 0.6, rightElbow: 1.6 },
      stop: { hips: 0.36, hipsForward: -0.06, torso: 0.18, head: -0.1, leftFoot: 0.25, rightFoot: -0.13, leftShoulder: 1, leftElbow: 0.6, rightShoulder: 0.2, rightElbow: 1.1, armsOut: 0.45 },
    },
    // Draws the veil a little tighter and looks over the shoulder.
    idleGesture: {
      after: 4,
      steps: [
        { time: 0.5, pose: { torso: 0.02, head: 0.02, twist: 0.7, rightShoulder: 1.05, rightElbow: 2.15, rightHand: 0.5, leftShoulder: 0.1, leftElbow: 0.5 } },
        { time: 0.7, pose: { torso: 0.03, head: -0.08, twist: 1, rightShoulder: 1.15, rightElbow: 2.05, rightHand: 0.4, leftShoulder: 0, leftElbow: 0.4 } },
        { time: 0.5, pose: {} },
      ],
    },
    attacks: {
      // An open palm, straight from the hip.
      light: {
        windup: { torso: 0.06, twist: -0.1, leftShoulder: 0.1, leftElbow: 2, leftHand: 1, hipsForward: -0.03 },
        strike: { torso: -0.16, head: 0.1, twist: 1.05, leftShoulder: 1.68, leftElbow: 0, leftHand: 1, rightShoulder: 0.2, rightElbow: 2.2, hips: 0.44, hipsForward: 0.02, leftFoot: 0.18 },
        follow: { torso: -0.12, twist: 0.8, leftShoulder: 1.2, leftElbow: 0.9 },
        trail: { limbs: ["leftArm"] },
      },
      // Sweeps the forearm across from high to low, the cloak behind it.
      heavy: {
        windup: { torso: 0.22, head: -0.1, twist: 0.4, rightShoulder: 2.9, rightElbow: 1.1, leftShoulder: 1.2, leftElbow: 0.8, hipsForward: -0.07, leftFoot: 0.09, leftLift: 0.05 },
        strike: { torso: -0.45, head: 0.35, twist: -1.05, rightShoulder: 1.55, rightElbow: 0.1, rightHand: 1, leftShoulder: -0.9, leftElbow: 0.6, hips: 0.37, hipsForward: 0.08, leftFoot: 0.29, rightFoot: -0.19, armsOut: 0.35 },
        follow: { torso: -0.7, head: 0.5, twist: -1.25, rightShoulder: 0.4, rightElbow: 0.3 },
        trail: { limbs: ["rightArm"], extend: 0.5 },
      },
      // A quick side kick from the raised knee.
      kick: {
        windup: { torso: 0.2, twist: 0.6, leftFoot: 0.12, leftLift: 0.36, rightFoot: -0.03, leftShoulder: 0.6, rightShoulder: 0.7, hips: 0.46 },
        strike: { torso: 0.5, head: -0.3, twist: 1.1, leftShoulder: 0.2, leftElbow: 0.7, rightShoulder: 0.9, rightElbow: 1.7, hipsForward: 0.12, leftFoot: 0.58, leftLift: 0.46, rightFoot: 0.03 },
        follow: { torso: 0.1, twist: 0.8, leftFoot: 0.25, leftLift: 0.16 },
        trail: { limbs: ["leftLeg"], extend: 0.15 },
      },
      // Drops onto one hand and scythes the back leg round.
      low: {
        windup: { torso: -0.7, head: 0.5, twist: 0.8, hips: 0.2, leftFoot: 0.1, rightFoot: -0.18, leftShoulder: 0.8, leftElbow: 0.2, leftHand: 1 },
        strike: { torso: -0.35, head: 0.3, twist: -0.6, hips: 0.19, hipsForward: 0.04, rightFoot: 0.52, leftFoot: -0.02, leftShoulder: 0.3, leftElbow: 0.1, leftHand: 1, rightShoulder: -1.1, rightElbow: 0.3 },
        follow: { torso: -0.4, hips: 0.2, rightFoot: 0.32, twist: -0.8 },
        trail: { limbs: ["rightLeg"], extend: 0.15 },
      },
      airPunch: {
        windup: { hips: 0.47, torso: 0.1, twist: 0.8, rightShoulder: 2.7, rightElbow: 0.8, leftShoulder: 0.8, leftElbow: 0.6, leftFoot: 0.08, leftLift: 0.18, rightFoot: -0.14, rightLift: 0.08, armsOut: 0.6 },
        strike: { hips: 0.46, torso: -0.55, head: 0.4, twist: -0.9, rightShoulder: 1.4, rightElbow: 0.05, rightHand: 1, leftShoulder: -0.8, leftElbow: 0.4, leftFoot: 0.12, leftLift: 0.16, rightFoot: -0.2, rightLift: 0.12, armsOut: 0.5 },
        follow: { hips: 0.26, torso: -0.8, head: 0.55, twist: -0.8, rightShoulder: 0.6, rightElbow: 0.3, leftShoulder: -0.8, leftElbow: 0.5, leftFoot: 0.18, leftLift: 0, rightFoot: -0.18, rightLift: 0 },
        trail: { limbs: ["rightArm"], extend: 0.4 },
      },
      airKick: {
        windup: { hips: 0.47, torso: 0.05, twist: 0.5, leftFoot: 0.1, leftLift: 0.28, rightFoot: -0.06, rightLift: 0.2, armsOut: 0.7, leftShoulder: 0.5, rightShoulder: 0.4 },
        strike: { hips: 0.48, hipsForward: 0.04, torso: 0.3, head: -0.2, twist: 0.9, leftShoulder: -0.3, leftElbow: 0.3, rightShoulder: 0.5, rightElbow: 0.6, armsOut: 0.8, leftFoot: 0.45, leftLift: 0.24, rightFoot: -0.02, rightLift: 0.26 },
        follow: { hips: 0.23, torso: -0.7, head: 0.5, twist: 0.4, leftShoulder: 0.8, leftElbow: 0.3, rightShoulder: -0.8, rightElbow: 0.3, leftFoot: 0.2, leftLift: 0, rightFoot: -0.18, rightLift: 0 },
        trail: { limbs: ["leftLeg"], extend: 0.15 },
      },
      // Gathers the cloak, spins once and lets it crack at full length.
      special: {
        windup: { hips: 0.38, torso: -0.3, head: 0.2, twist: 0.9, leftShoulder: 1.2, leftElbow: 1.9, rightShoulder: 0.3, rightElbow: 1.9, armsOut: 0.1 },
        strike: { hips: 0.42, hipsForward: 0.08, torso: -0.25, head: 0.2, twist: -0.9, leftShoulder: 1.3, leftElbow: 0.2, leftHand: 1, rightShoulder: 1.7, rightElbow: 0, rightHand: 1, armsOut: 0.5, leftFoot: 0.24, rightFoot: -0.2 },
        follow: { torso: -0.5, twist: -1.2, rightShoulder: 0.8, rightElbow: 0.4, leftShoulder: 0.5 },
        turns: 1,
        trail: { limbs: ["leftArm", "rightArm"], extend: 1.3 },
      },
    },
    chainAttacks: {
      // The back palm follows the front one.
      1: {
        windup: { torso: 0.05, twist: 0.9, rightShoulder: 0.1, rightElbow: 2.2, rightHand: 1, leftShoulder: 1, leftElbow: 1.2, hipsForward: 0.02, leftFoot: 0.18, rightFoot: -0.1 },
        strike: { torso: -0.4, head: 0.3, twist: -0.95, rightShoulder: 1.95, rightElbow: 0, rightHand: 1, leftShoulder: 0, leftElbow: 1.6, hips: 0.43, hipsForward: 0.11, leftFoot: 0.24, rightFoot: -0.08 },
        follow: { torso: -0.35, twist: -0.7, rightShoulder: 1.2, rightElbow: 1 },
        trail: { limbs: ["rightArm"] },
      },
      // Whirls the cloak up from below with the back of the hand.
      2: {
        windup: { torso: -0.5, head: 0.4, twist: -0.9, leftShoulder: -0.3, leftElbow: 0.9, rightShoulder: 0.8, rightElbow: 1.4, hips: 0.32, leftFoot: 0.2, rightFoot: -0.1 },
        strike: { torso: 0.02, head: -0.1, twist: 1.1, leftShoulder: 2, leftElbow: 0.1, leftHand: 1, rightShoulder: -0.8, rightElbow: 0.6, hips: 0.46, hipsForward: 0.14, leftFoot: 0.26, rightFoot: -0.04, armsOut: 0.3 },
        follow: { torso: 0.2, head: -0.2, twist: 1.2, leftShoulder: 2.7, leftElbow: 0.3 },
        trail: { limbs: ["leftArm"], extend: 0.6 },
      },
    },
    effects: {
      special: {
        onActive: [
          { kind: "ring", color: "#5b68b8", up: 1.1, from: 0.6, to: 1.5, time: 0.3 },
          { kind: "burst", shape: "puff", color: "#1d2244", count: 12, speed: [0.5, 4], lift: [-0.4, 1.4], gravity: 0.2, size: 0.42, time: 0.5, up: 1.1, forward: 0.4 },
        ],
        onHit: [
          { kind: "ring", color: "#c9d2ff", from: 0.2, to: 0.95, time: 0.25, upright: true },
          { kind: "burst", shape: "chip", color: "#aab6ff", count: 10, speed: [-2, 6], lift: [-2, 4], gravity: 5, size: 0.07, time: 0.4 },
        ],
      },
    },
    // Behind the raised cloak arm.
    block: { torso: 0.1, head: -0.15, twist: 0.5, leftShoulder: 1.6, leftElbow: 1.35, rightShoulder: 1, rightElbow: 2.1, hips: 0.43, hipsForward: -0.05, leftHand: 0, rightHand: 0, armsOut: 0.05 },
    crouchBlock: { twist: 0.4, leftShoulder: 2, leftElbow: 1.4, rightShoulder: 1.5, rightElbow: 1.9, leftHand: 0, rightHand: 0, armsOut: 0.05 },
    hitReaction: { torso: 0.4, head: 0.42, twist: -0.6, hips: -0.015, hipsForward: -0.06, leftShoulder: -0.6, rightShoulder: -0.7, leftElbow: -0.5, rightElbow: -1, leftFoot: -0.05, leftLift: 0.04, rightFoot: -0.07 },
    bodyHitReaction: { torso: -0.6, head: 0.15, twist: -0.4, hips: -0.05, hipsForward: -0.12, leftShoulder: 0.2, rightShoulder: 0.3, leftElbow: 0.2, rightElbow: -0.7, leftFoot: 0.03, rightFoot: -0.03 },
    lowHitReaction: { torso: -0.4, head: 0.35, hips: -0.08, hipsForward: -0.03, leftFoot: -0.12, leftLift: 0.08, leftShoulder: 0.5, rightShoulder: 0.5, rightElbow: -0.8 },
    fallen: { torso: 0.05, head: 0.12, twist: 0.3, hips: 0.485, leftFoot: 0.06, rightFoot: -0.04, leftShoulder: 1.2, leftElbow: 0.3, rightShoulder: 0.2, rightElbow: 1.5, armsOut: 0.5 },
    // Opens both arms, bows and draws the cloak closed.
    victory: {
      steps: [
        { time: 0.45, pose: { torso: 0.08, head: 0.05, twist: 0.4, hips: 0.48, armsOut: 1.1, leftShoulder: 0.5, leftElbow: 0.2, rightShoulder: 0.4, rightElbow: 0.2, leftHand: 1, rightHand: 1, leftFoot: 0.06, rightFoot: -0.08 } },
        { time: 0.6, pose: { torso: -0.45, head: -0.1, twist: 0.4, hips: 0.46, armsOut: 0.7, leftShoulder: 0.3, leftElbow: 0.5, rightShoulder: 1, rightElbow: 1.7, leftHand: 1, rightHand: 0.6, leftFoot: 0.08, rightFoot: -0.1 } },
        { time: 0.6, pose: { torso: 0.03, head: 0.08, twist: 0.7, hips: 0.48, armsOut: 0.1, leftShoulder: 0.7, leftElbow: 1.9, rightShoulder: 0.8, rightElbow: 2, leftFoot: 0.05, rightFoot: -0.07 } },
      ],
      repeat: 0,
    },
    defeat: { torso: -0.28, head: -0.3, twist: 0.4, hips: 0.46, leftShoulder: 0.2, leftElbow: 0.3, rightShoulder: 0.1, rightElbow: 0.3, armsOut: 0.14, leftHand: 1, rightHand: 1 },
    otherColors: 110,
  },
};
