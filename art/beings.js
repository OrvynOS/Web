// Creatures, armour, weapons and machines, built from the kit.
import { PROFILE, TAU, alpha, blob, clamp, curve, lerp, mix, poly, ribbon, rng } from "./kit.js";
import { panel } from "./people.js";

// ---------- Creatures ----------

/**
 * A long scaled body along a curve, tail first: belly plates on one side, spines on the other.
 * Draws no head. Returns the place and angle of the neck's end.
 */
export function serpent(k, pts, w, c, { spines = true, from = 0.12, fin, seed = "s" } = {}) {
  const r = rng(seed);
  const line = curve(pts, 30);
  const n = line.length - 1;
  const width = (t) => w * Math.min(1, 0.06 + t * 1.5) * (t > 0.85 ? lerp(1, 0.78, (t - 0.85) / 0.15) : 1);
  const frame = (i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(n, i + 1)]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  };
  // drawn in pieces, so nearer coils cover further ones
  const piece = 10;
  for (let s = 0; s < n; s += piece) {
    const e = Math.min(n, s + piece + 2);
    if (spines)
      for (let i = s; i < Math.min(n, s + piece); i += 5) {
        const t = i / n;
        if (t < from) continue;
        const [dx, dy] = frame(i);
        const h = width(t) / 2;
        const [bx, by] = [line[i][0] + dy * h * 0.8, line[i][1] - dx * h * 0.8];
        const len = h * r.in(0.8, 1.25);
        k.cel(ribbon([[bx, by], [bx + dy * len * 0.6 - dx * len * 0.25, by - dx * len * 0.6 - dy * len * 0.25], [bx + dy * len - dx * len * 0.9, by - dx * len - dy * len * 0.9]], h * 0.75, PROFILE.taper), { fill: c.spine, shade: c.shade, by: 4, line: 2.6 });
      }
    const [l, rr, mid] = [[], [], []];
    for (let i = s; i <= e; i++) {
      const [dx, dy] = frame(i);
      const h = width(i / n) / 2;
      l.push([line[i][0] + dy * h, line[i][1] - dx * h]);
      rr.push([line[i][0] - dy * h, line[i][1] + dx * h]);
      mid.push([line[i][0] - dy * h * 0.28, line[i][1] + dx * h * 0.28]);
    }
    const seg = poly([...l, ...[...rr].reverse()]);
    k.fill(seg, c.fill);
    k.clip(seg, () => {
      k.fill(poly([...mid, ...[...rr].reverse()]), c.belly);
      k.fill(poly([...rr.map((p, i) => [lerp(p[0], mid[i][0], 0.35), lerp(p[1], mid[i][1], 0.35)]), ...[...rr].reverse()]), alpha(c.shade, 0.7));
      for (let i = s; i <= e; i += 3) {
        const [dx, dy] = frame(i);
        const h = width(i / n) / 2;
        const p = line[i];
        k.line([[p[0] - dy * h * 0.28, p[1] + dx * h * 0.28], [p[0] - dy * h * 0.7 + dx * 5, p[1] + dx * h * 0.7 + dy * 5], [p[0] - dy * h, p[1] + dx * h]], 3, alpha(c.ink ?? k.pal.ink, 0.7));
        for (let row = 0; row < 3; row++) {
          const o = h * (-0.02 + row * 0.32) + (Math.round(i / 3) % 2) * h * 0.14;
          const q = [p[0] + dy * o, p[1] - dx * o];
          const z = h * 0.2;
          k.line([[q[0] + dy * z - dx * z, q[1] - dx * z - dy * z], [q[0] + dx * z * 0.6, q[1] + dy * z * 0.6], [q[0] - dy * z - dx * z, q[1] + dx * z - dy * z]], 3, row === 2 ? c.lit : c.shade);
        }
      }
    });
    k.ctx.strokeStyle = c.ink ?? k.pal.ink;
    k.ctx.lineWidth = 4;
    for (const side of [l, rr]) {
      k.ctx.beginPath();
      side.slice(0, piece + 2).forEach(([x, y], i) => (i ? k.ctx.lineTo(x, y) : k.ctx.moveTo(x, y)));
      k.ctx.stroke();
    }
  }
  if (fin) for (let i = 0; i < 6; i++) k.cel(ribbon([line[0], [line[0][0] + Math.cos(fin + (i - 2.5) * 0.3) * w * 0.5, line[0][1] + Math.sin(fin + (i - 2.5) * 0.3) * w * 0.5], [line[0][0] + Math.cos(fin + (i - 2.5) * 0.36) * w * 1.2, line[0][1] + Math.sin(fin + (i - 2.5) * 0.36) * w * 1.2]], w * 0.3, PROFILE.lock), { fill: c.spine, shade: c.shade, by: 4 });
  const [dx, dy] = frame(n);
  return { x: line[n][0], y: line[n][1], a: Math.atan2(dy, dx) };
}

