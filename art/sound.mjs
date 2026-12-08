// Orvyn Arena's music and voices, synthesized from scratch: no samples, no models.
//
//   FFMPEG=path/to/ffmpeg node art/sound.mjs           everything
//   node art/sound.mjs music/ace voice/akane           only what starts with these names
//
// Music is written below as notes and played by the instruments in this file. The voices are the
// cast's own tongue: each written line is sung as syllables through a model of a vocal tract, so
// every character has a sound, and the games show the words. FFmpeg only packs the result as MP3.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.OUT || path.resolve(HERE, "../public/arena");
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const want = process.argv.slice(2);
const SR = 44100;
const TAU = Math.PI * 2;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

function rng(seed) {
  let s = [...String(seed)].reduce((a, c) => (Math.imul(a ^ c.charCodeAt(0), 0x9e3779b1) + 0x7f4a7c15) | 0, 1);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- The desk ----------

const stereo = (n) => [new Float32Array(n), new Float32Array(n)];

/** Add a mono sound to a bus. Loops wrap, so tails carry over the seam. */
function mix(bus, sound, at, gain = 1, pan = 0) {
  const n = bus[0].length;
  const s = Math.round(at * SR);
  const l = gain * Math.cos(((pan + 1) * Math.PI) / 4);
  const r = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < sound.length; i++) {
    const k = (s + i) % n;
    bus[0][k] += sound[i] * l;
    bus[1][k] += sound[i] * r;
  }
}

/** A two-pole filter. type: low | high | band. `f` may be a function of the sample number. */
function filter(x, type, f, q = 0.707) {
  let [a, b] = [0, 0];
  const out = new Float32Array(x.length);
  const fn = typeof f === "function" ? f : () => f;
  let g = 0;
  let k = 1 / q;
  let [a1, a2, a3] = [0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    if (i % 16 === 0) {
      g = Math.tan(Math.PI * Math.min(0.48, Math.max(0.0005, fn(i) / SR)));
      k = 1 / q;
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
    }
    const v3 = x[i] - b;
    const v1 = a1 * a + a2 * v3;
    const v2 = b + a2 * a + a3 * v3;
    a = 2 * v1 - a;
    b = 2 * v2 - b;
    out[i] = type === "low" ? v2 : type === "band" ? v1 * k : x[i] - k * v1 - v2;
  }
  return out;
}

/** A room: eight combs and four all-passes a side, run round twice so a loop has no edge. */
function reverb(bus, { decay = 0.84, damp = 0.3, size = 1 } = {}) {
  const n = bus[0].length;
  const out = stereo(n);
  for (let ch = 0; ch < 2; ch++) {
    const input = bus[ch];
    const wet = new Float64Array(n);
    for (const d of [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116]) {
      const len = Math.round((d + ch * 23) * size);
      const buf = new Float64Array(len);
      let lp = 0;
      let p = 0;
      for (let i = 0; i < n * 2; i++) {
        const y = buf[p];
        lp = y * (1 - damp) + lp * damp;
        buf[p] = input[i % n] + lp * decay;
        p = (p + 1) % len;
        if (i >= n) wet[i - n] += y / 8;
      }
    }
    let x = wet;
    for (const d of [556, 441, 341, 225]) {
      const len = d + ch * 23;
      const buf = new Float64Array(len);
      const y = new Float64Array(n);
      let p = 0;
      for (let i = 0; i < n * 2; i++) {
        const b = buf[p];
        const v = x[i % n];
        if (i >= n) y[i - n] = b - v;
        buf[p] = v + b * 0.5;
        p = (p + 1) % len;
      }
      x = y;
    }
    for (let i = 0; i < n; i++) out[ch][i] = x[i];
  }
  return out;
}

/** Echoes that cross from side to side. */
function echo(bus, time, feedback = 0.4) {
  const n = bus[0].length;
  const d = Math.round(time * SR);
  const out = stereo(n);
  for (let k = 1, g = 1; g > 0.02; k++, g *= feedback) {
    for (let ch = 0; ch < 2; ch++) {
      const src = bus[(ch + k) % 2];
      for (let i = 0; i < n; i++) out[ch][(i + d * k) % n] += src[i] * g * feedback;
    }
  }
  return out;
}

const add = (to, from, gain = 1) => to.forEach((c, ch) => { for (let i = 0; i < c.length; i++) c[i] += from[ch][i] * gain; });

/** Duck a bus under each kick. */
function duck(bus, beats, depth, release) {
  const n = bus[0].length;
  const env = new Float32Array(n).fill(1);
  for (const t of beats) {
    const s = Math.round(t * SR);
    for (let i = 0; i < release * SR; i++) {
      const k = (s + i) % n;
      env[k] = Math.min(env[k], 1 - depth * (1 - i / (release * SR)) ** 1.5);
    }
  }
  for (const c of bus) for (let i = 0; i < n; i++) c[i] *= env[i];
}

