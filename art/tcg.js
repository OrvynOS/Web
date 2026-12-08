// Orvyn TCG's cards. Strictly ink, white and the Signal's light blue: agents (people), drones
// (machines) and protocols (events). Games crop these to a wide strip, so the subject sits in the
// middle of the square.
import { PROFILE, TAU, alpha, blob, lerp, mix, poly, ribbon, rng } from "./kit.js";
import { bar, box, hooded, knight, machine, turned } from "./beings.js";
import { panel } from "./people.js";
import { cast, someone, thing } from "./others.js";

export const W = "#eef6fc";
export const G = "#9db4c8";
export const D = "#2a3f55";
export const N = "#15222f";
export const S = "#8fd3ff";

const SKINS = ["fair", "warm", "tan", "pale"];
const agent = (hair, wear, o = {}) => someone({ hair, wear, ...o, skin: o.skin ?? SKINS[0] });

/** Each card's own night: a sky, and one of five airs. Still only ink, white and the Signal's blue. */
const SKIES = [
  ["#04080f", "#123a5c"],
  ["#071524", "#2c6c99"],
  ["#061019", "#0d2133"],
  ["#0a1a2b", "#3d86bb"],
  ["#050b14", "#1c4a70"],
];
const AIRS = ["clear", "aurora", "grid", "rain", "data"];

/** Light curtains across the top of the sky. */
function aurora(k, r) {
  for (let i = 0; i < 4; i++) {
    const y = r.in(120, 380);
    const pts = [[-100, y + r.in(-60, 60)], [r.in(200, 400), y + r.in(-90, 40)], [r.in(600, 800), y + r.in(-40, 90)], [1100, y + r.in(-60, 60)]];
    k.fill(ribbon(pts, r.in(40, 110), PROFILE.ink), alpha(i % 2 ? S : W, r.in(0.05, 0.11)));
  }
}

/** A lit floor running to the horizon. */
function grid(k, r, horizon) {
  const c = k.ctx;
  c.save();
  c.strokeStyle = alpha(S, 0.18);
  c.lineWidth = 2;
  const vx = r.in(380, 620);
  for (let i = -12; i <= 12; i++) {
    c.beginPath();
    c.moveTo(vx, horizon - 260);
    c.lineTo(vx + i * 160, 1000);
    c.stroke();
  }
  for (let j = 1; j < 9; j++) {
    const y = horizon - 260 + Math.pow(j / 8, 2) * 260;
    c.globalAlpha = j / 9;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(1000, y);
    c.stroke();
  }
  c.restore();
}

/** Fine slanted rain. */
function rain(k, r) {
  const c = k.ctx;
  c.save();
  c.lineWidth = 1.6;
  const slant = r.in(0.12, 0.3);
  for (let i = 0; i < 140; i++) {
    const [x, y, len] = [r.in(-100, 1100), r.in(-50, 1000), r.in(30, 80)];
    c.strokeStyle = alpha(W, r.in(0.06, 0.18));
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - len * slant, y + len);
    c.stroke();
  }
  c.restore();
}

/** Columns of falling data. */
function data(k, r) {
  for (let col = 0; col < 26; col++) {
    const x = r.in(0, 1000);
    const top = r.in(-100, 500);
    const n = Math.floor(r.in(5, 16));
    for (let i = 0; i < n; i++) {
      const y = top + i * 26;
      k.fill(poly([[x, y], [x + 12, y], [x + 12, y + 16], [x, y + 16]]), alpha(i === n - 1 ? W : S, i === n - 1 ? 0.5 : 0.06 + (i / n) * 0.14));
    }
  }
}

/** A sky with the Signal in it, and a city if there's a ground. */
function world(k, seed, { disc = [640, 380, 210], city = 0, stars = 90, on = 0.3, horizon = 1000 } = {}) {
  const r = rng("world-" + seed);
  k.backdrop(...r.pick(SKIES));
  const air = r.pick(AIRS);
  k.stars(air === "clear" ? stars * 1.4 : stars * 0.6, seed, 800);
  if (air === "aurora") aurora(k, r);
  if (air === "data") data(k, r);
  // the full disc on about half the cards; the rest see only its rings and light
  if (disc) k.signal(...disc, { seed, rings: Math.floor(r.in(2, 5)), disc: r() < 0.5 });
  if (air === "grid" && !city) grid(k, r, horizon);
  if (air === "rain") rain(k, r);
  if (city) {
    k.city(horizon, city, seed + "far", { fill: mix(k.pal.deep, k.pal.mid, 0.45), on: on * 0.4, window: alpha(S, 0.5).slice(0, 7), min: 30, max: 70 });
    k.city(horizon, city * 0.62, seed + "near", { fill: k.pal.ink, on, edge: alpha(S, 0.5) });
  }
}

// ---------- Drones ----------

/** A flying frame: a body, arms out to rotors. */
export function frame({ body = [150, 60, 190], arms = 4, reach = 210, rotor = 105, color = W, dark = D, guard = false, y = 0, eye = true, legs = true, spin = 0 } = {}) {
  const parts = [];
  const discs = [];
  const lights = [];
  const [bw, bh, bd] = body;
  for (let i = 0; i < arms; i++) {
    const a = ((i + 0.5) / arms) * TAU + spin;
    const [ex, ez] = [Math.cos(a) * reach, Math.sin(a) * reach];
    const far = ez > 0 ? -20 : 20;
    parts.push(bar([Math.cos(a) * bw * 0.4, y + 4, Math.sin(a) * bd * 0.4], [ex, y + 16, ez], 15, G, { bias: far, r2: 10 }));
    parts.push(turned([ex, y + 24, ez], [[24, -26], [28, -8], [28, 14], [16, 26]], dark, { n: 14, bias: far + 20 }));
    parts.push(turned([ex, y + 54, ez], [[9, -6], [9, 10]], W, { n: 8, bias: far + 30 }));
    if (guard) parts.push(turned([ex, y + 54, ez], [[rotor + 8, -14], [rotor + 14, 0], [rotor + 8, 14]], color, { n: 26, bias: far - 10 }));
    discs.push({ at: [ex, y + 64, ez], r: rotor, turn: (i * 7) % 20, bias: far + 60 });
    lights.push({ at: [ex * 1.02, y - 4, ez * 1.02], r: 6, a: 0.8 });
  }
  if (legs)
    for (const sx of [-1, 1]) {
      parts.push(bar([sx * bw * 0.3, y - bh * 0.4, -bd * 0.28], [sx * bw * 0.62, y - bh * 0.5 - 74, -bd * 0.3], 7, G));
      parts.push(bar([sx * bw * 0.3, y - bh * 0.4, bd * 0.28], [sx * bw * 0.62, y - bh * 0.5 - 74, bd * 0.3], 7, G, { bias: -30 }));
      parts.push(bar([sx * bw * 0.62, y - bh * 0.5 - 76, -bd * 0.55], [sx * bw * 0.62, y - bh * 0.5 - 76, bd * 0.5], 8, dark));
    }
  parts.push(box([0, y, 0], body, color, { taper: 0.24, cut: 0.24, bias: 30 }));
  parts.push(box([0, y + bh * 0.62, 10], [bw * 0.6, bh * 0.4, bd * 0.62], dark, { taper: 0.3, bias: 60 }));
  if (eye) {
    parts.push(turned([0, y - bh * 0.2, -bd / 2], [[34, -20], [38, 0], [34, 22]], dark, { axis: "z", bias: 110 }));
    parts.push(turned([0, y - bh * 0.2, -bd / 2 - 24], [[24, -4], [18, 8]], S, { axis: "z", glow: 90, bias: 160 }));
  }
  return { parts, discs, lights };
}