/** A dragon's head, jaw open, facing -x. About 360 across. */
export function dragonHead(k, c, { horns = true, whiskers = true } = {}) {
  const o = { fill: c.fill, shade: c.shade, lit: c.lit, by: 16, edge: 5, line: 4, ink: c.ink };
  const spike = (pts, w, f = c.spine) => k.cel(ribbon(pts, w, PROFILE.taper), { fill: f, shade: c.shade, by: 5, line: 3, ink: c.ink });
  // mane
  for (let i = 0; i < 9; i++) {
    const a = lerp(-1.25, 1.35, i / 8);
    spike([[90 + Math.cos(a) * 20, Math.sin(a) * 60], [170 + Math.cos(a) * 70, Math.sin(a) * 120 - 10], [250 + Math.cos(a * 1.2) * 110, Math.sin(a) * 210 + (i % 2) * 34]], 58);
  }
  // lower jaw, then the mouth
  k.cel(panel([[110, 60], [20, 96], [-90, 150], [-158, 148]], [[-166, 128], [-100, 104], [0, 52], [100, 10]]), o);
  k.fill(panel([[90, 20], [-40, 26], [-168, 22]], [[-150, 128], [-60, 92], [60, 50]]), "#3a0710");
  k.fill(panel([[40, 44], [-40, 58], [-116, 96]], [[-104, 112], [-30, 88], [50, 60]]), "#d4515b");
  for (let i = 0; i < 6; i++) {
    const x = -150 + i * 34;
    const y = 124 - i * 13;
    k.fill(poly([[x, y + 6], [x + 9, y - 28 + i * 2], [x + 20, y]]), "#ffffff");
  }
  // the skull
  k.cel(poly(curve([[140, 70], [60, 40], [-60, 34], [-150, 34], [-196, 18], [-204, -18], [-172, -44], [-120, -46], [-70, -78], [-10, -118], [70, -120], [140, -60], [150, 10], [140, 70]], 12)), o);
  for (let i = 0; i < 7; i++) {
    const x = -188 + i * 34;
    const s = i === 1 ? 1.7 : 1;
    k.fill(poly([[x, 26], [x + 10 * s, 26 + 26 * s], [x + 20 * s, 28]]), "#ffffff");
  }
  k.line([[-200, 10], [-140, 24], [-40, 24], [60, 34], [112, 62]], 8, c.ink ?? k.pal.ink);
  k.line([[-186, -20], [-172, -30], [-160, -18]], 10, c.ink ?? k.pal.ink);
  k.cel(panel([[-130, -44], [-70, -92], [10, -132], [84, -134]], [[60, -100], [-20, -88], [-84, -52]]), { fill: c.spine, shade: c.shade, by: 8, line: 3, ink: c.ink });
  // the eye burns
  k.fill(poly([[-74, -46], [-30, -78], [16, -74], [-14, -44]]), c.ink ?? k.pal.ink);
  k.fill(poly([[-58, -50], [-28, -70], [6, -68], [-16, -50]]), c.eye);
  k.fill(poly([[-30, -70], [-22, -60], [-30, -50], [-36, -60]]), c.ink ?? k.pal.ink);
  k.glow(-26, -60, 70, c.eye, 0.7);
  for (const [x, y] of [[40, -20], [76, 10], [90, -50]]) k.line([[x - 18, y - 12], [x + 4, y], [x - 12, y + 18]], 6, c.shade);
  if (horns) for (const [x, y, l] of [[90, -100, 1], [50, -116, 0.8]]) spike([[x, y], [x + 80 * l, y - 80 * l], [x + 190 * l, y - 96 * l], [x + 270 * l, y - 160 * l]], 46 * l, mix(c.spine, "#ffffff", 0.55));
  if (whiskers) {
    k.fill(ribbon([[-180, 0], [-250, 80], [-190, 190], [-290, 290]], 14, PROFILE.taper), c.lit);
    k.fill(ribbon([[-150, 4], [-170, 120], [-90, 220], [-140, 330]], 12, PROFILE.taper), c.lit);
  }
}

