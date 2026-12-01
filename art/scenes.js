// Places: Ace's skies (seamless all the way round), the track pictures, and each game's key art.
import { LIGHT, PROFILE, TAU, alpha, blob, mix, poly, ribbon, rng } from "./kit.js";
import { dragonHead, serpent } from "./beings.js";
import { CAST } from "./cast.js";
import { car } from "./cars.js";
import { cast, someone, thing } from "./others.js";
import { drone, vyn } from "./tcg.js";

export const PLACES = {
  "harbor-night": { light: { ink: "#02040a", deep: "#0d2136", mid: "#1d4a70", light: "#8fd3ff", hot: "#effaff" }, sky: ["#02040a", "#0a1a2c", "#2a6391"] },
  "mountain-sakura": { light: { ink: "#231a2e", deep: "#5f7fb0", mid: "#e79fbd", light: "#ffd3e2", hot: "#ffffff" }, sky: ["#4f97dc", "#a9d4f5", "#ffe6ee"] },
  "coast-day": { light: { ink: "#0a2140", deep: "#1e6fb8", mid: "#5bb2ee", light: "#c4e9ff", hot: "#ffffff" }, sky: ["#1668c4", "#62b3f2", "#dcf3ff"] },
  "skyline-dusk": { light: { ink: "#140f24", deep: "#3a2a55", mid: "#c25b45", light: "#ffb27a", hot: "#fff1dc" }, sky: ["#1b2148", "#a8506a", "#ffb877"] },
};