/** Warmth, then a steady level and a ceiling nothing goes over. */
function master(bus, { drive = 1.2, rms = 0.16 } = {}) {
  const n = bus[0].length;
  for (const c of bus) {
    let x = 0;
    let y = 0;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
      // take out anything too low to hear
      y = c[i] - x + 0.9975 * y;
      x = c[i];
      if (pass) c[i] = y;
      else if (i === n - 1) break;
    }
  }
  let sum = 0;
  for (const c of bus) for (let i = 0; i < n; i++) sum += c[i] * c[i];
  const g = (rms / Math.sqrt(sum / (2 * n))) * drive;
  for (const c of bus) for (let i = 0; i < n; i++) c[i] = (Math.tanh(c[i] * g) / Math.tanh(drive)) * 0.8;
}

function save(name, bus) {
  const peak = bus.reduce((m, c) => c.reduce((a, v) => Math.max(a, Math.abs(v)), m), 0);
  if (!(peak > 0.05 && peak <= 1)) throw new Error(`${name}: peak ${peak}`);
  const n = bus[0].length;
  const pcm = Buffer.alloc(n * bus.length * 2);
  for (let i = 0; i < n; i++) bus.forEach((c, ch) => pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, c[i])) * 32767), (i * bus.length + ch) * 2));
  const file = path.join(OUT, `${name}.mp3`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const r = spawnSync(FFMPEG, ["-v", "error", "-y", "-f", "s16le", "-ar", String(SR), "-ac", String(bus.length), "-i", "-", "-map_metadata", "-1", "-b:a", bus.length > 1 ? "160k" : "80k", file], { input: pcm });
  if (r.status !== 0) throw new Error(`${name}: ffmpeg: ${r.stderr ?? r.error}`);
  console.log(`${name}  ${(n / SR).toFixed(1)}s  ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}

// ---------- Instruments ----------

const make = (dur, fn) => {
  const out = new Float32Array(Math.ceil(dur * SR));
  for (let i = 0; i < out.length; i++) out[i] = fn(i / SR, i);
  return out;
};
const gate = (t, dur, a, r) => Math.min(1, t / a) * (t > dur ? Math.max(0, 1 - (t - dur) / r) ** 2 : 1);

/** A saw without the harsh edges. */
const blep = (p, dt) => (p < dt ? ((p /= dt), p + p - p * p - 1) : p > 1 - dt ? ((p = (p - 1) / dt), p * p + p + p + 1) : 0);

/** Several saws, a hair apart, under a filter that opens and closes. */
function saws(note, dur, { voices = 5, spread = 0.12, from = 900, to = 300, attack = 0.01, release = 0.2, q = 0.8, seed = note } = {}) {
  const r = rng(seed);
  const set = Array.from({ length: voices }, (_, i) => ({ f: hz(note + (voices > 1 ? i / (voices - 1) - 0.5 : 0) * spread * 2) / SR, p: r() }));
  const x = make(dur + release, (t) => {
    let v = 0;
    for (const o of set) {
      v += 2 * o.p - 1 - blep(o.p, o.f);
      o.p = (o.p + o.f) % 1;
    }
    return (v / Math.sqrt(voices)) * gate(t, dur, attack, release);
  });
  const total = (dur + release) * SR;
  return filter(x, "low", (i) => to + (from - to) * Math.exp((-3 * i) / total), q);
}

/** A plucked string (koto, shamisen). */
function pluck(note, dur, { bright = 0.5, hold = 0.996, seed = note } = {}) {
  const r = rng(seed);
  const period = SR / hz(note);
  const len = Math.floor(period);
  const frac = period - len;
  const buf = new Float32Array(len + 1);
  let last = 0;
  for (let i = 0; i < buf.length; i++) buf[i] = last = last * (1 - bright) + (r() * 2 - 1) * bright;
  const mean = buf.reduce((a, v) => a + v, 0) / buf.length;
  for (let i = 0; i < buf.length; i++) buf[i] -= mean;
  let p = 0;
  let prev = 0;
  return make(dur, (t) => {
    const a = buf[p];
    const b = buf[(p + 1) % buf.length];
    const y = a * (1 - frac) + b * frac;
    buf[p] = (y * 0.5 + prev * 0.5) * hold;
    prev = y;
    p = (p + 1) % buf.length;
    return y * 2 * Math.min(1, (dur - t) * 8);
  });
}

/** A bamboo flute: breath, a slow vibrato, a small scoop into the note. */
function flute(note, dur, { seed = note } = {}) {
  const r = rng(seed);
  let p = 0;
  const breath = filter(make(dur + 0.3, () => r() * 2 - 1), "band", hz(note) * 2, 2);
  return make(dur + 0.3, (t, i) => {
    const bend = -0.6 * Math.exp(-t * 16) + 0.16 * Math.sin(TAU * 5 * t) * Math.min(1, Math.max(0, t - 0.25) * 2);
    p += hz(note + bend) / SR;
    const e = gate(t, dur, 0.07, 0.28);
    return (Math.sin(TAU * p) + 0.28 * Math.sin(2 * TAU * p) + 0.1 * Math.sin(3 * TAU * p) + breath[i] * (0.5 + 0.8 * Math.exp(-t * 14))) * 0.6 * e;
  });
}

/** A glassy bell. */
const bell = (note, dur, { bright = 2.2 } = {}) =>
  make(dur, (t) => {
    const f = hz(note);
    return Math.sin(TAU * f * t + Math.sin(TAU * f * 3.5 * t) * bright * Math.exp(-t * 7)) * Math.exp((-t * 4.5) / dur) * Math.min(1, t * 400) * Math.min(1, (dur - t) * 20);
  });

/** A bass that's all body: a sine, a saw above it, pushed. */
function bass(note, dur, { growl = 600, drive = 2, slide = 0 } = {}) {
  let p = 0;
  let q = 0;
  const x = make(dur + 0.04, (t) => {
    const f = hz(note + slide * Math.exp(-t * 22)) / SR;
    p = (p + f) % 1;
    q = (q + f * 1.004) % 1;
    const saw = 2 * p - 1 - blep(p, f) + (2 * q - 1 - blep(q, f));
    return (Math.sin(TAU * p) * 0.9 + saw * 0.34) * gate(t, dur, 0.005, 0.04);
  });
  const y = filter(x, "low", (i) => 120 + growl * Math.exp(-i / (SR * 0.14)), 1.1);
  for (let i = 0; i < y.length; i++) y[i] = Math.tanh(y[i] * drive);
  return y;
}

function kick({ from = 170, to = 46, len = 0.34, click = 0.5 } = {}) {
  const r = rng("kick");
  let p = 0;
  return make(len, (t) => {
    p += (to + (from - to) * Math.exp(-t * 34)) / SR;
    return Math.tanh(Math.sin(TAU * p) * 1.8) * Math.exp((-t * 4.4) / len) * Math.min(1, (len - t) * 40) + (r() * 2 - 1) * click * Math.exp(-t * 420);
  });
}

function snare({ tone = 190, len = 0.24, noise = 1 } = {}) {
  const r = rng("snare");
  const n = filter(make(len, (t) => (r() * 2 - 1) * Math.exp((-t * 6) / len)), "high", 1100);
  return make(len, (t, i) => (Math.sin(TAU * tone * t + 2 * Math.exp(-t * 60)) * Math.exp(-t * 26) * 0.9 + n[i] * noise * 0.8) * Math.min(1, (len - t) * 60));
}

function hat(len = 0.05, f = 7600) {
  const r = rng("hat" + len);
  return filter(make(len, (t) => (r() * 2 - 1) * Math.exp((-t * 5) / len) * Math.min(1, (len - t) * 200)), "high", f, 0.9);
}

/** A big drum. */
function taiko({ f = 62, len = 1.1, skin = 0.5 } = {}) {
  const r = rng("taiko" + f);
  let p = 0;
  const slap = filter(make(len, (t) => (r() * 2 - 1) * Math.exp(-t * 46)), "low", 1500);
  return make(len, (t, i) => {
    p += (f * (1 + 0.8 * Math.exp(-t * 26))) / SR;
    return (Math.tanh(Math.sin(TAU * p) * 1.6) + 0.35 * Math.sin(TAU * p * 1.59) * Math.exp(-t * 9)) * Math.exp((-t * 4.6) / len) * Math.min(1, (len - t) * 12) + slap[i] * skin;
  });
}

const rise = (dur, f0 = 300, f1 = 9000) => {
  const r = rng("rise");
  return filter(make(dur, (t) => (r() * 2 - 1) * (t / dur) ** 2 * Math.min(1, (dur - t) * 50)), "band", (i) => f0 * (f1 / f0) ** (i / (dur * SR)), 1.2);
};
const crash = (len = 2.4) => {
  const r = rng("crash");
  return filter(make(len, (t) => (r() * 2 - 1) * Math.exp((-t * 4) / len) * Math.min(1, (len - t) * 4)), "high", 4200);
};

// ---------- Music ----------

/** Set up a loop of `bars` bars of four beats. */
function song(bpm, bars) {
  const beat = 60 / bpm;
  const n = Math.round(bars * 4 * beat * SR);
  return { beat, bar: beat * 4, bars, time: (bar, b = 0) => (bar * 4 + b) * beat, bus: () => stereo(n) };
}

const MUSIC = {
  /** The Arena's theme: a slow pulse and a five-note call, the notes every other track quotes. */
  menu() {
    const s = song(92, 16);
    const [pads, keys, low, drums] = [s.bus(), s.bus(), s.bus(), s.bus()];
    // E minor: Em, C, G, D, then Em, C, Am, B
    const chords = [[40, 52, 59, 66, 67], [36, 52, 55, 62, 67], [43, 50, 59, 62, 69], [38, 50, 57, 64, 66], [40, 52, 59, 62, 67], [36, 52, 59, 64, 67], [45, 52, 57, 60, 71], [47, 54, 57, 63, 69]];
    const call = [[0, 71], [0.75, 74], [1.5, 76], [2.5, 79], [3, 78]];
    for (let bar = 0; bar < s.bars; bar++) {
      const c = chords[Math.floor(bar / 2) % 8];
      if (bar % 2 === 0) {
        c.slice(1).forEach((note, i) => mix(pads, saws(note, s.bar * 2 - 0.2, { voices: 5, spread: 0.1, from: 500, to: 1500, attack: 1.1, release: 1.2, seed: note + bar }), s.time(bar), 0.1, (i - 1.5) * 0.5));
        mix(low, bass(c[0], s.bar * 1.9, { growl: 120, drive: 1.1 }), s.time(bar), 0.34);
      }
      for (let i = 0; i < 8; i++) mix(keys, bell(c[1 + ((i * 3 + bar) % 4)] + 12, 1.4, { bright: 1.3 }), s.time(bar, i / 2), 0.06 + (i % 4 === 0 ? 0.03 : 0), i % 2 ? 0.55 : -0.55);
      if (bar % 4 < 2) call.forEach(([b, note]) => { if (bar % 4 === 0 || b < 2) mix(keys, bell(note + (bar >= 8 && bar % 4 ? -5 : 0), 2.6, { bright: 2.4 }), s.time(bar, b), 0.19, 0.1); });
      mix(drums, kick({ from: 120, len: 0.4, click: 0.15 }), s.time(bar), 0.5);
      mix(drums, kick({ from: 120, len: 0.4, click: 0.1 }), s.time(bar, 2.5), 0.34);
      if (bar >= 4) for (const b of [1, 3]) mix(drums, snare({ tone: 230, len: 0.16, noise: 0.5 }), s.time(bar, b), 0.15, 0.1);
      if (bar >= 8) for (let i = 0; i < 8; i++) mix(drums, hat(0.035), s.time(bar, i / 2 + (i % 2 ? 0.04 : 0)), i % 2 ? 0.1 : 0.06, 0.3);
    }
    add(keys, echo(keys, s.beat * 0.75, 0.42), 0.6);
    const out = s.bus();
    add(out, pads);
    add(out, keys);
    const wet = reverb(out, { decay: 0.9, damp: 0.35, size: 1.4 });
    add(out, low);
    add(out, drums);
    add(out, wet, 0.8);
    return [out, { rms: 0.13, drive: 0.9 }];
  },

  /** Ace: drum and bass at full throttle. */
  ace() {
    const s = song(174, 48);
    const [drums, low, lead, pads, fx] = [s.bus(), s.bus(), s.bus(), s.bus(), s.bus()];
    const kicks = [];
    // F minor: Fm, Db, Ab, Eb
    const roots = [29, 25, 32, 27];
    const chords = [[53, 56, 60, 63], [53, 56, 61, 65], [51, 56, 60, 63], [51, 55, 58, 65]];
    const tune = [
      [[0, 72, 0.7], [0.75, 75, 0.7], [1.5, 77, 0.9], [2.5, 80, 0.45], [3, 79, 0.9]],
      [[0, 77, 1.4], [1.5, 75, 0.45], [2, 72, 0.9], [3, 73, 0.9]],
      [[0, 72, 0.7], [0.75, 75, 0.7], [1.5, 77, 0.9], [2.5, 80, 0.45], [3, 84, 0.9]],
      [[0, 82, 1.4], [1.5, 80, 0.45], [2, 79, 0.9], [3, 75, 0.9]],
    ];
    const K = kick({ from: 210, to: 50, len: 0.26 });
    const S = snare({ tone: 210, len: 0.24 });
    const ghost = snare({ tone: 260, len: 0.09, noise: 0.7 });
    for (let bar = 0; bar < s.bars; bar++) {
      const c = Math.floor(bar / 2) % 4;
      const calm = bar >= 24 && bar < 32;
      const intro = bar < 4;
      if (!calm) {
        const hits = bar % 4 === 3 ? [0, 1.75, 2.5, 3.25] : [0, 2.5];
        for (const b of hits) { mix(drums, K, s.time(bar, b), 0.95); kicks.push(s.time(bar, b)); }
        for (const b of [1, 3]) { mix(drums, S, s.time(bar, b), 0.72); kicks.push(s.time(bar, b)); }
        for (const b of [0.75, 1.75, 2.25, 3.75]) mix(drums, ghost, s.time(bar, b), 0.16, 0.2);
        for (let i = 0; i < 16; i++) mix(drums, hat(i % 4 === 2 ? 0.12 : 0.035), s.time(bar, i / 4), [0.16, 0.07, 0.2, 0.09][i % 4], i % 2 ? 0.35 : -0.25);
        if (!intro) {
          const pat = bar % 2 ? [[0, 0.7], [0.75, 0.45], [1.5, 0.7], [2.5, 0.45], [3, 0.4, 12], [3.5, 0.4, 7]] : [[0, 1.2], [1.5, 0.45], [2, 0.7], [2.75, 0.45], [3.25, 0.6]];
          for (const [b, len, up = 0] of pat) mix(low, bass(roots[c] + up, len * s.beat, { growl: 1500 + (bar % 4) * 500, drive: 2.6, slide: up ? 0 : 3 }), s.time(bar, b), 0.5);
        }
      } else if (bar >= 28) {
        const n = bar < 30 ? 4 : bar < 31 ? 8 : 16;
        for (let i = 0; i < n; i++) mix(drums, ghost, s.time(bar, (i * 4) / n), 0.12 + ((bar - 28) * 16 + i) * 0.007);
      }
      if (bar % 2 === 0) chords[c].forEach((note, i) => mix(pads, saws(note, s.bar * 2 - 0.05, { voices: 7, spread: 0.16, from: calm ? 700 : 2600, to: calm ? 2200 : 1300, attack: 0.03, release: 0.3, seed: note + bar }), s.time(bar), calm ? 0.1 : 0.075, (i - 1.5) * 0.6));
      if (bar >= 4) for (let i = 0; i < 16; i++) mix(lead, pluck(chords[c][(i * 3) % 4] + 12 + (i % 8 > 5 ? 12 : 0), 0.5, { bright: 0.8, hold: 0.985, seed: i }), s.time(bar, i / 4), calm ? 0.13 : 0.085, i % 2 ? 0.6 : -0.6);
      if ((bar >= 8 && bar < 24) || bar >= 32) for (const [b, note, len] of tune[bar % 4]) {
        mix(lead, saws(note, len * s.beat, { voices: 5, spread: 0.11, from: 5600, to: 2300, attack: 0.008, release: 0.14, seed: note + b }), s.time(bar, b), 0.15);
        if (bar >= 40) mix(lead, saws(note + 12, len * s.beat, { voices: 3, spread: 0.08, from: 5000, to: 2600, release: 0.12, seed: note }), s.time(bar, b), 0.06, 0.3);
      }
      if (bar === 24) tune[0].concat(tune[1].map(([b, x, l]) => [b + 4, x, l])).forEach(([b, note]) => mix(lead, bell(note, 2), s.time(bar, b * 2), 0.24));
    }
    for (const bar of [4, 8, 16, 32, 40]) mix(fx, crash(), s.time(bar), 0.3);
    for (const bar of [6, 30, 46]) mix(fx, rise(s.bar * 2), s.time(bar), 0.34);
    duck(pads, kicks, 0.75, 0.17);
    duck(low, kicks, 0.6, 0.09);
    add(lead, echo(lead, s.beat * 0.75, 0.36), 0.42);
    const space = s.bus();
    add(space, lead, 0.5);
    add(space, pads, 0.5);
    add(space, fx, 0.8);
    add(space, drums, 0.07);
    const out = s.bus();
    [drums, low, lead, pads, fx].forEach((b) => add(out, b));
    add(out, reverb(space, { decay: 0.82, damp: 0.3 }), 0.5);
    return [out, { rms: 0.21, drive: 1.5 }];
  },

  /** Kizuna: koto, flute and big drums, in a pentatonic with a shadow in it. */
  kizuna() {
    const s = song(104, 32);
    const [koto, wind, drums, low, pads] = [s.bus(), s.bus(), s.bus(), s.bus(), s.bus()];
    // D in-scale: D Eb G A Bb
    const scale = [62, 63, 67, 69, 70, 74, 75, 79, 81, 82, 86];
    const roots = [38, 43, 39, 45, 38, 46, 43, 45];
    const riff = [[0, 5], [0.5, 4], [0.75, 3], [1, 4], [1.5, 2], [2, 3], [2.5, 1], [2.75, 2], [3, 0], [3.5, 2]];
    const tune = [
      [[0, 81, 1.4], [1.5, 79, 0.45], [2, 82, 1.9]],
      [[0, 81, 0.9], [1, 79, 0.45], [1.5, 75, 0.45], [2, 74, 1.9]],
      [[0, 74, 0.9], [1, 75, 0.9], [2, 79, 1.4], [3.5, 81, 0.45]],
      [[0, 82, 1.4], [1.5, 81, 0.45], [2, 74, 1.9]],
    ];
    const D = [taiko({ f: 58 }), taiko({ f: 92, len: 0.6, skin: 0.8 }), taiko({ f: 190, len: 0.16, skin: 1.2 })];
    for (let bar = 0; bar < s.bars; bar++) {
      const root = roots[Math.floor(bar / 2) % 8];
      const full = bar >= 8 && bar < 24;
      if (bar % 2 === 0) {
        [root + 12, root + 19, root + 24].forEach((note, i) => mix(pads, saws(note, s.bar * 2 - 0.1, { voices: 5, spread: 0.09, from: 600, to: 1300, attack: 0.5, release: 0.8, seed: note + bar }), s.time(bar), 0.085, (i - 1) * 0.7));
        mix(low, bass(root, s.bar * 1.8, { growl: 260, drive: 1.3 }), s.time(bar), 0.3);
      }
      riff.forEach(([b, deg], i) => {
        const note = scale[(deg + (bar % 4 === 3 ? 2 : 0)) % scale.length];
        mix(koto, pluck(note, 1.8, { bright: 0.62, seed: note + i }), s.time(bar, b), b % 1 ? 0.24 : 0.34, b % 1 ? 0.4 : -0.3);
        if (full && i % 3 === 0) mix(koto, pluck(note - 12, 2, { bright: 0.4, seed: i }), s.time(bar, b), 0.26);
      });
      // a run up to each new section
      if (bar % 8 === 7) scale.forEach((note, i) => mix(koto, pluck(note + 12, 1.4, { bright: 0.8, seed: note }), s.time(bar, 2.9 + i * 0.1), 0.2, i / 5 - 1));
      if (bar >= 4) {
        mix(drums, D[0], s.time(bar), 0.85);
        mix(drums, D[0], s.time(bar, bar % 2 ? 2.5 : 2), 0.62);
        for (const b of bar % 2 ? [1, 1.5, 3] : [1, 3, 3.5]) mix(drums, D[1], s.time(bar, b), 0.34, b > 2 ? 0.3 : -0.3);
      }
      if (full) for (const b of [0.5, 0.75, 1.75, 2.25, 2.75, 3.75]) mix(drums, D[2], s.time(bar, b), 0.16, 0.5);
      if (bar % 8 === 3 || bar === 31) for (let i = 0; i < 8; i++) mix(drums, D[1], s.time(bar, 2 + i / 4), 0.16 + i * 0.045);
      if (full || bar >= 28) for (const [b, note, len] of tune[bar % 4]) mix(wind, flute(note, len * s.beat, { seed: note + bar }), s.time(bar, b), 0.17, 0.12);
      // the Arena's call, on bells
      if (bar === 24 || bar === 26) [[0, 69], [0.75, 72], [1.5, 74], [2.5, 77], [3, 76]].forEach(([b, note]) => mix(wind, bell(note, 2.6), s.time(bar, b), 0.16));
    }
    add(wind, echo(wind, s.beat * 1.5, 0.3), 0.4);
    const space = s.bus();
    add(space, koto, 0.6);
    add(space, wind, 0.9);
    add(space, drums, 0.3);
    add(space, pads, 0.5);
    const out = s.bus();
    [koto, wind, drums, low, pads].forEach((b) => add(out, b));
    add(out, reverb(space, { decay: 0.88, damp: 0.32, size: 1.5 }), 0.75);
    return [out, { rms: 0.16, drive: 1.1 }];
  },

  /** Orvyn TCG: a machine thinking. Cool, clipped, always moving. */
  tcg() {
    const s = song(118, 32);
    const [drums, low, keys, pads] = [s.bus(), s.bus(), s.bus(), s.bus()];
    const kicks = [];
    // A minor: Am, F, Dm, E
    const roots = [33, 29, 38, 28];
    const chords = [[57, 60, 64, 71], [57, 60, 65, 72], [57, 62, 65, 69], [56, 59, 64, 74]];
    const arp = [0, 2, 1, 3, 2, 0, 3, 1, 0, 2, 3, 1, 2, 3, 1, 2];
    for (let bar = 0; bar < s.bars; bar++) {
      const c = Math.floor(bar / 2) % 4;
      const thin = bar < 4 || (bar >= 16 && bar < 20);
      for (let i = 0; i < 16; i++) mix(keys, saws(chords[c][arp[(i + (bar % 4) * 3) % 16]] + (i % 8 > 4 ? 12 : 0), 0.07, { voices: 2, spread: 0.05, from: 900 + 2400 * (0.5 - 0.5 * Math.cos((bar / 16) * TAU)), to: 300, attack: 0.002, release: 0.12, q: 2.4, seed: i }), s.time(bar, i / 4), i % 4 ? 0.13 : 0.19, i % 2 ? 0.5 : -0.5);
      if (bar % 2 === 0) chords[c].forEach((note, i) => mix(pads, saws(note, s.bar * 2 - 0.1, { voices: 5, spread: 0.1, from: 500, to: 1500, attack: 0.5, release: 0.6, seed: note + bar }), s.time(bar), 0.075, (i - 1.5) * 0.5));
      if (!thin) {
        for (let b = 0; b < 4; b++) { mix(drums, kick({ from: 150, len: 0.28 }), s.time(bar, b), 0.72); kicks.push(s.time(bar, b)); }
        for (const b of [1, 3]) mix(drums, snare({ tone: 240, len: 0.15, noise: 0.7 }), s.time(bar, b), 0.28);
        for (let i = 0; i < 8; i++) mix(drums, hat(i % 2 ? 0.09 : 0.03), s.time(bar, i / 2), i % 2 ? 0.15 : 0.06, 0.25);
        for (const [b, up] of [[0, 0], [0.75, 0], [1.5, 12], [2.25, 0], [3, 7], [3.5, 12]]) mix(low, bass(roots[c] + up, 0.2, { growl: 900, drive: 1.9 }), s.time(bar, b), 0.4);
      } else mix(low, bass(roots[c], s.bar * 0.9, { growl: 200, drive: 1.2 }), s.time(bar), 0.3);
      if (bar % 8 === 4 || bar % 8 === 5 || bar >= 28) [[0, 76], [0.75, 79], [1.5, 81], [2.5, 84], [3, 83]].forEach(([b, note]) => { if (bar % 2 === 0 || b < 2) mix(keys, bell(note - (bar % 2 ? 5 : 0), 2, { bright: 1.8 }), s.time(bar, b), 0.15, -0.1); });
    }
    duck(pads, kicks, 0.6, 0.26);
    duck(low, kicks, 0.5, 0.14);
    add(keys, echo(keys, s.beat * 0.75, 0.4), 0.5);
    const space = s.bus();
    add(space, keys, 0.6);
    add(space, pads, 0.7);
    const out = s.bus();
    [drums, low, keys, pads].forEach((b) => add(out, b));
    add(out, reverb(space, { decay: 0.86, damp: 0.35, size: 1.2 }), 0.6);
    return [out, { rms: 0.17, drive: 1.2 }];
  },
};

// ---------- Voices ----------

// Where a mouth resonates on each vowel (Hz), for an average voice.
const VOWELS = { a: [800, 1250, 2650], e: [480, 1950, 2600], i: [310, 2300, 3050], o: [480, 900, 2550], u: [340, 950, 2400] };

// Each character's voice. pitch: Hz, tract: shorter is brighter, pace: syllables a second,
// range: how far the melody moves, breath, rough, and the notes they lean on.
const VOICE = {
  akane: { pitch: 305, tract: 0.84, pace: 7.4, range: 1.35, breath: 0.05, rough: 0.02, notes: [0, 4, 7, 12] },
  ryuji: { pitch: 112, tract: 1.06, pace: 4.9, range: 0.5, breath: 0.1, rough: 0.05, notes: [0, -2, 3, -5] },
  mizuki: { pitch: 262, tract: 0.88, pace: 5.6, range: 0.75, breath: 0.12, rough: 0, notes: [0, 2, 7, 5] },
  shion: { pitch: 232, tract: 0.9, pace: 4.4, range: 0.45, breath: 0.18, rough: 0, notes: [0, -1, 5, -4] },
  hayate: { pitch: 184, tract: 0.94, pace: 7.8, range: 1.3, breath: 0.05, rough: 0.02, notes: [0, 5, 9, 4] },
  sora: { pitch: 284, tract: 0.86, pace: 5.4, range: 0.95, breath: 0.07, rough: 0, notes: [0, 7, 9, 2] },
  gouki: { pitch: 86, tract: 1.16, pace: 4.6, range: 0.6, breath: 0.07, rough: 0.07, notes: [0, 3, -2, 5] },
  rin: { pitch: 274, tract: 0.87, pace: 6, range: 1.1, breath: 0.1, rough: 0, notes: [0, 4, 9, 7] },
};

/** A written line as syllables: what the mouth does first, the vowel, and whether a word ends. */
function syllables(text) {
  const out = [];
  for (const word of text.toLowerCase().split(/\s+/)) {
    const w = word.replace(/[^a-z]/g, "").replace(/([^aeiouy])e$/, "$1").replace(/y/g, "i");
    const parts = [...w.matchAll(/([^aeiou]*)([aeiou]+)/g)];
    parts.forEach((m, i) => out.push({ on: m[1].slice(-1), v: m[2][0], to: m[2][1], end: i === parts.length - 1, stop: i === parts.length - 1 && /[.,!?]$/.test(word) ? word.slice(-1) : "" }));
  }
  return out;
}

function speak(id, text, moment) {
  const V = VOICE[id];
  const r = rng(id + moment);
  const syl = syllables(text);
  const loud = { burst: 1.35, win: 1.15, start: 1.1, overtake: 1.1 }[moment] ?? 1;
  const up = { burst: 5, win: 2, overtake: 2, lose: -2 }[moment] ?? 0;
  // when each syllable falls, and its note
  let t = 0.03;
  syl.forEach((s, i) => {
    const last = i === syl.length - 1;
    s.t = t;
    s.len = (1 / V.pace) * (0.85 + r() * 0.3) * (s.stop ? 1.5 : s.end ? 1.12 : 1) * (last ? (moment === "burst" ? 3.4 : 1.7) : 1);
    s.note = up + V.notes[(i * 3 + text.length) % 4] * V.range * (i % 2 ? 0.45 : 0.8) - (i / syl.length) * 2 * V.range;
    if (last) s.note += /\?$/.test(text) ? 5 : /!$/.test(text) ? (moment === "burst" ? 4 : 2) : -3 * V.range;
    t += s.len + (s.stop && !last ? 0.16 : 0);
  });
  const n = Math.ceil((t + 0.35) * SR);
  const src = new Float32Array(n);
  const form = [0, 1, 2].map(() => new Float32Array(n));
  const noise = new Float32Array(n);
  const soft = "mnlrwvj";
  const hiss = "sfhzcx";
  let phase = 0;
  let note = syl[0].note;
  let k = 0;
  const F = [...VOWELS[syl[0].v]];
  let jitter = 0;
  for (let i = 0; i < n; i++) {
    const now = i / SR;
    while (k < syl.length - 1 && now >= syl[k + 1].t) k++;
    const s = syl[k];
    const u = (now - s.t) / s.len;
    // glide to the note and the vowel, the way a voice does
    note += (s.note - note) * (1 - Math.exp(-1 / (SR * 0.028)));
    const target = VOWELS[s.to && u > 0.5 ? s.to : s.v];
    const shut = u < 0.16 && s.on && !hiss.includes(s.on) ? 0.6 : 1;
    for (let f = 0; f < 3; f++) {
      F[f] += (target[f] * (f === 0 ? shut : 1) - F[f]) * (1 - Math.exp(-1 / (SR * 0.02)));
      form[f][i] = F[f] / V.tract;
    }
    const on = u < 0 ? 0 : Math.min(1, u * s.len * (soft.includes(s.on || "x") ? 40 : 90));
    const off = u > 0.8 || s.end ? Math.max(0, Math.min(1, (1 - u) / (s.end ? 0.28 : 0.1))) : 1;
    const link = !s.end && k < syl.length - 1 && soft.includes(syl[k + 1].on || "x") ? Math.max(0.45, off) : off;
    const amp = on * link * loud * (1 - 0.25 * Math.max(0, u));
    if (i % 64 === 0) jitter = (r() - 0.5) * (0.25 + V.rough * 8);
    const vib = u > 0.45 && s.len > 0.24 ? 0.32 * Math.sin(TAU * 5.6 * now) * Math.min(1, (u - 0.45) * 4) : 0;
    const f0 = V.pitch * 2 ** ((note + vib + jitter * 0.12) / 12);
    phase += f0 / SR;
    if (phase >= 1) phase -= 1;
    // the folds open slowly and snap shut
    const open = 0.62;
    const pulse = phase < open ? 3 * (phase / open) ** 2 - 2 * (phase / open) ** 3 : 0;
    const growl = 1 - V.rough * 3 * (0.5 + 0.5 * Math.sin(TAU * f0 * 0.5 * now));
    const air = r() * 2 - 1;
    src[i] = (pulse * growl + air * V.breath * (0.5 + pulse)) * amp;
    if (s.on && u >= -0.02 && u < 0.3) {
      const a = hiss.includes(s.on) ? Math.sin(Math.min(1, Math.max(0, u / 0.26)) * Math.PI) * 0.5 : "tkpdgbq".includes(s.on) ? Math.exp(-u * s.len * 130) * 0.55 : 0;
      noise[i] = air * a * loud;
    }
  }
  // brighten the folds, then shape them with the mouth
  const edge = new Float32Array(n);
  for (let i = 1; i < n; i++) edge[i] = (src[i] - src[i - 1]) * 9 + src[i] * 0.08;
  const bands = [[0, 1, 9], [1, 0.62, 11], [2, 0.3, 12]].map(([f, g, q]) => {
    const y = filter(edge, "band", (i) => form[f][Math.min(n - 1, i)], q / 2);
    for (let i = 0; i < n; i++) y[i] *= g * q * 0.4;
    return y;
  });
  const air = filter(edge, "band", 3700 / V.tract, 3);
  // the chest; the folds only push air outwards, so take out the steady part
  const body = filter(src, "band", V.pitch * 1.1, 0.9);
  const spit = filter(noise, "high", 2600);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = bands[0][i] + bands[1][i] + bands[2][i] + air[i] * 0.4 + body[i] * 0.5 + spit[i] * 0.35;
  // a small bright room, and a spark behind a burst
  const room = reverb([out, out], { decay: moment === "burst" ? 0.8 : 0.6, damp: 0.4, size: 0.6 })[0];
  const peal = moment === "burst" ? saws(Math.round(69 + 12 * Math.log2(V.pitch / 440)) + 12, 0.7, { from: 6000, to: 700, release: 0.25, seed: id }) : [];
  let peak = 0;
  for (let i = 0; i < n; i++) {
    out[i] = out[i] + room[i] * (moment === "burst" ? 0.5 : 0.2);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  const g = 1.5 / peak;
  for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * g + (peal[i] ?? 0) * 0.1) * 0.82 * Math.min(1, (n - i) / (SR * 0.05));
  out.syl = syl;
  return out;
}

// ---------- Make them ----------
// (only when run, so the episode engine can import the voices: speak(id, text, moment) returns the
// samples, with .syl, each syllable when it starts, how long it lasts and its vowel, for lip sync)

export { SR, filter, reverb, rng, saws, speak, syllables, VOICE };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

async function main() {
const { instance } = await WebAssembly.instantiate(fs.readFileSync(path.resolve(HERE, "../public/arena/arena.wasm")), {});
const w = instance.exports;
w.arena_catalog();
const catalog = JSON.parse(new TextDecoder().decode(new Uint8Array(w.memory.buffer, w.arena_out_ptr(), w.arena_out_len())));

const jobs = {};
for (const [name, write] of Object.entries(MUSIC)) jobs[`music/${name}`] = () => {
  const [bus, how] = write();
  master(bus, how);
  return bus;
};
for (const c of catalog.cast) for (const [moment, text] of Object.entries(c.lines)) jobs[`voice/${c.id}/${moment}`] = () => [speak(c.id, text, moment)];
for (const [name, run] of Object.entries(jobs)) if (!want.length || want.some((x) => name.startsWith(x))) save(name, run());
}