/** A seated fox, facing left, with burning tails. Feet at y = 300. */
export function fox(k, c, { tails = 1, flame = c.lit, seed = "fox" } = {}) {
  const o = { fill: c.fill, shade: c.shade, by: 14, line: 4, ink: c.ink };
  for (let i = 0; i < tails; i++) {
    const a = tails === 1 ? 0.35 : lerp(-0.75, 0.75, i / (tails - 1));
    const q = (x, y) => [100 + x * Math.cos(a) - y * Math.sin(a), 240 + x * Math.sin(a) + y * Math.cos(a)];
    k.cel(ribbon([q(0, 0), q(90, -110), q(40, -270), q(110, -420)], 120, PROFILE.body), o);
    for (let j = 0; j < 4; j++) k.fill(ribbon([q(52 + j * 8, -290), q(40 + j * 22, -370), q(88 + j * 12, -450 - (j % 2) * 40)], 44 - j * 4, PROFILE.lock), j % 2 ? "#ffffff" : flame);
    k.glow(...q(90, -420), 130, flame, 0.6);
  }
  k.cel(blob([[-70, 20], [10, -30], [80, 30], [130, 140], [150, 250], [120, 300], [-40, 300], [-84, 180]]), o);
  k.cel(blob([[90, 170], [150, 210], [160, 280], [110, 304], [20, 304], [30, 230]]), o);
  for (const x of [-64, -18]) k.cel(blob([[x - 18, 110], [x + 22, 110], [x + 18, 240], [x + 22, 300], [x - 34, 304], [x - 30, 284], [x - 16, 270]]), o);
  k.fill(blob([[-80, 40], [-30, 30], [0, 70], [-20, 140], [-44, 170], [-76, 120]]), mix(c.fill, "#ffffff", 0.8));
  k.at(-50, -60, () => {
    for (const [pts, inner] of [[[[-70, -60], [-104, -210], [4, -90]], [[-62, -78], [-90, -172], [-20, -92]]], [[[16, -96], [84, -214], [92, -50]], [[34, -90], [76, -176], [78, -64]]]]) {
      k.cel(poly(pts), o);
      k.fill(poly(inner), c.ear ?? flame);
    }
    k.cel(poly(curve([[-176, 62], [-120, 8], [-96, -56], [-10, -100], [78, -70], [116, 10], [140, 60], [90, 70], [60, 104], [10, 100], [-60, 96], [-130, 90], [-176, 62]], 10)), o);
    k.fill(poly(curve([[-176, 64], [-120, 44], [-60, 50], [-10, 64], [60, 60], [110, 66], [60, 100], [10, 98], [-60, 94], [-130, 88], [-176, 64]], 10)), mix(c.fill, "#ffffff", 0.82));
    k.fill(k.ellipse(-168, 56, 17, 13), c.ink ?? k.pal.ink);
    for (const [x, y, w] of [[-84, 6, 30], [20, 2, 42]]) {
      k.fill(panel([[x - w, y + 10], [x, y - 22], [x + w, y - 20]], [[x + w * 0.6, y + 12], [x, y + 18]]), c.ink ?? k.pal.ink);
      k.fill(panel([[x - w * 0.6, y + 6], [x, y - 12], [x + w * 0.6, y - 12]], [[x + w * 0.4, y + 8], [x, y + 12]]), c.eye);
      k.fill(k.ellipse(x, y, 5, 10), c.ink ?? k.pal.ink);
      k.fill(k.ellipse(x - 8, y - 4, 4), "#ffffff");
    }
    k.line([[-156, 76], [-120, 84], [-90, 72]], 4, c.ink ?? k.pal.ink);
    k.line([[50, 80], [110, 90], [160, 78]], 3, alpha(c.ink ?? k.pal.ink, 0.7), PROFILE.taper);
  });
  k.sparks(60, 0, 520, 620, 34, seed, { color: flame, size: 8 });
}

