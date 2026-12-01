// Everyone else we meet on a card: the same rig, with hair cut from the cast's patterns.
import { mix, poly } from "./kit.js";
import { CAST } from "./cast.js";
import { SKIN, both, folds, garment, locks, mass, panel, person } from "./people.js";

/** Hair combed straight back. */
const SLICK = {
  back(k) {
    mass(k, [[-120, -110], [-90, -230], [30, -275], [160, -225], [180, -60], [160, 40], [80, 60], [-60, 0]], this, { dark: 0.3 });
  },
  front(k) {
    mass(k, [[-122, -120], [-124, -190], [-60, -270], [50, -300], [150, -250], [178, -130], [160, -10], [142, -20], [132, -110], [60, -170], [-60, -168]], this);
    locks(k, [
      [[[-100, -140], [-60, -250], [60, -290], [170, -200]], 60], [[[-60, -156], [0, -230], [100, -246], [186, -140]], 64],
      [[[0, -164], [60, -206], [130, -190], [184, -80]], 60], [[[70, -160], [120, -160], [152, -110], [170, -20]], 50],
    ], this, { split: 0, shine: 0.45 });
  },
};

/** Hair gathered up in a knot. */
const KNOT = {
  back(k) {
    mass(k, [[-120, -110], [-90, -230], [30, -275], [160, -225], [184, -60], [160, 60], [60, 90], [-60, 20]], this, { dark: 0.3 });
    mass(k, [[40, -280], [70, -372], [150, -392], [206, -330], [176, -260], [100, -240]], this);
    locks(k, [[[[90, -330], [130, -376], [190, -340], [176, -284]], 40], [[[150, -262], [112, -290], [80, -330]], 36]], this, { split: 0, shine: 0.4 });
  },
  front(k) {
    SLICK.front.call(this, k);
    locks(k, [[[[-60, -190], [-146, -130], [-134, -20], [-162, 80]], 40], [[[110, -190], [166, -100], [146, 10], [166, 110]], 44], [[[-20, -196], [-90, -160], [-112, -80], [-88, -20]], 46]], this, { split: 1 });
  },
};

const HAIR = { slick: SLICK, knot: KNOT, ...CAST };