const fly = (k, f, o) => thing(k, (l) => machine(l, f.parts, { discs: f.discs, lights: f.lights, ...o }), { from: [1, -0.5], size: 6 });

export const drone = (k, view, shape) => fly(k, frame({ legs: false, ...shape }), view);

/** Vyn, the charcoal bear with a light-blue bow (the same face as apps/vyn-desktop/ui/face-art.ts). */
export function vyn(l) {
  const fur = { fill: "#1a1e26", shade: "#0a0d13", lit: "#4a6f90", by: 30, edge: 8, line: 5 };
  for (const s of [-1, 1]) {
    l.cel(l.ellipse(s * 178, -190, 92), fur);
    l.cel(l.ellipse(s * 178, -190, 46), { fill: "#2a303b", shade: "#161a22", by: 12, line: 0 });
  }
  // a cape of light over small shoulders
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) l.cel(ribbon([[s * 90, 200], [s * (220 + i * 34), 250 + i * 20], [s * (300 + i * 46), 380 + i * 50], [s * (430 + i * 20), 470 + i * 60]], 110, PROFILE.body), { fill: [W, "#cfe8f8", S, "#62b8ee", "#2f86c9"][i], shade: "#1d5f8c", by: 12 });
  l.cel(blob([[-150, 170], [150, 170], [220, 330], [230, 620], [-230, 620], [-220, 330]]), fur);
  l.cel(blob([[-80, 260], [80, 260], [116, 420], [100, 620], [-100, 620], [-116, 420]]), { fill: "#2a303b", shade: "#161a22", by: 16, line: 0 });
  l.cel(l.ellipse(0, 0, 286, 262), fur);
  l.cel(l.ellipse(0, 108, 122, 88), { fill: "#2a303b", shade: "#1a1f29", by: 10, line: 0 });
  for (const s of [-1, 1]) {
    l.glow(s * 98, -34, 130, S, 0.9);
    l.ctx.fillStyle = "#ffffff";
    l.ctx.beginPath();
    l.ctx.roundRect(s * 98 - 25, -78, 50, 88, 25);
    l.ctx.fill();
  }
  l.cel(blob([[-30, 62], [0, 54], [30, 62], [22, 88], [0, 102], [-22, 88]]), { fill: S, shade: "#4a9ad0", by: 6, line: 0 });
  l.line([[-40, 136], [0, 156], [40, 136]], 9, "#ffffff", (t) => 0.7 + 0.3 * Math.sin(t * Math.PI));
  l.at(192, -262, () => {
    for (const s of [-1, 1]) l.cel(poly([[0, 0], [s * 108, -62], [s * 128, 58]]), { fill: S, shade: "#4a9ad0", by: 18, line: 5 });
    l.cel(blob([[-26, -26], [26, -26], [28, 26], [-28, 26]]), { fill: "#071826", shade: l.pal.ink, by: 6 });
  }, { r: 0.22 });
}

// ---------- Pieces ----------

function pages(k, seed, n, color = W) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r.in(-0.2, 0.2);
    const [x, y] = [500 + Math.cos(a) * r.in(330, 450), 430 + Math.sin(a) * r.in(200, 360)];
    k.glow(x, y, 120, S, 0.5);
    k.at(x, y, () => {
      const s = poly([[-44, -58], [40, -64], [46, 54], [-38, 60]]);
      k.cel(s, { fill: color, shade: "#a9c7de", by: 10, line: 3 });
      for (let j = 0; j < 5; j++) k.line([[-28, -36 + j * 18], [r.in(0, 30), -38 + j * 18]], 5, j ? "#5b8db3" : "#12283b", () => 1);
    }, { r: r.in(-0.7, 0.7), s: r.in(0.6, 1.1) });
  }
}

function tower(k, x, y, w, h, color) {
  const c = k.ctx;
  c.strokeStyle = color;
  const at = (t, s) => [x + s * w * 0.5 * lerp(1, 0.16, Math.min(1, t * 1.3)), y - h * t];
  c.lineWidth = 8;
  for (const s of [-1, 1]) {
    c.beginPath();
    for (let i = 0; i <= 10; i++) c.lineTo(...at(i / 10, s));
    c.stroke();
  }
  c.lineWidth = 4;
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.moveTo(...at(i / 10, -1));
    c.lineTo(...at((i + 1) / 10, 1));
    c.moveTo(...at(i / 10, 1));
    c.lineTo(...at((i + 1) / 10, -1));
    c.stroke();
  }
  for (const t of [0.66, 0.8, 0.93]) {
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(x - w * 0.7, y - h * t);
    c.lineTo(x + w * 0.7, y - h * t);
    c.stroke();
    for (const s of [-1, 1]) {
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x + s * w * 0.66, y - h * t);
      c.quadraticCurveTo(x + s * w * 2, y - h * t + 130, x + s * w * 5, y - h * t - 40);
      c.stroke();
    }
  }
}

/** Thin glowing lines with nodes where they meet. */
function net(k, nodes, links, w = 4) {
  const c = k.ctx;
  for (const [a, b] of links) {
    const [p, q] = [nodes[a], nodes[b]];
    const bend = [(p[0] + q[0]) / 2, Math.min(p[1], q[1]) - Math.hypot(p[0] - q[0], p[1] - q[1]) * 0.22];
    for (const [lw, col, f] of [[w * 4, alpha(S, 0.5), `blur(${8 * k.scale}px)`], [w, k.pal.hot, "none"]]) {
      c.save();
      c.filter = f;
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(...p);
      c.quadraticCurveTo(...bend, ...q);
      c.stroke();
      c.restore();
    }
  }
  for (const [x, y] of nodes) {
    k.glow(x, y, 90, S, 1);
    k.fill(k.ellipse(x, y, 11), k.pal.hot);
  }
}

