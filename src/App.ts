import { Engine } from "@babylonjs/core/Engines/engine";
import { addMenuSounds } from "./audio/menuSounds";
import { SoundPlayer } from "./audio/SoundPlayer";
import type { ArenaConfig } from "./arena/arenaConfig";
import { startLoop } from "./core/startLoop";
import { loadSettings, saveSettings } from "./core/settings";
import { findArena } from "./data/arenas";
import type { FighterConfig } from "./data/fighterConfig";
import { findFighter } from "./data/fighters";
import { QualityControl } from "./graphics/QualityControl";
import { loadMaps, saveMaps } from "./input/bindings";
import { NO_COMMANDS } from "./input/commands";
import { Keyboard } from "./input/Keyboard";
import { PlayerKeys } from "./input/PlayerKeys";
import { Stage } from "./match/Stage";
import { el, setText } from "./ui/dom";
import { createFocusNotice } from "./ui/focusNotice";
import { Hud } from "./ui/hud/Hud";
import { KeyPanel } from "./ui/keyPanel";
import { moveFocus } from "./ui/menuKeys";
import { makeArenaSelect } from "./ui/screens/arenaSelect";
import { makeControlsScreen } from "./ui/screens/controlsScreen";
import { makeFighterSelect } from "./ui/screens/fighterSelect";
import { makeLoadingScreen } from "./ui/screens/loadingScreen";
import { makeMainMenu } from "./ui/screens/mainMenu";
import { openPauseDialog, type PauseChoice } from "./ui/screens/pauseDialog";
import { makeMovesScreen } from "./ui/screens/movesScreen";
import { makeResultScreen } from "./ui/screens/resultScreen";
import type { Screen } from "./ui/screens/screen";
import { makeSettingsScreen } from "./ui/screens/settingsScreen";

const RESULT_DELAY = 40; // updates between the end of the match and the result screen

