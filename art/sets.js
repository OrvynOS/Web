// Sets for the episodes: wide (1920 x 1080 units) places in the Inklight look, lit by one light.
// Each draws everything that doesn't move; the cast, drones and robots go in front.
//   SETS[name](k)   k: an Ink 1920 x 1080 with the set's light (LIGHT[set.light])
// No real places: the workshop has no city or country, and the city is no city in particular.
import { PROFILE, alpha, blob, lerp, mix, poly, ribbon, rng } from "./kit.js";
import { drone } from "./rigs.js";

const floor = (k, y, fill, lit) => {
  k.fill(poly([[0, y], [k.W, y], [k.W, k.H], [0, k.H]]), fill);
  k.ctx.save();
  k.ctx.globalAlpha = 0.5;
  k.fill(poly([[0, y], [k.W, y], [k.W, y + 6], [0, y + 6]]), lit);
  k.ctx.restore();
};

/** A lamp hanging from above, and the cone of light under it. */
function lamp(k, x, y, len = 160) {
  k.line([[x, 0], [x, y - 30]], 4, k.pal.ink);
  k.cel(poly([[x - 70, y], [x - 30, y - 40], [x + 30, y - 40], [x + 70, y]]), { fill: mix(k.pal.mid, "#000000", 0.4), shade: k.pal.ink, by: 6, line: 3 });
  const c = k.ctx;
  c.save();
  c.globalCompositeOperation = "screen";
  const g = c.createLinearGradient(x, y, x, y + len * 4);
  g.addColorStop(0, alpha(k.pal.light, 0.32));
  g.addColorStop(1, alpha(k.pal.light, 0));
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - 66, y);
  c.lineTo(x + 66, y);
  c.lineTo(x + 330, y + len * 4);
  c.lineTo(x - 330, y + len * 4);
  c.fill();
  c.restore();
  k.fill(k.ellipse(x, y, 52, 10), k.pal.hot);
  k.glow(x, y + 10, 120, k.pal.light, 0.8);
}

