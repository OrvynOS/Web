// Inklight: the drawing kit behind every Orvyn Arena picture. Plain Canvas 2D, no models.
//
// The look: a deep ink world, one light (the Signal), shapes cut in two or three hard tones, ink
// lines that swell and taper, and a coloured rim light that picks each subject out of the dark.

export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** Seeded randomness, so a picture is the same every time it's drawn. */
export function rng(seed) {
  let s = 0;
  for (const c of String(seed)) s = (Math.imul(s ^ c.charCodeAt(0), 0x9e3779b1) + 0x7f4a7c15) | 0;
  const r = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.in = (a, b) => a + (b - a) * r();
  r.pick = (list) => list[Math.floor(r() * list.length)];
  return r;
}

export function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, "0")).join("");
}
export const alpha = (hex, a) => hex + Math.round(clamp(a) * 255).toString(16).padStart(2, "0");

/** One light per world. ink: the dark, deep/mid: its tones, light: the Signal, hot: its core. */
export const LIGHT = {
  signal: { ink: "#04080f", deep: "#0a1a2b", mid: "#1d4565", light: "#8fd3ff", hot: "#effaff" },
  ember: { ink: "#0d0507", deep: "#2b0c12", mid: "#8a1f2a", light: "#ff6a4d", hot: "#ffe6d6" },
  tide: { ink: "#040914", deep: "#0a1f3f", mid: "#1f5a9a", light: "#7cc8ff", hot: "#eaf8ff" },
  gale: { ink: "#050d0d", deep: "#0d2b2b", mid: "#2f7f74", light: "#a6f0d8", hot: "#f2fffa" },
  terra: { ink: "#0a0a06", deep: "#22240f", mid: "#6a6a2e", light: "#cfd98a", hot: "#fbffe6" },
  neutral: { ink: "#07080b", deep: "#191c25", mid: "#535a6c", light: "#cfd8ea", hot: "#ffffff" },
};

// ---------- Curves ----------

