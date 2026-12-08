// The character rig. It draws a head in three-quarter view (facing left; flip it to face right),
// a neck, and clothes. Each person in cast.js brings their own eyes, hair, face and outfit.
import { PROFILE, alpha, blob, clamp, curve, lerp, mix, poly, ribbon, rng } from "./kit.js";

// Head units: the eye line is y = 24, the chin is about y = 205 and the crown about y = -265.
export const FACE = {
  soft: [[-112, -150], [-128, -60], [-121, -8], [-127, 42], [-112, 98], [-78, 158], [-40, 198], [-14, 203], [40, 180], [98, 128], [136, 62], [148, -10], [140, -150], [20, -240]],
  sharp: [[-112, -150], [-128, -60], [-119, -8], [-125, 42], [-110, 108], [-76, 176], [-42, 218], [-12, 222], [46, 196], [106, 136], [138, 66], [148, -10], [140, -150], [20, -240]],
  broad: [[-116, -150], [-133, -60], [-124, -8], [-133, 44], [-126, 116], [-98, 190], [-54, 230], [0, 232], [76, 212], [134, 146], [152, 66], [154, -10], [144, -150], [20, -240]],
  narrow: [[-106, -150], [-120, -60], [-114, -8], [-118, 46], [-104, 116], [-70, 186], [-36, 226], [-12, 232], [38, 206], [92, 146], [126, 70], [138, -10], [132, -150], [20, -240]],
  round: [[-116, -150], [-131, -60], [-126, -8], [-131, 44], [-120, 100], [-92, 150], [-50, 184], [-14, 190], [46, 172], [106, 122], [142, 60], [150, -10], [142, -150], [20, -240]],
};
export const SKIN = { fair: "#ffe7d9", warm: "#f7d2b5", tan: "#d9a27c", pale: "#fbeeea" };
export const skinShade = (p) => p.skinShade ?? mix(mix(p.skin, "#d4607a", 0.3), "#5a2a4a", 0.16);
export const skinInk = (p) => mix(p.skin, "#2a0f1c", 0.82);

// ---------- Faces ----------

