// Machines that move: the drones and robots of Orvyn's robotics and drone factory, rigged for the
// episodes. Built from the same solids as the TCG cards (beings.js machine()), posed every frame.
//   drone(k, { kind, at, scale, yaw, pitch, roll, t })
//   robot(k, { kind, at, scale, yaw, pitch, t, head, arms, lean, walk, grip })
// t is seconds; rotors spin and lights blink from it. Angles are radians unless named "deg".
import { bar, box, machine, turned } from "./beings.js";
import { thing } from "./others.js";
import { D, G, N, S, W, frame } from "./tcg.js";
import { TAU, lerp } from "./kit.js";

// ---------- Drones ----------

export const DRONES = {
  scout: { body: [110, 46, 170], reach: 190, rotor: 110, legs: false },
  courier: { body: [150, 60, 190], reach: 210, rotor: 105, legs: true },
  cargo: { body: [230, 80, 230], reach: 270, rotor: 128, legs: false, crate: true },
  guard: { body: [290, 120, 290], arms: 6, reach: 330, rotor: 124, legs: false, guard: true },
  storm: { body: [200, 80, 260], reach: 300, rotor: 136, legs: false, color: "#1d2b39", dark: "#0c141c", guard: true },
};

/** A drone in flight. beam: a searchlight cone below it (0..1). */
export function drone(k, { kind = "scout", at = [500, 500], scale = 1, yaw = 0.6, pitch = 0.38, roll = 0, t = 0, beam = 0, lit = 1 } = {}) {
  const shape = DRONES[kind] ?? DRONES.scout;
  const f = frame(shape);
  // rotors spin (each a little out of step), lights blink in turn
  const discs = f.discs.map((d, i) => ({ ...d, turn: Math.floor(t * 140 + i * 11) % 40 }));
  const lights = f.lights.map((l, i) => ({ ...l, a: lit * (Math.sin(t * 5 + i * 1.7) > -0.2 ? 0.9 : 0.25) }));
  const parts = [...f.parts];
  if (shape.crate) {
    // a crate on two lines below
    const [bw] = shape.body;
    parts.push(bar([-bw * 0.3, -30, 0], [-bw * 0.36, -170, 0], 4, G), bar([bw * 0.3, -30, 0], [bw * 0.36, -170, 0], 4, G));
    parts.push(box([0, -230, 0], [bw * 0.95, 120, bw * 0.8], "#c9d6e0", { cut: 0.08, bias: -10 }), box([0, -230, -bw * 0.4], [bw * 0.5, 30, 8], S, { bias: 40 }));
  }
  if (beam > 0) {
    const [x, y] = [at[0], at[1] + 30 * scale];
    const c = k.ctx;
    c.save();
    c.globalCompositeOperation = "screen";
    const g = c.createLinearGradient(x, y, x, y + 700 * scale);
    g.addColorStop(0, `rgba(143, 211, 255, ${0.42 * beam})`);
    g.addColorStop(1, "rgba(143, 211, 255, 0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x - 30 * scale, y);
    c.lineTo(x + 30 * scale, y);
    c.lineTo(x + 260 * scale, y + 700 * scale);
    c.lineTo(x - 260 * scale, y + 700 * scale);
    c.fill();
    c.restore();
  }
  thing(k, (l) => machine(l, parts, { at, scale, yaw, pitch, roll, discs, lights }), { from: [1, -0.5], size: 6 });
}

/**
 * Where a flying thing is at time t, from keys [[t, x, y, scale?]], smoothly (Catmull-Rom), with the
 * lean that motion gives it: it banks into a turn and dips its nose as it speeds up.
 */
export function flight(keys, t) {
  const n = keys.length;
  if (t <= keys[0][0]) return { at: [keys[0][1], keys[0][2]], scale: keys[0][3] ?? 1, roll: 0, pitch: 0 };
  if (t >= keys[n - 1][0]) return { at: [keys[n - 1][1], keys[n - 1][2]], scale: keys[n - 1][3] ?? 1, roll: 0, pitch: 0 };
  const pos = (tt) => {
    let i = 0;
    while (i < n - 2 && tt > keys[i + 1][0]) i++;
    const [p0, p1, p2, p3] = [keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(n - 1, i + 2)]];
    const u = Math.min(1, Math.max(0, (tt - p1[0]) / (p2[0] - p1[0] || 1)));
    const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
    return [cr(p0[1], p1[1], p2[1], p3[1]), cr(p0[2], p1[2], p2[2], p3[2]), lerp(p1[3] ?? 1, p2[3] ?? 1, u)];
  };
  const [x, y, s] = pos(t);
  const [x2, y2] = pos(t + 0.05);
  const [vx, vy] = [(x2 - x) / 0.05, (y2 - y) / 0.05];
  return { at: [x, y], scale: s, roll: Math.max(-0.35, Math.min(0.35, -vx * 0.0011)), pitch: Math.max(-0.2, Math.min(0.25, vy * 0.0006)) };
}

