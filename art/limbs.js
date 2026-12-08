// Arms and hands for the cast, so they can move in the episodes: wave, point, think, shrug, a fist.
// Drawn in the rig's head units (the eye line is y = 24; shoulders sit about y = 390). The near arm
// (+x, nearer us in three-quarter view) goes over the head's layer when it is raised to the face;
// the far arm goes over the body, under the head.
import { PROFILE, alpha, blob, clamp, lerp, mix, poly, ribbon } from "./kit.js";
import { skinInk, skinShade } from "./people.js";

/** What each of the cast wears on their arms: sleeve, cuff, and how wide the shoulders sit. */
export const ARMS = {
  akane: { sleeve: { fill: "#25222f", shade: "#100e17" }, cuff: { fill: "#d0243f", shade: "#7d1028" }, at: 268 },
  ryuji: { sleeve: { fill: "#201d27", shade: "#0c0b10" }, cuff: { fill: "#7d1226", shade: "#3d0814" }, at: 290 },
  mizuki: { sleeve: { fill: "#22304f", shade: "#111a30" }, cuff: { fill: "#f4f9ff", shade: "#a5bddd" }, at: 262 },
  shion: { sleeve: { fill: "#22356f", shade: "#0f1a3f" }, cuff: { fill: "#fbfdff", shade: "#adbfe4" }, at: 262 },
  hayate: { sleeve: { fill: "#f5fffb", shade: "#a3c8c2" }, cuff: { fill: "#58c79a", shade: "#23735d" }, at: 290 },
  sora: { sleeve: { fill: "#fafdff", shade: "#a9bfd8" }, cuff: { fill: "#58bdfa", shade: "#1f74b4" }, at: 258 },
  gouki: { bare: true, at: 380, thick: 1.35, holdIsArm: true },
  rin: { sleeve: { fill: "#76803f", shade: "#3a4220" }, cuff: { fill: "#fff6e6", shade: "#cdb99c" }, at: 262 },
};

/**
 * Poses, for the near arm (the far arm mirrors them). u: the upper arm's direction and f: the
 * forearm's, in degrees (0 points down, 90 out to the side, 180 up); hand: open | fist | point;
 * h: the hand's turn. "rest" is no arm at all (the outfit already has them hanging).
 */
export const POSES = {
  rest: null,
  low: { u: 12, f: -10, hand: "open", h: 0 },
  wave: { u: 148, f: 176, hand: "open", h: 0, swing: 14 },
  point: { u: -70, f: -95, hand: "point", h: 0 },
  fist: { u: 34, f: 172, hand: "fist", h: 0 },
  think: { u: -58, f: -176, hand: "fist", h: 20 },
  shrug: { u: 30, f: 138, hand: "open", h: 70 },
  present: { u: -75, f: -130, hand: "open", h: -40 },
  chest: { u: -8, f: -128, hand: "open", h: 30 },
};

const dir = (deg) => [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];

/** One pose to another (t 0..1), so arms move rather than jump. A missing pose is "low". */
export function blend(a, b, t) {
  const [A, B] = [a ?? POSES.low, b ?? POSES.low];
  const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  return { u: lerp(A.u, B.u, e), f: lerp(A.f, B.f, e), h: lerp(A.h ?? 0, B.h ?? 0, e), hand: e < 0.5 ? A.hand : B.hand, swing: lerp(A.swing ?? 0, B.swing ?? 0, e) };
}