/** One eye. w, h: size. o.open: 0..1, o.tilt: how much the outer corner (+x) lifts. */
function eye(k, x, y, w, h, o, side) {
  const c = k.ctx;
  const { iris, skin, tilt = 0, open = 1, look = [0, 0], lash = 1 } = o;
  const H = h * open;
  const line = mix(o.hair, "#08080e", 0.82);
  if (o.blink) {
    // closed: one curve with its lashes
    k.at(x, y, () => {
      const lid = [[-w * 0.5, h * 0.1], [-w * 0.2, h * 0.26], [w * 0.2, h * 0.25], [w * 0.54, -tilt * 8]];
      k.fill(ribbon(lid, 12 * Math.max(0.7, lash), (t) => 0.35 + Math.sin(t * Math.PI) * 0.65), line);
      if (lash > 0.7) for (const [lx, ly] of [[0.28, 0.24], [0.42, 0.14], [0.54, 0]]) k.fill(ribbon([[w * lx, h * ly], [w * (lx + 0.08), h * (ly + 0.12)], [w * (lx + 0.18), h * (ly + 0.17)]], 7, PROFILE.taper), line);
    }, { flip: side < 0 });
    return;
  }
  k.at(x, y, () => {
    const shape = o.shape ?? "round";
    const up = -tilt * 14 * (shape === "sharp" ? 1.6 : 1);
    // round: tall and open; sharp: flatter, lifted at the outer corner; almond: long and even;
    // sleepy: the upper lid comes down over the iris
    const [tTop, tMid, tLow, tLow2] = { round: [0.27, 0.47, 0.44, 0.36], sharp: [0.2, 0.36, 0.3, 0.24], almond: [0.24, 0.4, 0.38, 0.3], sleepy: [0.12, 0.3, 0.42, 0.34] }[shape] ?? [0.27, 0.47, 0.44, 0.36];
    const top = [[-w * 0.5, h * 0.12], [-w * 0.38, -H * tTop], [-w * 0.06, -H * tMid], [w * 0.32, -H * (tMid - 0.09) + up * 0.5], [w * 0.53, up]];
    const low = [[w * 0.53, up], [w * 0.38, H * (tLow2 - 0.06)], [w * 0.04, H * tLow], [-w * 0.32, H * tLow2], [-w * 0.5, h * 0.12]];
    const white = poly([...curve(top, 12), ...curve(low, 12)]);
    k.fill(white, "#f7fafc");
    k.clip(white, () => {
      const [ix, iy] = [look[0] * w - w * 0.03, look[1] * h - H * 0.05];
      const [rx, ry] = [w * 0.37, h * 0.53];
      const g = c.createLinearGradient(0, iy - ry, 0, iy + ry);
      g.addColorStop(0, mix(iris, "#05060c", 0.86));
      g.addColorStop(0.5, mix(iris, "#05060c", 0.2));
      g.addColorStop(1, mix(iris, "#ffffff", 0.5));
      k.fill(k.ellipse(ix, iy, rx, ry), mix(iris, "#05060c", 0.8));
      k.fill(k.ellipse(ix, iy, rx * 0.88, ry * 0.92), g);
      // a crescent of light in the lower iris
      c.save();
      c.clip(k.ellipse(ix, iy, rx * 0.8, ry * 0.84));
      c.globalAlpha = 0.8;
      k.fill(k.ellipse(ix, iy + ry * 0.86, rx * 0.66, ry * 0.46), mix(iris, "#ffffff", 0.62));
      c.restore();
      // fine streaks from the pupil out, then a ring round the iris
      c.save();
      c.clip(k.ellipse(ix, iy, rx * 0.88, ry * 0.92));
      for (let a = 0; a < 18; a++) {
        const t = (a / 18) * Math.PI * 2;
        const [cx, cy] = [Math.cos(t), Math.sin(t)];
        k.line([[ix + cx * rx * 0.42, iy + cy * ry * 0.44], [ix + cx * rx * 0.86, iy + cy * ry * 0.9]], 1.6, alpha(mix(iris, "#ffffff", a % 2 ? 0.35 : 0), a % 2 ? 0.35 : 0.25));
      }
      c.restore();
      c.save();
      c.lineWidth = 2.2;
      c.strokeStyle = alpha(mix(iris, "#05060c", 0.75), 0.9);
      c.stroke(k.ellipse(ix, iy, rx * 0.88, ry * 0.92));
      c.restore();
      k.fill(k.ellipse(ix, iy - ry * 0.02, rx * 0.4, ry * 0.42), "#07080f");
      // the lid's shadow
      c.save();
      c.globalAlpha = 0.5;
      k.fill(poly([...curve(top, 12), ...curve(top.map(([a, b]) => [a, b + h * 0.26]), 12).reverse()]), mix(iris, "#0b0d1c", 0.72));
      c.restore();
      k.fill(k.ellipse(ix - rx * 0.4, iy - ry * 0.36, rx * 0.34, ry * 0.24, -0.35), "#ffffff");
      k.fill(k.ellipse(ix + rx * 0.42, iy + ry * 0.4, rx * 0.15, ry * 0.11), alpha("#ffffff", 0.95));
    });
    const lw = h * 0.17 * lash + 4;
    k.fill(ribbon([...top.slice(0, 4), [w * 0.5, up * 0.95], [w * 0.64, up - h * 0.1]], lw * 1.2, (t) => (t < 0.72 ? 0.3 + t : Math.pow((1 - t) / 0.28, 0.8))), line);
    if (lash > 0.7) {
      k.fill(ribbon([[w * 0.36, -H * 0.34 + up * 0.5], [w * 0.52, -H * 0.42 + up], [w * 0.6, -H * 0.58 + up]], lw * 0.6, PROFILE.taper), line);
      k.fill(ribbon([[w * 0.46, up * 0.6 - H * 0.12], [w * 0.6, up - H * 0.22], [w * 0.7, up - H * 0.33]], lw * 0.5, PROFILE.taper), line);
    }
    k.line([[w * 0.52, up + 2], [w * 0.38, H * 0.31], [w * 0.1, H * 0.45]], 3.6, line);
    // a touch of lower lash at the outer corner
    if (lash > 0.7) k.fill(ribbon([[w * 0.3, H * 0.36], [w * 0.38, H * 0.44], [w * 0.42, H * 0.52]], 4, PROFILE.taper), alpha(line, 0.8));
    k.line([[-w * 0.34, -H * 0.52], [0, -H * 0.72], [w * 0.38, -H * 0.58 + up * 0.5]], 3, mix(skin, "#5b2c33", 0.62));
  }, { flip: side < 0 });
}