export const SETS = {
  /** Where the drones and robots are built: a long bench, tools on the wall, a round port to the night. */
  workshop: { light: "signal", draw(k, o = {}) {
    k.backdrop(mix(k.pal.ink, k.pal.deep, 0.4), k.pal.deep);
    const wall = mix(k.pal.deep, k.pal.ink, 0.35);
    k.fill(poly([[0, 0], [k.W, 0], [k.W, 760], [0, 760]]), wall);
    // panels on the wall, and their seams
    const r = rng("ws");
    for (let x = 0; x < k.W; x += 240) k.cel(poly([[x + 10, 70], [x + 230, 70], [x + 230, 740], [x + 10, 740]]), { fill: mix(wall, k.pal.mid, 0.12), shade: wall, by: 10, line: 3 });
    // the port: a round window with the Signal outside
    k.clip(k.ellipse(1340, 330, 230), () => {
      k.backdrop(k.pal.ink, k.pal.deep);
      k.stars(60, "port", 700);
      k.signal(1400, 300, 110, { seed: 7 });
    });
    k.ctx.lineWidth = 26;
    k.ctx.strokeStyle = mix(k.pal.mid, "#000000", 0.45);
    k.ctx.stroke(k.ellipse(1340, 330, 236));
    k.ctx.lineWidth = 5;
    k.ctx.strokeStyle = k.pal.ink;
    k.ctx.stroke(k.ellipse(1340, 330, 250));
    // tools on a board: outlines of wrenches and drivers
    k.cel(poly([[150, 170], [760, 170], [760, 560], [150, 560]]), { fill: mix(wall, "#000000", 0.25), shade: k.pal.ink, by: 6, line: 3 });
    for (let i = 0; i < 9; i++) {
      const x = 200 + i * 62;
      const long = r.in(130, 260);
      k.line([[x, 210], [x + r.in(-6, 6), 210 + long]], r.in(10, 18), mix(k.pal.mid, "#ffffff", 0.18), (t) => (t < 0.15 ? 1.6 : 0.8));
      k.fill(k.ellipse(x, 200, 7), k.pal.ink);
    }
    // a parked drone on its stand
    k.cel(poly([[960, 560], [1000, 520], [1080, 520], [1120, 560]]), { fill: mix(k.pal.mid, "#000000", 0.4), shade: k.pal.ink, by: 6, line: 3 });
    if (o.parked !== false) drone(k, { kind: "scout", at: [1040, 470], scale: 0.42, yaw: 0.7, pitch: 0.4, t: 0, lit: 0.35 });
    // the bench along the front, and the floor
    floor(k, 760, mix(k.pal.deep, "#000000", 0.55), k.pal.mid);
    k.cel(poly([[-20, 820], [k.W + 20, 820], [k.W + 20, 900], [-20, 900]]), { fill: mix(k.pal.mid, "#000000", 0.5), shade: mix(k.pal.mid, "#000000", 0.75), by: 10, line: 4 });
    for (const x of [240, 980, 1700]) lamp(k, x, 120, 170);
  } },

  /** The track at night: the pit wall, the stands with their lights, the city far off. */
  track: { light: "ember", draw(k) {
    k.backdrop(k.pal.ink, k.pal.deep);
    k.stars(90, "track", 500);
    k.signal(1500, 230, 120, { seed: 11, rings: 3 });
    k.city(600, 260, "trk-far", { fill: mix(k.pal.deep, k.pal.mid, 0.35), on: 0.2, min: 30, max: 70 });
    // the stands: a long curved roof on posts, lights along the top
    k.cel(poly([[0, 470], [k.W, 420], [k.W, 640], [0, 660]]), { fill: mix(k.pal.deep, "#000000", 0.35), shade: k.pal.ink, by: 10, line: 4 });
    for (let x = 60; x < k.W; x += 170) {
      k.line([[x, 470 - x * 0.026], [x, 650 - x * 0.01]], 8, k.pal.ink);
      k.glow(x, 455 - x * 0.026, 70, k.pal.light, 0.7);
      k.fill(k.ellipse(x, 455 - x * 0.026, 12, 6), k.pal.hot);
    }
    // crowd: dots of light in the dark
    const r = rng("crowd");
    for (let i = 0; i < 420; i++) k.fill(k.ellipse(r.in(0, k.W), r.in(520, 640), r.in(1.4, 3)), alpha(r() < 0.3 ? k.pal.hot : k.pal.light, r.in(0.2, 0.7)));
    // the track and the pit wall
    k.fill(poly([[0, 700], [k.W, 680], [k.W, k.H], [0, k.H]]), mix(k.pal.ink, k.pal.deep, 0.5));
    k.fill(poly([[0, 700], [k.W, 680], [k.W, 694], [0, 714]]), k.pal.mid);
    k.cel(poly([[-20, 860], [k.W + 20, 840], [k.W + 20, 1100], [-20, 1100]]), { fill: mix(k.pal.mid, "#000000", 0.55), shade: k.pal.ink, by: 10, line: 4 });
    k.line([[-20, 862], [k.W + 20, 842]], 6, alpha(k.pal.light, 0.8));
  } },

  /** A roof above a city, the Signal over it, an antenna and a water tank. */
  rooftop: { light: "tide", draw(k) {
    k.backdrop(k.pal.ink, k.pal.deep);
    k.stars(140, "roof", 640);
    k.signal(1320, 260, 160, { seed: 23, rings: 3 });
    k.city(820, 420, "roof-far", { fill: mix(k.pal.deep, k.pal.mid, 0.4), on: 0.3, min: 34, max: 80 });
    k.city(900, 300, "roof-near", { fill: k.pal.ink, on: 0.45, edge: alpha(k.pal.light, 0.4) });
    // the roof: a ledge, a tank on legs, an antenna with its light
    floor(k, 880, mix(k.pal.deep, "#000000", 0.5), k.pal.mid);
    k.cel(poly([[-20, 860], [k.W + 20, 860], [k.W + 20, 900], [-20, 900]]), { fill: mix(k.pal.mid, "#000000", 0.4), shade: k.pal.ink, by: 8, line: 4 });
    for (const x of [1660, 1820]) k.line([[x, 880], [x, 700]], 12, k.pal.ink);
    k.cel(blob([[1610, 700], [1630, 520], [1740, 500], [1850, 520], [1870, 700]]), { fill: mix(k.pal.mid, "#000000", 0.45), shade: k.pal.ink, by: 14, line: 4 });
    k.line([[180, 880], [190, 420]], 10, k.pal.ink);
    k.line([[150, 520], [230, 520]], 6, k.pal.ink);
    k.line([[160, 600], [220, 600]], 6, k.pal.ink);
    k.fill(k.ellipse(190, 412, 10), k.pal.hot);
    k.glow(190, 412, 90, k.pal.light, 0.9);
  } },

  /** Open sky above the clouds: for drones in flight. */
  sky: { light: "gale", draw(k) {
    k.backdrop(k.pal.ink, k.pal.mid);
    k.stars(60, "sky", 380);
    k.signal(560, 330, 180, { seed: 31, rings: 3 });
    k.mountains(920, 300, "sky-m", mix(k.pal.deep, "#000000", 0.2), mix(k.pal.mid, k.pal.light, 0.25), 6);
    const r = rng("clouds");
    for (let i = 0; i < 7; i++) k.cloud(r.in(0, k.W), r.in(680, 1020), r.in(360, 720), "c" + i, mix(k.pal.light, "#ffffff", 0.3), k.pal.mid);
  } },

  /** A stage for explaining: the Signal's rings big behind, a floor that shines. */
  studio: { light: "signal", draw(k) {
    k.backdrop(k.pal.ink, mix(k.pal.ink, k.pal.deep, 0.6));
    k.signal(960, 430, 300, { seed: 5, rings: 4, disc: false });
    k.fill(poly([[0, 820], [k.W, 820], [k.W, k.H], [0, k.H]]), mix(k.pal.ink, k.pal.deep, 0.4));
    k.fill(k.ellipse(960, 830, 820, 60), alpha(k.pal.light, 0.08));
    k.line([[0, 820], [k.W, 820]], 3, alpha(k.pal.light, 0.5), PROFILE.ink);
  } },

  /** A street at night: shopfronts lit and towers overhead. */
  street: { light: "terra", draw(k) {
    k.backdrop(k.pal.ink, k.pal.deep);
    k.stars(50, "st", 300);
    k.city(560, 520, "st-far", { fill: mix(k.pal.deep, k.pal.mid, 0.35), on: 0.35, min: 60, max: 140 });
    const r = rng("shops");
    for (let x = -30; x < k.W; ) {
      const w = r.in(260, 420);
      k.cel(poly([[x, 520], [x + w, 520], [x + w, 860], [x, 860]]), { fill: mix(k.pal.deep, "#000000", 0.3), shade: k.pal.ink, by: 10, line: 4 });
      k.fill(poly([[x + 30, 640], [x + w - 30, 640], [x + w - 30, 840], [x + 30, 840]]), alpha(k.pal.light, 0.32));
      k.glow(x + w / 2, 740, w * 0.5, k.pal.light, 0.4);
      k.cel(poly([[x + 20, 600], [x + w - 20, 600], [x + w - 4, 636], [x + 4, 636]]), { fill: mix(k.pal.mid, "#000000", 0.2), shade: k.pal.ink, by: 6, line: 3 });
      x += w + 20;
    }
    floor(k, 860, mix(k.pal.ink, k.pal.deep, 0.5), k.pal.mid);
  } },
};

export { lerp, ribbon };