/** The far landscape. `h`: where the horizon is. `z`: how big things are. */
function backdrop(k, name, h, z = 1) {
  const p = PLACES[name];
  const c = k.ctx;
  const g = c.createLinearGradient(0, 0, 0, h);
  p.sky.forEach((s, i) => g.addColorStop([0, 0.55, 1][i], s));
  c.fillStyle = g;
  c.fillRect(-10, 0, k.W + 20, h + 1);
  c.fillStyle = k.pal.deep;
  c.fillRect(-10, h, k.W + 20, k.H);
  const W = k.W;
  /** Draw something three times, a width apart, so both ends meet. */
  const round = (draw) => {
    for (const d of [-W, 0, W]) {
      c.save();
      c.translate(d, 0);
      draw();
      c.restore();
    }
  };
  if (name === "harbor-night") {
    k.stars(Math.round(260 / z), "harbor", h * 0.95);
    round(() => k.signal(W * 0.7, h - 190 * z, 62 * z, { seed: 2 }));
    round(() => k.city(h, 150 * z, "h1", { fill: "#12314c", on: 0.16, min: 16 * z, max: 40 * z, x0: 0, x1: W }));
    round(() => k.city(h, 105 * z, "h2", { fill: "#081726", on: 0.32, min: 18 * z, max: 48 * z, x0: 0, x1: W, edge: alpha(k.pal.light, 0.4) }));
    // the harbour
    const w = c.createLinearGradient(0, h, 0, k.H);
    w.addColorStop(0, "#12314c");
    w.addColorStop(1, "#02060c");
    c.fillStyle = w;
    c.fillRect(-10, h, W + 20, k.H - h);
    const r = rng("glints");
    for (let i = 0; i < 260 / z; i++) {
      const t = Math.pow(r(), 2);
      const [x, y, l] = [r() * W, h + 3 + t * (k.H - h) * 0.4, r.in(4, 26) * z];
      round(() => k.line([[x - l, y], [x + l, y]], (1 + t * 4) * z, alpha(k.pal.light, 0.8 - t * 0.6)));
    }
  } else if (name === "mountain-sakura") {
    round(() => k.signal(W * 0.28, h - 250 * z, 46 * z, { seed: 5, rings: 2, color: "#fff3f7" }));
    const r = rng("sk");
    for (let i = 0; i < 7; i++) { const [x, y, w] = [(i + r()) * (W / 7), h - r.in(130, 330) * z, r.in(120, 260) * z]; round(() => k.cloud(x, y, w, "skc" + i, "#ffffff", "#dbe7f8")); }
    const peaks = Math.round(W / (230 * z));
    round(() => k.mountains(h, 210 * z, "sm1", "#7fa3d6", "#f3f8ff", peaks));
    round(() => k.mountains(h + 4, 110 * z, "sm2", "#5679a8", "#8fb0d6", peaks + 3));
    c.fillStyle = "#5f8f52";
    c.fillRect(-10, h, W + 20, k.H);
    // blossom, in three rows
    ["#d889ab", "#f0aac5", "#ffd0e0"].forEach((tone, row) => {
      const n = Math.round(W / ((26 + row * 8) * z));
      for (let i = 0; i < n; i++) {
        const x = (i + r.in(-0.3, 0.3)) * (W / n);
        const y = h - (26 - row * 9) * z;
        const q = r.in(16, 30) * z * (1 + row * 0.2);
        round(() => {
          k.fill(k.ellipse(x, y, q, q * 0.8), mix(tone, "#7a3f6a", 0.3));
          k.fill(k.ellipse(x - q * 0.14, y - q * 0.18, q * 0.86, q * 0.64), tone);
        });
      }
    });
    c.fillStyle = "#4f7a3a";
    c.fillRect(-10, h + 6 * z, W + 20, k.H);
  } else if (name === "coast-day") {
    round(() => k.signal(W * 0.62, h - 300 * z, 44 * z, { seed: 7, color: "#f2fbff" }));
    const r = rng("co");
    for (let i = 0; i < 6; i++) { const [x, y, w] = [(i + r()) * (W / 6), h - r.in(60, 110) * z, r.in(260, 420) * z]; round(() => { k.cloud(x, y, w, "cc" + i, "#ffffff", "#a5d4f5"); k.cloud(x + 30 * z, y - 46 * z, w * 0.6, "cd" + i, "#ffffff", "#c4e4fa"); }); }
    for (let i = 0; i < 8; i++) { const [x, y, w] = [r() * W, h - r.in(220, 420) * z, r.in(60, 150) * z]; round(() => k.cloud(x, y, w, "ce" + i, "#ffffff", "#bfe2fa")); }
    c.fillStyle = "#1e6fb8";
    c.fillRect(-10, h, W + 20, k.H);
    for (let i = 0; i < 300 / z; i++) { const t = Math.pow(r(), 2); const [x, y, l] = [r() * W, h + 2 + t * (k.H - h) * 0.5, r.in(4, 30) * z]; round(() => k.line([[x - l, y], [x + l, y]], (1 + t * 4) * z, alpha("#d9f3ff", 0.85 - t * 0.5))); }
    // white cliffs
    for (const [x, w, q, s] of [[0.12, 300, 74, "a"], [0.5, 210, 50, "b"], [0.86, 250, 88, "c"]]) round(() => {
      const t = rng("cliff" + s);
      const top = [];
      // steep to the sea on one side, falling away on the other
      for (let i = 0; i <= 14; i++) top.push([W * x + (Math.pow(i / 14, 1.2) - 0.5) * w * z, h - q * z * (i ? Math.pow(1 - i / 14, 0.55) : 0) * t.in(0.94, 1.05)]);
      k.fill(poly([...top, [W * x + w * z * 0.5, h + 2], [W * x - w * z * 0.5, h + 2]]), "#b9d3e8");
      for (let i = 1; i < 12; i++) {
        const [a, b] = [top[i], top[i + 1]];
        const d = (h - a[1]) * t.in(0.45, 1);
        k.fill(poly([a, b, [b[0] + t.in(-4, 10) * z, a[1] + d * 0.8], [a[0] + t.in(-2, 12) * z, a[1] + d]]), "#f6faff");
      }
      k.fill(poly([...top.slice(1), ...top.slice(1).map(([px, py], i) => [px + 3 * z, Math.min(h, py + (7 + (i % 3) * 4) * z)]).reverse()]), "#5a9a5c");
      k.line([[W * x - w * z * 0.54, h], [W * x + w * z * 0.5, h]], 5 * z, "#ffffff");
    });
  } else {
    round(() => k.signal(W * 0.4, h - 60 * z, 120 * z, { seed: 9 }));
    const r = rng("du");
    for (let i = 0; i < 12; i++) { const [x, y, w] = [(i + r()) * (W / 12), h - r.in(120, 400) * z, r.in(160, 420) * z]; round(() => k.line([[x - w, y + 6 * z], [x - w * 0.2, y - 8 * z], [x + w * 0.4, y + 4 * z], [x + w, y - 4 * z]], r.in(14, 34) * z, alpha(i % 2 ? "#ffcf9e" : "#7d4370", 0.85))); }
    round(() => k.city(h, 170 * z, "d1", { fill: "#7a3d5c", on: 0.1, min: 16 * z, max: 40 * z, x0: 0, x1: W }));
    round(() => k.city(h, 120 * z, "d2", { fill: "#2c1c3f", on: 0.28, min: 18 * z, max: 50 * z, x0: 0, x1: W, edge: alpha("#ffb27a", 0.6) }));
    c.fillStyle = "#1a1428";
    c.fillRect(-10, h, W + 20, k.H);
  }
}