/** Angry < 0 < gentle. Drawn again, faintly, over the fringe. */
function brows(k, p) {
  const b = p.brow ?? 0;
  const y = p.male ? 34 : 22;
  const c = mix(p.hair, "#0a0a12", p.male ? 0.5 : 0.4);
  const kind = p.browShape ?? "arched";
  const w = (p.male ? 16 : 10) * (p.browWidth ?? 1) * (kind === "thin" ? 0.6 : 1);
  const arch = kind === "straight" ? 0.2 : kind === "thin" ? 1.25 : 1;
  const shape = (t) => Math.min(1, 0.35 + t * 3) * Math.pow(1 - t, 0.45);
  const mid = (y0, lift) => y0 - lift * arch;
  k.fill(ribbon([[0, y - 62 - b * 9], [44, mid(y - 62, 17)], [102, y - 70 + b * 11]], w, shape), c);
  k.fill(ribbon([[-56, y - 61 - b * 9], [-86, mid(y - 61, 16)], [-121, y - 68 + b * 9]], w * 0.85, shape), c);
}

/** Eyes, nose, mouth and blush. mouth: grin | open | smile | smirk | stern | calm */
function features(k, p) {
  const { skin, male = false } = p;
  const line = mix(skin, "#3a1520", 0.78);
  const e = { ...p, ...p.eye };
  const [w, h] = p.eyeSize ?? (male ? [84, 60] : [92, 86]);
  const look = e.look ?? [0, 0];
  eye(k, 47, 24, w, h, { ...e, look, lash: male ? 0.6 : 1 }, 1);
  eye(k, -84, 24, w * 0.74, h * 0.97, { ...e, look: [-look[0], look[1]], lash: male ? 0.5 : 0.72 }, -1);
  const deep = mix(skin, "#a0454c", 0.5);
  const nose = p.nose ?? "line";
  if (nose === "dot") {
    k.fill(k.ellipse(-58, 98, 7, 4), alpha(deep, 0.6));
    k.fill(k.ellipse(-62, 92, 4, 3), alpha("#ffffff", 0.45));
  } else {
    k.fill(poly([[-50, 76], [-66, 99], [-46, 104]]), alpha(deep, 0.55));
    // a defined bridge is a soft shadow plane with light along its ridge, never a hard line
    if (male || nose === "bridge") k.fill(poly(curve([[-24, 30], [-34, 66], [-48, 80], [-34, 84], [-18, 52]], 8)), alpha(deep, nose === "bridge" ? 0.3 : 0.28));
    if (nose === "bridge") k.line([[-16, 40], [-22, 58], [-30, 72]], 5, alpha("#ffffff", 0.22), PROFILE.taper);
    k.line([[-60, 84], [-68, 99], [-55, 103]], male ? 4.5 : 3.2, line);
  }
  // freckles across the nose and cheeks; a beauty mark
  if (p.freckles) {
    const r = rng(`freckles${p.hair}`);
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side > 0 ? r.in(-10, 90) : r.in(-130, -60);
      k.fill(k.ellipse(x, r.in(66, 108), r.in(2, 3.6), r.in(1.6, 3)), alpha(mix(p.skin, "#7a3a24", 0.7), r.in(0.45, 0.8)));
    }
  }
  if (p.mole) k.fill(k.ellipse(p.mole[0], p.mole[1], 4.5, 4.5), mix(p.skin, "#2a1018", 0.85));
  if (!male)
    for (const [x, a] of [[70, 1], [-102, 0.7]]) {
      k.ctx.save();
      k.ctx.translate(x, 90);
      k.ctx.scale(1, 0.5);
      const g = k.ctx.createRadialGradient(0, 0, 0, 0, 0, 40 * a);
      g.addColorStop(0, alpha("#ff5f6a", 0.38));
      g.addColorStop(1, alpha("#ff5f6a", 0));
      k.fill(k.ellipse(0, 0, 40 * a), g);
      k.ctx.restore();
      for (let i = 0; i < 3; i++) k.line([[x - 18 * a + i * 14 * a, 98], [x - 26 * a + i * 14 * a, 108]], 2.4, alpha("#e0485a", 0.42));
    }
  const mx = -46;
  const my = male ? 158 : 146;
  const kind = p.mouth ?? "calm";
  const lip = () => k.line([[mx - 8, my + 19], [mx + 11, my + 18]], 2.6, alpha(line, 0.55));
  if (typeof kind === "object") {
    talking(k, mx, my, kind, line);
    return;
  }
  if (kind === "grin" || kind === "open") {
    const wide = kind === "grin" ? 38 : 24;
    const d = kind === "grin" ? 25 : 26;
    const m = poly([...curve([[mx - wide * 0.8, my - 10], [mx, my - 5], [mx + wide * 1.05, my - 15]], 10), ...curve([[mx + wide * 1.05, my - 15], [mx + wide * 0.6, my + d * 0.6], [mx - 2, my + d], [mx - wide * 0.55, my + d * 0.55], [mx - wide * 0.8, my - 10]], 10)]);
    k.fill(m, "#541320");
    k.clip(m, () => {
      k.fill(k.ellipse(mx + 2, my + d + 4, wide * 0.6, d * 0.55), "#e0626b");
      k.fill(poly(curve([[mx - wide, my - 18], [mx + wide * 1.1, my - 24], [mx + wide, my - 2], [mx, my + 3], [mx - wide, my - 3]], 8)), "#ffffff");
    });
    k.line([[mx - wide * 0.88, my - 13], [mx, my - 5], [mx + wide * 1.16, my - 19]], 4.6, line);
    k.line([[mx - 8, my + d + 10], [mx + 10, my + d + 9]], 2.6, alpha(line, 0.45));
  } else if (kind === "smile") {
    k.line([[mx - 26, my - 6], [mx - 2, my + 5], [mx + 35, my - 10]], 4.6, line);
    lip();
  } else if (kind === "smirk") {
    k.line([[mx - 22, my + 2], [mx + 4, my + 3], [mx + 36, my - 12]], 4.6, line);
    lip();
  } else if (kind === "stern") {
    k.line([[mx - 22, my + 3], [mx, my - 2], [mx + 27, my + 2]], 5, line);
    lip();
  } else {
    k.line([[mx - 18, my], [mx, my + 2], [mx + 22, my - 2]], 4.2, line);
    lip();
  }
}