/** A wing spread from its shoulder at (0,0), pointing +x and up. */
export function wing(k, span, c, { rows = 3, n = 11 } = {}) {
  for (let row = 0; row < rows; row++) {
    const len = [1, 0.66, 0.4][row];
    for (let i = n; i >= 0; i--) {
      const t = i / n;
      const [bx, by] = [t * span * 0.62, -Math.sin(t * Math.PI * 0.62) * span * 0.34];
      const a = lerp(1.45, -0.5, Math.pow(t, 0.85));
      const l = span * len * lerp(0.36, 0.72, t);
      k.cel(ribbon([[bx, by], [bx + Math.cos(a - 0.2) * l * 0.5, by + Math.sin(a - 0.2) * l * 0.5], [bx + Math.cos(a) * l, by + Math.sin(a) * l]], (span / n) * 1.05 * (1 - row * 0.1), PROFILE.lock), { fill: [c.fill, c.mid ?? c.fill, c.lit][row], shade: c.shade, by: 7, line: 3, ink: c.ink });
    }
  }
  k.cel(ribbon([[-10, 10], [span * 0.3, -span * 0.3], [span * 0.66, -span * 0.28]], span * 0.12, PROFILE.body), { fill: c.lit, shade: c.shade, by: 8, line: 3.4, ink: c.ink });
}

/** Rocks: a hard-edged boulder. */
export function rock(k, x, y, r, seed, c, squash = 1) {
  const rnd = rng(seed);
  const pts = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd.in(-0.2, 0.2);
    pts.push([x + Math.cos(a) * r * rnd.in(0.82, 1.08), y + Math.sin(a) * r * squash * rnd.in(0.82, 1.08)]);
  }
  k.cel(poly(pts), { fill: c.fill, shade: c.shade, lit: c.lit, by: r * 0.34, edge: r * 0.07, line: 4, ink: c.ink });
  k.line([[x - r * 0.2, y - r * 0.4 * squash], [x + r * 0.05, y], [x - r * 0.06, y + r * 0.34 * squash]], 5, alpha(c.ink ?? k.pal.ink, 0.65));
}

// ---------- Armour and arms ----------

