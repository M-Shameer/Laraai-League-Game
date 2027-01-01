import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { createArena } from "./arena/createArena";
import { FightCamera } from "./arena/FightCamera";
import { START_X } from "./config";
import { startLoop } from "./core/startLoop";
import { DADI_DHAMAKA, USTAAD_BIJLI } from "./data/fighters";
import { Fighter } from "./fighters/Fighter";
import { FighterBody } from "./fighters/FighterBody";
import { fixSpacing } from "./fighters/spacing";
import { Keyboard, PLAYER_1_KEYS, PLAYER_2_KEYS } from "./input/Keyboard";
import { startFpsCounter } from "./ui/fpsCounter";
import "./ui/style.css";

// 1. Set up the 3D world
const canvas = document.getElementById("game") as HTMLCanvasElement;
const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const shadows = createArena(scene);
const camera = new FightCamera(scene);

// 2. Create the fighters (rules) and their bodies (3D blocks)
const player1 = new Fighter(USTAAD_BIJLI, -START_X);
const player2 = new Fighter(DADI_DHAMAKA, START_X);
const bodies = [
  new FighterBody(player1, scene, shadows),
  new FighterBody(player2, scene, shadows),
];

const keyboard = new Keyboard();

// 3. Game rules: runs exactly 60 times per second
function update(): void {
  player1.update(keyboard.read(PLAYER_1_KEYS));
  player2.update(keyboard.read(PLAYER_2_KEYS));
  fixSpacing(player1, player2);
  keyboard.endStep();
}

// 4. Drawing: runs once per screen refresh
function draw(blend: number, frameSeconds: number): void {
  for (const body of bodies) body.draw(blend, frameSeconds);
  camera.update(player1, player2, frameSeconds);
  scene.render();
}

startLoop(engine, update, draw);
startFpsCounter(engine);
window.addEventListener("resize", () => engine.resize());