/**
 * A mouth that moves, for speech (the episode engine's lip sync). m: { open, wide, round, smile },
 * each 0..1 (smile -1..1). In three-quarter view the far corner is shorter than the near one.
 */
function talking(k, mx, my, m, line) {
  const open = clamp(m.open ?? 0);
  const wide = clamp(m.wide ?? 0.5);
  const round = clamp(m.round ?? 0);
  const smile = clamp(m.smile ?? 0, -1, 1);
  const half = (17 + wide * 22) * (1 - round * 0.5);
  const [lx, rx] = [mx - half * 0.8, mx + half * 1.05];
  const cy = my - smile * 9 - 4;
  if (open < 0.07) {
    // closed: one line, curved by the smile
    k.line([[lx, cy], [mx, my + 2 + smile * 4], [rx, cy - 3]], 4.4, line);
    k.line([[mx - 8, my + 19], [mx + 11, my + 18]], 2.6, alpha(line, 0.55));
    return;
  }
  const d = 6 + open * 40;
  const lift = 3 + round * d * 0.35;
  const top = [[lx, cy], [mx - half * 0.35, my - lift - 2], [mx + half * 0.4, my - lift - 3], [rx, cy - 3]];
  const low = [[rx, cy - 3], [mx + half * 0.6, my + d * (0.55 + round * 0.25)], [mx, my + d], [mx - half * 0.5, my + d * (0.5 + round * 0.25)], [lx, cy]];
  const path = poly([...curve(top, 10), ...curve(low, 12)]);
  k.fill(path, "#541320");
  k.clip(path, () => {
    if (open > 0.3) k.fill(k.ellipse(mx + 2, my + d + 4, half * 0.62, d * 0.5), "#e0626b");
    if (wide > 0.35 && round < 0.5) k.fill(poly(curve([[lx - 6, cy - 12], [mx, my - lift - 14], [rx + 6, cy - 16], [rx + 4, cy + 2], [mx, my - lift + 5 + open * 3], [lx - 4, cy + 4]], 8)), "#ffffff");
  });
  k.line(top.map(([x, y], i) => [x, y - (i === 0 || i === 3 ? 1 : 2)]), 4.4, line);
  k.line([[mx - 8, my + d + 10], [mx + 10, my + d + 9]], 2.6, alpha(line, 0.45));
}