/** A hand at the wrist, fingers along +y. shape: open | fist | point. */
export function hand(k, p, shape, s = 1) {
  const skin = { fill: p.skin, shade: skinShade(p), by: 10, ink: skinInk(p), line: 3.6 };
  const ink = alpha(skinInk(p), 0.55);
  k.at(0, 0, () => {
    if (shape === "open") {
      k.cel(blob([[-40, -4], [38, -6], [46, 40], [40, 78], [-38, 82], [-48, 40]]), skin);
      // four fingers, fanned, then the thumb
      for (const [x, len, r] of [[-30, 62, -0.16], [-10, 74, -0.05], [10, 72, 0.05], [29, 58, 0.15]])
        k.at(x, 70, () => k.cel(ribbon([[0, 0], [0, len * 0.55], [0, len]], 22, (t) => (t < 0.9 ? 1 : 0.6)), skin), { r });
      k.cel(ribbon([[-40, 22], [-66, 48], [-80, 82]], 24, (t) => (t < 0.85 ? 1 : 0.6)), skin);
      k.line([[-24, 56], [0, 62], [26, 54]], 3, ink, PROFILE.taper);
    } else {
      // a fist: the back of the hand, four knuckles in a row at the end, the thumb folded across
      if (shape === "point") {
        k.cel(ribbon([[-30, 70], [-32, 130], [-34, 178]], 26, (t) => (t < 0.88 ? 1 : 0.7)), skin);
        k.fill(k.ellipse(-34, 176, 12, 10), skin.fill);
      }
      k.cel(blob([[-46, 0], [44, -2], [54, 40], [54, 84], [-52, 86], [-58, 40]]), skin);
      for (const [i, x] of [-36, -12, 12, 36].entries()) if (!(shape === "point" && i === 0)) k.cel(k.ellipse(x, 88, 15, 16), { ...skin, by: 6, line: 3 });
      k.line([[-46, 62], [0, 66], [48, 60]], 3, ink, PROFILE.taper);
      k.cel(blob([[-60, 30], [-40, 26], [-14, 46], [-2, 62], [-18, 70], [-52, 58]]), { ...skin, by: 6, line: 3.2 });
    }
  }, { s });
}

/**
 * One arm. side: 1 near, -1 far. pose: from POSES or blend(). t: seconds, for a wave's swing.
 * Returns where the hand is, in head units.
 */
export function arm(k, p, id, side, pose, t = 0) {
  if (!pose) return null;
  const a = ARMS[id] ?? ARMS.akane;
  const thick = a.thick ?? 1;
  const far = side < 0 ? 0.9 : 1;
  const sx = (x) => 8 + x * side;
  const S = [sx(a.at), 390];
  const swing = (pose.swing ?? 0) * Math.sin(t * 9);
  const [U, F] = [dir(pose.u), dir(pose.f + swing)];
  const E = [S[0] + U[0] * 330 * far * side, S[1] + U[1] * 330 * far];
  const W = [E[0] + F[0] * 290 * far * side, E[1] + F[1] * 290 * far];
  const skin = { fill: p.skin, shade: skinShade(p), ink: skinInk(p) };
  const cloth = a.bare ? skin : { ...a.sleeve, ink: k.pal.ink };
  const w = (t) => lerp(104, 74, t) * thick * far;
  // the shoulder: a rounded cap where the arm leaves the body, so there is no cut edge
  k.cel(k.ellipse(S[0] - 6 * side, S[1] - 6, w(0) * 0.62, w(0) * 0.58), { ...cloth, by: 12, line: 4 });
  k.cel(ribbon([S, E, W], 1, (t) => w(t)), { ...cloth, by: 18, line: 4 });
  // cover the seam between cap and sleeve, inside the outline
  k.fill(k.ellipse(S[0] - 2 * side, S[1] + 4, w(0) * 0.5, w(0) * 0.46), cloth.fill);
  if (a.bare) k.line([[lerp(S[0], E[0], 0.3), lerp(S[1], E[1], 0.3)], [lerp(S[0], E[0], 0.7), lerp(S[1], E[1], 0.7)]], 4, alpha(skin.ink, 0.35), PROFILE.taper);
  else {
    // a fold at the elbow, then the cuff
    k.line([[E[0] - 20 * side, E[1] - 18], [E[0], E[1]], [E[0] + 16 * side, E[1] + 20]], 5, alpha(mix(cloth.shade, "#000000", 0.4), 0.8), PROFILE.taper);
    const c0 = [lerp(E[0], W[0], 0.84), lerp(E[1], W[1], 0.84)];
    k.cel(ribbon([c0, W], 1, () => 82 * far), { ...a.cuff, by: 8, line: 3.4 });
  }
  const ang = Math.atan2(W[1] - E[1], W[0] - E[0]) - Math.PI / 2 + ((pose.h ?? 0) * Math.PI) / 180 * side;
  k.at(W[0], W[1] - 4, () => k.at(0, 0, () => hand(k, p, pose.hand, 1), { flip: side < 0 }), { r: ang, s: thick * 0.95 * far });
  return W;
}

export { clamp, poly };