/** An armoured bust with a closed helm, facing left. Uses the same space as people.js. */
export function knight(k, c, { crest, horns = 0, slit = k.pal.hot, plain = false } = {}) {
  const o = { fill: c.fill, shade: c.shade, lit: c.lit, by: 26, edge: 6, line: 4.5 };
  const trim = { fill: c.trim, shade: c.trimShade ?? mix(c.trim, k.pal.ink, 0.5), by: 8, line: 3.4 };
  k.cel(blob([[10, 180], [210, 270], [340, 340], [380, 900], [-380, 900], [-330, 340], [-190, 270]]), { ...o, fill: c.shade, shade: mix(c.shade, k.pal.ink, 0.5), lit: undefined });
  // breastplate
  k.cel(poly(curve([[-180, 310], [8, 356], [196, 310], [236, 520], [190, 900], [-190, 900], [-228, 520], [-180, 310]], 12)), o);
  k.line([[8, 360], [-6, 560], [6, 900]], 8, c.shade);
  k.cel(panel([[-176, 330], [8, 384], [192, 330]], [[198, 366], [8, 424], [-188, 366]]), trim);
  // layered shoulders
  for (const s of [-1, 1])
    for (let i = 2; i >= 0; i--) {
      const m = (pts) => pts.map(([x, y]) => [8 + s * x, y]);
      k.cel(blob(m([[150 + i * 12, 276 + i * 50], [262 + i * 14, 250 + i * 58], [372 + i * 10, 330 + i * 66], [386 + i * 8, 420 + i * 70], [250 + i * 8, 400 + i * 60], [160 + i * 10, 360 + i * 52]])), o);
      k.line(m([[240, 388 + i * 60], [320, 420 + i * 66], [384 + i * 8, 410 + i * 70]]), 10, c.trim);
    }
  if (!plain) k.cel(poly(curve([[-110, 200], [-130, 290], [8, 340], [142, 290], [130, 190]], 10)), o);
  if (crest) for (let i = 0; i < 9; i++) k.cel(ribbon([[20 + i * 8, -232], [90 + i * 22, -340 + i * 12], [210 + i * 24, -330 + i * 40], [300 + i * 12, -220 + i * 60]], 56, PROFILE.lock), { fill: crest, shade: mix(crest, k.pal.ink, 0.55), by: 8, line: 3 });
  for (let i = 0; i < horns; i++) for (const s of [-1, 1]) k.cel(ribbon([[10 + s * 110, -150], [10 + s * 220, -190], [10 + s * 250, -320], [10 + s * 190, -420]], 52, PROFILE.taper), trim);
  // helm
  k.cel(poly(curve([[-120, 200], [-150, 60], [-150, -80], [-110, -210], [10, -270], [130, -230], [176, -100], [176, 80], [140, 210], [20, 250], [-120, 200]], 12)), o);
  k.cel(poly([[-154, -44], [-60, -64], [152, -34], [156, 30], [-50, 2], [-156, 14]]), { fill: c.shade, shade: k.pal.ink, by: 8, line: 4 });
  k.fill(poly([[-142, -22], [-60, -38], [132, -10], [134, 6], [-56, -14], [-142, -6]]), slit);
  k.glow(-40, -18, 150, slit, 0.8);
  k.glow(90, -8, 90, slit, 0.5);
  k.cel(panel([[-62, -262], [-78, -60], [-66, 240]], [[-34, 244], [-40, -60], [-12, -272]]), trim);
  for (let i = 0; i < 4; i++) for (const x of [-110, 30]) k.line([[x, 70 + i * 28], [x + 46, 76 + i * 28]], 9, k.pal.ink);
}

/** A hood around a face left in shadow, with two lit eyes. */
export function hooded(k, c, { eyes = k.pal.hot } = {}) {
  const o = { fill: c.fill, shade: c.shade, lit: c.lit, by: 34, edge: 6, line: 4.5 };
  k.cel(blob([[10, 150], [190, 230], [340, 360], [410, 620], [430, 900], [-420, 900], [-390, 620], [-320, 360], [-170, 230]]), o);
  for (const s of [-1, 1]) {
    k.line([[10 + s * 120, 330], [10 + s * 170, 560], [10 + s * 150, 880]], 14, c.shade);
    k.line([[10 + s * 240, 380], [10 + s * 300, 600], [10 + s * 290, 880]], 14, c.shade);
  }
  k.cel(poly(curve([[-130, 250], [-190, 110], [-196, -90], [-130, -250], [20, -340], [160, -280], [226, -110], [224, 90], [170, 260], [20, 330], [-130, 250]], 12)), o);
  k.fill(poly(curve([[-110, 190], [-150, 60], [-146, -90], [-90, -196], [0, -226], [80, -190], [116, -80], [110, 70], [60, 200], [-30, 236], [-110, 190]], 12)), k.pal.ink);
  k.fill(poly(curve([[-112, 150], [-130, 60], [-70, 34], [0, 48], [66, 40], [84, 90], [40, 190], [-30, 226], [-112, 150]], 12)), c.mask ?? c.shade);
  k.line([[-120, 92], [-40, 110], [70, 96]], 5, k.pal.ink);
  for (const [x, w, s] of [[36, 46, 1], [-80, 34, -1]]) {
    k.fill(panel([[x - w * s, 18], [x, -2], [x + w * s, -20]], [[x + w * 0.5 * s, 14], [x, 22]]), eyes);
    k.glow(x, 4, 90, eyes, 0.8);
  }
}