// ---------- Hair ----------

const CLUMP = (t) => (t < 0.22 ? lerp(0.2, 1, Math.sin((t / 0.22) * Math.PI * 0.5)) : Math.pow(1 - (t - 0.22) / 0.78, 0.92));
const LONG = (t) => (t < 0.12 ? lerp(0.2, 0.9, Math.sin((t / 0.12) * Math.PI * 0.5)) : t < 0.7 ? lerp(0.9, 1, (t - 0.12) / 0.58) : Math.pow(1 - (t - 0.7) / 0.3, 0.8));

function edges(c, w, profile) {
  const [l, r] = [[], []];
  c.forEach((p, i) => {
    const [a, b] = [c[Math.max(0, i - 1)], c[Math.min(c.length - 1, i + 1)]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const h = (profile(i / (c.length - 1)) * w) / 2;
    const n = [(-(b[1] - a[1]) / len) * h, ((b[0] - a[0]) / len) * h];
    l.push([p[0] + n[0], p[1] + n[1]]);
    r.push([p[0] - n[0], p[1] - n[1]]);
  });
  return [l, r];
}

/**
 * One clump of hair, root to tip. It splits into smaller points near the end, has a hard shaded
 * side, fine strand lines and a jagged band of shine. The root is left open, so clumps grow out of
 * the hair behind them. shine: where the band falls (0..1), 0 for none. long: keeps its width.
 */
export function lock(k, pts, w, p, { shine = 0.42, tip, split = 2, long = false } = {}) {
  const base = p.hair;
  const shade = p.hairShade ?? mix(base, "#0b0b1c", 0.5);
  const ink = mix(shade, "#05060c", 0.72);
  const c = k.ctx;
  const full = curve(pts, 18);
  const n = full.length - 1;
  const rnd = rng(pts.flat().join());
  const at = (t) => full[Math.round(clamp(t) * n)];
  for (let i = 0; i < split && w > 26; i++) {
    const t = long ? rnd.in(0.55, 0.7) : rnd.in(0.3, 0.55);
    const [a, b, e] = [at(t), at(t + 0.18), at(t + rnd.in(0.26, 0.38))];
    const len = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1;
    const side = (i % 2 ? 1 : -1) * w * rnd.in(0.42, 0.7);
    const [nx, ny] = [-(e[1] - a[1]) / len, (e[0] - a[0]) / len];
    lock(k, [a, [b[0] + nx * side * 0.6, b[1] + ny * side * 0.6], [e[0] + nx * side, e[1] + ny * side]], w * 0.5, p, { shine: 0, tip, split: 0 });
  }
  const [l, r] = edges(full, w, long ? LONG : CLUMP);
  const path = poly([...l, ...[...r].reverse()]);
  const across = (i, u) => [lerp(l[i][0], r[i][0], u), lerp(l[i][1], r[i][1], u)];
  // the same, at a point between two of the curve's points
  const between = (t, u) => {
    const x = clamp(t) * n;
    const i = Math.min(n - 1, Math.floor(x));
    const [a, b] = [across(i, u), across(i + 1, u)];
    return [lerp(a[0], b[0], x - i), lerp(a[1], b[1], x - i)];
  };
  const m = Math.round(n * 0.4);
  const dark = (l[m][0] - r[m][0]) * k.L[0] + (l[m][1] - r[m][1]) * k.L[1] < 0 ? 0 : 1;
  const u = (x) => (dark ? 1 - x : x);
  c.save();
  if (tip) {
    const g = c.createLinearGradient(...full[0], ...full[n]);
    g.addColorStop(0.35, base);
    g.addColorStop(0.8, tip);
    c.fillStyle = g;
  } else c.fillStyle = base;
  c.fill(path);
  c.clip(path);
  c.fillStyle = tip ? alpha(shade, 0.7) : shade;
  c.fill(poly([...full.map((_, i) => across(i, u(0))), ...full.map((_, i) => across(i, u(0.34 + 0.1 * Math.sin((i / n) * 5)))).reverse()]));
  if (shine && w > 24) {
    // one smooth band of light across the clump, lens-shaped, with a gently waved lower edge
    c.fillStyle = alpha(p.hairLight ?? mix(base, "#ffffff", 0.6), 0.85);
    const size = long ? 0.6 : 1;
    const [top, low] = [[], []];
    const steps = 28;
    for (let j = 0; j <= steps; j++) {
      const q = lerp(0.16, 0.96, j / steps);
      const bump = Math.sin((j / steps) * Math.PI);
      const ts = shine - 0.028 * size + (1 - bump) * 0.024 * size + (j / steps) * 0.03 * size;
      const te = shine + 0.03 * size - (1 - bump) * 0.026 * size + (j / steps) * 0.03 * size + Math.sin((j / steps) * Math.PI * 4) * 0.008 * size;
      top.push(between(ts, u(q)));
      low.unshift(between(te, u(q)));
    }
    c.fill(poly([...top, ...low]));
  }
  for (let i = 0; i < Math.round(w / 48); i++) {
    const q = rnd.in(0.3, 0.75);
    const from = Math.round(n * rnd.in(0.1, 0.4));
    k.line(full.slice(from, Math.round(n * rnd.in(0.75, 0.9))).map((_, j) => across(from + j, q)), 1.8, alpha(ink, 0.4), PROFILE.taper);
  }
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 2.6;
  c.lineJoin = "miter";
  c.beginPath();
  const open = Math.round(n * 0.12);
  [...l.slice(open), ...r.slice(open).reverse()].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
  c.lineJoin = "round";
}

/** Clumps, back to front: [points, width, options]. */
export function locks(k, list, p, o) {
  for (const [pts, w, extra] of list) lock(k, pts, w, extra?.p ?? p, { ...o, ...extra });
}

/** A solid mass of hair, behind the head or under the clumps. */
export function mass(k, pts, p, { dark = 0, line = true } = {}) {
  const base = mix(p.hair, "#0b0b1c", dark);
  k.cel(blob(pts), { fill: base, shade: line ? mix(base, "#07070f", 0.4) : undefined, by: 30, ink: mix(p.hair, "#05060c", 0.85), line: line ? 3.2 : 0 });
}

/** A plait down a line. */
export function braid(k, pts, w, p, n = 9) {
  const c = curve(pts, 24);
  const ink = mix(p.hairShade ?? p.hair, "#05060c", 0.7);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const a = c[Math.round(t * (c.length - 1))];
    const b = c[Math.min(c.length - 1, Math.round((t + 1.3 / n) * (c.length - 1)))];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const ww = w * lerp(1, 0.6, t);
    for (const s of i % 2 ? [1, -1] : [-1, 1]) {
      k.at(a[0], a[1], () => {
        const leaf = blob([[-ww * 0.2, s * ww * 0.12], [ww * 0.12, s * ww * 0.62], [ww * 0.75, s * ww * 0.48], [ww * 1.1, -s * ww * 0.02], [ww * 0.5, -s * ww * 0.08]]);
        k.cel(leaf, { fill: p.hair, shade: p.hairShade, by: 7, ink, line: 2.8 });
        k.line([[ww * 0.12, s * ww * 0.38], [ww * 0.5, s * ww * 0.34], [ww * 0.85, s * ww * 0.12]], 3, alpha(ink, 0.6));
        k.line([[ww * 0.15, s * ww * 0.5], [ww * 0.48, s * ww * 0.48]], 5, p.hairLight);
      }, { r: ang });
    }
  }
}

