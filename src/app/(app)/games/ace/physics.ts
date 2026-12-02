"use client";

/**
 * Ace's physics: the same Rust code the server runs (crates/arena), as WebAssembly. Cars are
 * stepped at a fixed 60 Hz from one input byte each per tick, so a race here is exactly the race
 * the server replays.
 */

export const HZ = 60;
export const COUNTDOWN = 3 * HZ;
export const FRAME = 14;
export const IDLE = 7 << 2;

export interface TrackView {
  id: string;
  name: string;
  scene: string;
  blurb: string;
  laps: number;
  width: number;
  length: number;
  sectors: number;
  /** x, y, z every 4 m along the centre line */
  line: number[];
}

export interface CarFrame {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  slip: number;
  steer: number;
  nitro: number;
  boosting: boolean;
  drifting: boolean;
  lap: number;
  progress: number;
  finished: number | null;
  bestLap: number | null;
}

export interface CarSetup {
  car: string;
  slot: number;
  bot?: { skill: number; seed: number } | null;
}

interface Exports {
  memory: WebAssembly.Memory;
  arena_alloc(len: number): number;
  arena_free(ptr: number, len: number): void;
  arena_out_ptr(): number;
  arena_out_len(): number;
  ace_new(ptr: number, len: number): number;
  ace_step(ptr: number, n: number): number;
  ace_resim(car: number, ptr: number, len: number): void;
  ace_frame(): number;
  ace_tick(): number;
}

let mod: Promise<WebAssembly.Module> | null = null;

/** One tick's input byte. `reset` (pedal 3) puts a car that's off the road or stopped back on the track. */
export function encodeInput(pedal: 0 | 1 | 2, steer: number, nitro: boolean, drift: boolean, reset = false) {
  const s = Math.round(Math.max(-1, Math.min(1, steer)) * 7) + 7;
  return (reset ? 3 : pedal & 3) | (s << 2) | (nitro ? 64 : 0) | (drift ? 128 : 0);
}

export function readFrame(f: Float64Array, i: number): CarFrame {
  const o = i * FRAME;
  return {
    x: f[o],
    y: f[o + 1],
    z: f[o + 2],
    heading: f[o + 3],
    speed: f[o + 4],
    slip: f[o + 5],
    steer: f[o + 6],
    nitro: f[o + 7],
    boosting: f[o + 8] > 0,
    drifting: f[o + 9] > 0,
    lap: f[o + 10],
    progress: f[o + 11],
    finished: f[o + 12] >= 0 ? f[o + 12] : null,
    bestLap: f[o + 13] >= 0 ? f[o + 13] : null,
  };
}

/** Server snapshots are arrays in the same order, plus finish tick and acked input count. */
export function fromSnapshot(a: (number | null)[]): CarFrame {
  return {
    x: a[0] ?? 0,
    y: a[1] ?? 0,
    z: a[2] ?? 0,
    heading: a[3] ?? 0,
    speed: a[4] ?? 0,
    slip: a[5] ?? 0,
    steer: a[6] ?? 0,
    nitro: a[7] ?? 0,
    boosting: (a[8] ?? 0) > 0,
    drifting: (a[9] ?? 0) > 0,
    lap: a[10] ?? 0,
    progress: a[11] ?? 0,
    finished: a[12] ?? null,
    bestLap: null,
  };
}

export class Physics {
  private constructor(private w: Exports, public cars: number) {}

  static async create(setup: { track: string; cars: CarSetup[] }): Promise<{ physics: Physics; track: TrackView }> {
    mod ??= WebAssembly.compileStreaming(fetch("/arena/arena.wasm")).catch(async () => WebAssembly.compile(await (await fetch("/arena/arena.wasm")).arrayBuffer()));
    const instance = await WebAssembly.instantiate(await mod, {});
    const w = instance.exports as unknown as Exports;
    const p = new Physics(w, setup.cars.length);
    const [ptr, len] = p.put(new TextEncoder().encode(JSON.stringify(setup)));
    const r = w.ace_new(ptr, len);
    w.arena_free(ptr, len);
    const out = p.out();
    if (r !== 0) throw new Error(JSON.parse(out).error ?? "couldn't set up the race");
    return { physics: p, track: JSON.parse(out) as TrackView };
  }

  private put(bytes: Uint8Array): [number, number] {
    const len = Math.max(1, bytes.length);
    const ptr = this.w.arena_alloc(len);
    new Uint8Array(this.w.memory.buffer, ptr, bytes.length).set(bytes);
    return [ptr, len];
  }

  private out() {
    return new TextDecoder().decode(new Uint8Array(this.w.memory.buffer, this.w.arena_out_ptr(), this.w.arena_out_len()));
  }

  private scratch = 0;
  /** One tick: an input byte for each human car, in car order. Returns the new tick. */
  step(inputs: number[]): number {
    this.scratch ||= this.w.arena_alloc(16);
    new Uint8Array(this.w.memory.buffer, this.scratch, inputs.length).set(inputs);
    return this.w.ace_step(this.scratch, inputs.length);
  }

  /** Drive one car again from the grid with these inputs, up to the current tick. */
  resim(car: number, inputs: Uint8Array) {
    const [ptr, len] = this.put(inputs);
    this.w.ace_resim(car, ptr, inputs.length);
    this.w.arena_free(ptr, len);
  }

  frame(): Float64Array {
    return new Float64Array(this.w.memory.buffer, this.w.ace_frame(), this.cars * FRAME);
  }

  tick() {
    return this.w.ace_tick();
  }
}
