import { chooseSounds, type SoundEntry } from "./soundRegistry";

const FOLDER = `${import.meta.env.BASE_URL}assets/audio/`;
const FADE = 0.6; // seconds between two pieces of music
const QUIET = 0.3; // music behind the pause menu
const VARIATION = 0.05; // a repeated sound is never exactly the same: up to 5% faster or slower
const MOST_AT_ONCE = 24;
const CLOSEST = 0.02; // seconds: the same event twice at the same moment is only heard once

export interface Volumes {
  master: number; // 0 to 1
  music: number;
  sfx: number;
}

interface Playing {
  key: string;
  gain: GainNode;
  sources: AudioBufferSourceNode[];
}

type Channel = "music" | "ambience";

export interface PlayOptions {
  owner?: string; // id of a fighter or arena that may have its own version
  volume?: number;
  pan?: number; // -1 = left, 1 = right
}

// Plays the sounds of sounds.json by the name of their event. The game never names a file.
export class SoundPlayer {
  private context: AudioContext | null = null;
  private master!: GainNode;
  private buses!: { music: GainNode; sfx: GainNode };
  private sounds: SoundEntry[] = [];
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private ready = new Map<string, AudioBuffer>();
  private lastPick = new Map<string, number>();
  private lastPlayed = new Map<string, number>();
  private active = 0;
  private channels: Partial<Record<Channel, Playing>> = {};
  private wanted: Partial<Record<Channel, { event: string; owner?: string } | null>> = {};
  private volumes: Volumes = { master: 1, music: 1, sfx: 1 };
  played: { event: string; ids: string[] }[] = []; // the last ones, for tests and for the guide

  // The game works without sound, so nothing in here may ever stop it.
  async load(): Promise<void> {
    if (typeof AudioContext === "undefined") return;
    try {
      const answer = await fetch(`${FOLDER}sounds.json`);
      this.sounds = (await answer.json()).sounds;
    } catch (error) {
      console.warn("The list of sounds could not be read, so the game is silent.", error);
      return;
    }
    const context = new AudioContext({ latencyHint: "interactive" });
    this.context = context;
    // Many hits at once would crackle without a limiter.
    const limiter = new DynamicsCompressorNode(context, { threshold: -8, knee: 6, ratio: 12, attack: 0.002, release: 0.12 });
    this.master = new GainNode(context);
    this.master.connect(limiter).connect(context.destination);
    this.buses = { music: new GainNode(context), sfx: new GainNode(context) };
    this.buses.music.connect(this.master);
    this.buses.sfx.connect(this.master);
    this.setVolumes(this.volumes);
    this.unlock();
    // Effects are prepared now, so the first hit isn't late. Music is loaded when it is needed.
    await Promise.all(this.sounds.filter(({ enabled, loop }) => enabled && !loop).map((sound) => this.fetch(sound)));
    for (const channel of ["music", "ambience"] as const) this.startWanted(channel);
  }

  setVolumes(volumes: Volumes): void {
    this.volumes = { ...volumes };
    if (!this.context) return;
    // The ear hears steps of loudness, not of strength: half on the scale should sound half as loud.
    const strength = (level: number) => level ** 2;
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(strength(volumes.master), now, 0.03);
    this.buses.music.gain.setTargetAtTime(strength(volumes.music), now, 0.03);
    this.buses.sfx.gain.setTargetAtTime(strength(volumes.sfx), now, 0.03);
  }