// ---------- Head and body ----------

/** Neck, collarbones and chest, in one piece. Clothes go over it. */
export function neck(k, p) {
  const shade = skinShade(p);
  const n = p.neck ?? (p.male ? 1.3 : 0.85);
  const w = p.chest ?? 215;
  const path = poly([
    ...curve([[14 - 52 * n, 90], [14 - 50 * n, 206], [-6 - 62 * n, 260], [-w * 0.64, 304], [-w, 380], [-w, 900]], 10),
    ...curve([[w + 20, 900], [w + 20, 380], [w * 0.71, 302], [34 + 66 * n, 256], [14 + 54 * n, 204], [14 + 60 * n, 90]], 10),
  ]);
  k.cel(path, { fill: p.skin, shade, by: 12, ink: skinInk(p), line: 3 });
  k.clip(path, () => {
    k.at(22, 62, () => k.fill(blob(FACE[p.face ?? "soft"]), shade));
    const line = alpha(mix(p.skin, "#2a0f1c", 0.7), 0.75);
    k.line([[-6, 320], [-60, 310], [-150, 324]], 5, line, PROFILE.taper);
    k.line([[26, 320], [80, 308], [176, 322]], 5, line, PROFILE.taper);
  });
}

/**
 * The head. p.front(k) draws the hair in front, p.marks(k) scars and freckles, and p.over(k)
 * anything worn. The fringe throws a hard shadow on the face.
 */
