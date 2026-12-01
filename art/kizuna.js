// Kizuna's cards. Each house has its own light: ember, tide, gale, terra, and silver for no house.
import { PROFILE, TAU, alpha, blob, curve, lerp, mix, poly, ribbon, rng } from "./kit.js";
import { dragonHead, fist, fox, hooded, knight, rock, serpent, sword, wing } from "./beings.js";
import { folds, panel } from "./people.js";
import { cast, someone, thing } from "./others.js";

const EMBER = { fill: "#c4303a", shade: "#5d1020", lit: "#ffb08a", belly: "#f2a37c", spine: "#ffe0c8", eye: "#ffd76e", ink: "#16060a" };
const TIDE = { fill: "#2a6cb8", shade: "#0f2c5c", lit: "#a9dcff", belly: "#cdeaff", spine: "#e6f6ff", eye: "#7ff0ff", ink: "#040914" };
const GALE = { fill: "#8fdcc0", shade: "#2c7a70", lit: "#f2fffa", belly: "#eafff6", spine: "#ffffff", eye: "#1fd18f", ink: "#05201f" };
const STONE = { fill: "#8d8f6d", shade: "#43452f", lit: "#d6dab0", ink: "#0d0e08" };
const MOSS = { fill: "#8fae4a", shade: "#48611f", lit: "#d5eb8e", ink: "#0d0e08" };

const hero = (hair, wear, o = {}) => someone({ hair, wear, ...o });

function sky(k, seed, disc = [640, 370, 220], stars = 70) {
  k.backdrop();
  k.stars(stars, seed, 750);
  if (disc) k.signal(...disc, { seed });
}

function ground(k, y, color, seed, rough = 16) {
  const r = rng(seed);
  const pts = [[0, 1000]];
  for (let i = 0; i <= 16; i++) pts.push([i * 62.5, y + r.in(-rough, rough)]);
  pts.push([1000, 1000]);
  k.fill(poly(pts), color);
}

/** Light glinting along a line of water. */
function water(k, y, seed, x = 500, spread = 500, n = 50) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const t = Math.pow(r(), 1.5);
    const yy = y + t * (1000 - y);
    const xx = x + r.in(-1, 1) * spread * (0.3 + t);
    k.line([[xx - r.in(16, 90) * (0.4 + t), yy], [xx + r.in(16, 90) * (0.4 + t), yy]], 2 + t * 8, alpha(r() < 0.3 ? k.pal.hot : k.pal.light, r.in(0.3, 0.95)));
  }
}

function bamboo(k, x, w, color, seed, lean = 0) {
  const r = rng(seed);
  for (let y = 1010, i = 0; y > -60; i++) {
    const h = r.in(110, 160);
    const at = (yy) => x + (lean * Math.pow((1000 - yy) / 1000, 2));
    k.cel(poly([[at(y) - w / 2, y], [at(y) + w / 2, y], [at(y - h) + w / 2, y - h + 5], [at(y - h) - w / 2, y - h + 5]]), { fill: color, shade: mix(color, k.pal.ink, 0.55), by: w * 0.3, line: 3 });
    if (i % 2) for (let j = 0; j < 4; j++) k.fill(ribbon([[at(y), y], [at(y) + Math.sign(lean || 1) * r.in(40, 80), y - r.in(0, 40)], [at(y) + Math.sign(lean || 1) * r.in(100, 180), y + r.in(-30, 40)]], 22, PROFILE.body), mix(color, k.pal.light, 0.3));
    y -= h;
  }
}

function torii(k, x, y, s, color = k.pal.ink) {
  k.at(x, y, () => {
    k.fill(poly([[-190, 0], [-160, -420], [-126, -420], [-150, 0]]), color);
    k.fill(poly([[190, 0], [160, -420], [126, -420], [150, 0]]), color);
    k.fill(poly([[-210, -330], [210, -330], [210, -296], [-210, -296]]), color);
    k.fill(poly([...curve([[-290, -470], [0, -440], [290, -470]], 10), ...curve([[270, -404], [0, -388], [-270, -404]], 10)]), color);
  }, { s });
}

/** A standing figure seen small and dark against the light. pose: up | fallen | stand */
function small(k, x, y, s, color, { cape = true, flip = false, weapon = true } = {}) {
  k.at(x, y, () => {
    if (cape) k.fill(blob([[-20, -250], [40, -240], [130, -120], [230, -60], [150, -20], [60, -30], [0, -60]]), color);
    k.fill(poly(curve([[-30, -250], [-48, -120], [-70, 0], [-30, 0], [-8, -110], [30, 0], [72, 0], [40, -130], [34, -250]], 8)), color);
    k.fill(k.ellipse(2, -284, 34, 38), color);
    for (let i = 0; i < 5; i++) k.fill(ribbon([[6, -300], [40 + i * 8, -320 + i * 8], [84, -330 + i * 22]], 22, PROFILE.taper), color);
    k.fill(ribbon([[-24, -236], [-80, -210], [-120, -260]], 26, PROFILE.limb), color);
    k.fill(ribbon([[28, -236], [60, -180], [30, -130]], 26, PROFILE.limb), color);
    if (weapon) k.fill(poly([[-128, -230], [-114, -236], [-190, -480], [-204, -490]]), color);
  }, { s, flip });
}

function dragon(k, pts, w, c, at, s, o = {}) {
  thing(k, (l) => {
    serpent(l, pts, w, c, { fin: o.fin ?? Math.PI * 0.6, seed: o.seed });
    l.at(at[0], at[1], () => dragonHead(l, c, o), { s, r: at[2] ?? 0, flip: o.flip });
  }, { glow: o.glow ?? 24, size: 8, from: o.from ?? [1, -0.5] });
}

