"use client";

/**
 * Sound for the games. The music and the cast's voices are synthesized by art/sound.mjs into
 * /arena/music and /arena/voice (a missing file is skipped quietly); effects and the engine note
 * are made here with Web Audio. Volumes are remembered per browser.
 */

type Channel = "voice" | "music" | "sfx";

const KEY = "orvyn.arena.volume";
const defaults: Record<Channel, number> = { voice: 0.9, music: 0.35, sfx: 0.6 };

function read(): Record<Channel, number> {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { ...defaults };
  }
}

let volumes: Record<Channel, number> | null = null;
export function volume(c: Channel) {
  volumes ??= typeof window === "undefined" ? { ...defaults } : read();
  return volumes[c];
}

export function setVolume(c: Channel, v: number) {
  volumes = { ...(volumes ?? read()), [c]: Math.max(0, Math.min(1, v)) };
  try {
    localStorage.setItem(KEY, JSON.stringify(volumes));
  } catch {}
  if (c === "music" && music) music.gain.gain.value = volumes.music;
}

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

const missing = new Set<string>();
let speaking: HTMLAudioElement | null = null;

/** Sent when a character speaks, so their words can be shown. */
export const LINE = "arena:line";

/**
 * A character says their line for a moment (select, start, overtake, win, lose, burst), in the
 * cast's own tongue. The words are captioned, even with the voices turned down.
 */
export function say(character: string, moment: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(LINE, { detail: { character, moment } }));
  const v = volume("voice");
  if (!v || typeof Audio === "undefined") return;
  const src = `/arena/voice/${character}/${moment}.mp3`;
  if (missing.has(src)) return;
  speaking?.pause();
  const a = new Audio(src);
  a.volume = v;
  a.onerror = () => missing.add(src);
  speaking = a;
  void a.play().catch(() => undefined);
}

let music: { gain: GainNode; source: AudioBufferSourceNode | null } | null = null;
let playing: string | null = null;

/** Loop a track with no gap at the seam, fading from the one before. null: silence. */
export function playMusic(track: string | null) {
  if (track === playing) return;
  playing = track;
  const c = audio();
  if (!c) return;
  if (music) {
    const old = music;
    music = null;
    old.gain.gain.setTargetAtTime(0, c.currentTime, 0.25);
    old.source?.stop(c.currentTime + 1.5);
  }
  if (!track || missing.has(track)) return;
  const gain = c.createGain();
  gain.gain.value = volume("music");
  gain.connect(c.destination);
  const mine = { gain, source: null as AudioBufferSourceNode | null };
  music = mine;
  void fetch(`/arena/music/${track}.mp3`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((b) => c.decodeAudioData(b))
    .then((buffer) => {
      // another track may have started while this one loaded
      if (music !== mine) return;
      mine.source = c.createBufferSource();
      mine.source.buffer = buffer;
      mine.source.loop = true;
      mine.source.connect(gain);
      mine.source.start();
    })
    .catch(() => {
      missing.add(track);
      if (music === mine) music = playing = null;
    });
}

function tone(freq: number, dur: number, type: OscillatorType = "sine", gain = 0.2, slide?: number) {
  const c = audio();
  const v = volume("sfx");
  if (!c || !v) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, c.currentTime + dur);
  g.gain.setValueAtTime(gain * v, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + dur);
}

function noise(dur: number, gain = 0.2, from = 800, to = 200) {
  const c = audio();
  const v = volume("sfx");
  if (!c || !v) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(from, c.currentTime);
  f.frequency.exponentialRampToValueAtTime(to, c.currentTime + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(gain * v, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start();
}

export const sfx = {
  click: () => tone(880, 0.06, "triangle", 0.12),
  hover: () => tone(1320, 0.03, "sine", 0.05),
  card: () => noise(0.18, 0.18, 2400, 600),
  hit: () => {
    tone(160, 0.18, "square", 0.16, 60);
    noise(0.12, 0.2, 1200, 300);
  },
  heal: () => tone(660, 0.3, "sine", 0.14, 990),
  death: () => tone(300, 0.5, "sawtooth", 0.12, 50),
  burst: () => {
    noise(0.9, 0.3, 300, 4000);
    tone(110, 0.9, "sawtooth", 0.15, 440);
  },
  turn: () => tone(520, 0.12, "triangle", 0.12, 780),
  beep: (go = false) => tone(go ? 1046 : 523, go ? 0.5 : 0.18, "square", 0.1),
  nitro: () => noise(0.6, 0.22, 400, 3000),
  wall: () => noise(0.2, 0.3, 500, 100),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, "triangle", 0.12), i * 110)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.3, "triangle", 0.1), i * 150)),
};

/** A continuous engine note that follows speed (0..1) and throttle. */
export class Engine {
  private osc: OscillatorNode[] = [];
  private gain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;

  start() {
    const c = audio();
    if (!c || this.gain) return;
    this.gain = c.createGain();
    this.gain.gain.value = 0;
    this.filter = c.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 900;
    for (const [type, mult] of [["sawtooth", 1], ["square", 0.5]] as const) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = 60 * mult;
      o.connect(this.filter);
      o.start();
      this.osc.push(o);
    }
    this.filter.connect(this.gain).connect(c.destination);
  }

  update(speed: number, throttle: boolean, boost: boolean) {
    const c = ctx;
    if (!c || !this.gain || !this.filter) return;
    // a few "gears": pitch climbs and drops back as speed rises
    const gear = Math.min(5, Math.floor(speed * 6));
    const inGear = speed * 6 - gear;
    const base = 55 + gear * 14 + inGear * 90 + (boost ? 25 : 0);
    const t = c.currentTime + 0.05;
    this.osc[0]?.frequency.linearRampToValueAtTime(base, t);
    this.osc[1]?.frequency.linearRampToValueAtTime(base * 0.5, t);
    this.filter.frequency.linearRampToValueAtTime(500 + speed * 2200 + (throttle ? 600 : 0), t);
    this.gain.gain.linearRampToValueAtTime((throttle ? 0.09 : 0.05) * volume("sfx"), t);
  }

  stop() {
    for (const o of this.osc) o.stop();
    this.osc = [];
    this.gain?.disconnect();
    this.gain = null;
  }
}
