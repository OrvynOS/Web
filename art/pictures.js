// Every picture the Arena ships, by the path it's served at (under /arena).
import { Ink, LIGHT } from "./kit.js";
import { CAST, portrait } from "./cast.js";
import { HOUSE, KIZUNA } from "./kizuna.js";
import { HERO, PLACES, TABLE, panorama, trackCard } from "./scenes.js";
import { TCG } from "./tcg.js";

export const PICTURES = {};

for (const id of Object.keys(CAST)) PICTURES[`cast/${id}`] = { w: 1000, h: 1250, px: 960, light: CAST[id].light, draw: (k) => portrait(k, id) };
for (const id of Object.keys(CAST)) PICTURES[`cast/${id}-blink`] = { ...PICTURES[`cast/${id}`], draw: (k) => portrait(k, id, true) };
for (const id of Object.keys(KIZUNA)) PICTURES[`cards/${id}`] = { w: 1000, h: 1000, px: 640, light: HOUSE[id], draw: (k) => (KIZUNA[id](k), k.finish({ seed: id })) };
for (const id of Object.keys(TCG)) PICTURES[`tcg/${id}`] = { w: 1000, h: 1000, px: 640, light: "signal", draw: (k) => (TCG[id](k), k.finish({ seed: id })) };
for (const [id, { light }] of Object.entries(PLACES)) {
  // the sky wraps round, so it's left without a vignette
  PICTURES[`scenes/${id}`] = { w: 2000, h: 1000, px: 4096, ss: 1, q: 0.82, light, draw: (k) => panorama(k, id) };
  PICTURES[`scenes/${id}-card`] = { w: 1600, h: 900, px: 1120, light, draw: (k) => trackCard(k, id) };
}
for (const id of Object.keys(HERO)) PICTURES[`scenes/${id}-hero`] = { w: 1920, h: 1080, px: 1920, ss: 1.5, q: 0.84, light: "signal", draw: (k) => (HERO[id](k), k.finish({ seed: id, vignette: 0.4 })) };
for (const id of Object.keys(TABLE)) PICTURES[`scenes/${id}-table`] = { w: 1920, h: 1080, px: 1600, light: "signal", q: 0.8, draw: (k) => (TABLE[id](k), k.finish({ seed: id, vignette: 0.6 })) };

/** Draw at twice the size, then bring it down, so the ink is clean. */
export function draw(name) {
  const p = PICTURES[name];
  const k = new Ink(p.w, p.h, (p.px * (p.ss ?? 2)) / p.w, LIGHT[p.light] ?? p.light);
  p.draw(k);
  const out = document.createElement("canvas");
  out.width = p.px;
  out.height = Math.round((p.px * p.h) / p.w);
  const x = out.getContext("2d");
  x.imageSmoothingQuality = "high";
  x.drawImage(k.cv, 0, 0, out.width, out.height);
  return out.toDataURL("image/webp", p.q ?? 0.88);
}