export function head(k, p) {
  const shade = skinShade(p);
  const ear = blob([[134, -18], [160, -34], [172, -8], [162, 34], [142, 52], [130, 30]]);
  k.cel(ear, { fill: p.skin, shade, by: 10, ink: skinInk(p), line: 3 });
  k.line([[146, -14], [160, -2], [149, 26]], 4, shade);
  const face = blob(FACE[p.face ?? "soft"]);
  k.fill(face, p.skin);
  const fringe = k.layer((l) => {
    l.ctx.setTransform(k.ctx.getTransform());
    p.front?.(l);
  });
  k.clip(face, () => {
    k.fill(poly(curve([[158, -100], [134, 6], [130, 78], [96, 136], [34, 184], [60, 260], [240, 180], [240, -100]], 12)), shade);
    const size = Math.hypot(k.ctx.getTransform().a, k.ctx.getTransform().b) / k.scale;
    k.put(k.shadowOf(fringe, shade), { dx: 5 * size, dy: 22 * size });
  });
  k.ctx.strokeStyle = skinInk(p);
  k.ctx.lineWidth = 3.4;
  k.ctx.stroke(face);
  features(k, p);
  brows(k, p);
  p.marks?.(k);
  k.put(fringe);
  k.ctx.save();
  k.ctx.globalAlpha = 0.5;
  brows(k, p);
  k.ctx.restore();
  p.over?.(k);
}

/** One side of a garment, then the other. x is measured out from the middle. */
export function both(draw) {
  for (const s of [-1, 1]) draw((pts) => pts.map(([x, y]) => [8 + x * s, y]), s);
}

/** A garment's body, open at the neck down to `depth`. `w`: half the shoulder width. */
export function garment(k, { w = 340, slope = 56, neck: nk = 96, top = 250, depth = 110, fill, shade, by = 40 }) {
  const side = [[8 + nk, top], [8 + w * 0.62, top + slope], [8 + w * 0.95, top + slope * 2], [8 + w * 1.1, top + slope * 2 + 190], [8 + w * 1.2, top + 900]];
  const flip = (pts) => pts.map(([x, y]) => [16 - x, y]);
  const path = poly([
    ...curve([[8 - nk, top], [8 - nk * 0.55, top + depth * 0.66], [8, top + depth], [8 + nk * 0.55, top + depth * 0.66], [8 + nk, top]], 10),
    ...curve(side, 12),
    ...curve(flip(side), 12).reverse(),
  ]);
  k.cel(path, { fill, shade: shade ?? mix(fill, k.pal.ink, 0.55), by, line: 4 });
  return path;
}

/** A shape made of two edges: down one, back up the other. */
export const panel = (down, up) => poly([...curve(down, 10), ...curve(up, 10)]);

/** Folds: short tapering strokes where cloth bends. */
export function folds(k, list, color, w = 8) {
  for (const pts of list) k.line(pts, w, color, (t) => Math.pow(1 - t, 0.7) * Math.min(1, t * 9));
}

/** Draw a person from the chest up, at the kit's current place. */
export function person(k, p) {
  const r = p.tilt ?? 0;
  p.behind?.(k);
  k.at(0, 0, () => p.back?.(k), { r });
  neck(k, p);
  p.body(k);
  // the head shades the chest below it: soft, and only on what is already drawn
  {
    const c = k.ctx;
    c.save();
    c.globalCompositeOperation = "source-atop";
    const g = c.createRadialGradient(10, 250, 20, 10, 300, 300);
    g.addColorStop(0, "rgba(8, 6, 20, 0.34)");
    g.addColorStop(1, "rgba(8, 6, 20, 0)");
    c.fillStyle = g;
    c.fillRect(-500, 120, 1000, 600);
    c.restore();
  }
  k.at(0, 0, () => head(k, p), { r });
  p.hold?.(k);
}