/** Points along a smooth curve through `pts`. */
export function curve(pts, steps = 18) {
  if (pts.length < 3) {
    const out = [];
    for (let i = 0; i <= steps; i++) out.push([lerp(pts[0][0], pts[1][0], i / steps), lerp(pts[0][1], pts[1][1], i / steps)]);
    return out;
  }
  const out = [];
  const at = (i) => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function poly(pts) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

/** A closed smooth shape through `pts`. */
export function blob(pts) {
  const n = pts.length;
  const w = [pts[n - 1], ...pts, pts[0], pts[1]];
  const c = curve(w, 14);
  return poly(c.slice(14, 14 + n * 14));
}

export const PROFILE = {
  ink: (t) => Math.pow(Math.sin(Math.PI * clamp(t, 0.001, 0.999)), 0.7),
  lock: (t) => (t < 0.35 ? lerp(0.55, 1, Math.sin((t / 0.35) * Math.PI * 0.5)) : Math.pow(1 - (t - 0.35) / 0.65, 0.75)),
  taper: (t) => Math.pow(1 - t, 0.8),
  limb: (t) => lerp(1, 0.62, t),
  body: (t) => Math.pow(Math.sin(Math.PI * lerp(0.18, 1, t)), 0.8),
};

/** A ribbon along a curve whose width follows a profile: hair, tails, flames, limbs, ink lines. */
export function ribbon(pts, width, profile = PROFILE.lock, steps = 18) {
  const c = curve(pts, steps);
  const [l, r] = [[], []];
  c.forEach((p, i) => {
    const a = c[Math.max(0, i - 1)];
    const b = c[Math.min(c.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = (profile(i / (c.length - 1)) * width) / 2;
    const n = [(-(b[1] - a[1]) / len) * w, ((b[0] - a[0]) / len) * w];
    l.push([p[0] + n[0], p[1] + n[1]]);
    r.unshift([p[0] - n[0], p[1] - n[1]]);
  });
  return poly([...l, ...r]);
}

// ---------- Drawing ----------

export function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/**
 * The drawing surface. Everything is drawn in units (1000 across), whatever the pixel size.
 * `L` points to the key light.
 */
export class Ink {
  constructor(width, height, scale, light) {
    this.W = width;
    this.H = height;
    this.scale = scale;
    this.pal = light;
    this.L = [-0.55, -0.83];
    this.cv = canvas(Math.round(width * scale), Math.round(height * scale));
    this.ctx = this.cv.getContext("2d");
    this.ctx.scale(scale, scale);
    this.ctx.lineJoin = this.ctx.lineCap = "round";
  }

  /** Draw something on its own layer, then hand it back (with the same drawing units). */
  layer(draw) {
    const l = new Ink(this.W, this.H, this.scale, this.pal);
    l.L = this.L;
    l.later = [];
    draw(l, l.ctx);
    return l;
  }

  put(layer, { op = "source-over", a = 1, blur = 0, dx = 0, dy = 0 } = {}) {
    const x = this.ctx;
    x.save();
    x.setTransform(1, 0, 0, 1, dx * this.scale, dy * this.scale);
    x.globalCompositeOperation = op;
    x.globalAlpha = a;
    if (blur) x.filter = `blur(${blur * this.scale}px)`;
    x.drawImage(layer.cv ?? layer, 0, 0);
    x.restore();
  }

  /** The layer's silhouette in one colour. */
  shadowOf(layer, color) {
    const s = this.layer(() => {});
    s.put(layer);
    s.ctx.globalCompositeOperation = "source-in";
    s.ctx.fillStyle = color;
    s.ctx.fillRect(0, 0, this.W, this.H);
    return s;
  }

  /** Put a subject down: an ink contour, the subject, then rim light from `from`. */
  subject(layer, { rim = this.pal.light, from = [1, -0.5], size = 9, contour = 5, soft = 0.8, power = 1, glow = 0 } = {}) {
    if (glow) this.put(this.shadowOf(layer, rim), { blur: glow, a: 0.75, op: "screen" });
    if (contour) {
      const s = this.shadowOf(layer, this.pal.ink);
      for (let i = 0; i < 16; i++) this.put(s, { dx: Math.cos((i / 16) * TAU) * contour, dy: Math.sin((i / 16) * TAU) * contour });
    }
    this.put(layer);
    this.rim(layer, rim, from, size, soft, power);
    for (const [m, args] of layer.later) {
      this.ctx.save();
      this.ctx.setTransform(m);
      this.glow(...args);
      this.ctx.restore();
    }
  }

  rim(layer, color, from, size, soft = 0.8, power = 1) {
    const r = this.shadowOf(layer, color);
    r.put(layer, { op: "destination-out", dx: -from[0] * size, dy: -from[1] * size, blur: soft });
    r.put(layer, { op: "destination-in" });
    this.put(r, { op: "screen", a: power });
  }

  fill(path, color) {
    this.ctx.fillStyle = color;
    this.ctx.fill(path);
  }

  /** A shape in hard tones: shade on the side away from the light, an optional lit edge, ink. */
  cel(path, { fill, shade, lit, by = 16, edge = 6, ink = this.pal.ink, line = 3 }) {
    const x = this.ctx;
    x.save();
    x.fillStyle = shade ?? fill;
    x.fill(path);
    x.clip(path);
    if (shade) {
      x.save();
      x.translate(this.L[0] * by, this.L[1] * by);
      x.fillStyle = fill;
      x.fill(path);
      x.restore();
    }
    if (lit) {
      const away = new Path2D();
      away.rect(-4000, -4000, 8000, 8000);
      away.addPath(path, new DOMMatrix().translate(-this.L[0] * edge, -this.L[1] * edge));
      x.fillStyle = lit;
      x.fill(away, "evenodd");
    }
    x.restore();
    if (line) {
      x.strokeStyle = ink;
      x.lineWidth = line;
      x.stroke(path);
    }
  }

  /** An ink line that swells in the middle. */
  line(pts, w = 4, color = this.pal.ink, profile = PROFILE.ink) {
    this.fill(ribbon(pts, w, profile), color);
  }

  clip(path, draw) {
    this.ctx.save();
    this.ctx.clip(path);
    draw();
    this.ctx.restore();
  }

  at(x, y, draw, { s = 1, r = 0, flip = false } = {}) {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.rotate(r);
    this.ctx.scale(flip ? -s : s, s);
    draw();
    this.ctx.restore();
  }

  ellipse(x, y, rx, ry = rx, r = 0) {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, r, 0, TAU);
    return p;
  }

  /** Soft light. On a layer it waits until the layer is put down, so it never becomes an edge. */
  glow(x, y, r, color, a = 1) {
    if (this.later) return void this.later.push([this.ctx.getTransform(), [x, y, r, color, a]]);
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [s, k] of [[0, 1], [0.25, 0.55], [0.55, 0.18], [1, 0]]) g.addColorStop(s, alpha(color, a * k));
    this.ctx.save();
    this.ctx.globalCompositeOperation = "screen";
    this.ctx.fillStyle = g;
    this.ctx.fillRect(x - r, y - r, r * 2, r * 2);
    this.ctx.restore();
  }

  // ---------- Worlds ----------

  backdrop(top = this.pal.ink, bottom = this.pal.deep) {
    const g = this.ctx.createLinearGradient(0, 0, 0, this.H);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    this.ctx.fillStyle = g;
    this.ctx.fillRect(0, 0, this.W, this.H);
  }

  stars(n, seed, maxY = this.H) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const s = r() < 0.06 ? r.in(2, 3.4) : r.in(0.5, 1.5);
      this.fill(this.ellipse(r.in(0, this.W), Math.pow(r(), 1.3) * maxY, s), alpha(this.pal.hot, r.in(0.25, 0.95)));
    }
  }

  /** The Signal: a disc of light with fine orbit rings, the mark of the Arena. */
  signal(x, y, r, { disc = true, rings = 2, color = this.pal.light, hot = this.pal.hot, seed = 1 } = {}) {
    const c = this.ctx;
    const rnd = rng("ring" + seed);
    this.glow(x, y, r * 2.1, color, 0.6);
    if (disc) {
      const g = c.createLinearGradient(x, y - r, x, y + r);
      g.addColorStop(0, hot);
      g.addColorStop(0.5, color);
      g.addColorStop(1, this.pal.mid);
      this.fill(this.ellipse(x, y, r), g);
    }
    for (let i = 0; i < rings; i++) {
      const rr = r * (1.14 + i * 0.16);
      const a = rnd() * TAU;
      c.strokeStyle = alpha(color, 0.85 - i * 0.25);
      c.lineWidth = i ? 2 : 4;
      c.beginPath();
      c.arc(x, y, rr, a, a + TAU * rnd.in(0.55, 0.85));
      c.stroke();
      const e = a + TAU * rnd();
      this.fill(this.ellipse(x + Math.cos(e) * rr, y + Math.sin(e) * rr, 8 - i * 2), hot);
    }
  }

  /** Ridged mountains: a hard lit face and a dark one, fading into the air. */
  mountains(y, height, seed, fill, lit, peaks = 5) {
    const r = rng(seed);
    const step = this.W / peaks;
    const all = [];
    for (let i = -1; i <= peaks; i++) all.push([(i + r.in(0.25, 0.75)) * step, height * r.in(0.5, 1), step * r.in(0.8, 1.25)]);
    all.sort((a, b) => b[1] - a[1]);
    const rough = (x0, y0, x1, y1, n, amt) => {
      const out = [];
      for (let k = 0; k <= n; k++) out.push([lerp(x0, x1, k / n) + (k % n ? r.in(-amt, amt) : 0), lerp(y0, y1, k / n) + (k % n ? r.in(-amt, amt) * 0.5 : 0)]);
      return out;
    };
    for (const [x, h, w] of all) {
      const left = rough(x, y - h, x - w, y + 4, 9, w * 0.035);
      this.fill(poly([...left, ...rough(x + w, y + 4, x, y - h, 9, w * 0.035)]), fill);
      // the ridge runs down the middle; spurs of light break off it
      this.fill(poly([...left, ...rough(x + w * 0.16, y + 4, x, y - h, 10, w * 0.07)]), lit);
      for (let j = 0; j < 5; j++) {
        const t = r.in(0.25, 0.8);
        const [sx, sy] = [x - w * t * r.in(0.15, 0.75), y - h * (1 - t)];
        this.fill(poly([[sx, sy], [sx + w * 0.05, sy + h * r.in(0.12, 0.26)], [sx - w * r.in(0.04, 0.09), sy + h * 0.1]]), fill);
        const [dx, dy] = [x + w * t * r.in(0.2, 0.75), y - h * (1 - t) + h * 0.06];
        this.fill(poly([[dx, dy], [dx + w * 0.03, dy + h * r.in(0.08, 0.2)], [dx - w * 0.07, dy + h * 0.1]]), lit);
      }
    }
    this.fill(poly([[0, y], [this.W, y], [this.W, this.H], [0, this.H]]), fill);
  }

  /** Towers with lit windows. `on` is how many windows are lit. */
  city(y, height, seed, { fill, window = this.pal.light, on = 0.35, min = 40, max = 110, x0 = -20, x1 = this.W + 20, edge } = {}) {
    const r = rng(seed);
    for (let x = x0; x < x1; ) {
      const w = r.in(min, max);
      const h = height * Math.pow(r.in(0.35, 1), 1.2);
      const top = y - h;
      this.ctx.fillStyle = fill;
      this.ctx.fillRect(x, top, w + 1, this.H - top);
      const kind = r();
      if (kind < 0.3) this.fill(poly([[x, top], [x + w, top], [x + w, top - w * 0.5]]), fill);
      else if (kind < 0.5) {
        this.ctx.fillRect(x + w * 0.47, top - w * 0.9, w * 0.06, w);
        this.glow(x + w / 2, top - w * 0.9, 16, window, 0.9);
      } else if (kind < 0.7) this.ctx.fillRect(x + w * 0.2, top - w * 0.22, w * 0.6, w * 0.3);
      if (edge) {
        this.ctx.fillStyle = edge;
        this.ctx.fillRect(x + w - 3, top, 3, h);
      }
      const [cw, ch] = [w / Math.max(3, Math.round(w / 15)), 20];
      for (let wy = top + 14; wy < Math.min(y, this.H); wy += ch) {
        for (let wx = x + cw * 0.5; wx < x + w - cw; wx += cw) {
          if (r() < on) {
            this.ctx.fillStyle = alpha(r() < 0.12 ? this.pal.hot : window, r.in(0.25, 0.95));
            this.ctx.fillRect(wx, wy, cw * 0.55, ch * 0.45);
          }
        }
      }
      x += w + r.in(0, 14);
    }
  }

  /** Cel clouds: hard scalloped tops over a flat shade. */
  cloud(x, y, w, seed, top = this.pal.light, under = this.pal.mid) {
    const r = rng(seed);
    const puffs = [];
    const n = Math.round(w / 45);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      puffs.push([x + (t - 0.5) * w, y - Math.sin(t * Math.PI) * w * 0.1 * r.in(0.6, 1.5), (w / n) * r.in(0.75, 1.35) * (0.55 + Math.sin(t * Math.PI) * 0.6)]);
    }
    for (const [cx, cy, pr] of puffs) this.fill(this.ellipse(cx, cy, pr * 1.15, pr), under);
    for (const [cx, cy, pr] of puffs) this.fill(this.ellipse(cx + this.L[0] * pr * 0.2, cy + this.L[1] * pr * 0.26, pr, pr * 0.82), top);
  }

  // ---------- Effects ----------

  /** Straight, sharp streaks out of a point. */
  burst(x, y, r0, r1, n, seed, color = this.pal.light, w = 9, arc = [0, TAU]) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const a = lerp(arc[0], arc[1], (i + r.in(-0.4, 0.4)) / n);
      const [s, e] = [r0 * r.in(0.9, 1.5), lerp(r0, r1, r.in(0.45, 1))];
      this.fill(ribbon([[x + Math.cos(a) * s, y + Math.sin(a) * s], [x + Math.cos(a) * e, y + Math.sin(a) * e]], w * r.in(0.3, 1), PROFILE.ink), alpha(color, r.in(0.4, 1)));
    }
  }

  sparks(x, y, w, h, n, seed, { color = this.pal.light, size = 5, rise = -1.4 } = {}) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const [px, py] = [x + r.in(-w, w) / 2, y + r.in(-h, h) / 2];
      const s = size * Math.pow(r(), 2) + 1;
      if (s > size * 0.55) this.glow(px, py, s * 6, color, 0.5);
      this.fill(ribbon([[px, py], [px + r.in(-6, 6), py + rise * s * 4]], s, PROFILE.ink), r() < 0.35 ? this.pal.hot : color);
    }
  }

  /** Tongues of flame: each curls, in three hard tones. */
  fire(x, y, w, h, n, seed, tones = [this.pal.mid, this.pal.light, this.pal.hot]) {
    tones.forEach((c, k) => {
      const r = rng(seed + k);
      const m = [1, 0.7, 0.36][k];
      for (let i = 0; i < n; i++) {
        const t = (i + r.in(0.2, 0.8)) / n;
        const bx = x + (t - 0.5) * w * m;
        const fh = h * m * (0.4 + 0.6 * Math.sin(t * Math.PI)) * r.in(0.6, 1.1);
        const sway = r.in(-0.28, 0.28) * fh;
        this.fill(ribbon([[bx, y], [bx - sway * 0.6, y - fh * 0.35], [bx + sway * 0.7, y - fh * 0.7], [bx + sway * 0.15, y - fh]], (w / n) * 2.3 * m + 6, PROFILE.lock), c);
      }
    });
  }

  lightning(x0, y0, x1, y1, seed, { color = this.pal.light, w = 9, forks = 3, rough = 0.2 } = {}) {
    const r = rng(seed);
    const bolt = (a, b, width, depth) => {
      let pts = [a, b];
      for (let k = 0; k < 5; k++) {
        const out = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const [p, q] = [pts[i], pts[i + 1]];
          const d = Math.hypot(q[0] - p[0], q[1] - p[1]) * rough;
          out.push(p, [(p[0] + q[0]) / 2 + r.in(-d, d), (p[1] + q[1]) / 2 + r.in(-d, d)]);
        }
        pts = [...out, b];
      }
      const c = this.ctx;
      c.save();
      c.lineJoin = "miter";
      for (const [lw, col, blur] of [[width * 3, alpha(color, 0.5), width * 1.6], [width, color, 0], [width * 0.42, this.pal.hot, 0]]) {
        c.filter = blur ? `blur(${blur * this.scale}px)` : "none";
        c.strokeStyle = col;
        c.lineWidth = lw;
        c.beginPath();
        pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
        c.stroke();
      }
      c.restore();
      if (depth)
        for (let i = 0; i < forks; i++) {
          const s = pts[Math.floor(r.in(0.15, 0.8) * pts.length)];
          const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + r.in(-0.9, 0.9);
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]) * r.in(0.18, 0.42);
          bolt(s, [s[0] + Math.cos(ang) * len, s[1] + Math.sin(ang) * len], width * 0.45, depth - 1);
        }
    };
    bolt([x0, y0], [x1, y1], w, 1);
  }

  /** A crest of water: a curled lip with fingers of foam. */
  wave(x, y, s, { fill = this.pal.mid, shade = this.pal.deep, foam = this.pal.hot, flip = false, seed = 1 } = {}) {
    const r = rng("wave" + seed);
    this.at(x, y, () => {
      const body = poly(curve([[-420, 260], [-300, 120], [-190, -60], [-40, -190], [130, -205], [225, -120], [232, -30], [190, 30], [196, -38], [150, -100], [70, -112], [0, -60], [-30, 40], [20, 170], [140, 260]], 16));
      this.cel(body, { fill, shade, by: 26, line: 4 });
      for (let k = 0; k < 5; k++) {
        const o = k * 24;
        this.line([[-330 + o * 1.5, 220], [-210 + o * 1.1, -10 + o * 0.8], [-60 + o * 0.5, -140 + o], [50 + o * 0.2, -165 + o * 0.7]], 9 - k, alpha(k % 2 ? foam : this.pal.light, 0.75));
      }
      for (let i = 0; i < 17; i++) {
        const t = i / 16;
        const a = lerp(-2.4, 0.9, t);
        const [bx, by] = [95 + Math.cos(a) * 128, -88 + Math.sin(a) * 118];
        const len = r.in(26, 62);
        const d = a + r.in(0.5, 1.2);
        this.fill(ribbon([[bx - Math.cos(a) * 16, by - Math.sin(a) * 16], [bx + Math.cos(a) * len * 0.5, by + Math.sin(a) * len * 0.5], [bx + Math.cos(d) * len, by + Math.sin(d) * len]], r.in(20, 34), PROFILE.lock), foam);
        this.fill(this.ellipse(bx + Math.cos(d) * len * 1.35, by + Math.sin(d) * len * 1.35, r.in(2, 7)), foam);
      }
    }, { s, flip });
  }

  /** Long strokes of moving air. */
  wind(pts, n, spread, seed, color = this.pal.light, w = 10) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const o = r.in(-spread, spread);
      const k = r.in(0.7, 1.2);
      const s = r.in(0, 0.3);
      const c = curve(pts.map(([x, y]) => [x + o * 0.3, y + o * k]), 14);
      this.fill(ribbon(c.slice(Math.floor(s * c.length), Math.ceil((s + r.in(0.35, 0.7)) * c.length)), w * r.in(0.2, 1), PROFILE.ink, 1), alpha(color, r.in(0.3, 0.95)));
    }
  }

  /** A drawn ring of marks, for spells and seals. */
  seal(x, y, r, seed, color = this.pal.light, squash = 1) {
    const rnd = rng(seed);
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.scale(1, squash);
    this.ctx.strokeStyle = color;
    for (const [k, w] of [[1, 5], [0.93, 2], [0.7, 3], [0.36, 2]]) {
      this.ctx.lineWidth = w;
      this.ctx.stroke(this.ellipse(0, 0, r * k));
    }
    for (let i = 0; i < 24; i++) {
      this.ctx.save();
      this.ctx.rotate((i / 24) * TAU);
      this.ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        this.ctx.beginPath();
        this.ctx.moveTo(r * rnd.in(0.74, 0.9), rnd.in(-0.04, 0.04) * r);
        this.ctx.lineTo(r * rnd.in(0.74, 0.9), rnd.in(-0.04, 0.04) * r);
        this.ctx.stroke();
      }
      this.ctx.restore();
    }
    for (let t = 0; t < 2; t++) {
      this.ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + (t * TAU) / 6 - TAU / 4;
        this.ctx.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
      }
      this.ctx.closePath();
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  /** Bloom, vignette and a little paper grain. The last step of every picture. */
  finish({ bloom = 0.35, vignette = 0.55, grain = 0.045, seed = "grain" } = {}) {
    const copy = this.layer((l) => l.put(this));
    const b = this.layer((l) => {
      l.ctx.filter = "brightness(0.8) contrast(1.7)";
      l.ctx.drawImage(copy.cv, 0, 0, this.W, this.H);
    });
    this.put(b, { op: "screen", a: bloom, blur: 14 });
    const g = this.ctx.createRadialGradient(this.W / 2, this.H * 0.46, Math.min(this.W, this.H) * 0.38, this.W / 2, this.H / 2, Math.hypot(this.W, this.H) * 0.56);
    g.addColorStop(0, alpha(this.pal.ink, 0));
    g.addColorStop(1, alpha(this.pal.ink, vignette));
    this.ctx.fillStyle = g;
    this.ctx.fillRect(0, 0, this.W, this.H);
    const r = rng(seed);
    const n = canvas(256, 256);
    const nx = n.getContext("2d");
    const d = nx.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255;
      d.data[i + 3] = 255;
    }
    nx.putImageData(d, 0, 0);
    this.ctx.save();
    this.ctx.globalCompositeOperation = "overlay";
    this.ctx.globalAlpha = grain * 2;
    this.ctx.fillStyle = this.ctx.createPattern(n, "repeat");
    this.ctx.fillRect(0, 0, this.W, this.H);
    this.ctx.restore();
    return this;
  }
}