// in the game the sky wraps all the way round, so what's far away is drawn small
export const panorama = (k, name) => backdrop(k, name, 500, 0.62);

/** A road running to the horizon, with kerbs and a lit wall. */
function road(k, h, vx, { wall = k.pal.light, tar = "#10141b", wide = 1, curve = 0 } = {}) {
  const H = k.H;
  const at = (t, side) => {
    const q = t * t;
    return [vx + curve * (1 - t) * (1 - t) * 260 - curve * 260 * (1 - t) + side * q * 1150 * wide, h + q * (H - h) * 1.04];
  };
  const strip = (a, b, color) => {
    const [l, r] = [[], []];
    for (let i = 0; i <= 24; i++) { l.push(at(i / 24, a)); r.unshift(at(i / 24, b)); }
    k.fill(poly([...l, ...r]), color);
  };
  strip(-1.5, 1.5, mix(tar, k.pal.mid, 0.4));
  strip(-1, 1, tar);
  for (let i = 0; i < 26; i++) {
    const [a, b] = [0.12 + (i / 26) * 0.92, 0.12 + ((i + 1) / 26) * 0.92];
    for (const s of [-1, 1]) k.fill(poly([at(a, s), at(b, s), at(b, s * 1.1), at(a, s * 1.1)]), i % 2 ? "#ffffff" : mix(tar, k.pal.light, 0.12));
    if (i % 3 === 0) k.fill(poly([at(a, -0.015), at(b, -0.015), at(b, 0.015), at(a, 0.015)]), alpha("#ffffff", 0.8));
  }
  // walls, with a line of light
  for (const s of [-1, 1]) {
    const up = (t, y) => { const [x, yy] = at(t, s * 1.5); return [x, yy - t * t * y]; };
    const band = (y0, y1, color) => k.fill(poly([...Array.from({ length: 17 }, (_, i) => up(0.08 + (i / 16) * 0.95, y0)), ...Array.from({ length: 17 }, (_, i) => up(0.08 + ((16 - i) / 16) * 0.95, y1))]), color);
    band(0, 190, mix(tar, k.pal.deep, 0.6));
    band(130, 158, wall);
    band(138, 148, "#ffffff");
  }
  // speed
  const r = rng("speed" + h + vx);
  for (let i = 0; i < 46; i++) {
    const t = r.in(0.1, 0.8);
    const s = r.in(-1.9, 1.9);
    k.fill(ribbon([at(t, s), at(t + r.in(0.06, 0.24), s)], (2 + t * 14) * r.in(0.4, 1), PROFILE.ink), alpha(r() < 0.4 ? "#ffffff" : wall, r.in(0.15, 0.6)));
  }
}

/** Put a car on the ground, lit from behind. `x`, `y` is where its wheels are. */
function park(k, body, paint, { x, y, size, flip = false, look, speed = true, ...view }) {
  const img = car(body, paint, { look, ...view });
  const s = size / 1600;
  k.ctx.save();
  k.ctx.filter = `blur(${10 * k.scale}px)`;
  k.fill(k.ellipse(x, y - size * 0.012, size * 0.4, size * 0.062), alpha("#000000", 0.8));
  k.ctx.restore();
  const l = k.layer((q) => q.at(x, y - size * 0.15, () => q.ctx.drawImage(img, -800 * s, -450 * s, 1600 * s, 900 * s), { flip }));
  if (speed) {
    for (let i = 1; i < 9; i++) k.put(l, { dx: (flip ? 1 : -1) * i * size * 0.011, a: 0.1, blur: 2 });
  }
  k.subject(l, { from: flip ? [-1, -0.8] : [1, -0.8], size: 4, contour: 3, power: 0.8 });
  return l;
}