  play(event: string, { owner, volume = 1, pan = 0 }: PlayOptions = {}): void {
    const { context } = this;
    if (!context || context.state !== "running" || this.active >= MOST_AT_ONCE) return;
    const now = context.currentTime;
    const key = `${event}@${owner}`;
    if (now - (this.lastPlayed.get(key) ?? -1) < CLOSEST) return;
    this.lastPlayed.set(key, now);
    const chosen = chooseSounds(this.sounds, event, owner, (count, layer) => this.pick(`${key}/${layer}`, count));
    for (const sound of chosen) {
      const buffer = this.ready.get(sound.file);
      if (!buffer) continue;
      const rate = sound.rate * (1 + (Math.random() * 2 - 1) * VARIATION);
      const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate });
      const gain = new GainNode(context, { gain: sound.volume * volume });
      source.connect(gain).connect(new StereoPannerNode(context, { pan: Math.max(-1, Math.min(1, pan)) })).connect(this.buses.sfx);
      source.start(0, sound.from ?? 0);
      this.active++;
      source.onended = () => this.active--;
    }
    this.played.push({ event: key, ids: chosen.map(({ id }) => id) });
    if (this.played.length > 200) this.played.shift();
  }

  // Changes the music. The same piece simply goes on.
  music(event: string | null): void {
    this.want("music", event);
  }

  ambience(event: string | null, owner?: string): void {
    this.want("ambience", event, owner);
  }

  // Quieter behind the pause menu
  duck(isQuiet: boolean): void {
    if (!this.context) return;
    for (const playing of Object.values(this.channels)) playing.gain.gain.setTargetAtTime(isQuiet ? QUIET : 1, this.context.currentTime, 0.12);
  }

  private want(channel: Channel, event: string | null, owner?: string): void {
    this.wanted[channel] = event ? { event, owner } : null;
    this.startWanted(channel);
  }

  private async startWanted(channel: Channel): Promise<void> {
    const { context } = this;
    const wanted = this.wanted[channel];
    const now = this.channels[channel];
    if (!context || wanted === undefined) return;
    const sounds = wanted ? chooseSounds(this.sounds, wanted.event, wanted.owner, () => 0) : [];
    const key = sounds.map(({ id }) => id).join("+");
    if (key === (now?.key ?? "")) return;
    const buffers = await Promise.all(sounds.map((sound) => this.fetch(sound)));
    if (this.wanted[channel] !== wanted) return; // something else was asked for meanwhile
    const old = this.channels[channel];
    if (old) {
      old.gain.gain.setTargetAtTime(0, context.currentTime, FADE / 4);
      for (const source of old.sources) source.stop(context.currentTime + FADE);
      delete this.channels[channel];
    }
    if (!key) return;
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setTargetAtTime(1, context.currentTime, FADE / 4);
    gain.connect(channel === "music" ? this.buses.music : this.buses.sfx);
    const sources: AudioBufferSourceNode[] = [];
    sounds.forEach(({ volume, rate, loop, from = 0, loopStart = 0, loopEnd = 0 }, i) => {
      const buffer = buffers[i];
      if (!buffer) return;
      const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate, loop, loopStart, loopEnd });
      source.connect(new GainNode(context, { gain: volume })).connect(gain);
      source.start(0, from);
      sources.push(source);
    });
    this.channels[channel] = { key, gain, sources };
  }

  // Not the same one twice in a row
  private pick(key: string, count: number): number {
    if (count < 2) return 0;
    const last = this.lastPick.get(key) ?? -1;
    let next = Math.floor(Math.random() * (last < 0 ? count : count - 1));
    if (last >= 0 && next >= last) next++;
    this.lastPick.set(key, next);
    return next;
  }

  private fetch({ id, file }: SoundEntry): Promise<AudioBuffer | null> {
    let loading = this.buffers.get(file);
    if (!loading) {
      loading = this.read(file).catch(() => {
        console.warn(`The sound "${id}" is missing or can't be played: public/assets/audio/${file}`);
        return null;
      });
      this.buffers.set(file, loading);
    }
    return loading;
  }

  private async read(file: string): Promise<AudioBuffer> {
    const answer = await fetch(FOLDER + file);
    if (!answer.ok) throw new Error(String(answer.status));
    const buffer = await this.context!.decodeAudioData(await answer.arrayBuffer());
    this.ready.set(file, buffer);
    return buffer;
  }

  // Browsers keep a page silent until the player has pressed something. A hidden page is silent too.
  private unlock(): void {
    const context = this.context!;
    const wake = () => {
      if (context.state === "suspended" && !document.hidden) void context.resume();
    };
    for (const event of ["pointerdown", "keydown"]) window.addEventListener(event, wake, { capture: true });
    document.addEventListener("visibilitychange", () => (document.hidden ? void context.suspend() : wake()));
  }
}