// ---------- Robots ----------

const rx = ([x, y, z], a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
const ry = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
const rz = ([x, y, z], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const D2R = Math.PI / 180;

/** Move a part's rings: rotate about a pivot, by yaw (y) then pitch (x). */
function pose(part, pivot, yaw, pitch) {
  return { ...part, rings: part.rings.map((r) => r.map((p) => add(pivot, ry(rx([p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]], pitch), yaw)))) };
}

/**
 * Poses for a robot's arm: [raise, out, elbow, grip], degrees (raise: 0 down, 90 forward at us,
 * 180 up; out: away from the body; elbow: bend; grip: 0 shut, 1 open).
 */
export const ROBOT_ARMS = {
  rest: [8, 6, 12, 0.2],
  wave: [150, 34, 50, 1],
  reach: [82, 4, 8, 1],
  carry: [70, 6, 70, 0],
  up: [175, 12, 4, 1],
  point: [86, -10, 0, 0],
  think: [40, 10, 130, 0.2],
};

/** One arm, from the shoulder: an upper bar, an elbow, a forearm and a two-finger gripper. */
function robotArm(side, sh, [raise, out, elbow, grip], { upper = 150, fore = 140, r = 26, col = W } = {}) {
  const parts = [];
  const dirOf = (a) => rz(rx([0, -1, 0], -a * D2R), side * out * D2R);
  const E = add(sh, scl(dirOf(raise), upper));
  const H = add(E, scl(dirOf(raise + elbow), fore));
  const far = side < 0 ? -30 : 30;
  parts.push(turned(sh, [[r + 16, -26], [r + 18, 0], [r + 16, 26]], D, { axis: "x", bias: far + 20 }));
  parts.push(bar(sh, E, r, col, { bias: far, r2: r * 0.86 }));
  parts.push(turned(E, [[r * 0.95, -r], [r * 1.05, 0], [r * 0.95, r]], D, { axis: "x", bias: far + 30 }));
  parts.push(bar(E, H, r * 0.8, G, { bias: far + 10, r2: r * 0.7 }));
  // the gripper: two fingers, apart by grip
  const d = dirOf(raise + elbow);
  const gap = 10 + grip * 22;
  for (const s of [-1, 1]) {
    const base = add(H, [s * gap * 0.6, 0, 0]);
    parts.push(bar(base, add(base, add(scl(d, 54), [s * gap * 0.5, 0, 0])), 8, D, { bias: far + 40 }));
  }
  return { parts, hand: H };
}

/**
 * A robot. kind: porter (on wheels, a worker), walker (two legs), arm (an arm on a base).
 * head: [yaw, pitch] radians; arms: { l, r } as ROBOT_ARMS names or [raise, out, elbow, grip];
 * lean: forward, radians; walk: a phase that moves the legs (walker) or turns the wheels (porter).
 */
export function robot(k, { kind = "porter", at = [500, 700], scale = 1, yaw = 0.5, pitch = 0.12, t = 0, head = [0, 0], arms = {}, lean = 0, walk = 0, eyes = 1, col = W } = {}) {
  const parts = [];
  const lights = [];
  const arm = (a) => (typeof a === "string" ? ROBOT_ARMS[a] : a) ?? ROBOT_ARMS.rest;
  if (kind === "arm") {
    // an arm on a turning base: base, shoulder, two links and a gripper, all from `arms.r`
    const [raise, out, elbow, grip] = arm(arms.r ?? [60, 0, 60, 0.5]);
    parts.push(turned([0, 0, 0], [[150, 0], [150, 40], [110, 60]], D, { n: 22 }));
    parts.push(turned([0, 60, 0], [[90, 0], [80, 70]], col, { n: 20 }));
    const swing = (head[0] ?? 0);
    const S0 = [0, 150, 0];
    const dirOf = (a) => ry(rx([0, 1, 0], -(180 - a) * D2R + Math.PI), swing);
    const E = add(S0, scl(dirOf(raise), 300));
    const H = add(E, scl(dirOf(raise + elbow), 260));
    parts.push(turned(S0, [[70, -50], [74, 0], [70, 50]], D, { axis: "x", bias: 20 }));
    parts.push(bar(S0, E, 46, col, { r2: 38 }), turned(E, [[52, -40], [56, 0], [52, 40]], D, { axis: "x", bias: 40 }), bar(E, H, 32, G, { r2: 26, bias: 20 }));
    const d = dirOf(raise + elbow);
    for (const s of [-1, 1]) parts.push(bar(add(H, [s * (12 + grip * 26), 0, 0]), add(H, add(scl(d, 70), [s * (14 + grip * 30), 0, 0])), 10, D, { bias: 50 }));
    lights.push({ at: add(H, scl(d, -10)), r: 7, a: eyes });
  } else {
    const walker = kind === "walker";
    const bob = walker ? Math.abs(Math.sin(walk)) * 10 : Math.sin(t * 3) * 2;
    const hip = walker ? 250 : 130;
    // what carries it
    if (walker) {
      for (const s of [-1, 1]) {
        const ph = walk + (s > 0 ? 0 : Math.PI);
        const thigh = Math.sin(ph) * 0.45;
        const knee = Math.max(0, Math.sin(ph + Math.PI / 2)) * 0.7;
        const Hp = [s * 70, hip + bob, 0];
        const K = add(Hp, rx([0, -125, 0], -thigh));
        const F = add(K, rx([0, -125, 0], -thigh + knee));
        const far = s < 0 ? -20 : 20;
        parts.push(bar(Hp, K, 26, col, { bias: far }), turned(K, [[28, -24], [30, 0], [28, 24]], D, { axis: "x", bias: far + 20 }), bar(K, F, 20, G, { bias: far }));
        parts.push(box(add(F, [0, -8, -20]), [64, 22, 110], D, { bias: far + 10 }));
      }
      parts.push(box([0, hip + bob + 10, 0], [200, 50, 120], D));
    } else {
      parts.push(box([0, 40, 0], [280, 70, 210], D, { cut: 0.3 }));
      for (const s of [-1, 1]) for (const z of [-80, 80]) {
        const w = turned([s * 150, 22, z], [[52, -18], [52, 18]], N, { axis: "x", bias: z < 0 ? 40 : -40, n: 14 });
        parts.push(pose(w, [s * 150, 22, z], 0, walk));
      }
      parts.push(bar([0, 75, 0], [0, hip, 0], 30, G));
    }
    // body, head and arms lean together from the waist
    const waist = [0, hip + bob, 0];
    const top = [];
    const tY = hip + bob + 120;
    top.push(box([0, tY, 0], [300, 200, 200], col, { taper: 0.1, cut: 0.22, bias: 20 }));
    top.push(box([0, tY + 10, -100], [190, 84, 16], N, { cut: 0.3, bias: 90 }));
    for (let i = 0; i < 3; i++) top.push(box([-50 + i * 50, tY + 10, -110], [30, 18, 6], S, { glow: 40 * eyes * (0.5 + 0.5 * Math.sin(t * 4 + i)), bias: 120 }));
    // the head turns on its neck
    const neck = [0, tY + 110, 0];
    const headParts = [
      bar(neck, add(neck, [0, 30, 0]), 22, G),
      box(add(neck, [0, 100, 0]), [210, 130, 170], col, { cut: 0.28, taper: 0.06, bias: 40 }),
      box(add(neck, [0, 104, -86]), [168, 50, 16], N, { cut: 0.4, bias: 110 }),
      turned(add(neck, [-42, 104, -96]), [[16, -4], [16, 6]], S, { axis: "z", glow: 70 * eyes, bias: 160 }),
      turned(add(neck, [42, 104, -96]), [[16, -4], [16, 6]], S, { axis: "z", glow: 70 * eyes, bias: 160 }),
      bar(add(neck, [60, 165, 0]), add(neck, [80, 220, 0]), 5, G),
    ];
    top.push(...headParts.map((p) => pose(p, neck, head[0] ?? 0, head[1] ?? 0)));
    lights.push({ at: ry(add(neck, [80, 226, 0]), 0), r: 6, a: Math.sin(t * 2.5) > 0 ? 1 : 0.3 });
    for (const s of [-1, 1]) {
      const { parts: ap } = robotArm(s, [s * 178, tY + 60, 0], arm(s > 0 ? arms.r : arms.l), { col });
      top.push(...ap);
    }
    parts.push(...top.map((p) => pose(p, waist, 0, -lean)));
  }
  thing(k, (l) => machine(l, parts, { at, scale, yaw, pitch, lights }), { from: [1, -0.5], size: 6 });
}

export { TAU };