const TRACKS = {
  "harbor-night": ["wedge", "#c8102e", "hyper", "#e8f2fb"],
  "mountain-sakura": ["coupe", "#f7fafc", "gt", "#2f6fd0"],
  "coast-day": ["roadster", "#e23b4e", "electric", "#f4fbff"],
  "skyline-dusk": ["muscle", "#141820", "proto", "#f7efe6"],
};

/** The picture on the track picker. */
export function trackCard(k, name) {
  const [body, paint, rival, rivalPaint] = TRACKS[name];
  const dark = name === "harbor-night" || name === "skyline-dusk";
  backdrop(k, name, 400, 1.7);
  const look = { ink: k.pal.ink, sky: mix(PLACES[name].sky[2], "#ffffff", 0.4), rim: k.pal.light };
  road(k, 396, 900, { wall: dark ? k.pal.light : "#ffffff", tar: dark ? "#0d1119" : "#3a4250", wide: 1.05 });
  park(k, rival, rivalPaint, { x: 1160, y: 560, size: 400, turn: 1.0, high: 0.1, look, steer: 0.12 });
  park(k, body, paint, { x: 660, y: 830, size: 1020, turn: 0.82, high: 0.13, look, steer: 0.16 });
  if (name === "mountain-sakura") {
    const r = rng("petals");
    for (let i = 0; i < 90; i++) k.at(r.in(0, 1600), r.in(0, 900), () => k.fill(blob([[0, 0], [10, -9], [26, -3], [22, 2], [26, 7], [10, 9]]), r() < 0.5 ? "#ffd0e0" : "#f5a8c4"), { r: r.in(0, TAU), s: r.in(0.4, 1.5) });
  }
  k.sparks(300, 800, 420, 120, 40, name, { size: 8, rise: -0.6 });
  return k.finish({ seed: name, vignette: dark ? 0.55 : 0.35, bloom: dark ? 0.35 : 0.14 });
}

/** A person from the cast, with their own light. */
function star(k, id, o) {
  const p = { ...CAST[id] };
  if (o.flip != null) p.flip = o.flip;
  cast(k, p, { rim: LIGHT[p.light].light, ...o });
}

/** Where the card games are played. Dark and quiet, so the cards stand out. */
export const TABLE = {
  kizuna(k) {
    k.pal = LIGHT.neutral;
    k.backdrop("#07080b", "#10141f");
    const houses = ["ember", "tide", "terra", "gale"];
    const at = [[120, 60], [1800, 60], [120, 1020], [1800, 1020]];
    houses.forEach((h, i) => {
      k.glow(...at[i], 900, LIGHT[h].light, 0.22);
      k.burst(...at[i], 120, 760, 26, "kt" + h, alpha(LIGHT[h].light, 0.28).slice(0, 7), 7);
    });
    k.fill(k.ellipse(960, 540, 900, 430), alpha("#0b0e16", 0.88));
    k.glow(960, 540, 620, "#8fd3ff", 0.16);
    k.ctx.globalAlpha = 0.2;
    k.seal(960, 540, 820, "table", "#cfe6ff", 0.5);
    k.seal(960, 540, 340, "table2", "#8fd3ff", 0.5);
    k.ctx.globalAlpha = 1;
    houses.forEach((h, i) => {
      k.ctx.strokeStyle = alpha(LIGHT[h].light, 0.75);
      k.ctx.lineWidth = 7;
      k.ctx.beginPath();
      k.ctx.ellipse(960, 540, 872, 430, 0, [Math.PI * 1.06, Math.PI * 1.56, Math.PI * 0.56, Math.PI * 0.06][i], [Math.PI * 1.44, Math.PI * 1.94, Math.PI * 0.94, Math.PI * 0.44][i]);
      k.ctx.stroke();
      k.sparks(...at[i], 700, 400, 16, "kts" + h, { color: LIGHT[h].light, size: 6, rise: 0 });
    });
  },
  tcg(k) {
    k.pal = LIGHT.signal;
    k.backdrop("#050a12", "#0a1a2b");
    k.glow(960, 440, 900, k.pal.light, 0.2);
    const r = rng("grid");
    // the city from above, with its lines of light
    for (let x = 0; x < 1920; x += 96) for (let y = 0; y < 1080; y += 96) if (r() < 0.8) {
      const [w, h] = [r.in(40, 84), r.in(40, 84)];
      k.fill(poly([[x + 6, y + 6], [x + 6 + w, y + 6], [x + 6 + w, y + 6 + h], [x + 6, y + 6 + h]]), r() < 0.5 ? "#0b1828" : "#0e2033");
    }
    for (let i = 0; i < 46; i++) {
      let [x, y] = [Math.floor(r() * 21) * 96, Math.floor(r() * 12) * 96];
      const pts = [[x, y]];
      for (let j = 0; j < 4; j++) {
        if (j % 2) x += (r() < 0.5 ? -1 : 1) * 96 * Math.ceil(r() * 3);
        else y += (r() < 0.5 ? -1 : 1) * 96 * Math.ceil(r() * 2);
        pts.push([x, y]);
      }
      k.ctx.strokeStyle = alpha(i % 5 ? "#1f5478" : k.pal.light, i % 5 ? 0.8 : 0.55);
      k.ctx.lineWidth = i % 5 ? 3 : 4;
      k.ctx.beginPath();
      pts.forEach((p) => k.ctx.lineTo(...p));
      k.ctx.stroke();
      if (i % 5 === 0) {
        k.glow(x, y, 70, k.pal.light, 0.7);
        k.fill(k.ellipse(x, y, 7), k.pal.hot);
      }
    }
  },
};