/** A circuit board seen at an angle. Draws with the board's own axes. */
function board(k, draw) {
  const c = k.ctx;
  c.save();
  c.transform(0.9, 0.3, -0.72, 0.52, 620, 240);
  draw(c);
  c.restore();
}

function traces(k, seed, n, color, lit) {
  const r = rng(seed);
  const c = k.ctx;
  for (let i = 0; i < n; i++) {
    let x = Math.round(r.in(-20, 40)) * 28;
    let y = Math.round(r.in(-20, 40)) * 28;
    const on = r() < lit;
    c.strokeStyle = on ? S : color;
    c.lineWidth = on ? 7 : 5;
    c.beginPath();
    c.moveTo(x, y);
    for (let j = 0; j < 3; j++) {
      const d = r.pick([[1, 0], [0, 1], [1, 1], [-1, 1]]);
      const l = Math.round(r.in(2, 7)) * 28;
      x += d[0] * l;
      y += d[1] * l;
      c.lineTo(x, y);
    }
    c.stroke();
    k.fill(k.ellipse(x, y, 13), on ? k.pal.hot : color);
    k.fill(k.ellipse(x, y, 5), k.pal.ink);
  }
}

function chip(k, label) {
  return [
    ...Array.from({ length: 9 }, (_, i) => -120 + i * 30).flatMap((p) => [bar([p, -30, -190], [p, -30, 190], 6, W, { bias: -80 }), bar([-190, -30, p], [190, -30, p], 6, W, { bias: -80 })]),
    box([0, 0, 0], [310, 56, 310], N, { cut: 0.05 }),
    box([0, 40, 0], [200, 30, 200], label, { cut: 0.08, bias: 80, glow: 260 }),
  ];
}

// ---------- The cards ----------