/** A blade up from (0,0), `len` tall. */
export function sword(k, len, w, { steel = "#f2f7ff", dark = "#8fa3c0", grip = "#1b1b24", guard = k.pal.light, bend = 0 } = {}) {
  const spine = [[0, 0], [bend * 0.5, -len * 0.5], [bend * 1.6, -len]];
  const path = ribbon(spine, w, (t) => (t < 0.86 ? 1 : Math.pow((1 - t) / 0.14, 0.7)));
  k.cel(path, { fill: steel, shade: dark, by: w * 0.36, line: 3.4 });
  k.line(spine.map(([x, y]) => [x - w * 0.1, y * 0.94]), w * 0.1, "#ffffff", () => 1);
  k.cel(poly([[-w * 1.3, -8], [w * 1.3, -8], [w * 1.1, 12], [-w * 1.1, 12]]), { fill: guard, shade: mix(guard, k.pal.ink, 0.5), by: 6, line: 3.4 });
  k.cel(poly([[-w * 0.36, 12], [w * 0.36, 12], [w * 0.34, len * 0.26], [-w * 0.34, len * 0.26]]), { fill: grip, shade: k.pal.ink, by: 6, line: 3.4 });
  for (let i = 0; i < 4; i++) k.line([[-w * 0.36, 26 + i * len * 0.06], [w * 0.36, 40 + i * len * 0.06]], 5, guard, () => 1);
}

/** A closed hand around something upright, at (0,0). */
export function fist(k, fill, s = 1) {
  const o = { fill, shade: mix(fill, "#5a2f52", 0.42), by: 8, ink: mix(fill, "#2a0f1c", 0.8), line: 3.6 };
  k.at(0, 0, () => {
    k.cel(blob([[-40, -60], [30, -74], [86, -50], [96, 20], [64, 74], [-30, 70]]), o);
    for (let i = 0; i < 4; i++) k.cel(blob([[-56 + i * 3, -62 + i * 33], [0, -74 + i * 33], [30, -54 + i * 33], [6, -34 + i * 33], [-52 + i * 3, -34 + i * 33]]), { ...o, by: 5 });
  }, { s });
}

// ---------- Machines ----------

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

/** A box with its edges cut: centre, size, and how much the top is drawn in (0..1). */
export function box([x, y, z], [w, h, d], color, { taper = 0, cut = 0.18, ...o } = {}) {
  const ring = (yy, s) => {
    const [a, b] = [(w / 2) * s, (d / 2) * s];
    const c = Math.min(a, b) * cut * 2;
    return [[a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b]].map(([px, pz]) => [x + px, y + yy, z + pz]);
  };
  return { rings: [ring(-h / 2, 1), ring(h / 2, 1 - taper)], color, ...o };
}

/** A turned shape: [radius, height] pairs from bottom to top, about an axis. */
export function turned([x, y, z], profile, color, { n = 18, axis = "y", ...o } = {}) {
  const rings = profile.map(([r, h]) =>
    Array.from({ length: n }, (_, i) => {
      const a = -(i / n) * TAU;
      const p = [Math.cos(a) * r, h, Math.sin(a) * r];
      const q = axis === "z" ? [p[0], -p[2], p[1]] : axis === "x" ? [p[1], -p[0], p[2]] : p;
      return [x + q[0], y + q[1], z + q[2]];
    }),
  );
  return { rings, color, smooth: n > 8, ...o };
}

/** A round bar between two points. */
export function bar(a, b, r, color, o = {}) {
  const d = norm(sub(b, a));
  const u = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(d, u);
  const ring = (c, rr) => Array.from({ length: 10 }, (_, i) => {
    const t = (i / 10) * TAU;
    return c.map((q, j) => q + (u[j] * Math.cos(t) + v[j] * Math.sin(t)) * rr);
  });
  return { rings: [ring(a, r), ring(b, o.r2 ?? r)], color, smooth: true, ...o };
}

/**
 * Draw solids in three dimensions with flat tones and inked edges. Parts are sorted from the back
 * (give `bias` to bring one forward). `discs`: spinning rotors, `lights`: things that glow.
 */