// Which part of the game is on the screen, and what happens next. It joins the rules, the
// 3D stage, the keyboard and the menus; the work itself is done by those.
export class App {
  private engine: Engine;
  private quality: QualityControl;
  private settings = loadSettings();
  private maps = loadMaps();
  private keys = this.maps.map((map) => new PlayerKeys(map));
  private keyboard = new Keyboard(this.keys);
  readonly sounds = new SoundPlayer();
  private stage: Stage | null = null;
  private screen: Screen | null = null;
  private hud: Hud | null = null;
  private keyPanel: KeyPanel | null = null;
  private pause: HTMLDialogElement | null = null;
  private fps = el("p", { class: "fps", hidden: true });
  private fighting = false;
  private isLoading = false;

  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true);
    this.quality = new QualityControl(this.engine, (profile) => this.stage?.setQuality(profile));
    document.body.append(this.fps);
    createFocusNotice();
    window.addEventListener("resize", () => this.engine.resize());
    window.addEventListener("keydown", (event) => this.onKey(event));
    window.addEventListener("blur", () => this.fighting && this.openPause());
    setInterval(() => setText(this.fps, `${Math.round(this.engine.getFps())} frames per second`), 500);
    addMenuSounds(this.sounds);
    this.useSettings();
    void this.sounds.load();
  }

  async start(): Promise<void> {
    await this.loadStage(findArena(this.settings.arena));
    startLoop(this.engine, () => this.update(), (blend, seconds) => this.draw(blend, seconds));
    this.showMainMenu();
  }

  private get players(): [FighterConfig, FighterConfig] {
    return [findFighter(this.settings.fighters[0]), findFighter(this.settings.fighters[1])];
  }

  // 60 times per second: the rules
  private update(): void {
    const { stage } = this;
    if (!stage || this.pause || this.isLoading || !this.fighting) return;
    const { match } = stage;
    const isOver = match.phase === "matchOver";
    stage.step(isOver ? [NO_COMMANDS, NO_COMMANDS] : [this.keys[0].read(), this.keys[1].read()]);
    this.keyPanel?.step();
    if (isOver && match.phaseTime === RESULT_DELAY) this.showResult();
  }

  // Once per picture
  private draw(blend: number, seconds: number): void {
    // Nothing moves while paused, and the picture stays as it is: no work for the computer.
    if (!this.stage || this.pause || this.isLoading) return;
    this.stage.draw(blend, seconds);
    this.hud?.update(seconds);
    this.keyPanel?.drawn();
    this.quality.watch(seconds);
  }

  // Menus

  private show(screen: Screen | null): void {
    this.screen?.close?.();
    this.screen?.element.remove();
    this.screen = screen;
    this.keyboard.enabled = false;
    if (!screen) return;
    document.body.append(screen.element);
    const first = screen.element.querySelector<HTMLElement>("[autofocus]") ?? screen.element.querySelector<HTMLElement>("button");
    first?.focus();
  }

  private onKey(event: KeyboardEvent): void {
    const { screen } = this;
    if (this.pause || this.isLoading) return;
    if (!screen) {
      if (event.code === "Escape" && this.fighting) {
        event.preventDefault(); // or the same key press would close the pause menu again
        this.openPause();
      }
      return;
    }
    if (screen.onKey?.(event)) return;
    if (event.code === "Escape" && screen.back) {
      event.preventDefault(); // or the same key press would close the pause menu it leads to
      this.sounds.play("ui.back");
      screen.back();
    }
    else moveFocus(screen.element, event);
  }

  private showMainMenu(): void {
    this.endFight();
    this.stage?.arrange(0.85);
    this.stage?.camera.show({ x: 0, distance: 4.3, side: 0.4, height: 1.3, lookAt: 1.16, drift: 0.18 });
    this.show(
      makeMainMenu({
        fight: () => this.showFighterSelect(),
        moves: () => this.showMoves(() => this.showMainMenu()),
        controls: () => this.showControls(() => this.showMainMenu()),
        settings: () => this.showSettings(() => this.showMainMenu()),
      }),
    );
  }

  private showFighterSelect(): void {
    this.endFight();
    this.stage?.arrange(1.15);
    this.stage?.camera.show({ x: 0, distance: 5.6, height: 1.35, lookAt: 1.02 });
    let changing = Promise.resolve();
    this.show(
      makeFighterSelect({
        chosen: this.players,
        keys: this.maps,
        changed: (chosen) => {
          this.settings.fighters = [chosen[0].id, chosen[1].id];
          changing = changing.then(async () => {
            await this.stage?.setFighters(this.players, this.settings);
            this.stage?.arrange(1.15);
          });
        },
        done: () => {
          saveSettings(this.settings);
          changing.then(() => this.showArenaSelect(() => this.showFighterSelect()));
        },
        back: () => this.showMainMenu(),
      }),
    );
  }

  private showArenaSelect(back: () => void): void {
    this.show(
      makeArenaSelect({
        chosen: findArena(this.settings.arena),
        done: (arena) => {
          this.settings.arena = arena.id;
          saveSettings(this.settings);
          this.startFight();
        },
        back,
      }),
    );
  }

  private showMoves(back: () => void): void {
    this.show(makeMovesScreen({ players: this.players, maps: this.maps, back }));
  }

  private showControls(back: () => void): void {
    this.show(
      makeControlsScreen({
        maps: this.maps,
        changed: (maps) => {
          this.maps = maps;
          saveMaps(maps);
          this.keys.forEach((keys, i) => keys.useMap(maps[i]));
        },
        back,
      }),
    );
  }

  private showSettings(back: () => void): void {
    this.show(
      makeSettingsScreen({
        settings: this.settings,
        quality: this.quality,
        changed: () => {
          saveSettings(this.settings);
          this.useSettings();
        },
        back,
      }),
    );
  }

  private useSettings(): void {
    this.sounds.setVolumes(this.settings.volumes);
    this.fps.hidden = !this.settings.showFps;
    if (this.stage) this.stage.camera.canShake = this.settings.cameraShake;
  }

  // The fight

  private async startFight(): Promise<void> {
    this.endFight();
    const arena = findArena(this.settings.arena);
    if (this.stage?.arenaConfig === arena) await this.stage.setFighters(this.players, this.settings);
    else await this.loadStage(arena);
    const { stage } = this;
    if (!stage) return;
    this.show(null);
    // The camera starts close to the fighters and moves back while the round is announced.
    stage.camera.show({ x: 0, distance: 3.6, height: 1.2, lookAt: 1.25 }, true);
    stage.draw(1, 0);
    stage.camera.show(null);
    this.hud = new Hud(stage, this.maps);
    document.body.append(this.hud.element);
    if (this.settings.showKeys) {
      this.keyPanel = new KeyPanel(stage.match.fighters, this.keys, this.maps);
      document.body.append(this.keyPanel.element);
    }
    this.fighting = true;
    this.keyboard.enabled = true;
    stage.sounds = this.sounds;
    this.sounds.music("music.fight");
    this.sounds.ambience("ambience", arena.id);
  }

  private endFight(): void {
    this.fighting = false;
    if (this.stage) this.stage.sounds = null;
    this.sounds.music("music.menu");
    this.sounds.ambience(null);
    this.sounds.duck(false);
    this.hud?.element.remove();
    this.hud = null;
    this.keyPanel?.close();
    this.keyPanel = null;
  }

  private showResult(): void {
    const { stage } = this;
    if (!stage) return;
    this.hud?.element.remove();
    this.hud = null;
    const { winner, fighters } = stage.match;
    this.sounds.music("music.victory");
    if (winner !== null) {
      stage.camera.show({ x: fighters[winner].x, distance: 3.5, side: winner === 0 ? -0.36 : 0.36, height: 1.35, lookAt: 1.28, drift: 0.12 });
    }
    this.show(
      makeResultScreen(stage, {
        again: () => this.startFight(),
        fighters: () => this.showFighterSelect(),
        arena: () => this.showArenaSelect(() => this.showMainMenu()),
        menu: () => this.showMainMenu(),
      }),
    );
  }

  private openPause(): void {
    if (this.pause || this.screen || this.stage?.match.phase === "matchOver") return;
    this.keyboard.enabled = false;
    this.sounds.duck(true);
    this.pause = openPauseDialog((choice) => {
      this.pause = null;
      this.sounds.duck(false);
      this.keyboard.enabled = choice === "resume";
      this.afterPause(choice);
    });
  }

  private afterPause(choice: PauseChoice): void {
    // Controls and settings lead back to the pause menu, and the fight waits meanwhile.
    const backToPause = () => {
      this.show(null);
      this.hud?.element.remove();
      this.hud = this.stage ? new Hud(this.stage, this.maps) : null; // it may show other keys now
      if (this.hud) document.body.append(this.hud.element);
      this.fighting = true;
      this.openPause();
    };
    if (choice === "moves" || choice === "controls" || choice === "settings") {
      this.fighting = false;
      if (choice === "moves") this.showMoves(backToPause);
      else if (choice === "controls") this.showControls(backToPause);
      else this.showSettings(backToPause);
    } else if (choice === "restart") this.startFight();
    else if (choice === "fighters") this.showFighterSelect();
    else if (choice === "menu") this.showMainMenu();
  }

  // Shows the loading screen while an arena and its fighters are prepared.
  private async loadStage(arena: ArenaConfig): Promise<void> {
    this.isLoading = true;
    this.show(makeLoadingScreen(arena, this.players));
    document.getElementById("loading")?.remove();
    this.stage?.dispose();
    this.stage = null;
    try {
      this.stage = await Stage.load(this.engine, arena, this.players, this.settings, this.quality.profile);
      this.useSettings();
    } catch (error) {
      console.error(error);
      this.showProblem(arena);
      return;
    } finally {
      this.isLoading = false;
    }
  }

  private showProblem(arena: ArenaConfig): void {
    this.show({
      element: el(
        "main", { class: "screen side-screen" },
        el("h1", { class: "screen-title" }, el("span", {}, `${arena.name} could not be loaded`)),
        el("p", { class: "problem" }, "A file is missing or the connection was lost. Your choices are kept."),
        el("button", { class: "button", type: "button", onclick: () => this.loadStage(arena).then(() => this.stage && this.showMainMenu()) }, "Try again"),
      ),
    });
  }
}