export const TCG = {
  // ----- agents -----
  patch(k) {
    world(k, "patch", { disc: [500, 430, 300] });
    const parts = [
      box([0, -190, 0], [210, 150, 160], W, { taper: -0.06, cut: 0.2 }),
      box([0, -232, -6], [226, 40, 176], D, { bias: 40 }),
      ...[-72, -24, 30, 76].map((x, i) => box([x, -242, -100], [38, 54 + (i % 2) * 12, 30], i % 2 ? S : G, { bias: 120 })),
      turned([0, -98, 0], [[40, -20], [40, 24]], D),
      box([0, 40, 0], [320, 230, 220], W, { taper: 0.14, cut: 0.26, bias: 20 }),
      box([0, 34, -100], [248, 132, 40], N, { cut: 0.4, bias: 130 }),
      turned([-62, 36, -126], [[30, -4], [30, 6]], S, { axis: "z", glow: 110, bias: 190 }),
      turned([62, 36, -126], [[30, -4], [30, 6]], S, { axis: "z", glow: 110, bias: 190 }),
      bar([70, 150, 0], [112, 250, 0], 7, G),
      turned([114, 262, 0], [[8, -16], [20, 0], [8, 16]], S, { glow: 70 }),
      turned([-178, 40, 0], [[46, -20], [46, 20]], D, { axis: "x" }),
      turned([178, 40, 0], [[46, -20], [46, 20]], D, { axis: "x" }),
      bar([-124, -150, 0], [-236, -210, -70], 18, G, { bias: 60 }),
      bar([-236, -210, -70], [-290, -70, -130], 15, G, { bias: 90 }),
      turned([-236, -210, -70], [[26, -18], [26, 18]], D, { bias: 100 }),
      box([-296, 0, -136], [34, 180, 24], W, { bias: 130 }),
      box([-324, 96, -136], [26, 62, 26], W, { bias: 140 }),
      box([-268, 96, -136], [26, 62, 26], W, { bias: 140 }),
      bar([124, -150, 0], [226, -230, -20], 18, G, { bias: 20 }),
      turned([232, -236, -20], [[32, -24], [36, 0], [30, 26]], W, { bias: 40 }),
    ];
    thing(k, (l) => machine(l, parts, { at: [510, 560], scale: 1.12, yaw: 0.42, pitch: 0.14 }), { size: 6 });
    k.sparks(250, 330, 160, 220, 30, "patch", { size: 8 });
  },
  courier(k) {
    world(k, "courier", { disc: [700, 330, 190], city: 460 });
    k.wind([[1100, 120], [600, 360], [-100, 520]], 26, 330, "cw", S, 11);
    cast(k, agent(["#1d3146", "hayate"], ["jacket", S, W, "#ffffff"], { male: true, skin: "tan", iris: "#2f86c9", mouth: "grin", brow: -0.4, tilt: -0.16 }), { at: [470, 420] });
    k.wind([[1100, 760], [500, 860], [-100, 900]], 12, 200, "cw2", k.pal.hot, 8);
  },
  "relay-runner"(k) {
    world(k, "relay", { disc: [330, 360, 200], city: 360 });
    const baton = [[1060, 160], [760, 300], [560, 520]];
    for (let i = 0; i < 8; i++) k.fill(ribbon(baton.map(([x, y]) => [x, y + (i - 4) * 18]), 14 - i, PROFILE.ink), alpha(i % 2 ? S : k.pal.hot, 0.8));
    cast(k, agent(["#f2f8fd", "knot"], ["tunic", N, W, S], { skin: "tan", iris: "#2f9df0", mouth: "open", brow: -0.5, tilt: 0.08, flip: true }), { at: [480, 420] });
    thing(k, (l) => l.at(800, 620, () => {
      l.cel(poly([[-24, -190], [24, -190], [26, 190], [-26, 190]]), { fill: k.pal.hot, shade: S, by: 14, line: 4 });
      for (const y of [-150, -20, 110]) l.cel(poly([[-30, y], [30, y], [30, y + 30], [-30, y + 30]]), { fill: D, shade: N, by: 6 });
    }, { r: 0.6 }), { glow: 46 });
    k.glow(800, 620, 320, S, 0.8);
  },
  "field-medic"(k) {
    world(k, "medic", { disc: [500, 400, 280] });
    cast(k, agent(["#27384a", "mizuki", "sora"], ["coat", W, "#24425c", S], { skin: "warm", iris: "#2f9df0", mouth: "smile", brow: 0.7, tilt: -0.05 }), { at: [500, 410] });
    // the kit: a pulse, and hands of light
    const beat = [[60, 800], [300, 800], [350, 760], [390, 800], [430, 800], [470, 640], [520, 920], [566, 740], [600, 800], [660, 800], [700, 770], [740, 800], [950, 800]];
    for (const [w, c] of [[22, alpha(S, 0.45)], [8, k.pal.hot]]) {
      k.ctx.strokeStyle = c;
      k.ctx.lineWidth = w;
      k.ctx.beginPath();
      beat.forEach((p) => k.ctx.lineTo(...p));
      k.ctx.stroke();
    }
    k.glow(500, 780, 260, S, 0.7);
  },
  "night-watch"(k) {
    world(k, "watch", { disc: [500, 380, 300], city: 420, on: 0.45 });
    thing(k, (l) => l.at(500, 440, () => hooded(l, { fill: "#1b3048", shade: "#0a1420", lit: "#3d6a92", mask: "#16273a" }), { s: 0.98 }), { from: [1, -0.4] });
  },
  "line-engineer"(k) {
    k.backdrop("#0a1a2b", "#5aa6d8");
    k.signal(500, 700, 260, { seed: 4 });
    tower(k, 800, 1000, 220, 900, "#04080f");
    tower(k, 130, 1000, 110, 560, "#1d4565");
    cast(k, agent(["#3b2b26", "slick"], ["jacket", D, W, S], {
      male: true, face: "broad", skin: "tan", iris: "#4b8fc4", mouth: "smirk", brow: 0.1, neck: 1.6,
      over(l) {
        const hat = { fill: W, shade: "#8fb0c9", by: 18, line: 4 };
        l.cel(poly([[-150, -110], [-146, -190], [-84, -290], [30, -330], [140, -284], [186, -190], [186, -110]]), hat);
        l.cel(panel([[-40, -314], [-60, -200], [-56, -112]], [[-10, -110], [-14, -200], [10, -330]]), { fill: S, shade: "#3d8fc4", by: 6 });
        l.cel(poly([[-210, -100], [-150, -136], [60, -144], [196, -130], [200, -100], [60, -108], [-120, -92]]), { ...hat, by: 8 });
        l.cel(l.ellipse(60, -190, 30), { fill: k.pal.hot, shade: S, by: 8 });
        l.glow(60, -190, 120, S, 0.8);
      },
    }), { at: [470, 460], s: 1 });
  },
  "solar-farm"(k) {
    k.backdrop("#0a1a2b", "#3d86bb");
    k.signal(700, 320, 220, { seed: 9, rings: 3 });
    k.mountains(620, 160, "sf", "#123049", "#1f5478", 6);
    for (let row = 0; row < 5; row++) {
      const s = 0.36 * Math.pow(1.42, row);
      const y = 560 + 150 * s * 1.5;
      for (let i = -6; i < 8; i++)
        k.at(500 + i * 260 * s, y, () => {
          k.cel(poly([[-104, -80], [96, -110], [116, 20], [-90, 50]]), { fill: "#0d2c47", shade: "#071828", by: 20, line: 3 });
          k.ctx.strokeStyle = alpha(S, 0.8);
          k.ctx.lineWidth = 2.6;
          for (let j = 1; j < 5; j++) {
            k.ctx.beginPath();
            k.ctx.moveTo(-104 + j * 40, -80 - j * 6);
            k.ctx.lineTo(-90 + j * 41, 50 - j * 6);
            k.ctx.stroke();
          }
          k.fill(poly([[-60, -86], [0, -95], [-50, 44], [-86, 49]]), alpha(k.pal.hot, 0.35));
        }, { s });
    }
    cast(k, agent(["#d9e9f5", "rin"], ["coat", "#2b5a80", W, S], { skin: "tan", iris: "#2f9df0", mouth: "smile", brow: 0.6 }), { at: [400, 430], s: 0.95 });
  },
  firewall(k) {
    world(k, "wall", { disc: null });
    k.burst(500, 450, 260, 900, 60, "fw", S, 12);
    k.glow(500, 450, 620, S, 0.7);
    thing(k, (l) => l.at(520, 430, () => knight(l, { fill: "#dcebf6", shade: "#50748f", lit: "#ffffff", trim: "#1a4668" }, { slit: S }), { s: 0.82 }));
    // the shield: cells of light
    const hex = (x, y, r) => poly(Array.from({ length: 6 }, (_, i) => [x + Math.cos((i / 6) * TAU) * r, y + Math.sin((i / 6) * TAU) * r]));
    for (let q = -5; q <= 5; q++)
      for (let p = -4; p <= 4; p++) {
        const [x, y] = [500 + q * 93, 560 + p * 107 + (q & 1 ? 53 : 0)];
        const d = Math.hypot(x - 500, (y - 560) * 1.1);
        if (d > 400) continue;
        const a = Math.pow(d / 400, 1.6);
        k.fill(hex(x, y, 58), alpha(S, 0.06 + a * 0.4));
        k.ctx.strokeStyle = alpha(k.pal.hot, 0.25 + a * 0.75);
        k.ctx.lineWidth = 2 + a * 4;
        k.ctx.stroke(hex(x, y, 58));
      }
  },
  negotiator(k) {
    world(k, "deal", { disc: [300, 380, 230], city: 420 });
    cast(k, agent(["#10161f", "slick"], ["suit", "#1c2c3d", W, S], { male: true, face: "sharp", skin: "warm", iris: "#3aa0e6", mouth: "smirk", brow: -0.3, eye: { tilt: 0.6, open: 0.9 }, flip: true, tilt: -0.04 }), { at: [530, 420] });
  },
  archivist(k) {
    world(k, "arch", { disc: [500, 400, 260] });
    pages(k, "pages", 10);
    cast(k, agent(["#5b7c99", "shion"], ["robe", "#1d4565", W, S], { skin: "pale", iris: "#62b8f5", mouth: "calm", brow: 0.3, over: () => undefined }), { at: [500, 420], s: 0.95 });
    pages(k, "pages2", 4);
  },
  foundry(k) {
    world(k, "forge", { disc: [500, 400, 270] });
    for (const s of [-1, 1]) {
      const arm = (pts) => pts.map(([x, y, z]) => [x * s, y, z]);
      const [a, b, c, d] = arm([[420, -420, 200], [430, 120, 180], [250, 330, 60], [120, 210, 0]]);
      thing(k, (l) => machine(l, [bar(a, b, 46, W), bar(b, c, 36, G), bar(c, d, 26, W), turned(b, [[64, -50], [64, 50]], D, { axis: "z", bias: 60 }), turned(c, [[48, -40], [48, 40]], D, { axis: "z", bias: 60 }), turned(a, [[110, -60], [90, 60]], D)], { at: [500, 470], yaw: 0, pitch: 0.1 }), { size: 6 });
    }
    cast(k, agent(["#1b1f27", "akane", "gouki"], ["coat", "#24384b", "#dbe9f4", S], {
      male: true, face: "broad", skin: "tan", iris: "#62b8f5", mouth: "stern", brow: -0.2, browWidth: 1.2, neck: 1.7, back: undefined,
      over(l) {
        l.cel(panel([[-156, -130], [-40, -190], [100, -194], [190, -128]], [[186, -96], [98, -158], [-40, -154], [-152, -98]]), { fill: "#1b2a38", shade: k.pal.ink, by: 8 });
        for (const [x, w, r] of [[46, 64, 0.06], [-78, 48, -0.3]]) l.at(x, -164, () => {
          l.cel(l.ellipse(0, 0, w, 48), { fill: W, shade: "#6f93ad", by: 8, line: 4 });
          l.cel(l.ellipse(0, 0, w * 0.76, 34), { fill: S, shade: "#1d5f8c", by: 12 });
        }, { r });
      },
    }), { at: [490, 500], s: 0.95 });
    k.glow(390, 250, 150, k.pal.hot, 1);
    k.sparks(190, 560, 260, 640, 60, "forge", { size: 9, rise: 1.6 });
    k.burst(390, 250, 14, 150, 24, "forge", k.pal.hot, 8);
  },
  "market-maker"(k) {
    world(k, "market", { disc: [660, 340, 190] });
    const r = rng("candles");
    let y = 620;
    for (let i = 0; i < 17; i++) {
      const open = y;
      y = Math.max(160, y - r.in(-80, 130));
      const x = 40 + i * 58;
      k.ctx.fillStyle = y < open ? S : "#33566f";
      k.ctx.fillRect(x - 3, Math.min(open, y) - r.in(16, 60), 6, Math.abs(open - y) + 90);
      k.ctx.fillRect(x - 17, Math.min(open, y), 34, Math.abs(open - y) + 6);
      if (y < open) k.glow(x, y, 90, S, 0.35);
    }
    cast(k, agent(["#eef6fc", "ryuji", "mizuki"], ["suit", "#0f1e2d", "#dcebf6", S], { face: "soft", skin: "fair", iris: "#1f8fe0", mouth: "smirk", brow: -0.4, eye: { tilt: 0.7 } }), { at: [470, 430] });
    for (const [x, yy, s] of [[830, 640, 1], [150, 720, 0.8]]) k.at(x, yy, () => {
      k.fill(poly([[-130, -70], [130, -84], [130, 70], [-130, 84]]), alpha("#0a2a42", 0.85));
      k.ctx.strokeStyle = S;
      k.ctx.lineWidth = 4;
      k.ctx.stroke(poly([[-130, -70], [130, -84], [130, 70], [-130, 84]]));
      k.line([[-110, 40], [-60, 0], [-20, 20], [40, -40], [110, -56]], 8, k.pal.hot, () => 1);
    }, { s });
  },
  "vyn-first-light"(k) {
    k.backdrop("#04080f", "#123a5c");
    k.stars(140, "vyn");
    k.burst(500, 470, 300, 1000, 90, "vyn", S, 14);
    k.signal(500, 450, 350, { seed: 2, rings: 3 });
    k.sparks(500, 500, 1000, 1000, 110, "vyn2", { size: 9 });
    thing(k, (l) => l.at(500, 480, () => vyn(l), { s: 0.9 }), { size: 14, glow: 50 });
  },

  // ----- drones -----
  "scout-wing"(k) {
    world(k, "scout", { disc: [640, 360, 220], city: 280 });
    k.wind([[1100, 700], [560, 560], [-100, 620]], 14, 170, "sw", S, 9);
    fly(k, frame({ body: [110, 46, 170], reach: 190, rotor: 110, legs: false }), { at: [490, 500], scale: 1.25, yaw: 0.75, pitch: 0.42, roll: -0.2 });
  },
  sentry(k) {
    world(k, "sentry", { disc: null, city: 420, on: 0.2 });
    k.fill(poly([[470, 480], [60, 1000], [700, 1000]]), alpha(S, 0.24));
    const parts = [
      turned([0, 0, 0], [[40, -190], [130, -150], [190, -70], [204, 0], [190, 70], [130, 150], [40, 190]], W, { n: 22 }),
      turned([0, 0, 0], [[212, -26], [216, 0], [212, 26]], D, { n: 22, bias: 10 }),
      turned([0, -10, -176], [[116, -30], [124, 0], [104, 34]], D, { axis: "z", bias: 190, n: 22 }),
      turned([0, -10, -212], [[84, -6], [70, 12]], N, { axis: "z", bias: 250, n: 22 }),
      turned([0, -10, -226], [[48, -4], [30, 10]], S, { axis: "z", bias: 300, glow: 260 }),
      ...[-1, 1].flatMap((s) => [bar([s * 190, 30, 0], [s * 300, 60, 0], 24, G), box([s * 340, 70, 0], [110, 40, 190], W, { taper: 0.2 }), box([s * 340, 40, 0], [80, 26, 150], D)]),
      bar([0, 180, 0], [0, 290, 0], 8, G),
    ];
    thing(k, (l) => machine(l, parts, { at: [500, 450], scale: 1.1, yaw: 0.38, pitch: 0.1, lights: [{ at: [0, 296, 0], r: 10 }, { at: [-340, 22, -60], r: 12 }, { at: [340, 22, -60], r: 12 }] }), { size: 7 });
  },
  "cargo-drone"(k) {
    world(k, "cargo", { disc: [320, 330, 200], city: 320 });
    const f = frame({ body: [230, 80, 230], reach: 270, rotor: 128, legs: false, y: 120 });
    f.parts.push(
      ...[-1, 1].flatMap((s) => [bar([s * 80, 90, -60], [s * 120, -40, -90], 9, G), bar([s * 80, 90, 60], [s * 120, -40, 90], 9, G, { bias: -20 })]),
      box([0, -150, 0], [300, 220, 260], G, { cut: 0.04 }),
      box([0, -150, 0], [70, 226, 268], S, { cut: 0.04, bias: 30 }),
      box([0, -46, 0], [316, 26, 276], D, { cut: 0.04, bias: 20 }),
      box([0, -254, 0], [316, 26, 276], D, { cut: 0.04, bias: 20 }),
    );
    fly(k, f, { at: [510, 480], scale: 1.05, yaw: 0.6, pitch: 0.34 });
  },
  "swarm-lead"(k) {
    world(k, "swarm", { disc: [500, 420, 270] });
    for (let i = 0; i < 16; i++) {
      const row = Math.floor((Math.sqrt(8 * i + 9) - 1) / 2);
      const col = i - (row * (row + 1)) / 2 + 1;
      const [x, y, s] = [500 + (col - row / 2 - 1) * (270 - row * 18) + 60, 330 - row * 62, 0.3 - row * 0.034];
      k.at(x, y, () => k.cel(poly([[0, 70], [-250, -60], [-60, -30], [0, -80], [60, -30], [250, -60]]), { fill: "#264b69", shade: "#0d2133", lit: S, by: 20, edge: 10, line: 4 }), { s });
      k.glow(x, y + 16 * s, 120 * s, S, 0.9);
    }
    thing(k, (l) => l.at(500, 610, () => {
      const hull = { fill: W, shade: "#6f93ad", by: 24, line: 5 };
      for (const s of [-1, 1]) {
        l.cel(poly([[s * 30, 40], [s * 440, -150], [s * 400, -60], [s * 190, 90], [s * 60, 130]]), hull);
        l.cel(poly([[s * 330, -90], [s * 440, -150], [s * 404, -64], [s * 320, -10]]), { fill: S, shade: "#3d8fc4", by: 12 });
        l.line([[s * 90, 70], [s * 240, 0], [s * 340, -60]], 6, "#33566f");
        l.cel(poly([[s * 110, -10], [s * 170, -110], [s * 190, -50], [s * 160, 20]]), { fill: D, shade: N, by: 8 });
      }
      l.cel(poly([[0, -170], [76, -60], [88, 90], [0, 210], [-88, 90], [-76, -60]]), hull);
      l.cel(poly([[0, -110], [44, -30], [40, 50], [0, 90], [-40, 50], [-44, -30]]), { fill: N, shade: k.pal.ink, by: 10 });
      l.cel(poly([[0, 100], [32, 120], [0, 180], [-32, 120]]), { fill: k.pal.hot, shade: S, by: 8 });
      l.glow(0, 130, 190, S, 1);
    }, { s: 1.02 }), { size: 8, glow: 26 });
  },
  "heavy-hauler"(k) {
    world(k, "haul", { disc: [680, 330, 220], city: 300 });
    const f = frame({ body: [290, 120, 290], arms: 6, reach: 330, rotor: 124, legs: false, y: 190, guard: true });
    f.parts.push(
      ...[-1, 1].flatMap((s) => [bar([s * 90, 130, 0], [s * 210, -180, 0], 8, G), turned([s * 210, -186, 0], [[26, -16], [26, 16]], D)]),
      box([0, -206, 0], [820, 22, 130], W, { cut: 0.02 }),
      box([0, -262, 0], [820, 100, 24], G, { cut: 0.02, bias: -10 }),
      box([0, -318, 0], [820, 22, 130], W, { cut: 0.02, bias: -20 }),
    );
    fly(k, f, { at: [500, 500], scale: 0.92, yaw: 0.3, pitch: 0.24 });
  },
  "tow-drone"(k) {
    world(k, "tow", { disc: [330, 380, 230], city: 240 });
    k.fill(ribbon([[620, 560], [820, 780], [1040, 1040]], 22, () => 1), k.pal.ink);
    for (let i = 0; i < 24; i++) k.line([[622 + i * 18, 556 + i * 20], [642 + i * 18, 562 + i * 20]], 8, i % 2 ? W : G, () => 1);
    const f = frame({ body: [220, 96, 280], reach: 290, rotor: 140, legs: false, color: W });
    f.parts.push(turned([0, -70, 40], [[60, -24], [60, 24]], D, { axis: "x", bias: 60 }), turned([0, -70, 40], [[40, -50], [40, 50]], S, { axis: "x", bias: 70 }));
    fly(k, f, { at: [450, 440], scale: 1.12, yaw: -0.7, pitch: 0.3, roll: -0.3 });
    k.burst(700, 650, 30, 170, 22, "tow", k.pal.hot, 7);
  },
  "storm-drone"(k) {
    world(k, "storm", { disc: null });
    for (const [x, y, w, s] of [[200, 170, 760, "a"], [820, 130, 700, "b"], [520, 60, 900, "c"]]) k.cloud(x, y, w, "st" + s, "#2a4a66", "#0d2133");
    k.lightning(160, 160, 60, 980, "s1", { w: 8 });
    k.lightning(840, 120, 900, 1000, "s2", { w: 10 });
    k.lightning(560, 80, 420, 980, "s3", { w: 6 });
    k.glow(500, 480, 520, S, 0.6);
    fly(k, frame({ body: [200, 80, 260], reach: 300, rotor: 136, legs: false, color: "#1d2b39", dark: "#0c141c", guard: true }), { at: [500, 500], scale: 1.12, yaw: 0.62, pitch: 0.4 });
    for (const [a, b, s] of [[[330, 420], [180, 560], "q"], [[690, 440], [850, 360], "r"], [[500, 600], [560, 860], "t"]]) k.lightning(...a, ...b, s, { w: 5, forks: 2 });
  },
  "titan-airframe"(k) {
    k.backdrop("#071524", "#4c9acb");
    k.stars(80, "titan", 500);
    k.signal(720, 300, 170, { seed: 3 });
    k.cloud(200, 900, 900, "t0", "#9cc9e6", "#3d7ea9");
    const parts = [
      box([0, 0, 0], [230, 120, 820], W, { taper: 0.3, cut: 0.3 }),
      box([0, 80, 120], [130, 70, 360], G, { taper: 0.3, bias: 30 }),
      box([0, 130, 170], [90, 60, 110], W, { taper: 0.4, bias: 60 }),
      box([0, 8, -420], [150, 80, 90], D, { taper: 0.2, bias: 60 }),
      ...[-1, 1].flatMap((s) => [
        box([s * 270, 0, 60], [340, 46, 300], W, { taper: 0.1, cut: 0.1, bias: -20 }),
        box([s * 520, 10, 90], [190, 90, 420], G, { taper: 0.24, bias: -10 }),
        turned([s * 520, 66, 190], [[84, -20], [92, 10], [84, 30]], D, { n: 22, bias: 40 }),
        turned([s * 520, 62, -20], [[84, -20], [92, 10], [84, 30]], D, { n: 22, bias: 60 }),
        box([s * 270, 34, -40], [150, 12, 60], S, { bias: 70, glow: 90 }),
        box([s * 100, 120, 330], [20, 130, 120], W, { taper: 0.4 }),
      ]),
    ];
    const discs = [-1, 1].flatMap((s) => [{ at: [s * 520, 104, 190], r: 80, bias: 90 }, { at: [s * 520, 100, -20], r: 80, bias: 100, turn: 9 }]);
    const lights = Array.from({ length: 9 }, (_, i) => ({ at: [-112, -10, -340 + i * 80], r: 5, a: 0.8 }));
    thing(k, (l) => machine(l, parts, { at: [500, 460], scale: 0.8, yaw: 0.45, pitch: 0.5, roll: 0.02, discs, lights }), { size: 7 });
    for (const [x, y] of [[170, 560], [250, 640], [860, 650]]) k.at(x, y, () => k.cel(poly([[0, 30], [-110, -26], [0, -12], [110, -26]]), { fill: D, shade: N, lit: S, by: 6, edge: 5 }), { s: 0.5 });
    k.cloud(780, 900, 900, "t1", "#f3faff", "#7fb6d8");
    k.cloud(240, 1000, 1000, "t2", "#ffffff", "#9ccbe6");
  },

  // ----- protocols -----
  "quick-fix"(k) {
    k.backdrop("#061019", "#0d2133");
    board(k, () => {
      k.ctx.fillStyle = "#0c2236";
      k.ctx.fillRect(-900, -900, 2600, 2600);
      traces(k, "qf", 80, "#2d5877", 0.28);
    });
    thing(k, (l) => machine(l, chip(k, S), { at: [420, 560], scale: 0.82, yaw: 0.62, pitch: 0.62 }), { size: 5 });
    // a gripper closes the last contact
    thing(k, (l) => machine(l, [
      bar([420, 520, 0], [190, 250, 0], 52, W), bar([190, 250, 0], [110, 150, 0], 34, D, { bias: 30 }),
      turned([190, 250, 0], [[66, -54], [66, 54]], D, { axis: "z", bias: 40 }),
      bar([120, 150, -10], [20, 130, -10], 15, G, { bias: 60 }), bar([20, 130, -10], [6, 14, -10], 14, G, { r2: 6, bias: 70 }),
      bar([110, 130, 10], [120, 40, 10], 15, G, { bias: 60 }), bar([120, 40, 10], [30, 6, 10], 14, G, { r2: 6, bias: 70 }),
    ], { at: [560, 520], yaw: 0, pitch: 0.2 }), { size: 7 });
    k.glow(580, 500, 300, S, 1);
    k.burst(580, 500, 16, 210, 34, "qf", k.pal.hot, 10);
    k.sparks(580, 560, 400, 300, 50, "qf2", { size: 8, rise: 1.2 });
  },
  "power-cell"(k) {
    world(k, "cell", { disc: null, stars: 40 });
    k.glow(500, 480, 640, S, 1);
    k.burst(500, 480, 240, 620, 50, "pc", S, 9);
    thing(k, (l) => machine(l, [
      turned([0, -260, 0], [[150, -40], [166, -10], [150, 40]], W, { n: 26 }),
      turned([0, 0, 0], [[112, -220], [112, 220]], S, { n: 26, glow: 420 }),
      turned([0, 260, 0], [[150, -40], [166, 10], [130, 46]], W, { n: 26 }),
      turned([0, 326, 0], [[60, -20], [60, 24]], D),
      ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU + 0.5; return bar([Math.cos(a) * 138, -226, Math.sin(a) * 138], [Math.cos(a) * 138, 226, Math.sin(a) * 138], 13, i % 2 ? G : W); }),
      ...[-110, 0, 110].map((y) => turned([0, y, 0], [[120, -7], [120, 7]], k.pal.hot, { n: 26, bias: 4 })),
    ], { at: [500, 490], scale: 0.98, yaw: 0.2, pitch: 0.3, roll: 0.24 }), { size: 6, glow: 40 });
    k.sparks(500, 500, 700, 800, 70, "pc2", { size: 8 });
  },
  "static-shock"(k) {
    world(k, "static", { disc: null, stars: 60 });
    k.glow(500, 490, 620, S, 1);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.2;
      k.lightning(500 + Math.cos(a) * 60, 490 + Math.sin(a) * 60, 500 + Math.cos(a) * 560, 490 + Math.sin(a) * 560, "ss" + i, { w: 6 + (i % 3) * 3, forks: 4, rough: 0.26 });
    }
    k.signal(500, 490, 110, { rings: 1 });
    k.burst(500, 490, 120, 300, 30, "ss", k.pal.hot, 8);
  },
  crosswind(k) {
    k.backdrop("#071524", "#2c6c99");
    k.signal(500, 330, 180, { seed: 8 });
    const lean = (x, w, h, fill) => {
      k.cel(poly([[x, 1000], [x + 10, 1000 - h], [x + w + 10, 1000 - h - 30], [x + w, 1000]]), { fill, shade: k.pal.ink, lit: S, by: 34, edge: 6, line: 4 });
      for (let i = 0; i < h / 46; i++) for (let j = 0; j < w / 36 - 1; j++) if ((i * 7 + j * 5) % 4 < 2) k.fill(poly([[x + 20 + j * 36, 980 - i * 46], [x + 38 + j * 36, 978 - i * 46], [x + 38 + j * 36, 956 - i * 46], [x + 20 + j * 36, 958 - i * 46]]), alpha(S, 0.75));
    };
    k.city(1000, 330, "xwc", { fill: "#0a1c2c", on: 0.3 });
    lean(-30, 190, 640, "#16334c");
    lean(180, 130, 420, "#0f2438");
    lean(820, 220, 720, "#16334c");
    lean(680, 130, 500, "#0f2438");
    for (let i = 0; i < 3; i++) k.wind([[1100, 260 + i * 160], [700, 380 + i * 110], [460, 300 + i * 160], [-100, 480 + i * 120]], 26, 120, "xw" + i, i % 2 ? S : k.pal.hot, 22);
    k.wind([[1100, 90], [640, 420], [380, 520], [-100, 940]], 30, 90, "gust", k.pal.hot, 34);
    k.sparks(500, 560, 1000, 700, 40, "xw", { size: 6, rise: 0 });
  },
  overclock(k) {
    k.backdrop("#061019", "#0d2133");
    board(k, () => {
      k.ctx.fillStyle = "#0a1c2c";
      k.ctx.fillRect(-900, -900, 2600, 2600);
      traces(k, "oc", 90, "#24506f", 0.6);
    });
    k.glow(500, 520, 660, S, 1);
    thing(k, (l) => machine(l, chip(k, "#ffffff"), { at: [500, 520], scale: 1.2, yaw: 0.78, pitch: 0.66 }), { size: 6, glow: 60 });
    k.glow(500, 460, 380, "#ffffff", 0.9);
    k.burst(500, 460, 90, 620, 70, "oc", k.pal.hot, 11, [Math.PI, TAU]);
    k.sparks(500, 320, 620, 560, 90, "oc2", { size: 10 });
  },
  "signal-jam"(k) {
    world(k, "jam", { disc: null, city: 340, on: 0.15 });
    tower(k, 250, 900, 150, 620, W);
    k.glow(250, 290, 200, S, 1);
    const c = k.ctx;
    const r = rng("jam");
    for (let i = 0; i < 6; i++) {
      c.strokeStyle = alpha(i % 2 ? S : k.pal.hot, 1 - i * 0.08);
      c.lineWidth = 18 - i * 1.6;
      c.beginPath();
      c.arc(250, 290, 90 + i * 74, -0.5, i < 3 ? 0.75 : 0.75 - (i - 2) * 0.12);
      c.stroke();
    }
    // where they break
    for (let i = 0; i < 46; i++) {
      const a = r.in(-0.55, 0.85);
      const d = r.in(400, 830);
      const z = r.in(8, 46) * (1.2 - Math.abs(d - 520) / 520);
      k.at(250 + Math.cos(a) * d, 310 + Math.sin(a) * d, () => k.cel(poly([[-z, -z * 0.3], [z * 0.2, -z], [z, z * 0.4], [-z * 0.2, z * 0.8]]), { fill: i % 3 ? S : W, shade: "#2c6c99", by: z * 0.3, line: 3 }), { r: r.in(0, TAU) });
    }
    k.fill(poly([[560, -20], [640, 210], [590, 330], [680, 520], [610, 700], [690, 1020], [760, 1020], [680, 690], [740, 520], [650, 330], [710, 200], [650, -20]]), k.pal.ink);
    k.lightning(600, -10, 710, 1000, "jam", { w: 7, rough: 0.1 });
  },
  "mesh-network"(k) {
    world(k, "mesh", { disc: [500, 400, 190], city: 560, horizon: 1020 });
    const nodes = [[90, 560], [250, 420], [400, 610], [520, 360], [650, 560], [790, 400], [930, 600], [330, 250], [700, 220]];
    net(k, nodes, [[0, 1], [1, 2], [1, 3], [2, 3], [3, 4], [4, 5], [3, 5], [5, 6], [4, 6], [0, 2], [1, 7], [7, 3], [3, 8], [8, 5], [2, 4], [7, 8]]);
  },
  blackout(k) {
    k.backdrop("#04080f", "#16385a");
    k.stars(160, "dark", 700);
    k.signal(500, 380, 230, { seed: 5, rings: 3 });
    // the light goes out: an eclipse
    k.fill(k.ellipse(512, 372, 222), k.pal.ink);
    k.burst(500, 380, 236, 420, 60, "ecl", k.pal.hot, 6);
    k.city(1000, 420, "bl0", { fill: "#0d2133", on: 0 });
    k.ctx.save();
    k.ctx.beginPath();
    k.ctx.rect(0, 0, 330, 1000);
    k.ctx.clip();
    k.city(1000, 480, "bl1", { fill: "#050b13", on: 0.55, edge: alpha(S, 0.6) });
    k.ctx.restore();
    k.ctx.save();
    k.ctx.beginPath();
    k.ctx.rect(330, 0, 700, 1000);
    k.ctx.clip();
    k.city(1000, 480, "bl1", { fill: "#050b13", on: 0.025 });
    k.ctx.restore();
    k.glow(330, 800, 260, S, 0.5);
  },
  "zero-hour"(k) {
    world(k, "zero", { disc: null });
    k.glow(500, 480, 700, S, 1);
    k.burst(500, 480, 200, 820, 100, "zh", S, 14);
    const r = rng("zero");
    // a clock face, cut into shards and thrown outward
    const face = k.layer((l) => {
      l.cel(l.ellipse(500, 480, 330), { fill: W, shade: "#86aecb", by: 34, line: 8 });
      l.cel(l.ellipse(500, 480, 290), { fill: "#0c2236", shade: "#050d16", by: 20, line: 6 });
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU;
        const big = i % 5 === 0;
        l.line([[500 + Math.cos(a) * (big ? 220 : 252), 480 + Math.sin(a) * (big ? 220 : 252)], [500 + Math.cos(a) * 274, 480 + Math.sin(a) * 274]], big ? 15 : 5, big ? W : S, () => 1);
      }
      l.fill(poly([[486, 520], [514, 520], [508, 250], [500, 226], [492, 250]]), k.pal.hot);
      l.fill(poly([[480, 530], [520, 530], [510, 330], [500, 306], [490, 330]]), S);
      l.fill(l.ellipse(500, 480, 26), k.pal.hot);
    });
    const n = 15;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU];
      const split = r.in(120, 220);
      for (const [r0, r1] of [[0, split], [split, 480]]) {
        const push = r0 ? r.in(16, 96) : r.in(2, 16);
        const m = (a + b) / 2;
        const path = poly([[500 + Math.cos(a) * r0, 480 + Math.sin(a) * r0], [500 + Math.cos(a) * r1, 480 + Math.sin(a) * r1], [500 + Math.cos(b) * r1, 480 + Math.sin(b) * r1], [500 + Math.cos(b) * r0, 480 + Math.sin(b) * r0]]);
        const shard = k.layer((l) => l.clip(path, () => l.ctx.drawImage(face.cv, 0, 0, 1000, 1000)));
        k.ctx.save();
        k.ctx.translate(500 + Math.cos(m) * push, 480 + Math.sin(m) * push);
        k.ctx.rotate(r0 ? r.in(-0.1, 0.1) : 0);
        k.ctx.drawImage(shard.cv, -500, -480, 1000, 1000);
        k.ctx.restore();
      }
    }
    k.glow(500, 480, 260, k.pal.hot, 0.8);
    k.sparks(500, 480, 1000, 1000, 80, "zh2", { size: 10, rise: 0 });
  },
};