export function machine(k, parts, { at = [500, 500], scale = 1, yaw = 0.6, pitch = 0.42, roll = 0, discs = [], lights = [], key = [-0.5, 0.8, -0.45] } = {}) {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const turn = ([x, y, z]) => {
    const [a, b] = [x * cy + z * sy, -x * sy + z * cy];
    const [c, d] = [y * cp - b * sp, y * sp + b * cp];
    return [a * cr - c * sr, a * sr + c * cr, d];
  };
  const flat = ([x, y, z]) => {
    const f = (scale * 1600) / (1600 + z);
    return [at[0] + x * f, at[1] - y * f];
  };
  const L = norm(key);
  const jobs = [];
  for (const part of parts) {
    const rings = part.rings.map((r) => r.map(turn));
    const centre = [0, 1, 2].map((j) => rings.flat().reduce((s, p) => s + p[j], 0) / rings.flat().length);
    const faces = [];
    for (let i = 0; i < rings.length - 1; i++) {
      const n = rings[i].length;
      for (let j = 0; j < n; j++) faces.push({ pts: [rings[i][j], rings[i][(j + 1) % n], rings[i + 1][(j + 1) % n], rings[i + 1][j]], side: true });
    }
    faces.push({ pts: rings[0] }, { pts: rings[rings.length - 1] });
    jobs.push({ z: centre[2] - (part.bias ?? 0), draw: () => {
      const shown = [];
      for (const f of faces) {
        const mid = [0, 1, 2].map((j) => f.pts.reduce((s, p) => s + p[j], 0) / f.pts.length);
        let nrm = norm(cross(sub(f.pts[1], f.pts[0]), sub(f.pts[2], f.pts[0])));
        if (nrm.reduce((s, v, j) => s + v * (mid[j] - centre[j]), 0) < 0) nrm = nrm.map((v) => -v);
        // facing us?
        if (nrm[0] * mid[0] + nrm[1] * mid[1] + nrm[2] * (mid[2] + 1600) >= 0) continue;
        shown.push({ ...f, z: mid[2], v: nrm[0] * L[0] + nrm[1] * L[1] + nrm[2] * L[2] });
      }
      shown.sort((a, b) => b.z - a.z);
      const c = part.color;
      const shade = part.shade ?? mix(c, k.pal.ink, 0.62);
      const outline = new Path2D();
      for (const f of shown) outline.addPath(poly(f.pts.map(flat)));
      k.ctx.strokeStyle = k.pal.ink;
      k.ctx.lineWidth = 9;
      k.ctx.stroke(outline);
      for (const f of shown) {
        const p = poly(f.pts.map(flat));
        const tone = part.glow ? c : f.v > 0.82 ? mix(c, "#ffffff", 0.5) : f.v > 0.42 ? c : f.v > 0.02 ? mix(c, shade, 0.55) : shade;
        k.fill(p, tone);
        k.ctx.strokeStyle = part.smooth && f.side ? tone : alpha(k.pal.ink, 0.9);
        k.ctx.lineWidth = part.smooth && f.side ? 1.4 : 2.6;
        k.ctx.stroke(p);
      }
      if (part.glow) {
        const [gx, gy] = flat(centre);
        k.glow(gx, gy, part.glow, k.pal.light, 0.9);
      }
    } });
  }
  for (const d of discs) {
    const ring = Array.from({ length: 40 }, (_, i) => turn([d.at[0] + Math.cos((i / 40) * TAU) * d.r, d.at[1], d.at[2] + Math.sin((i / 40) * TAU) * d.r]));
    const c = turn(d.at);
    jobs.push({ z: c[2] - (d.bias ?? 40), draw: () => {
      const p = poly(ring.map(flat));
      k.fill(p, alpha(k.pal.light, 0.16));
      k.ctx.strokeStyle = alpha(k.pal.hot, 0.8);
      k.ctx.lineWidth = 3;
      k.ctx.stroke(p);
      const m = flat(c);
      for (const s of [0, 20]) {
        const from = (s + (d.turn ?? 3)) % 40;
        k.fill(poly([m, ...Array.from({ length: 8 }, (_, i) => flat(ring[(from + i) % 40]))]), alpha(k.pal.light, 0.42));
      }
    } });
  }
  jobs.sort((a, b) => b.z - a.z).forEach((j) => j.draw());
  for (const l of lights) {
    const [x, y] = flat(turn(l.at));
    k.fill(k.ellipse(x, y, (l.r ?? 8) * scale), k.pal.hot);
    k.glow(x, y, (l.r ?? 8) * 8 * scale, k.pal.light, l.a ?? 1);
  }
  return (p) => flat(turn(p));
}

export { clamp };