/** Clothes, cut in a few shapes: jacket, suit, robe, coat, tunic. */
function dress(k, kind, { main, under, trim }) {
  const tone = (c) => ({ fill: c, shade: mix(c, k.pal.ink, 0.5) });
  const line = mix(main, k.pal.ink, 0.75);
  if (kind === "tunic") {
    garment(k, { w: 310, depth: 36, ...tone(main) });
    k.cel(panel([[-84, 190], [-92, 262], [8, 312], [110, 262], [100, 190]], [[100, 190], [104, 236], [10, 282], [-76, 236], [-84, 190]]), { ...tone(trim), by: 10, line: 3.6 });
    k.line([[8, 312], [10, 560], [8, 900]], 6, trim, () => 1);
    both((m) => {
      k.cel(panel(m([[214, 296], [316, 352], [350, 470]]), m([[282, 470], [246, 400], [190, 330]])), { ...tone(trim), by: 12 });
      folds(k, [m([[300, 520], [262, 640], [280, 820]]), m([[110, 430], [80, 560], [96, 720]])], line, 10);
    });
    return;
  }
  if (kind === "robe") {
    garment(k, { w: 300, depth: 130, ...tone(under) });
    both((m) => {
      k.cel(panel(m([[104, 252], [230, 300], [330, 352], [404, 560], [470, 1000]]), m([[170, 1000], [164, 700], [172, 480], [140, 360], [92, 290]])), { ...tone(main), by: 34, line: 4 });
      folds(k, [m([[300, 450], [270, 620], [300, 860]]), m([[392, 560], [350, 700], [370, 880]])], line, 12);
      k.line(m([[150, 380], [180, 500], [172, 700], [176, 900]]), 8, trim);
    });
    k.cel(panel([[-104, 246], [-40, 350], [60, 520], [150, 640]], [[110, 700], [10, 560], [-90, 400], [-132, 280]]), { ...tone(main), by: 12, line: 4 });
    k.cel(panel([[120, 246], [70, 350], [-30, 520], [-140, 660]], [[-100, 720], [30, 560], [114, 400], [152, 276]]), { ...tone(trim), by: 12, line: 4 });
    return;
  }
  garment(k, { w: 300, depth: kind === "suit" ? 40 : 84, ...tone(under) });
  if (kind === "suit") {
    k.cel(poly([[8, 300], [30, 322], [20, 350], [40, 560], [8, 620], [-24, 560], [-4, 350], [-14, 322]]), { ...tone(trim), by: 8 });
    both((m) => k.cel(poly(m([[0, 298], [70, 236], [86, 290], [44, 350]])), { ...tone(under), by: 8 }));
  } else folds(k, [[[-70, 470], [-40, 560], [-44, 700]], [[84, 480], [60, 600], [70, 720]]], mix(under, k.pal.ink, 0.35), 8);
  both((m, s) => {
    k.cel(panel(m([[104, 240], [214, 296], [326, 356], [376, 540], [410, 1000]]), m([[kind === "suit" ? 10 : 96, 1000], [kind === "suit" ? 20 : 104, 660], [kind === "suit" ? 90 : 140, 470], [104, 330], [86, 262]])), { ...tone(main), by: 30, line: 4 });
    if (kind === "jacket") {
      k.cel(panel(m([[214, 296], [326, 356], [358, 462]]), m([[266, 440], [236, 382], [196, 336]])), { ...tone(trim), by: 16, line: 3.4 });
      k.cel(poly(m([[262, 540], [376, 568], [382, 600], [264, 572]])), { ...tone(trim), by: 8 });
    }
    const lapel = kind === "suit" ? [[[104, 236], [170, 330], [150, 420], [30, 660]], [[26, 600], [76, 450], [84, 340], [70, 262]]] : [[[112, 226], [156, 330], [180, 480], [130, 660]], [[110, 600], [116, 470], [92, 350], [70, 262]]];
    k.cel(panel(m(lapel[0]), m(lapel[1])), { ...tone(mix(main, "#ffffff", 0.09)), by: 14, line: 4 });
    if (kind === "coat") k.cel(panel(m([[86, 336], [156, 290], [166, 170]]), m([[126, 176], [110, 250], [66, 300]])), { ...tone(main), by: 12, line: 4 });
    folds(k, [m([[352, 650], [306, 730], [300, 860]]), m([[230, 600], [206, 720], [216, 860]])], line, 10);
    if (kind === "suit" && s > 0) k.cel(poly(m([[180, 470], [240, 460], [236, 486], [184, 494]])), { ...tone(trim), by: 4 });
  });
}

/**
 * Someone new. hair: [colour, style at the back, style in front]. wear: [cut, main, under, trim].
 * Anything else (mouth, brow, over, hold…) is passed to the rig.
 */
export function someone({ hair: [color, back, front], wear: [cut, main, under, trim], skin = "fair", iris = "#4aa8e8", ...rest }) {
  return {
    skin: SKIN[skin] ?? skin,
    hair: color,
    hairShade: mix(color, "#0b0b1c", 0.5),
    hairLight: mix(color, "#ffffff", 0.62),
    iris,
    back: HAIR[back].back,
    front: HAIR[front ?? back].front,
    body: (k) => dress(k, cut, { main, under, trim }),
    ...rest,
  };
}

/** Put a person in a picture, lit from behind. */
export function cast(k, p, { at = [500, 420], s = 1.05, from = [1, -0.35], rim, ...o } = {}) {
  const l = k.layer((x) => x.at(...at, () => person(x, p), { s, flip: p.flip }));
  k.subject(l, { from: p.flip ? [-from[0], from[1]] : from, size: 10, contour: 6, rim, ...o });
}

/** Put anything else in a picture, lit from behind. */
export function thing(k, draw, o = {}) {
  k.subject(k.layer(draw), { size: 10, contour: 6, ...o });
}
