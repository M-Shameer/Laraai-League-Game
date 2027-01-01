import { ROUND_COUNTS, ROUND_TIMES, VOLUMES, type Settings } from "../../core/settings";
import { CHOICES, type QualityChoice } from "../../graphics/quality";
import type { QualityControl } from "../../graphics/QualityControl";
import { el, setText, urdu } from "../dom";
import type { Screen } from "./screen";

const QUALITY_NAMES: Record<QualityChoice, string> = { auto: "Auto", low: "Low", medium: "Medium", high: "High" };

interface Options {
  settings: Settings;
  quality: QualityControl;
  changed(): void; // every change counts at once, there is no save button
  back(): void;
}

export function makeSettingsScreen({ settings, quality, changed, back }: Options): Screen {
  const level = el("p", { class: "quiet", role: "status" });
  const showLevel = () => setText(level, quality.choice === "auto" ? `Auto is using ${QUALITY_NAMES[quality.level]} on this computer.` : "");
  showLevel();
  const timer = setInterval(showLevel, 500); // Auto can step down while this is open

  const onOff = (label: string, name: "cameraShake" | "showFps" | "showKeys", hint: string) =>
    row(label, [true, false], (isOn) => (isOn ? "On" : "Off"), () => settings[name], (isOn) => (settings[name] = isOn), changed, hint);

  const volume = (label: string, name: keyof Settings["volumes"]) =>
    row(label, VOLUMES, (level) => (level ? `${level * 100}%` : "Off"), () => settings.volumes[name], (level) => (settings.volumes[name] = level), changed);

  return {
    element: el(
      "main",
      { class: "screen side-screen settings" },
      el("h1", { class: "screen-title" }, urdu("ترتیبات", "painted"), el("span", {}, "Settings")),
      el(
        "div",
        { class: "rows" },
        row("Graphics", CHOICES, (choice) => QUALITY_NAMES[choice], () => quality.choice, (choice) => {
          quality.choose(choice);
          showLevel();
        }, changed),
        level,
        row("Round time", ROUND_TIMES, (seconds) => `${seconds} s`, () => settings.roundSeconds, (seconds) => (settings.roundSeconds = seconds), changed),
        row("Rounds to win", ROUND_COUNTS, String, () => settings.roundsToWin, (count) => (settings.roundsToWin = count), changed),
        onOff("Camera shake", "cameraShake", "A short shake on strong hits"),
        onOff("Key display", "showKeys", "Shows which keys arrive, to test a keyboard"),
        onOff("Frames per second", "showFps", ""),
      ),
      el("div", { class: "rows sound-rows" }, volume("Volume", "master"), volume("Music", "music"), volume("Sound effects", "sfx")),
      el("button", { class: "button back", type: "button", onclick: back }, "Back"),
    ),
    back,
    close: () => clearInterval(timer),
  };
}

// A label with one button for each possible value.
function row<T>(label: string, values: T[], nameOf: (value: T) => string, read: () => T, write: (value: T) => void, changed: () => void, hint = ""): HTMLElement {
  const buttons = values.map((value) =>
    el("button", {
      class: "button", type: "button", role: "radio",
      onclick: () => {
        write(value);
        show();
        changed();
      },
    }, nameOf(value)),
  );
  const show = () => buttons.forEach((button, i) => button.setAttribute("aria-checked", String(read() === values[i])));
  show();
  return el("div", { class: "row", role: "radiogroup", "aria-label": label }, el("span", { class: "row-label" }, label, hint ? el("small", {}, hint) : null), el("span", { class: "choices" }, ...buttons));
}