// Key art is wide, and the games put their title at the lower left, so the subject is on the right.
export const HERO = {
  ace(k) {
    k.pal = PLACES["harbor-night"].light;
    backdrop(k, "harbor-night", 600, 2.3);
    k.signal(1300, 400, 300, { seed: 4, rings: 3 });
    const r = rng("streak");
    for (let i = 0; i < 26; i++) k.fill(ribbon([[2000, 120 + i * 26], [1300, 330 + i * 15], [-100, 560 + i * 4]], r.in(3, 22), PROFILE.ink), alpha(["#ff6a4d", "#8fd3ff", "#ffffff"][i % 3], r.in(0.3, 0.9)));
    road(k, 640, 1240, { wide: 0.95 });
    star(k, "ryuji", { at: [1570, 330], s: 0.9, flip: true });
    star(k, "akane", { at: [1090, 350], s: 0.92, flip: false });
    const look = { ink: "#02040a", sky: "#cfeaff", rim: "#8fd3ff" };
    park(k, "muscle", "#1a1f2b", { x: 1560, y: 880, size: 700, turn: 0.7, high: 0.12, flip: true, look: { ...look, rim: "#ff6a4d" }, speed: false });
    park(k, "wedge", "#d0142f", { x: 1010, y: 1030, size: 940, turn: 0.74, high: 0.12, look, speed: false });
    k.sparks(1200, 700, 1300, 600, 80, "aces", { color: "#ff8a5c", size: 8 });
  },
  kizuna(k) {
    k.pal = LIGHT.neutral;
    k.backdrop("#07080b", "#1a2030");
    k.stars(200, "kzh", 900);
    const houses = ["ember", "tide", "gale", "terra"];
    houses.forEach((h, i) => {
      const L = LIGHT[h];
      k.burst(1200, 760, 280, 1500, 34, "kz" + h, L.light, 24, [-3.05 + i * 0.74, -3.05 + (i + 1) * 0.74]);
      const a = -2.7 + i * 0.75;
      k.glow(1200 + Math.cos(a) * 700, 760 + Math.sin(a) * 560, 620, L.light, 0.75);
    });
    k.signal(1200, 450, 330, { seed: 6, rings: 3 });
    // two dragons, one bond
    const ember = { fill: "#c4303a", shade: "#5d1020", lit: "#ffb08a", belly: "#f2a37c", spine: "#ffe0c8", eye: "#ffd76e", ink: "#16060a" };
    const tide = { fill: "#2a6cb8", shade: "#0f2c5c", lit: "#a9dcff", belly: "#cdeaff", spine: "#e6f6ff", eye: "#7ff0ff", ink: "#040914" };
    thing(k, (l) => { serpent(l, [[2000, 900], [1960, 560], [1820, 330], [1660, 160], [1480, 120]], 150, tide, { seed: "kd1" }); l.at(1420, 180, () => dragonHead(l, tide), { s: 0.84, r: -0.1 }); }, { rim: "#7cc8ff", glow: 30 });
    thing(k, (l) => { serpent(l, [[380, 1080], [470, 700], [560, 430], [720, 190], [900, 110]], 150, ember, { seed: "kd2" }); l.at(960, 170, () => dragonHead(l, ember), { s: 0.84, r: 0.1, flip: true }); }, { rim: "#ff6a4d", from: [-1, -0.5], glow: 30 });
    star(k, "sora", { at: [1730, 560], s: 0.8, flip: true });
    star(k, "rin", { at: [700, 580], s: 0.8, flip: false });
    star(k, "mizuki", { at: [1390, 640], s: 0.94, flip: true });
    star(k, "akane", { at: [1040, 650], s: 0.96 });
    k.fire(640, 1100, 460, 240, 6, "kzf", [LIGHT.ember.deep, LIGHT.ember.mid, LIGHT.ember.light]);
    houses.forEach((h, i) => k.sparks(700 + i * 330, 600, 500, 900, 30, "ks" + h, { color: LIGHT[h].light, size: 9 }));
  },
  tcg(k) {
    k.pal = LIGHT.signal;
    k.backdrop("#04080f", "#123a5c");
    k.stars(200, "th", 900);
    k.signal(1180, 400, 350, { seed: 8, rings: 3 });
    k.burst(1180, 420, 380, 1500, 90, "th", k.pal.light, 13);
    k.city(1080, 420, "thc1", { fill: "#12314c", on: 0.14, min: 30, max: 70 });
    k.city(1080, 260, "thc2", { fill: "#050b13", on: 0.34, edge: alpha(k.pal.light, 0.5) });
    k.sparks(1180, 600, 1500, 800, 90, "ths", { size: 8 });
    drone(k, { at: [1680, 250], scale: 0.86, yaw: 0.7, pitch: 0.36, roll: 0.14 }, { reach: 230, rotor: 120 });
    drone(k, { at: [640, 260], scale: 0.7, yaw: -0.6, pitch: 0.36, roll: -0.12 }, { reach: 230, rotor: 120, color: "#1d2b39", dark: "#0c141c", guard: true });
    cast(k, someone({ hair: ["#10161f", "slick"], wear: ["suit", "#1c2c3d", "#eef6fc", "#8fd3ff"], male: true, face: "sharp", skin: "warm", iris: "#3aa0e6", mouth: "smirk", brow: -0.3 }), { at: [1640, 590], s: 0.88 });
    cast(k, someone({ hair: ["#eef6fc", "ryuji", "mizuki"], wear: ["jacket", "#15222f", "#eef6fc", "#8fd3ff"], skin: "fair", iris: "#1f8fe0", mouth: "smile", brow: -0.4, flip: true, eye: { tilt: 0.5 } }), { at: [740, 590], s: 0.88 });
    thing(k, (l) => l.at(1185, 600, () => vyn(l), { s: 0.94 }), { size: 14, glow: 50 });
    // the Grid: five nodes
    const nodes = [1, 2, 3, 2, 1].map((v, i) => [460 + i * 360, 940 - [0, 22, 34, 22, 0][i], v]);
    for (let i = 0; i < 4; i++) k.line([nodes[i], nodes[i + 1]].map(([x, y]) => [x, y]), 8, k.pal.hot, () => 1);
    for (const [x, y, v] of nodes) {
      k.glow(x, y, 190, k.pal.light, 1);
      for (let j = v; j > 0; j--) { k.ctx.strokeStyle = alpha(k.pal.hot, 0.9); k.ctx.lineWidth = 5; k.ctx.stroke(k.ellipse(x, y, 34 + j * 28, 10 + j * 9)); }
      k.fill(k.ellipse(x, y, 36, 12), k.pal.hot);
      if (v < 3) k.fill(poly([[x - 26, y], [x + 26, y], [x + 8, y - 170], [x - 8, y - 170]]), alpha(k.pal.light, 0.25));
    }
  },
};