export const KIZUNA = {
  // ---------- Ember ----------
  "cinder-kit"(k) {
    sky(k, "ck", [560, 400, 250]);
    ground(k, 820, k.pal.ink, "ckg");
    thing(k, (l) => l.at(500, 480, () => fox(l, { fill: "#ff7a45", shade: "#a6262c", lit: "#ffd9a8", eye: "#fff1b8", ear: "#5d1020" }, { tails: 1, flame: "#ffb45c" }), { s: 1.12 }), { glow: 40, size: 9 });
    k.fire(720, 850, 300, 240, 5, "ckf");
  },
  "flarecaller-ito"(k) {
    sky(k, "ito", [650, 350, 220]);
    cast(k, hero(["#3a1d1f", "hayate"], ["robe", "#b3283a", "#2a1420", "#ffd9c2"], { male: true, face: "soft", eyeSize: [92, 80], skin: "fair", iris: "#ff8a2a", mouth: "grin", brow: 0.4, over: () => undefined }), { at: [540, 440], s: 0.98 });
    thing(k, (l) => l.at(230, 780, () => fist(l, "#ffe7d9", 1.1), { r: -0.1 }));
    k.fire(225, 700, 130, 300, 5, "itof");
    k.glow(225, 600, 260, k.pal.light, 0.9);
    k.sparks(300, 480, 520, 700, 50, "itos", { size: 8 });
  },
  "ash-dancer"(k) {
    sky(k, "ash", [500, 400, 280]);
    const fan = (l, x, y, r) => l.at(x, y, () => {
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.27;
        l.cel(poly([[0, 0], [Math.cos(a - 0.14) * 250, Math.sin(a - 0.14) * 250], [Math.cos(a) * 268, Math.sin(a) * 268], [Math.cos(a + 0.14) * 250, Math.sin(a + 0.14) * 250]]), { fill: i % 2 ? "#e04438" : "#f7e6dc", shade: i % 2 ? "#7d1226" : "#b98f8d", by: 16, line: 3.4 });
      }
      l.fill(l.ellipse(0, 0, 14), l.pal.ink);
    }, { r });
    thing(k, (l) => fan(l, 170, 620, -0.6));
    thing(k, (l) => fan(l, 840, 600, 0.7));
    cast(k, hero(["#1b1118", "mizuki", "ryuji"], ["robe", "#1d1018", "#f7e6dc", "#d8323c"], {
      skin: "pale", iris: "#ff5a3c", brow: -0.4,
      over(l) {
        const m = { fill: "#fff4ec", shade: "#c9a7a3", by: 12, line: 4 };
        l.cel(poly(curve([[-136, -66], [-60, -82], [20, -84], [140, -70], [142, 20], [110, 76], [40, 84], [-20, 66], [-56, 108], [-92, 78], [-126, 50], [-136, -66]], 10)), m);
        for (const [x, w, s] of [[46, 46, 1], [-86, 32, -1]]) {
          l.fill(panel([[x - w * s, 30], [x, 6], [x + w * s, -14]], [[x + w * 0.7 * s, 22], [x, 36]]), "#1a0508");
          l.fill(l.ellipse(x, 18, 9, 10), "#ff5a3c");
          l.line([[x - w * 0.9 * s, 50], [x, 46], [x + w * 1.1 * s, 16]], 8, "#d8323c");
        }
        l.fill(poly([[-32, -78], [-18, -40], [-34, -10], [-46, -42]]), "#d8323c");
        l.glow(46, 18, 70, "#ff5a3c", 0.8);
      },
    }), { at: [500, 420], s: 0.94 });
    k.wind([[-60, 980], [300, 700], [700, 820], [1060, 420]], 24, 200, "ashw", k.pal.light, 14);
    k.sparks(500, 600, 1000, 700, 70, "ashs", { size: 8 });
  },
  "blazing-ronin"(k) {
    sky(k, "ron", [330, 380, 250]);
    k.burst(330, 900, 200, 1100, 36, "ron", k.pal.mid, 16, [-1.5, 0.1]);
    cast(k, hero(["#2a1a1c", "ryuji", "hayate"], ["robe", "#5d1020", "#1d1018", "#f29a6a"], {
      male: true, face: "sharp", skin: "warm", iris: "#ff8a2a", mouth: "stern", brow: -1, eye: { tilt: 0.8, open: 0.85 }, tilt: -0.1, over: () => undefined,
      behind: (l) => { for (let i = 0; i < 4; i++) l.cel(ribbon([[60, 250], [260, 240 + i * 30], [400, 120 + i * 80], [600, 190 + i * 90]], 110, PROFILE.body), { fill: "#b3283a", shade: "#5d1020", by: 14 }); },
    }), { at: [610, 440], s: 0.94 });
    const along = (t, o) => [lerp(110, 330, t) + o, lerp(960, 60, t)];
    thing(k, (l) => l.at(150, 800, () => sword(l, 760, 46, { steel: "#fff3e0", dark: "#ff8a5c", guard: "#e04438", bend: 30 }), { r: 0.2 }), { glow: 40 });
    const r = rng("ronf");
    for (let i = 0; i < 26; i++) {
      const [x, y] = along(0.18 + (i / 26) * 0.82, r.in(-10, 34));
      k.fill(ribbon([[x, y], [x + r.in(0, 40), y - 50], [x + r.in(-10, 30), y - r.in(90, 170)]], r.in(26, 52), PROFILE.lock), [k.pal.mid, k.pal.light, k.pal.hot][i % 3]);
    }
    k.sparks(330, 500, 600, 900, 60, "rons", { size: 9 });
  },
  "crimson-vanguard"(k) {
    sky(k, "van", [640, 380, 250]);
    k.fire(500, 1020, 1200, 420, 12, "vanf", [k.pal.deep, k.pal.mid, k.pal.light]);
    thing(k, (l) => l.at(540, 440, () => knight(l, { fill: "#c4303a", shade: "#4d0c1a", lit: "#ff9a78", trim: "#ffd9c2" }, { crest: "#ff7a45", slit: "#ffe08a" }), { s: 0.84 }));
    thing(k, (l) => l.at(190, 900, () => {
      l.cel(poly([[-20, 100], [20, 100], [16, -520], [-16, -520]]), { fill: "#4a1a22", shade: "#1d0a0e", by: 10 });
      l.cel(poly([[0, -900], [76, -560], [26, -500], [-26, -500], [-76, -560]]), { fill: "#fff3e0", shade: "#ff8a5c", by: 26, line: 4 });
      l.line([[0, -860], [0, -540]], 8, "#e04438");
    }, { r: 0.16 }), { glow: 46 });
    k.fire(330, 330, 190, 330, 5, "vanl");
    k.sparks(400, 420, 700, 800, 60, "vans", { size: 9 });
  },
  "kurenai-phoenix"(k) {
    sky(k, "phx", [500, 360, 290]);
    for (const s of [false, true]) thing(k, (l) => l.at(s ? 430 : 570, 520, () => wing(l, 640, { fill: "#8a1f2a", mid: "#e04438", lit: "#ffc08a", shade: "#5d1020" }), { flip: s, r: s ? 0.16 : -0.16 }), { glow: 30 });
    cast(k, hero(["#ff6a4d", "rin", "akane"], ["jacket", "#b3283a", "#fff0e6", "#ffd9c2"], { skin: "fair", iris: "#ff8a2a", mouth: "open", brow: 0.4, tilt: -0.1, over: undefined }), { at: [510, 420], s: 0.9 });
    thing(k, (l) => l.at(270, 640, () => {
      l.cel(poly([[-18, 0], [18, 0], [14, 230], [-14, 230]]), { fill: "#24141a", shade: "#0d0507", by: 8 });
      l.cel(l.ellipse(0, -40, 50, 58), { fill: "#ffe0c8", shade: "#b9787a", by: 14, line: 4 });
      for (let i = -2; i < 3; i++) l.line([[-44, -40 + i * 18], [44, -40 + i * 18]], 4, "#b9787a", () => 1);
      l.cel(poly([[-34, 4], [34, 4], [28, 26], [-28, 26]]), { fill: "#e04438", shade: "#7d1226", by: 6 });
      l.at(0, 120, () => fist(l, "#ffe7d9", 0.9));
    }, { r: 0.42 }));
    k.sparks(500, 500, 1000, 900, 90, "phxs", { size: 10 });
  },
  "inferno-wyrm"(k) {
    sky(k, "wyrm", [640, 300, 240]);
    k.mountains(960, 460, "wm", "#1d080c", "#4d0f19", 3);
    k.fire(560, 620, 260, 360, 6, "wyf");
    dragon(k, [[980, 960], [700, 1010], [380, 900], [420, 690], [760, 640], [950, 470], [800, 250], [600, 290]], 190, EMBER, [430, 370, 0.12], 1.12, { glow: 50, seed: "wy" });
    k.fire(90, 640, 200, 240, 5, "wyb");
    k.glow(140, 500, 300, k.pal.light, 0.8);
    k.sparks(500, 500, 1000, 1000, 110, "wys", { size: 11 });
  },
  "flare-lance"(k) {
    sky(k, "lance", null, 160);
    k.mountains(1000, 220, "lm", "#14060a", "#3a0d16", 5);
    const line = [[1080, -40], [160, 800]];
    k.glow(300, 670, 620, k.pal.light, 1);
    const r = rng("ln");
    for (let i = 0; i < 40; i++) {
      const o = r.in(-110, 110);
      const t = r.in(0, 0.35);
      k.fill(ribbon([[lerp(160, 1080, t) + o * 0.5, lerp(800, -40, t) + o * 0.6], [lerp(160, 1080, t + r.in(0.2, 0.6)) + o, lerp(800, -40, t + 0.4) + o * 1.1]], r.in(6, 40), PROFILE.ink), [k.pal.mid, k.pal.light, k.pal.hot][i % 3]);
    }
    k.fill(ribbon(line, 64, PROFILE.ink), k.pal.light);
    thing(k, (l) => l.at(310, 665, () => {
      l.cel(poly([[-330, 0], [-60, -86], [40, -34], [760, -16], [760, 16], [40, 34], [-60, 86]]), { fill: "#fffaf0", shade: "#ffb08a", by: 18, line: 4 });
      l.line([[-270, 0], [0, 0], [740, 0]], 9, "#ff6a4d");
    }, { r: -0.74 }), { glow: 60 });
    k.burst(110, 850, 20, 330, 40, "ln2", k.pal.hot, 12);
  },
  "scorching-wave"(k) {
    sky(k, "sw", [700, 300, 180]);
    const fire = { fill: "#e0442f", shade: "#7a1220", foam: "#ffe3b8" };
    k.wave(700, 560, 1.15, { ...fire, fill: "#a8262c", seed: 3 });
    k.fire(700, 360, 360, 300, 7, "sw1");
    k.wave(380, 590, 1.6, { ...fire, seed: 7 });
    k.fire(360, 320, 460, 250, 9, "sw2");
    ground(k, 900, k.pal.ink, "swg");
    for (const [x, s, f] of [[760, 0.42, true], [850, 0.36, true], [690, 0.34, true]]) small(k, x, 930, s, k.pal.ink, { flip: f });
    k.sparks(500, 450, 1000, 900, 110, "sws", { size: 11 });
  },

  // ---------- Tide ----------
  "tidepool-sprite"(k) {
    sky(k, "sprite", [500, 380, 260]);
    water(k, 780, "spw", 500, 520, 60);
    cast(k, hero(["#6fd0ff", "sora", "rin"], ["tunic", "#1f7fc9", "#cdeeff", "#ffffff"], { skin: "#d9f1ff", skinShade: "#86b9e4", iris: "#1fb5e8", mouth: "open", brow: 0.8, over: undefined, tips: ["#c9f2ff", "#e6faff", "#e6faff"], hairLight: "#ffffff" }), { at: [500, 470], s: 0.88, glow: 24 });
    for (const [x, y, s] of [[210, 820, 0.9], [790, 840, 1]]) {
      for (let i = 0; i < 4; i++) { k.ctx.strokeStyle = alpha(k.pal.hot, 0.9 - i * 0.2); k.ctx.lineWidth = 5 - i; k.ctx.stroke(k.ellipse(x, y, (50 + i * 46) * s, (14 + i * 13) * s)); }
    }
    const r = rng("drops");
    for (let i = 0; i < 26; i++) k.at(r.in(60, 940), r.in(90, 800), () => k.cel(blob([[0, -26], [14, 4], [0, 18], [-14, 4]]), { fill: k.pal.light, shade: k.pal.mid, by: 5, line: 2 }), { s: r.in(0.4, 1.3) });
  },
  "mist-scholar"(k) {
    sky(k, "scholar", [330, 360, 230]);
    cast(k, hero(["#4f6f96", "shion", "sora"], ["robe", "#3c6ea6", "#eaf6ff", "#a9dcff"], { male: true, face: "soft", eyeSize: [88, 70], skin: "pale", iris: "#4aa8e8", mouth: "smile", brow: 0.5, over: undefined, tips: [] }), { at: [520, 400], s: 0.92 });
    thing(k, (l) => l.at(460, 800, () => {
      l.cel(panel([[-380, -70], [-120, -110], [140, -60], [400, -110]], [[400, 60], [140, 110], [-120, 60], [-380, 100]]), { fill: "#f7fcff", shade: "#9cc4e8", by: 22, line: 4 });
      for (const x of [-390, 400]) { l.cel(poly([[x - 22, -120], [x + 22, -120], [x + 22, 130], [x - 22, 130]]), { fill: "#1f5a9a", shade: "#0a1f3f", by: 8 }); }
      const r = rng("scroll");
      for (let i = 0; i < 15; i++) for (let j = 0; j < 4; j++) l.line([[-330 + i * 46 + r.in(-8, 8), -54 + j * 34], [-330 + i * 46 + r.in(0, 20), -34 + j * 34]], 8, i % 4 ? "#2f86c9" : "#0a1f3f");
    }), { glow: 40 });
    for (let i = 0; i < 3; i++) k.wind([[-100, 640 + i * 150], [350, 560 + i * 170], [700, 700 + i * 130], [1100, 600 + i * 150]], 7, 50, "mist" + i, k.pal.light, 18);
  },
  "coral-sentinel"(k) {
    sky(k, "coral", [520, 370, 260]);
    const r = rng("coral");
    const branch = (x, y, a, len, w, d, c) => {
      const [ex, ey] = [x + Math.cos(a) * len, y + Math.sin(a) * len];
      k.cel(ribbon([[x, y], [(x + ex) / 2 + r.in(-12, 12), (y + ey) / 2], [ex, ey]], w, PROFILE.limb), { fill: c, shade: mix(c, k.pal.ink, 0.5), by: w * 0.25, line: 3 });
      if (d) for (const s of [-1, 0, 1]) if (r() < 0.85) branch(ex, ey, a + s * 0.55 + r.in(-0.15, 0.15), len * 0.72, w * 0.66, d - 1, c);
    };
    for (const [x, a] of [[110, -1.5], [880, -1.7], [250, -1.2], [770, -2]]) branch(x, 1010, a, 220, 54, 3, "#2f78b8");
    thing(k, (l) => l.at(540, 440, () => {
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) l.cel(ribbon([[10 + s * (50 + i * 22), -190], [10 + s * (110 + i * 34), -290 + i * 20], [10 + s * (150 + i * 60), -400 + i * 76]], 44, PROFILE.limb), { fill: "#ff9d9d", shade: "#a04a6a", by: 8 });
      knight(l, { fill: "#e88b96", shade: "#7a3f66", lit: "#ffd3d3", trim: "#cdeaff" }, { slit: "#7ff0ff" });
    }, { s: 0.78 }));
    thing(k, (l) => l.at(300, 700, () => {
      const ribs = Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1.02 + (i / 10) * 0.96); return [Math.cos(a) * 270, Math.sin(a) * 300 + 130]; });
      l.cel(blob([[0, 210], ...ribs.map(([x, y]) => [x * 1.04, y * 1.04])]), { fill: "#eaf6ff", shade: "#6fa3d6", by: 30, line: 5 });
      for (const [x, y] of ribs) l.line([[0, 190], [x * 0.5, y * 0.55 + 60], [x * 0.94, y * 0.94]], 12, "#4a86c4");
      l.cel(l.ellipse(0, 190, 48, 36), { fill: "#a9dcff", shade: "#2f78b8", by: 8, line: 4 });
    }, { r: -0.1 }), { glow: 24 });
    for (let i = 0; i < 26; i++) { const [x, y, z] = [r.in(0, 1000), r.in(0, 1000), r.in(4, 20)]; k.ctx.strokeStyle = alpha(k.pal.hot, 0.8); k.ctx.lineWidth = 3; k.ctx.stroke(k.ellipse(x, y, z)); k.fill(k.ellipse(x - z * 0.3, y - z * 0.3, z * 0.2), k.pal.hot); }
  },
  "riptide-duelist"(k) {
    sky(k, "rip", [640, 350, 230]);
    k.wave(880, 800, 1.1, { seed: 11, flip: true });
    cast(k, hero(["#cfe4f7", "knot", "slick"], ["coat", "#22356f", "#eaf6ff", "#7cc8ff"], { male: true, face: "sharp", skin: "fair", iris: "#2f86e0", mouth: "smirk", brow: -0.5, eye: { tilt: 0.7, open: 0.9 }, tilt: -0.06 }), { at: [560, 420], s: 0.94 });
    const blade = [[220, 860], [190, 640], [260, 430], [170, 200], [230, 40]];
    for (const [o, w, c] of [[0, 110, alpha(k.pal.light, 0.5)], [0, 70, "#2a6cb8"], [6, 44, k.pal.light], [12, 16, k.pal.hot]]) k.fill(ribbon(blade.map(([x, y]) => [x + o, y]), w, PROFILE.body), c);
    for (let i = 0; i < 3; i++) k.fill(ribbon(curve([[300, 780 - i * 190], [130, 720 - i * 190], [120, 640 - i * 190], [290, 620 - i * 190]], 10), 22, PROFILE.ink, 1), i % 2 ? k.pal.hot : k.pal.light);
    thing(k, (l) => l.at(220, 850, () => { l.cel(panel([[-110, -20], [0, -70], [110, -20]], [[110, 10], [0, -24], [-110, 10]]), { fill: "#eaf6ff", shade: "#7aa6d6", by: 8 }); l.at(0, 60, () => fist(l, "#22356f", 1)); }));
    k.sparks(230, 480, 360, 800, 50, "rips", { size: 8, rise: 0 });
  },
  "moonwell-priestess"(k) {
    sky(k, "moon", [500, 330, 280], 140);
    water(k, 800, "mw", 500, 420, 70);
    cast(k, hero(["#eef4ff", "mizuki", "shion"], ["robe", "#8fb4e6", "#ffffff", "#2f5fa8"], { skin: "pale", iris: "#6f8fff", mouth: "calm", brow: 0.5, eye: { open: 0.74 }, over(l) { l.cel(blob([[-30, -150], [0, -186], [30, -150], [0, -176]]), { fill: "#ffffff", shade: "#8fb4e6", by: 4 }); } }), { at: [540, 440], s: 0.9, glow: 20 });
    thing(k, (l) => l.at(220, 560, () => {
      l.cel(poly([[-13, -220], [13, -220], [16, 500], [-16, 500]]), { fill: "#eaf2ff", shade: "#6f8fc4", by: 8 });
      const c = (r, x) => Array.from({ length: 22 }, (_, i) => { const a = -0.95 + (i / 21) * (TAU - 1.5); return [x + Math.cos(a) * r, -330 + Math.sin(a) * r]; });
      l.cel(poly([...c(124, 0), ...c(92, 34).reverse()]), { fill: "#ffffff", shade: "#8fb4e6", by: 12, line: 4 });
      l.fill(l.ellipse(10, -330, 26), "#cdeaff");
      l.glow(10, -330, 200, k.pal.light, 1);
    }, { r: -0.05 }), { glow: 30 });
    k.sparks(500, 500, 900, 900, 40, "mws", { size: 6, rise: 0 });
  },
  "abyss-leviathan"(k) {
    sky(k, "lev", [640, 290, 230], 120);
    k.fill(poly([[0, 720], [1000, 720], [1000, 1000], [0, 1000]]), k.pal.deep);
    water(k, 730, "levw", 640, 300, 60);
    dragon(k, [[960, 1060], [990, 760], [840, 640], [720, 820], [640, 1060]], 130, TIDE, [-900, 0], 0.1, { seed: "l1", glow: 10 });
    dragon(k, [[470, 1100], [520, 860], [740, 700], [850, 470], [700, 250], [560, 300]], 220, TIDE, [390, 390, 0.06], 1.2, { glow: 40, seed: "l2" });
    k.wave(260, 960, 0.9, { seed: 5 });
    k.wave(800, 1020, 0.95, { seed: 8, flip: true });
    k.sparks(500, 500, 1000, 800, 60, "levs", { size: 7, rise: 0 });
  },
  undertow(k) {
    k.backdrop("#0f3a6e", "#030814");
    k.glow(500, 60, 620, k.pal.light, 0.9);
    const r = rng("under");
    for (let i = 0; i < 90; i++) {
      const start = r.in(0, TAU);
      const d = r.in(70, 620);
      const pts = Array.from({ length: 10 }, (_, j) => { const a = start + j * 0.16; const q = d * (1 - j * 0.035); return [500 + Math.cos(a) * q, 490 + Math.sin(a) * q * 0.62]; });
      k.fill(ribbon(pts, (6 + d * 0.05) * r.in(0.4, 1.4), PROFILE.ink, 4), alpha([k.pal.mid, k.pal.light, k.pal.hot][i % 3], 0.35 + (d / 620) * 0.6));
    }
    k.fill(k.ellipse(500, 490, 84, 52), k.pal.ink);
    thing(k, (l) => l.at(500, 560, () => small(l, 0, 0, 0.8, "#0b1d38", { weapon: false }), { r: 2.5 }), { size: 12 });
    for (let i = 0; i < 30; i++) { k.ctx.strokeStyle = alpha(k.pal.hot, 0.8); k.ctx.lineWidth = 2.5; k.ctx.stroke(k.ellipse(500 + r.in(-200, 200), r.in(60, 480), r.in(3, 15))); }
  },
  "tidal-insight"(k) {
    k.backdrop("#0a1f3f", "#5fa8e0");
    k.signal(500, 420, 200, { seed: 4 });
    k.fill(poly([[0, 480], [1000, 480], [1000, 1000], [0, 1000]]), "#0c2750");
    water(k, 490, "ti", 500, 260, 30);
    k.fill(poly([...curve([[0, 640], [300, 590], [640, 650], [1000, 600]], 10), [1000, 1000], [0, 1000]]), "#1a3558");
    k.line([[-20, 640], [300, 590], [640, 650], [1020, 600]], 22, k.pal.hot, () => 1);
    k.glow(500, 800, 460, k.pal.light, 0.8);
    k.seal(500, 800, 330, "tide", k.pal.hot, 0.46);
    k.seal(500, 800, 200, "tide2", k.pal.light, 0.46);
    k.sparks(500, 700, 700, 500, 50, "tis", { size: 8 });
  },
  "healing-rain"(k) {
    sky(k, "heal", [500, 360, 220], 30);
    k.fill(poly([[0, 800], [1000, 800], [1000, 1000], [0, 1000]]), "#0a1a34");
    torii(k, 500, 860, 1.25, "#071226");
    water(k, 830, "healw", 500, 500, 50);
    const r = rng("rain");
    for (let i = 0; i < 150; i++) {
      const [x, y, l] = [r.in(-50, 1050), r.in(-50, 900), r.in(30, 110)];
      k.fill(ribbon([[x, y], [x - l * 0.16, y + l]], r.in(2, 7), PROFILE.ink), alpha(i % 3 ? k.pal.light : k.pal.hot, r.in(0.4, 1)));
    }
    for (let i = 0; i < 12; i++) { k.ctx.strokeStyle = alpha(k.pal.hot, 0.8); k.ctx.lineWidth = 3; k.ctx.stroke(k.ellipse(r.in(60, 940), r.in(850, 970), r.in(20, 60), r.in(5, 14))); }
    k.sparks(500, 760, 900, 300, 36, "heals", { size: 9 });
  },

  // ---------- Gale ----------
  "breeze-runner"(k) {
    sky(k, "breeze", [650, 350, 220]);
    k.wind([[1100, 900], [700, 620], [300, 560], [-100, 120]], 30, 360, "br", k.pal.light, 14);
    cast(k, hero(["#2f8f7c", "knot", "akane"], ["jacket", "#f2fffa", "#2f7f74", "#58c79a"], { skin: "warm", iris: "#25b56c", mouth: "grin", brow: 0.2, tilt: -0.16, streak: { hair: "#a6f0d8", hairShade: "#4fa383", hairLight: "#ffffff" } }), { at: [490, 430], s: 0.95 });
    k.wind([[1100, 760], [520, 900], [-100, 820]], 14, 110, "br2", k.pal.hot, 13);
  },
  "kite-archer"(k) {
    k.backdrop("#0d2b2b", "#4fa896");
    k.signal(680, 320, 180, { seed: 6 });
    for (const [x, y, w, s] of [[160, 860, 600, "a"], [860, 900, 640, "b"], [500, 980, 900, "c"]]) k.cloud(x, y, w, "ka" + s, "#eafff6", "#58a895");
    thing(k, (l) => {
      l.cel(poly([[500, 60], [930, 520], [500, 900], [70, 520]]), { fill: "#f2fffa", shade: "#8fc9b8", by: 40, line: 5 });
      l.cel(poly([[500, 60], [930, 520], [500, 520]]), { fill: "#58c79a", shade: "#23735d", by: 20, line: 4 });
      l.cel(poly([[70, 520], [500, 520], [500, 900]]), { fill: "#58c79a", shade: "#23735d", by: 20, line: 4 });
      l.line([[500, 60], [500, 900]], 12, "#23453f", () => 1);
      l.line([[70, 520], [930, 520]], 12, "#23453f", () => 1);
    });
    cast(k, hero(["#23453f", "ryuji", "mizuki"], ["robe", "#23735d", "#eafff6", "#a6f0d8"], { skin: "fair", iris: "#1fa876", mouth: "calm", brow: -0.4, eye: { tilt: 0.5, open: 0.9 }, over: undefined }), { at: [550, 430], s: 0.82 });
    thing(k, (l) => {
      l.cel(ribbon([[250, 160], [130, 320], [110, 520], [140, 700], [260, 860]], 34, PROFILE.body), { fill: "#f2fffa", shade: "#58a895", by: 8, line: 4 });
      l.line([[250, 166], [430, 520], [260, 854]], 5, "#ffffff", () => 1);
      l.cel(poly([[40, 506], [430, 512], [430, 528], [40, 530]]), { fill: "#23453f", shade: "#0d2b2b", by: 4 });
      l.cel(poly([[-10, 518], [70, 484], [56, 518], [70, 552]]), { fill: "#ffffff", shade: "#8fc9b8", by: 6 });
      l.at(132, 520, () => fist(l, "#ffe7d9", 0.62));
    }, { glow: 18 });
    k.wind([[1100, 240], [500, 160], [-100, 340]], 12, 130, "kaw", k.pal.hot, 11);
  },
  "gust-courier"(k) {
    sky(k, "gust", [330, 350, 210]);
    k.city(1000, 360, "gc", { fill: "#081b1d", on: 0.3, edge: alpha("#a6f0d8", 0.5) });
    cast(k, hero(["#eafff6", "hayate", "hayate"], ["jacket", "#2f7f74", "#f2fffa", "#a6f0d8"], { male: true, skin: "tan", iris: "#25b56c", mouth: "grin", brow: 0.3, flip: true, tilt: -0.12 }), { at: [560, 390], s: 0.86 });
    thing(k, (l) => l.at(500, 830, () => {
      l.cel(poly(curve([[-420, -20], [-340, 30], [0, 50], [340, 30], [440, -50], [380, 60], [0, 100], [-380, 80], [-420, -20]], 10)), { fill: "#f2fffa", shade: "#58a895", by: 16, line: 5 });
      l.line([[-340, 56], [0, 76], [350, 46]], 10, "#23735d");
      for (const x of [-230, 230]) { l.cel(l.ellipse(x, 104, 70, 20), { fill: "#a6f0d8", shade: "#2f7f74", by: 6 }); l.glow(x, 120, 170, k.pal.light, 1); }
    }, { r: -0.1 }), { glow: 24 });
    for (let i = 0; i < 2; i++) k.wind([[1100, 820 + i * 80], [500, 920 + i * 40], [-100, 900 + i * 60]], 14, 60, "gcw" + i, i ? k.pal.hot : k.pal.light, 15);
  },
  "hien-twin-blade"(k) {
    sky(k, "hien", [500, 360, 250]);
    for (const [r, s] of [[0.72, 1], [-0.72, -1]]) thing(k, (l) => l.at(500 - s * 330, 900, () => sword(l, 720, 46, { guard: "#58c79a", dark: "#7fc4b0", bend: -20 * s }), { r }), { glow: 24 });
    cast(k, hero(["#1b3a38", "akane", "ryuji"], ["robe", "#2f7f74", "#f2fffa", "#a6f0d8"], {
      male: true, face: "sharp", skin: "fair", iris: "#25b56c", mouth: "smirk", brow: -0.8, eye: { tilt: 0.8 },
      hold(l) {
        for (let i = 0; i < 3; i++) l.cel(ribbon([[90, 240 + i * 10], [260, 200 + i * 40], [380, 70 + i * 70], [600, 130 + i * 90]], 84, PROFILE.body), { fill: ["#7fdcb8", "#a6f0d8", "#58c79a"][i], shade: "#2c7a70", by: 12 });
        l.cel(blob([[-110, 200], [0, 262], [130, 204], [150, 262], [20, 330], [-130, 270]]), { fill: "#a6f0d8", shade: "#3f9c86", by: 14, line: 4 });
        folds(l, [[[-70, 246], [0, 290], [60, 290]], [[110, 240], [60, 286], [20, 300]]], "#2c7a70", 7);
      },
    }), { at: [490, 420], s: 0.9 });
    k.wind([[1100, 200], [500, 620], [-100, 900]], 14, 260, "hw", k.pal.hot, 9);
  },
  "storm-falcon"(k) {
    sky(k, "falcon", null);
    for (const [x, y, w, s] of [[180, 120, 700, "a"], [840, 170, 700, "b"]]) k.cloud(x, y, w, "sf" + s, "#4fa896", "#16423f");
    k.lightning(200, 200, 90, 1000, "f1", { w: 8 });
    k.lightning(820, 220, 930, 1000, "f2", { w: 9 });
    k.glow(500, 480, 560, k.pal.light, 0.7);
    const c = { fill: "#1d5a58", mid: "#3f9c8c", lit: "#eafff6", shade: "#0d2b2b" };
    for (const s of [false, true]) thing(k, (l) => l.at(s ? 440 : 560, 420, () => wing(l, 560, c), { flip: s, r: s ? 0.5 : -0.5 }), { glow: 22 });
    thing(k, (l) => l.at(500, 470, () => {
      for (let i = 0; i < 5; i++) l.cel(ribbon([[(i - 2) * 24, -150], [(i - 2) * 50, -270], [(i - 2) * 86, -400]], 70, PROFILE.body), { fill: i % 2 ? "#3f9c8c" : "#1d5a58", shade: "#0d2b2b", by: 8 });
      l.cel(blob([[0, -210], [110, -90], [104, 80], [0, 170], [-104, 80], [-110, -90]]), { fill: "#2f7f74", shade: "#0d2b2b", lit: "#a6f0d8", by: 24, line: 4 });
      for (let i = 0; i < 12; i++) l.line([[-60 + (i % 4) * 40, -100 + Math.floor(i / 4) * 60], [-50 + (i % 4) * 40, -70 + Math.floor(i / 4) * 60], [-40 + (i % 4) * 40, -100 + Math.floor(i / 4) * 60]], 7, "#a6f0d8");
      l.cel(blob([[0, 60], [92, 110], [96, 200], [50, 270], [-50, 270], [-96, 200], [-92, 110]]), { fill: "#f2fffa", shade: "#7fc4b0", by: 18, line: 4 });
      l.cel(panel([[-44, 240], [0, 216], [44, 240]], [[30, 300], [0, 372], [-30, 300]]), { fill: "#2a3f3d", shade: "#0d1a19", lit: "#a6f0d8", by: 10, line: 4 });
      for (const s of [-1, 1]) {
        l.fill(panel([[s * 18, 214], [s * 50, 176], [s * 92, 156]], [[s * 84, 196], [s * 50, 214]]), "#05201f");
        l.fill(l.ellipse(s * 56, 186, 11, 10), "#d9fff3");
        l.glow(s * 56, 186, 90, "#a6f0d8", 1);
        l.line([[s * 14, 196], [s * 54, 154], [s * 100, 140]], 11, "#1d5a58");
      }
    }, { s: 1.05 }), { glow: 20 });
    for (let i = 0; i < 5; i++) k.lightning(500 + (i - 2) * 130, 420, 500 + (i - 2) * 250, 900, "fl" + i, { w: 4, forks: 2 });
  },
  "skyrend-tengu"(k) {
    sky(k, "tengu", [500, 360, 270]);
    for (const s of [false, true]) thing(k, (l) => l.at(s ? 420 : 580, 560, () => wing(l, 620, { fill: "#12201f", mid: "#1d3634", lit: "#3f6f69", shade: "#050d0d" }), { flip: s, r: s ? 0.1 : -0.1 }));
    cast(k, hero(["#e6efe9", "akane"], ["robe", "#16423f", "#f2fffa", "#c4303a"], {
      male: true, skin: "#c4303a", skinShade: "#6b1322", iris: "#ffe08a", mouth: "stern", brow: -1, browWidth: 2, face: "sharp", streak: undefined, eye: { tilt: 1, open: 0.8 },
      over(l) {
        // the long nose
        l.cel(ribbon([[-40, 66], [-170, 64], [-330, 34]], 62, (t) => lerp(1, 0.62, t)), { fill: "#d8404a", shade: "#7d1226", lit: "#ff9a8c", by: 12, edge: 5, line: 4.5 });
        l.cel(l.ellipse(-332, 34, 19), { fill: "#d8404a", shade: "#7d1226", by: 6, line: 4 });
        l.cel(poly([[-40, -190], [40, -200], [52, -262], [4, -288], [-46, -252]]), { fill: "#12201f", shade: "#050d0d", lit: "#a6f0d8", by: 10 });
        for (const x of [-118, -60, 0]) l.line([[x, 98], [x - 12, 128], [x - 4, 150]], 5, "#7d1226");
      },
    }), { at: [580, 430], s: 0.86 });
    thing(k, (l) => l.at(140, 560, () => {
      l.cel(poly([[-14, -330], [14, -330], [16, 500], [-16, 500]]), { fill: "#5a6b58", shade: "#23302b", by: 8 });
      for (let i = 0; i < 4; i++) { const a = -2.4 + i * 0.54; l.ctx.strokeStyle = "#f2fffa"; l.ctx.lineWidth = 9; l.ctx.stroke(l.ellipse(Math.cos(a) * 74, -350 + Math.sin(a) * 74, 38)); }
      l.cel(poly([[0, -490], [26, -410], [0, -330], [-26, -410]]), { fill: "#f2fffa", shade: "#7fc4b0", by: 8 });
    }, { r: 0.1 }));
    k.wind([[1100, 980], [500, 840], [-100, 940]], 14, 100, "tw", k.pal.hot, 12);
    const r = rng("feathers");
    for (let i = 0; i < 12; i++) k.at(r.in(0, 1000), r.in(0, 1000), () => k.cel(ribbon([[0, 0], [30, -10], [70, 6]], 18, PROFILE.body), { fill: "#1d3634", shade: "#050d0d", lit: k.pal.light, by: 3, edge: 2, line: 2 }), { r: r.in(0, TAU), s: r.in(0.6, 1.3) });
  },
  "tempest-dragon"(k) {
    k.backdrop("#0d2b2b", "#3f9c8c");
    k.signal(330, 300, 200, { seed: 6 });
    const r = rng("eye");
    for (let i = 0; i < 80; i++) { const a0 = r.in(0, TAU); const d = r.in(180, 640); k.fill(ribbon(Array.from({ length: 8 }, (_, j) => { const a = a0 + j * 0.14; return [520 + Math.cos(a) * d, 900 + Math.sin(a) * d * 0.3]; }), r.in(6, 34), PROFILE.ink, 4), alpha(["#eafff6", "#a6f0d8", "#2f7f74"][i % 3], 0.85)); }
    dragon(k, [[60, 900], [300, 1010], [620, 940], [560, 740], [300, 700], [220, 500], [420, 330], [560, 330]], 190, GALE, [700, 400, -0.06], 1.06, { glow: 40, seed: "td", flip: true, from: [-1, -0.5] });
    for (const [x, y, w, s] of [[140, 990, 640, "a"], [880, 1000, 700, "b"]]) k.cloud(x, y, w, "tc" + s, "#f7fffc", "#7fc4b0");
    k.lightning(860, 0, 940, 640, "td", { w: 8 });
    k.lightning(120, 0, 60, 520, "td2", { w: 6 });
  },
  "second-wind"(k) {
    sky(k, "second", [500, 420, 280]);
    ground(k, 850, k.pal.ink, "sg");
    k.burst(500, 860, 100, 800, 50, "sec", k.pal.light, 11, [-2.5, -0.64]);
    for (let j = 0; j < 4; j++) {
      const pts = Array.from({ length: 34 }, (_, i) => { const t = i / 33; const a = t * 9 + j * 1.6; const d = 300 * (1 - t * 0.62); return [500 + Math.cos(a) * d, 900 - t * 780 + Math.sin(a) * d * 0.24]; });
      k.fill(ribbon(pts, 30, PROFILE.ink, 3), j % 2 ? k.pal.hot : k.pal.light);
    }
    thing(k, (l) => small(l, 500, 800, 1.35, "#0a2422"), { size: 14, glow: 40 });
    k.sparks(500, 500, 700, 800, 60, "secs", { size: 9, rise: -2 });
  },
  cyclone(k) {
    k.backdrop("#071a1a", "#2c7a70");
    k.signal(500, 260, 170, { seed: 4 });
    for (const [x, w, c, l] of [[70, 44, "#2c7a52", -90], [190, 32, "#1d5a40", -130], [880, 46, "#2c7a52", 110], [770, 30, "#1d5a40", 150], [960, 36, "#174a36", 60], [20, 30, "#174a36", -50]]) bamboo(k, x, w, c, "b" + x, l);
    const r = rng("cyc");
    k.glow(500, 560, 480, k.pal.light, 0.8);
    for (let i = 0; i < 150; i++) {
      const t = r();
      const y = 980 - t * 900;
      const d = 60 + Math.pow(t, 1.3) * 330;
      const a0 = r.in(0, TAU);
      const cx = 500 + Math.sin(t * 5) * 36;
      k.fill(ribbon(Array.from({ length: 8 }, (_, j) => { const a = a0 + j * 0.22; return [cx + Math.cos(a) * d, y + Math.sin(a) * d * 0.22]; }), r.in(5, 26), PROFILE.ink, 4), alpha(["#ffffff", "#d9fff3", "#7fdcb8", "#2f7f74"][i % 4], 0.85));
    }
    for (let i = 0; i < 30; i++) k.at(r.in(60, 940), r.in(60, 960), () => k.fill(ribbon([[0, 0], [30, -8], [64, 4]], 13, PROFILE.body), i % 2 ? "#7fdcb8" : "#1d5a40"), { r: r.in(0, TAU) });
  },

  // ---------- Terra ----------
  "pebble-golem"(k) {
    sky(k, "pebble", [520, 390, 250]);
    ground(k, 850, k.pal.ink, "pg");
    thing(k, (l) => {
      rock(l, 400, 850, 80, "pf1", STONE, 0.7);
      rock(l, 610, 850, 84, "pf2", STONE, 0.7);
      rock(l, 200, 640, 88, "ph1", STONE);
      rock(l, 806, 650, 92, "ph2", STONE);
      rock(l, 500, 560, 290, "pbody", { ...STONE, fill: "#9c9e7a" }, 0.96);
      for (let i = 0; i < 9; i++) l.cel(blob([[280 + i * 50, 360 - Math.sin((i / 8) * Math.PI) * 120], [310 + i * 50, 300 - Math.sin((i / 8) * Math.PI) * 110], [350 + i * 48, 350 - Math.sin((i / 8) * Math.PI) * 110], [320 + i * 48, 410 - Math.sin((i / 8) * Math.PI) * 100]]), { ...MOSS, by: 10, line: 3 });
      for (const a of [-0.5, 0.4]) { l.line([[500, 250], [500 + a * 60, 190], [500 + a * 140, 160]], 10, "#48611f"); l.cel(blob([[500 + a * 130, 170], [500 + a * 190, 110], [500 + a * 270, 130], [500 + a * 210, 180]]), { ...MOSS, by: 6, line: 3 }); }
      for (const x of [400, 590]) {
        l.fill(l.ellipse(x, 540, 46, 52), "#14150d");
        l.fill(l.ellipse(x, 544, 30, 36), "#e9f59a");
        l.fill(l.ellipse(x - 10, 528, 12), "#ffffff");
        l.glow(x, 544, 120, "#e9f59a", 0.8);
      }
      l.line([[450, 650], [495, 676], [540, 650]], 11, "#14150d");
    });
    k.sparks(500, 500, 800, 700, 40, "pgs", { size: 8 });
  },
  "grove-warden"(k) {
    sky(k, "grove", [640, 360, 230]);
    for (const [x, w] of [[40, 130], [960, 150], [190, 60], [840, 70]]) k.cel(poly([[x - w / 2 - 20, 1000], [x - w / 2, 0], [x + w / 2, 0], [x + w / 2 + 30, 1000]]), { fill: "#2a2a14", shade: "#101008", by: 24, line: 4 });
    thing(k, (l) => l.at(560, 440, () => {
      for (const s of [-1, 1]) for (const [a, b] of [[[220, -330], [330, -420]], [[170, -380], [190, -500]]]) l.cel(ribbon([[10 + s * 80, -190], [10 + s * 160, -290], [10 + s * a[0], a[1]], [10 + s * b[0], b[1]]], 46, PROFILE.taper), { fill: "#a8794a", shade: "#543319", by: 8 });
      knight(l, { fill: "#8a6238", shade: "#3d2713", lit: "#cf9d63", trim: "#8fae4a" }, { slit: "#e9f59a" });
      for (let i = 0; i < 14; i++) l.at(10 + (i - 7) * 48, 280 + Math.abs(i - 7) * 14, () => l.cel(blob([[0, 0], [26, -22], [70, -8], [36, 18]]), { ...MOSS, by: 5, line: 2.6 }), { r: (i - 7) * 0.3 });
    }, { s: 0.8 }));
    thing(k, (l) => l.at(250, 650, () => {
      l.cel(poly([[-170, -330], [170, -330], [190, 360], [-190, 360]]), { fill: "#a8794a", shade: "#543319", by: 34, line: 5 });
      for (const x of [-90, 0, 90]) l.line([[x, -326], [x + 6, 0], [x, 356]], 8, "#3d2713", () => 1);
      for (const y of [-240, 220]) l.cel(poly([[-190, y], [190, y], [190, y + 50], [-190, y + 50]]), { fill: "#6f7f35", shade: "#3a4220", by: 10 });
      l.cel(blob([[0, -120], [70, -20], [30, 90], [0, 130], [-30, 90], [-70, -20]]), { ...MOSS, by: 14, line: 4 });
      l.line([[0, -100], [0, 110]], 6, "#48611f");
    }, { r: -0.04 }));
    k.sparks(500, 500, 1000, 900, 50, "gws", { size: 8 });
  },
  "stonefist-monk"(k) {
    sky(k, "monk", [500, 350, 260]);
    k.mountains(1000, 420, "mk", "#1b1d0f", "#5d6230", 4);
    cast(k, hero(["#2a2118", "knot", "slick"], ["robe", "#b8744a", "#5d3a22", "#efe3b8"], { male: true, face: "broad", skin: "tan", iris: "#9a7a2a", mouth: "stern", brow: -0.6, browWidth: 1.3, neck: 1.7 }), { at: [500, 400], s: 0.84 });
    for (const [x, y, s] of [[210, 760, 1], [800, 780, -1]]) thing(k, (l) => {
      rock(l, x + s * 90, y + 130, 120, "g" + s, STONE);
      rock(l, x, y, 150, "f" + s, { ...STONE, fill: "#a3a581" }, 0.92);
      for (let i = 0; i < 4; i++) rock(l, x - 96 + i * 64, y - 84 + Math.abs(i - 1.5) * 12, 44, "k" + i + s, STONE, 1.2);
      l.glow(x, y, 150, "#e9f59a", 0.5);
    }, { glow: 14 });
    k.burst(505, 800, 30, 120, 20, "mkb", k.pal.hot, 8);
  },
  "root-shaman"(k) {
    sky(k, "root", [340, 350, 230]);
    cast(k, hero(["#e4e2d4", "rin", "sora"], ["robe", "#55612c", "#d8c9a0", "#b8744a"], { skin: "tan", iris: "#e0a83a", mouth: "calm", brow: 0.4, eye: { open: 0.72 }, over: undefined, tips: [], marks(l) {
      for (const pts of [[[92, 62], [112, 58], [126, 48]], [[90, 76], [110, 78], [124, 72]], [[-112, 64], [-120, 58], [-124, 50]], [[-12, 118], [2, 140], [0, 164]], [[-80, 118], [-88, 138], [-82, 156]]]) l.line(pts, 4, alpha("#6b3a22", 0.7));
      for (const x of [20, 70]) l.cel(poly([[x - 9, 76], [x + 9, 76], [x, 104]]), { fill: "#8fae4a", shade: "#48611f", by: 3, line: 2 });
    } }), { at: [460, 430], s: 0.94 });
    thing(k, (l) => {
      const bark = { fill: "#8a6238", shade: "#3d2713", lit: "#cf9d63", by: 10, edge: 4, line: 4 };
      for (let i = 0; i < 7; i++) l.cel(ribbon([[800, 800], [800 + (i - 3) * 30, 900], [800 + (i - 3) * 90, 1010]], 44, PROFILE.limb), bark);
      l.cel(ribbon([[800, 960], [830, 640], [780, 400], [820, 260]], 48, PROFILE.limb), bark);
      for (let i = 0; i < 6; i++) { const a = -2.6 + i * 0.42; l.cel(ribbon([[815, 280], [815 + Math.cos(a) * 80, 260 + Math.sin(a) * 60], [815 + Math.cos(a + 0.5) * 130, 210 + Math.sin(a + 0.4) * 130]], 30, PROFILE.taper), bark); }
      l.cel(l.ellipse(816, 190, 46), { fill: "#f3ffb0", shade: "#8fae4a", by: 12, line: 4 });
      l.glow(816, 190, 260, "#e9f59a", 1);
    }, { glow: 16 });
    k.sparks(800, 300, 400, 500, 50, "rss", { size: 9 });
  },
  "iron-oath-knight"(k) {
    sky(k, "oath", [500, 350, 270]);
    k.mountains(1000, 260, "ok", "#14160b", "#4d5226", 6);
    thing(k, (l) => l.at(500, 420, () => knight(l, { fill: "#b98a55", shade: "#4a3018", lit: "#f3d3a0", trim: "#e8ead0" }, { horns: 1, slit: "#f3ffb0" }), { s: 0.82 }));
    thing(k, (l) => l.at(500, 760, () => {
      l.cel(poly(curve([[-250, -190], [0, -240], [250, -190], [260, 40], [170, 230], [0, 350], [-170, 230], [-260, 40], [-250, -190]], 10)), { fill: "#c99a62", shade: "#5a3a1e", lit: "#ffe3b0", by: 36, edge: 10, line: 6 });
      l.cel(poly(curve([[-196, -146], [0, -184], [196, -146], [204, 30], [130, 180], [0, 276], [-130, 180], [-204, 30], [-196, -146]], 10)), { fill: "#55612c", shade: "#2a3016", by: 24, line: 5 });
      l.cel(poly([[0, -130], [40, 10], [0, 220], [-40, 10]]), { fill: "#f3f5dc", shade: "#a3a581", by: 12, line: 4 });
      l.cel(poly([[-130, -40], [0, -66], [130, -40], [0, -14]]), { fill: "#f3f5dc", shade: "#a3a581", by: 8, line: 4 });
    }), { glow: 24 });
    k.burst(500, 1000, 200, 640, 40, "ob", k.pal.light, 10, [-3, -0.1]);
  },
  "mountain-titan"(k) {
    sky(k, "titan", [500, 280, 230]);
    k.mountains(760, 300, "mt0", "#33371b", "#6f7438", 6);
    thing(k, (l) => {
      rock(l, 130, 640, 190, "a1", STONE, 1.3);
      rock(l, 870, 650, 200, "a2", STONE, 1.3);
      rock(l, 500, 800, 400, "body", STONE, 0.86);
      rock(l, 260, 420, 180, "s1", { ...STONE, fill: "#9c9e7a" }, 0.8);
      rock(l, 740, 430, 190, "s2", { ...STONE, fill: "#9c9e7a" }, 0.8);
      rock(l, 500, 400, 180, "head", { ...STONE, fill: "#a8aa86" }, 1.06);
      l.cel(poly([[350, 350], [500, 390], [650, 350], [640, 396], [500, 430], [360, 396]]), { ...STONE, by: 10 });
      for (const s of [-1, 1]) { l.fill(poly([[500 + s * 30, 432], [500 + s * 116, 400], [500 + s * 104, 440], [500 + s * 40, 456]]), "#f3ffb0"); l.glow(500 + s * 74, 432, 150, "#e9f59a", 1); }
      l.line([[430, 520], [500, 506], [570, 520]], 16, "#14150d");
      const r = rng("trees");
      for (let i = 0; i < 24; i++) {
        const left = i % 2;
        const x = (left ? 260 : 740) + r.in(-150, 150);
        const y = 320 + Math.abs(x - (left ? 260 : 740)) * 0.5;
        l.at(x, y, () => { for (let j = 0; j < 3; j++) l.cel(poly([[0, -110 + j * 26], [34 + j * 8, -40 + j * 30], [-34 - j * 8, -40 + j * 30]]), { ...MOSS, fill: "#6f8f35", by: 8, line: 2.6 }); }, { s: r.in(0.5, 1) });
      }
    });
    for (const [x, y, w, s] of [[120, 900, 560, "a"], [880, 910, 560, "b"], [500, 980, 800, "c"]]) k.cloud(x, y, w, "mtc" + s, "#e3e8bd", "#8a8f5a");
  },
  "ancient-treant"(k) {
    sky(k, "treant", [500, 330, 300]);
    const bark = { fill: "#7d5730", shade: "#341f0e", lit: "#c99a62", by: 20, edge: 6, line: 4.5 };
    thing(k, (l) => {
      for (let i = 0; i < 9; i++) l.cel(ribbon([[500 + (i - 4) * 40, 800], [500 + (i - 4) * 90, 920], [500 + (i - 4) * 150, 1020]], 90, PROFILE.limb), bark);
      for (const [pts, w] of [[[[420, 360], [260, 260], [150, 110]], 120], [[[580, 360], [740, 250], [860, 120]], 120], [[[480, 300], [430, 140], [460, 0]], 100], [[[540, 300], [600, 140], [580, 0]], 90], [[[340, 520], [180, 470], [60, 520]], 80], [[[660, 520], [830, 470], [950, 530]], 80]]) l.cel(ribbon(pts, w, PROFILE.limb), bark);
      l.cel(poly(curve([[330, 900], [350, 600], [390, 320], [500, 260], [610, 320], [650, 600], [680, 900], [330, 900]], 10)), { ...bark, by: 40 });
      for (let i = 0; i < 9; i++) l.line([[370 + i * 34, 350 + (i % 3) * 40], [362 + i * 35, 600], [350 + i * 39, 880]], 8, "#341f0e");
      for (const s of [-1, 1]) {
        l.fill(panel([[500 + s * 24, 500], [500 + s * 70, 456], [500 + s * 126, 440]], [[500 + s * 116, 490], [500 + s * 70, 516]]), "#140b05");
        l.fill(l.ellipse(500 + s * 74, 480, 18, 15), "#f3ffb0");
        l.glow(500 + s * 74, 480, 170, "#e9f59a", 1);
        l.cel(ribbon([[500 + s * 12, 470], [500 + s * 70, 414], [500 + s * 140, 410]], 36, PROFILE.body), bark);
      }
      l.cel(poly([[486, 500], [514, 500], [534, 600], [466, 600]]), bark);
      l.fill(panel([[410, 660], [500, 640], [590, 660]], [[560, 730], [500, 750], [440, 730]]), "#140b05");
    });
    const r = rng("leaf");
    for (let i = 0; i < 260; i++) {
      const g = r.pick([[150, 130], [860, 140], [450, 50], [600, 40], [70, 500], [940, 510], [300, 150], [720, 130]]);
      const [a, d] = [r.in(0, TAU), Math.pow(r(), 0.7) * 170];
      k.at(g[0] + Math.cos(a) * d, g[1] + Math.sin(a) * d * 0.7, () => k.cel(blob([[0, 0], [22, -16], [58, -2], [24, 16]]), { fill: r.pick(["#8fae4a", "#b9d364", "#e3f29a", "#5f7a2c"]), shade: "#3d5218", by: 5, line: 2.2 }), { r: r.in(0, TAU), s: r.in(0.6, 1.25) });
    }
    k.sparks(500, 500, 1000, 900, 70, "trs", { size: 10 });
  },
  bulwark(k) {
    sky(k, "bul", [500, 330, 260]);
    ground(k, 880, k.pal.ink, "bg");
    k.burst(500, 560, 260, 800, 40, "bul", k.pal.light, 12, [-3, -0.14]);
    thing(k, (l) => {
      for (let row = 4; row >= 0; row--)
        for (let i = 0; i < 6; i++) {
          const x = 110 + i * 140 + (row % 2) * 60;
          const y = 820 - row * 116;
          if (x > 900) continue;
          l.cel(poly([[x - 66, y - 50], [x + 60, y - 56], [x + 68, y + 52], [x - 62, y + 56]]), { fill: "#8d8f6d", shade: "#43452f", lit: "#d6dab0", by: 18, edge: 6, line: 4.5 });
          if ((i + row) % 2) { l.line([[x - 20, y - 20], [x, y + 16], [x + 24, y - 18]], 8, "#f3ffb0"); l.line([[x, y - 28], [x, y + 28]], 6, "#f3ffb0"); l.glow(x, y, 90, "#e9f59a", 0.7); }
        }
    }, { glow: 30 });
    small(k, 500, 985, 0.62, "#050604");
    k.sparks(500, 600, 1000, 700, 60, "buls", { size: 9 });
  },
  earthquake(k) {
    sky(k, "quake", [500, 260, 190]);
    k.mountains(620, 300, "qk", "#1b1d0f", "#5d6230", 5);
    k.fill(poly([[0, 600], [1000, 600], [1000, 1000], [0, 1000]]), "#2c2f17");
    k.glow(500, 820, 620, "#e9f59a", 1);
    const r = rng("crack");
    const l = [];
    const rr = [];
    for (let i = 0; i <= 9; i++) { const t = i / 9; const w = 8 + t * t * 210; const x = 520 + (i % 2 ? 1 : -1) * (12 + t * 46); l.push([x - w, 600 + t * 420]); rr.push([x + w, 600 + t * 420 + r.in(-14, 14)]); }
    k.fill(poly([...l, ...[...rr].reverse()]), "#f3ffb0");
    k.fill(poly([...l.map(([x, y]) => [x + 22, y + 20]), ...rr.map(([x, y]) => [x - 22, y + 20]).reverse()]), "#12130a");
    for (const side of [l, rr]) { k.ctx.strokeStyle = k.pal.ink; k.ctx.lineWidth = 8; k.ctx.beginPath(); side.forEach((p) => k.ctx.lineTo(...p)); k.ctx.stroke(); }
    for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; const y = r.in(640, 980); const pts = [[520 + s * 160, y]]; for (let j = 1; j < 6; j++) pts.push([520 + s * (160 + j * 70), y + r.in(-40, 40)]); k.fill(ribbon(pts, 14, PROFILE.taper, 1), "#12130a"); }
    thing(k, (x) => { for (let i = 0; i < 15; i++) rock(x, r.in(90, 910), r.in(150, 720), r.in(22, 96), "q" + i, STONE, r.in(0.7, 1.1)); }, { glow: 16 });
    k.sparks(500, 600, 900, 800, 70, "qs", { size: 10, rise: -2 });
  },
  "stone-bulwark"(k) {
    sky(k, "sb", [500, 360, 260]);
    ground(k, 870, k.pal.ink, "sbg");
    thing(k, (l) => {
      l.cel(poly([[250, 900], [270, 220], [360, 130], [640, 130], [730, 220], [750, 900]]), { fill: "#8d8f6d", shade: "#43452f", lit: "#d6dab0", by: 50, edge: 10, line: 6 });
      l.cel(poly([[320, 860], [334, 260], [390, 200], [610, 200], [666, 260], [680, 860]]), { fill: "#6f7153", shade: "#34361f", by: 26, line: 4 });
      for (const [x, y] of [[300, 300], [700, 700], [290, 640]]) l.line([[x, y], [x + 20, y + 60], [x - 6, y + 130]], 8, "#1b1c10");
    }, { glow: 26 });
    k.glow(500, 500, 360, "#e9f59a", 0.9);
    k.seal(500, 480, 170, "sb", "#f3ffb0");
    for (let i = 0; i < 4; i++) k.line([[430, 710 + i * 30], [500, 700 + i * 30 + (i % 2) * 14], [570, 710 + i * 30]], 9, "#f3ffb0");
    k.sparks(500, 500, 700, 800, 50, "sbs", { size: 9 });
  },

  // ---------- No house ----------
  "spirit-fox"(k) {
    sky(k, "sfox", [500, 340, 280]);
    ground(k, 850, "#0d0f15", "sfg");
    thing(k, (l) => l.at(490, 500, () => fox(l, { fill: "#f7faff", shade: "#9fb0d6", eye: "#6fd0ff", ear: "#b9cbee", lit: "#8fd3ff" }, { tails: 5, flame: "#6fb8ff" }), { s: 1.05 }), { glow: 40, rim: "#8fd3ff" });
    for (let i = 0; i < 4; i++) k.wind([[-100, 800 + i * 46], [350, 760 + i * 60], [700, 860 + i * 34], [1100, 790 + i * 56]], 6, 26, "fog" + i, "#cfd8ea", 34);
  },
  "wandering-merchant"(k) {
    sky(k, "merch", [300, 340, 220]);
    thing(k, (l) => {
      l.cel(blob([[480, 90], [800, 130], [910, 400], [880, 760], [520, 800], [400, 440]]), { fill: "#8a7052", shade: "#43341f", lit: "#d9bd92", by: 40, edge: 8, line: 5 });
      for (const y of [330, 560]) l.cel(poly([[430, y], [900, y - 20], [904, y + 30], [432, y + 52]]), { fill: "#4a5570", shade: "#232a3a", by: 10 });
      // wares
      l.cel(poly([[560, 130], [600, -10], [640, -10], [650, 130]]), { fill: "#6fb8ff", shade: "#2a5a94", by: 10, line: 4 });
      l.cel(poly([[590, -10], [650, -10], [646, -40], [594, -40]]), { fill: "#c9a27c", shade: "#6b4a2c", by: 4 });
      l.cel(ribbon([[740, 150], [780, 40], [830, -20]], 40, () => 1), { fill: "#f2ead8", shade: "#a8977a", by: 8, line: 4 });
      l.cel(l.ellipse(880, 190, 66), { fill: "#f7faff", shade: "#8a97b5", by: 14, line: 4 });
      l.fill(l.ellipse(880, 190, 44), "#8fd3ff");
      l.line([[850, 170], [870, 156], [900, 160]], 8, "#ffffff");
      for (const [x, y] of [[930, 480], [946, 610]]) { l.line([[x - 40, y - 60], [x, y - 40]], 5, "#232a3a"); l.cel(blob([[x - 34, y - 30], [x + 34, y - 30], [x + 40, y + 40], [x, y + 56], [x - 40, y + 40]]), { fill: "#fff3d6", shade: "#d99a6a", by: 10, line: 4 }); l.glow(x, y, 110, "#ffe3b0", 0.9); }
    });
    cast(k, hero(["#5a4030", "gouki", "slick"], ["coat", "#4a5570", "#efe6d2", "#c9a27c"], {
      male: true, skin: "warm", iris: "#7a6a4a", mouth: "grin", brow: 0.7, tilt: -0.08,
      over(l) {
        const straw = { fill: "#e2cfa2", shade: "#96794a", by: 14, line: 4 };
        l.cel(poly(curve([[-270, -70], [-120, -180], [10, -330], [40, -330], [180, -180], [320, -60], [160, -120], [20, -134], [-130, -118], [-270, -70]], 8)), straw);
        for (let i = 0; i < 9; i++) l.line([[26, -320], [-190 + i * 54, -110 + Math.abs(i - 4) * 4]], 4, "#96794a", () => 1);
      },
    }), { at: [400, 460], s: 0.88 });
    k.sparks(500, 400, 900, 700, 24, "ms", { size: 6, rise: 0 });
  },
  "shrine-guardian"(k) {
    sky(k, "shrine", [500, 350, 280]);
    torii(k, 500, 960, 1.7, "#141720");
    thing(k, (l) => l.at(500, 480, () => {
      const st = { fill: "#a9b3c9", shade: "#525b73", lit: "#eef3ff", by: 20, edge: 6, line: 4.5 };
      l.cel(blob([[-150, 130], [150, 130], [230, 330], [210, 480], [-210, 480], [-230, 330]]), st);
      for (const s of [-1, 1]) { l.cel(blob([[s * 70, 200], [s * 190, 220], [s * 190, 440], [s * 60, 450]]), st); for (let i = 0; i < 3; i++) l.cel(l.ellipse(s * (86 + i * 44), 458, 27, 32), { ...st, by: 8 }); }
      // curled mane
      for (let ring = 1; ring >= 0; ring--)
        for (let i = 0; i < 13; i++) {
          const a = (i / 13) * TAU + ring * 0.24;
          const [x, y] = [Math.cos(a) * (205 + ring * 60), -10 + Math.sin(a) * (190 + ring * 54)];
          l.cel(l.ellipse(x, y, 58), st);
          const sp = Array.from({ length: 12 }, (_, j) => [x + Math.cos(a + j * 0.7) * (40 - j * 3.2), y + Math.sin(a + j * 0.7) * (40 - j * 3.2)]);
          l.fill(ribbon(sp, 9, PROFILE.taper, 3), st.shade);
        }
      l.cel(blob([[-170, -110], [0, -170], [170, -110], [190, 30], [130, 150], [0, 180], [-130, 150], [-190, 30]]), st);
      for (const s of [-1, 1]) {
        l.cel(blob([[s * 130, -150], [s * 210, -190], [s * 220, -90], [s * 160, -80]]), st);
        l.cel(ribbon([[s * 14, -50], [s * 70, -104], [s * 160, -86]], 48, PROFILE.body), st);
        l.fill(l.ellipse(s * 84, -28, 44, 34), "#0d0f15");
        l.fill(l.ellipse(s * 84, -28, 26, 24), "#8fd3ff");
        l.glow(s * 84, -28, 140, "#8fd3ff", 1);
      }
      l.cel(blob([[-70, 10], [0, -14], [70, 10], [60, 60], [0, 74], [-60, 60]]), st);
      for (const s of [-1, 1]) l.fill(l.ellipse(s * 28, 40, 13, 10), "#1b202c");
      l.fill(panel([[-130, 76], [0, 92], [130, 76]], [[100, 136], [0, 156], [-100, 136]]), "#2a1520");
      for (const [x, h] of [[-92, 52], [92, 52], [-50, 24], [-16, 24], [18, 24], [52, 24]]) l.cel(poly([[x - 15, 82], [x + 15, 82], [x, 84 + h]]), { fill: "#ffffff", shade: "#a9b3c9", by: 4, line: 2.6 });
    }, { s: 0.98 }), { rim: "#8fd3ff" });
    k.sparks(500, 500, 900, 900, 36, "sgs", { color: "#8fd3ff", size: 8 });
  },
  "moonblade-assassin"(k) {
    sky(k, "assn", [560, 340, 290], 140);
    k.city(1000, 260, "as", { fill: "#0c0e14", on: 0.12 });
    thing(k, (l) => l.at(540, 460, () => hooded(l, { fill: "#2a3042", shade: "#10131c", lit: "#6f7c9c", mask: "#1b202e" }, { eyes: "#bfe4ff" }), { s: 0.88 }));
    thing(k, (l) => {
      const c = (r, x, y) => Array.from({ length: 24 }, (_, i) => { const a = 1.2 + (i / 23) * 3.3; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
      l.cel(poly([...c(330, 420, 520), ...c(290, 474, 520).reverse()]), { fill: "#ffffff", shade: "#8fa6d6", by: 14, line: 4 });
      l.at(150, 560, () => fist(l, "#1b202e", 0.95));
    }, { glow: 40, rim: "#bfe4ff" });
    k.sparks(300, 500, 500, 800, 24, "ass", { size: 6, rise: 0 });
  },
  "kizuna-spark"(k) {
    sky(k, "spark", null, 120);
    k.glow(500, 490, 620, k.pal.light, 1);
    k.burst(500, 490, 90, 720, 90, "ksp", k.pal.hot, 12);
    const houses = ["#ff6a4d", "#7cc8ff", "#a6f0d8", "#cfd98a"];
    houses.forEach((c, i) => {
      const pts = Array.from({ length: 22 }, (_, j) => { const a = i * (TAU / 4) + j * 0.17; const d = 500 - j * 18; return [500 + Math.cos(a) * d, 490 + Math.sin(a) * d]; });
      k.fill(ribbon(pts, 30, PROFILE.ink, 4), c);
      k.glow(500 + Math.cos(i * (TAU / 4) + 2) * 300, 490 + Math.sin(i * (TAU / 4) + 2) * 300, 200, c, 0.8);
    });
    // two fists meet
    const arm = (l, flip, skin, cloth) => l.at(flip ? 486 : 514, 490, () => {
      l.cel(poly([[190, -96], [620, -170], [620, 210], [190, 110]]), { fill: cloth, shade: mix(cloth, "#07080b", 0.55), by: 26, line: 5 });
      for (const x of [300, 400]) l.line([[x, -90], [x + 20, 10], [x, 100]], 10, mix(cloth, "#07080b", 0.7));
      l.cel(poly([[168, -100], [236, -116], [236, 124], [168, 108]]), { fill: "#ffffff", shade: "#9aa6c0", by: 10, line: 5 });
      const o = { fill: skin, shade: mix(skin, "#5a2f52", 0.42), by: 14, ink: mix(skin, "#2a0f1c", 0.82), line: 5 };
      l.cel(blob([[60, -128], [150, -118], [190, -60], [190, 70], [150, 124], [60, 128]]), o);
      for (let i = 0; i < 4; i++) l.cel(blob([[2, -126 + i * 62], [40, -138 + i * 62], [104, -130 + i * 62], [116, -100 + i * 62], [100, -72 + i * 62], [40, -66 + i * 62], [2, -78 + i * 62]]), o);
      l.cel(blob([[60, -20], [130, -66], [166, -40], [150, 10], [100, 46], [56, 40], [40, 10]]), o);
    }, { flip });
    thing(k, (l) => arm(l, true, "#e0b08c", "#8a1f2a"), { glow: 24 });
    thing(k, (l) => arm(l, false, "#ffe7d9", "#1f5a9a"), { glow: 24 });
    k.glow(500, 490, 260, "#ffffff", 0.9);
    k.burst(500, 490, 10, 230, 30, "ksp2", "#ffffff", 10);
    k.sparks(500, 500, 900, 900, 90, "kss", { size: 10, rise: 0 });
  },
  banish(k) {
    sky(k, "ban", null, 60);
    k.glow(500, 480, 600, k.pal.light, 0.9);
    k.seal(500, 490, 400, "ban", alpha("#8fd3ff", 0.85));
    // the shadow it holds
    const r = rng("shadow");
    for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; k.fill(ribbon([[500, 490], [500 + Math.cos(a) * 200, 490 + Math.sin(a) * 200], [500 + Math.cos(a + 0.5) * r.in(300, 470), 490 + Math.sin(a + 0.5) * r.in(300, 470)]], 100, PROFILE.taper), alpha("#07080b", 0.92)); }
    thing(k, (l) => l.at(500, 480, () => {
      l.cel(poly([[-120, -330], [120, -330], [126, 320], [60, 350], [0, 318], [-66, 352], [-126, 318]]), { fill: "#ffffff", shade: "#a9b8d8", by: 18, line: 5 });
      l.ctx.strokeStyle = "#1f5a9a";
      l.ctx.lineWidth = 6;
      l.ctx.strokeRect(-92, -300, 184, 570);
      l.seal(0, -190, 72, "b1", "#1f5a9a");
      for (let i = 0; i < 4; i++) { l.line([[-60, -70 + i * 84], [0, -80 + i * 84], [62, -66 + i * 84]], 18, "#0d1a30"); l.line([[0, -96 + i * 84], [(i % 2 ? 1 : -1) * 14, -40 + i * 84], [(i % 2 ? -1 : 1) * 40, -16 + i * 84]], 15, "#0d1a30"); }
    }, { r: -0.1 }), { glow: 60, rim: "#8fd3ff" });
    for (const [x, y] of [[420, 830], [560, 820], [490, 860]]) k.fire(x, y, 130, 260, 4, "bf" + x, ["#5b9fe0", "#bfe4ff", "#ffffff"]);
    k.sparks(500, 500, 800, 900, 70, "bs", { color: "#bfe4ff", size: 10 });
  },
};

const HOUSES = {
  ember: ["cinder-kit","flarecaller-ito","ash-dancer","blazing-ronin","crimson-vanguard","kurenai-phoenix","inferno-wyrm","flare-lance","scorching-wave"],
  tide: ["tidepool-sprite","mist-scholar","coral-sentinel","riptide-duelist","moonwell-priestess","abyss-leviathan","undertow","tidal-insight","healing-rain"],
  gale: ["breeze-runner","kite-archer","gust-courier","hien-twin-blade","storm-falcon","skyrend-tengu","tempest-dragon","second-wind","cyclone"],
  terra: ["pebble-golem","grove-warden","stonefist-monk","root-shaman","iron-oath-knight","mountain-titan","ancient-treant","bulwark","earthquake","stone-bulwark"],
  neutral: ["spirit-fox","wandering-merchant","shrine-guardian","moonblade-assassin","kizuna-spark","banish"],
};

/** Each card's light. */
export const HOUSE = Object.fromEntries(Object.entries(HOUSES).flatMap(([h, ids]) => ids.map((id) => [id, h])));
