"use client";

/**
 * The garage in 3D, built in code. A body is one smooth surface lofted along the car: at every
 * point down its length it has a width (pinched at the doors, swelling over the wheels), a
 * shoulder, a deck and a lower edge that rises into real wheel arches. Lights, intakes and panel
 * lines are laid on that surface, and the cabin is a second loft in glass under a painted roof.
 * Forward is +x; the floor is y = 0.
 */
import * as THREE from "three";

type P = [number, number];

interface Body {
  length: number;
  width: number;
  /** wheel centre x (rear, front) and radius */
  wheels: [number, number, number];
  /** the height of the body's top edge, rear to front */
  deck: P[];
  /** how far the middle of the deck rises above (or sinks below) its edges */
  crown: number;
  /** how much the wheel arches swell: rear, front */
  haunch: [number, number];
  /** the cabin down the middle, rear to front; none for an open car */
  roof?: P[];
  /** the cabin's half width at the bottom and at the roof */
  cabin?: [number, number];
  /** where the painted roof starts and ends */
  top?: [number, number];
  wing?: { x: number; y: number; span: number; chord: number };
  lights: "blade" | "twin" | "line" | "quad";
  /** engine behind the seats: big intakes ahead of the rear wheels */
  mid?: boolean;
  fin?: boolean;
  exhausts: number;
}

const BODIES: Record<string, Body> = {
  gt: {
    length: 4.72, width: 1.98, wheels: [-1.42, 1.46, 0.36], crown: 0.05, haunch: [0.06, 0.04], lights: "blade", exhausts: 4,
    deck: [[-2.36, 0.78], [-1.95, 0.91], [-1.3, 0.93], [-0.3, 0.88], [0.8, 0.86], [1.6, 0.8], [2.08, 0.69], [2.36, 0.52]],
    roof: [[-2.02, 0.94], [-1.25, 1.17], [-0.45, 1.29], [0.1, 1.26], [0.98, 0.9]], cabin: [0.79, 0.53], top: [-1.05, 0.2],
  },
  hyper: {
    length: 4.82, width: 2.08, wheels: [-1.42, 1.54, 0.37], crown: -0.02, haunch: [0.09, 0.07], lights: "line", mid: true, exhausts: 2,
    deck: [[-2.41, 0.84], [-1.9, 0.92], [-1.2, 0.9], [-0.2, 0.82], [0.8, 0.75], [1.6, 0.68], [2.1, 0.54], [2.41, 0.39]],
    roof: [[-2.0, 0.92], [-1.0, 1.07], [-0.15, 1.15], [0.35, 1.1], [1.36, 0.72]], cabin: [0.74, 0.46], top: [-0.7, 0.42],
    wing: { x: -2.14, y: 1.14, span: 1.86, chord: 0.4 },
  },
  roadster: {
    length: 4.22, width: 1.9, wheels: [-1.27, 1.33, 0.34], crown: 0.04, haunch: [0.06, 0.05], lights: "twin", exhausts: 2,
    deck: [[-2.11, 0.74], [-1.7, 0.88], [-1.1, 0.91], [-0.3, 0.86], [0.6, 0.84], [1.35, 0.77], [1.85, 0.65], [2.11, 0.48]],
  },
  wedge: {
    length: 4.58, width: 2.06, wheels: [-1.36, 1.42, 0.36], crown: -0.01, haunch: [0.08, 0.04], lights: "blade", mid: true, exhausts: 4,
    deck: [[-2.29, 0.88], [-1.8, 0.95], [-1.0, 0.93], [-0.1, 0.83], [0.9, 0.7], [1.6, 0.6], [2.1, 0.48], [2.29, 0.39]],
    roof: [[-1.86, 0.96], [-0.9, 1.09], [-0.15, 1.13], [0.2, 1.09], [1.42, 0.64]], cabin: [0.77, 0.47], top: [-0.6, 0.28],
    wing: { x: -2.02, y: 1.1, span: 1.76, chord: 0.32 },
  },
  proto: {
    length: 4.98, width: 2.02, wheels: [-1.52, 1.6, 0.37], crown: -0.16, haunch: [0.13, 0.13], lights: "quad", fin: true, exhausts: 2,
    deck: [[-2.49, 0.76], [-1.9, 0.82], [-1.1, 0.74], [-0.1, 0.66], [0.8, 0.64], [1.6, 0.64], [2.15, 0.5], [2.49, 0.34]],
    roof: [[-2.2, 0.68], [-0.9, 0.96], [-0.05, 1.09], [0.35, 1.05], [1.16, 0.5]], cabin: [0.56, 0.34], top: [-2.2, 0.28],
    wing: { x: -2.28, y: 1.08, span: 1.94, chord: 0.46 },
  },
  coupe: {
    length: 4.52, width: 1.92, wheels: [-1.36, 1.4, 0.35], crown: 0.05, haunch: [0.08, 0.06], lights: "twin", exhausts: 1,
    deck: [[-2.26, 0.86], [-1.9, 0.97], [-1.2, 0.97], [-0.2, 0.92], [0.8, 0.9], [1.55, 0.86], [2.0, 0.77], [2.26, 0.58]],
    roof: [[-1.86, 0.99], [-1.15, 1.24], [-0.4, 1.34], [0.15, 1.3], [0.98, 0.93]], cabin: [0.77, 0.55], top: [-1.0, 0.24],
    wing: { x: -2.04, y: 1.22, span: 1.66, chord: 0.34 },
  },
  electric: {
    length: 4.78, width: 2.0, wheels: [-1.46, 1.52, 0.37], crown: 0.07, haunch: [0.05, 0.05], lights: "line", exhausts: 0,
    deck: [[-2.39, 0.82], [-1.9, 0.95], [-1.2, 0.95], [-0.2, 0.88], [0.9, 0.8], [1.7, 0.7], [2.15, 0.57], [2.39, 0.42]],
    roof: [[-2.2, 0.94], [-1.2, 1.19], [-0.2, 1.28], [0.35, 1.21], [1.5, 0.78]], cabin: [0.8, 0.54], top: [-0.5, 0.16],
  },
  muscle: {
    length: 4.94, width: 2.0, wheels: [-1.5, 1.6, 0.37], crown: 0.06, haunch: [0.07, 0.04], lights: "quad", exhausts: 4,
    deck: [[-2.47, 0.8], [-2.05, 0.94], [-1.4, 0.95], [-0.4, 0.9], [0.8, 0.9], [1.7, 0.87], [2.25, 0.8], [2.47, 0.64]],
    roof: [[-2.1, 0.96], [-1.5, 1.17], [-0.8, 1.28], [-0.3, 1.24], [0.52, 0.92]], cabin: [0.78, 0.53], top: [-1.32, -0.2],
  },
};

/** A smooth line through points sorted by x. */
function smooth(pts: P[]) {
  const slope = (j: number) => {
    const a = pts[Math.max(0, j - 1)];
    const b = pts[Math.min(pts.length - 1, j + 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  return (x: number) => {
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    let i = 0;
    while (pts[i + 1][0] < x) i++;
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const h = x1 - x0;
    const t = (x - x0) / h;
    return (2 * t ** 3 - 3 * t * t + 1) * y0 + (t ** 3 - 2 * t * t + t) * h * slope(i) + (3 * t * t - 2 * t ** 3) * y1 + (t ** 3 - t * t) * h * slope(i + 1);
  };
}

/** A point part of the way (0..1) along a smooth open line. */
function along(pts: P[], t: number): P {
  const f = Math.min(0.99999, Math.max(0, t)) * (pts.length - 1);
  const i = Math.floor(f);
  const u = f - i;
  const at = (j: number) => pts[Math.min(pts.length - 1, Math.max(0, j))];
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const q = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3);
  return [q(0), q(1)];
}

/** One side (1 or -1) of a surface: v runs from its lower edge (0) to the middle of the car (1). */
type Surface = (x: number, v: number, side: number) => THREE.Vector3;

const bump = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));
const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

function bodySurface(b: Body): Surface {
  const deck = smooth(b.deck);
  const half = b.length / 2;
  const [rx, fx, r] = b.wheels;
  const arch = r * 1.13;
  return (x, v, side) => {
    const u = x / half;
    const end = Math.max(0, (Math.abs(u) - 0.84) / 0.16);
    const swell = b.haunch[0] * bump(x, rx, 0.5) + b.haunch[1] * bump(x, fx, 0.46);
    const w = (b.width / 2 - 0.05) * (1 - 0.055 * bump(x, 0.1, 0.75) - (u > 0 ? 0.24 : 0.13) * end * end) + swell * 0.6;
    const top = deck(x) + swell * 0.75;
    let low = 0.18 + end * end * (u > 0 ? 0.03 : 0.16);
    for (const c of [rx, fx]) {
      const d = Math.abs(x - c);
      if (d < arch) low = Math.max(low, r + Math.sqrt(arch * arch - d * d));
    }
    low = Math.min(low, top - 0.08);
    const rise = top - low;
    const crown = b.crown - swell * 0.75;
    const [z, y] = along(
      [[w * 0.97, low], [w, low + rise * 0.3], [w * 0.968, low + rise * 0.58], [w * 0.985, low + rise * 0.82], [w * 0.9, top], [w * 0.56, top + crown * 0.75], [0, top + crown]],
      v,
    );
    return new THREE.Vector3(x, y, z * side);
  };
}

function cabinSurface(b: Body, body: Surface): Surface {
  const roof = smooth(b.roof!);
  const [x0, x1] = [b.roof![0][0], b.roof![b.roof!.length - 1][0]];
  const [cb, ct] = b.cabin!;
  return (x, v, side) => {
    const t = (x - x0) / (x1 - x0);
    // narrower at the tail and the nose, like a teardrop
    const plan = 1 - 0.5 * Math.max(0, 0.45 - t) ** 1.5 - 0.9 * Math.max(0, t - 0.7) ** 1.5;
    const low = body(x, 0.74, 1).y - 0.07;
    const top = Math.max(roof(x), low + 0.004);
    const rise = Math.min(1, (top - low) / 0.3);
    const wt = (ct + (cb - ct) * (1 - rise)) * plan;
    const [z, y] = along([[cb * plan, low], [(cb * plan + wt) / 2 + 0.025 * rise, low + (top - low) * 0.5], [wt, top - 0.07 * rise], [wt * 0.82, top - 0.022 * rise], [wt * 0.45, top - 0.004], [0, top]], v);
    return new THREE.Vector3(x, y, z * side);
  };
}

/**
 * A surface (or a patch of it) as a mesh. `warp` maps the grid onto the surface, and `lift` sets
 * the patch proud of it.
 */
function skin(s: Surface, xs: number[], vs: number[], { lift = 0, warp }: { lift?: number; warp?: (x: number, v: number) => P } = {}) {
  const pos: number[] = [];
  const idx: number[] = [];
  const e = 0.004;
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (const x of xs) {
      for (const v of vs) {
        const [a, c] = warp ? warp(x, v) : [x, v];
        const p = s(a, c, side);
        if (lift) {
          const dx = s(a + e, c, side).sub(s(a - e, c, side));
          const dv = s(a, Math.min(1, c + e), side).sub(s(a, Math.max(0, c - e), side));
          p.addScaledVector(dv.cross(dx).normalize(), lift * -side);
        }
        pos.push(p.x, p.y, p.z);
      }
    }
    for (let i = 0; i < xs.length - 1; i++) {
      for (let j = 0; j < vs.length - 1; j++) {
        const a = base + i * vs.length + j;
        const c = a + vs.length;
        if (side > 0) idx.push(a, c, a + 1, a + 1, c, c + 1);
        else idx.push(a, a + 1, c, a + 1, c + 1, c);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A thin tube along a line. */
function seam(points: THREE.Vector3[], radius = 0.007) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 2, radius, 5);
}

/** The flat end of the body, closing its nose or tail. */
function cap(s: Surface, x: number) {
  const vs = steps(0, 1, 18);
  const ring = [...vs.map((v) => s(x, v, 1)), ...[...vs].reverse().map((v) => s(x, v, -1))];
  const pos = [x, ring.reduce((t, p) => t + p.y, 0) / ring.length, 0, ...ring.flatMap((p) => [p.x, p.y, p.z])];
  const idx: number[] = [];
  for (let i = 1; i <= ring.length; i++) {
    const next = (i % ring.length) + 1;
    if (x > 0) idx.push(0, next, i);
    else idx.push(0, i, next);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export interface CarModel {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  front: THREE.Object3D[];
  flame: THREE.Mesh;
  brake: THREE.MeshStandardMaterial;
  paint: THREE.MeshPhysicalMaterial;
  radius: number;
}

const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.9 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.25, side: THREE.DoubleSide });
const discMat = new THREE.MeshStandardMaterial({ color: 0x6d747e, metalness: 0.9, roughness: 0.4 });
const caliperMat = new THREE.MeshStandardMaterial({ color: 0x8bc8ff, roughness: 0.4 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0a0e14, metalness: 0.2, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.94, side: THREE.DoubleSide });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf6ff, emissiveIntensity: 1.8, side: THREE.DoubleSide });

export function buildCar(bodyId: string, paintHex: string): CarModel {
  const b = BODIES[bodyId] ?? BODIES.gt;
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(paintHex), metalness: 0.55, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide });
  const brake = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2a2a, emissiveIntensity: 0.6 });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const half = b.length / 2;
  const [rx, fx, r] = b.wheels;
  const s = bodySurface(b);

  // the body, with extra sections where the arches curve
  const xs = [...steps(-half, half, 90), ...[rx, fx].flatMap((c) => steps(c - r * 1.135, c + r * 1.135, 36))].sort((p, q) => p - q);
  add(skin(s, xs, steps(0, 1, 30)), paint).castShadow = true;
  add(cap(s, half), paint);
  add(cap(s, -half), paint);
  // the dark floor between the wheels, and the sills
  const floor = b.crown < -0.1 ? 0.18 : 0.34;
  box(b.length * 0.9, floor, b.width - 0.72, trimMat, 0, 0.19 + floor / 2, 0);
  box(fx - rx - r * 2.4, 0.09, b.width - 0.14, trimMat, (fx + rx) / 2, 0.17, 0);

  // doors, the arch lips, and the edge of the bonnet
  const door: P = b.mid ? [-0.5, 0.72] : [-0.75, 0.62];
  for (const side of [1, -1]) {
    const on = (x: number, v: number) => s(x, v, side);
    for (const c of [rx, fx]) add(seam(steps(-1, 1, 14).map((t) => on(c + Math.sin((t * Math.PI) / 2) * r * 1.12, 0.004)), 0.013), trimMat);
    add(seam(steps(0.05, 0.64, 8).map((v) => on(door[1] + (0.5 - v) * 0.16, v))), trimMat);
    add(seam(steps(0.05, 0.64, 8).map((v) => on(door[0] - (0.5 - v) * 0.2, v))), trimMat);
    add(seam(steps(door[0] - 0.09, door[1] + 0.07, 8).map((x) => on(x, 0.05))), trimMat);
    add(seam(steps(1, half * 0.93, 8).map((x) => on(x, 0.76 + (x - 1) * 0.03))), trimMat);
    const h = on(door[0] + 0.2, 0.47);
    box(0.16, 0.018, 0.02, trimMat, h.x, h.y, h.z);
  }

  // intakes: ahead of the rear wheels on mid-engined cars, behind the front wheels on the others
  if (b.mid) add(skin(s, steps(0, 1, 8), steps(0, 1, 8), { lift: 0.006, warp: (x, v) => [rx + r * 1.28 + x * 0.52 * (0.45 + v * 0.55), 0.14 + v * 0.36 + x * 0.06] }), trimMat);
  else add(skin(s, steps(0, 1, 6), steps(0, 1, 6), { lift: 0.006, warp: (x, v) => [fx - r * 1.2 - 0.06 - x * 0.2 * (1 - v * 0.5) - v * 0.05, 0.14 + v * 0.32] }), trimMat);
  // bonnet vents
  add(skin(s, steps(0, 1, 5), steps(0, 1, 3), { lift: 0.005, warp: (x, v) => [fx - 0.34 + x * 0.3 - v * 0.1, 0.83 + v * 0.06] }), trimMat);

  // the nose: lights on its corners, the mouth and a splitter
  const lamp = (x0: number, x1: number, v0: number, v1: number, slant: number, m: THREE.Material, lift = 0.01) =>
    add(skin(s, steps(0, 1, 8), steps(0, 1, 3), { lift, warp: (x, v) => [half + x0 + (x1 - x0) * x - v * slant, v0 + (v1 - v0) * v + (1 - x) * 0.035] }), m);
  if (b.lights === "blade") {
    lamp(-0.58, -0.1, 0.6, 0.71, 0.06, trimMat, 0.006);
    lamp(-0.54, -0.12, 0.655, 0.685, 0.02, headMat, 0.014);
  } else if (b.lights === "line") {
    lamp(-0.5, -0.07, 0.6, 0.635, 0, headMat);
    lamp(-0.34, -0.07, 0.48, 0.56, 0.05, trimMat, 0.006);
  } else {
    lamp(-0.46, -0.09, 0.57, 0.71, 0.05, trimMat, 0.006);
    const count = b.lights === "quad" ? 3 : 2;
    for (let i = 0; i < count; i++) lamp(-0.42 + (i * 0.3) / count, -0.42 + (i * 0.3 + 0.2) / count, 0.61, 0.665, 0.02, headMat, 0.014);
    lamp(-0.44, -0.1, 0.69, 0.705, 0.02, headMat, 0.014);
  }
  const mouth = Math.max(0.1, s(half, 1, 1).y - 0.34);
  box(0.05, mouth, b.width * 0.42, trimMat, half - 0.01, 0.23 + mouth / 2, 0);
  for (const side of [1, -1]) box(0.1, mouth * 0.8, b.width * 0.1, trimMat, half - 0.03, 0.24 + mouth * 0.4, side * b.width * 0.29);
  box(0.36, 0.03, b.width * 0.8, trimMat, half - 0.15, 0.17, 0);

  // the tail: a dark panel with the lights, a finned diffuser and the exhausts
  const tailY = s(-half, 0.66, 1).y - 0.13;
  const tailZ = s(-half, 0.5, 1).z;
  box(0.04, 0.13, tailZ * 1.8, trimMat, -half - 0.005, tailY, 0);
  if (b.lights === "quad" || b.lights === "twin") {
    for (const side of [1, -1]) for (const z of [0.82, 0.58]) box(0.05, 0.07, tailZ * 0.18, brake, -half - 0.02, tailY, side * tailZ * z);
  } else box(0.05, b.lights === "line" ? 0.025 : 0.05, tailZ * 1.72, brake, -half - 0.02, tailY, 0);
  box(0.34, 0.16, b.width * 0.62, trimMat, -half + 0.08, 0.3, 0);
  for (let i = -2; i <= 2; i++) box(0.4, 0.17, 0.018, trimMat, -half + 0.05, 0.24, i * b.width * 0.12);
  const pipe = new THREE.CylinderGeometry(0.05, 0.05, 0.16, 18, 1, true);
  pipe.rotateZ(Math.PI / 2);
  for (let i = 0; i < b.exhausts; i++) {
    const z = b.exhausts === 1 ? b.width * 0.26 : b.exhausts === 2 ? (i - 0.5) * 0.3 : (i < 2 ? -1 : 1) * (b.width * 0.24 + (i % 2) * 0.13);
    add(pipe, rimMat, -half - 0.03, 0.43, z);
  }

  const mirror = (at: THREE.Vector3, side: number) => {
    const m = add(new THREE.SphereGeometry(0.1, 14, 10), paint, at.x, at.y + 0.1, at.z + side * 0.2);
    m.scale.set(0.75, 0.62, 1.15);
    box(0.05, 0.025, 0.22, trimMat, at.x + 0.02, at.y + 0.06, at.z + side * 0.08);
  };
  if (b.roof) {
    // the cabin: glass all round, then the painted roof and its pillars
    const c = cabinSurface(b, s);
    const [x0, x1] = [b.roof[0][0], b.roof[b.roof.length - 1][0]];
    const [t0, t1] = b.top!;
    add(skin(c, steps(x0, x1, 48), steps(0, 1, 20)), glassMat).castShadow = true;
    add(skin(c, steps(t0, t1, 24), steps(0.4, 1, 14), { lift: 0.012 }), paint);
    for (const side of [1, -1]) {
      const on = (x: number, v: number) => c(x, v, side);
      add(seam(steps(x0 + 0.04, x1 - 0.03, 24).map((x) => on(x, 0.4)), 0.024), paint);
      add(seam(steps(0.02, 0.4, 5).map((v) => on(door[0] + 0.02 - v * 0.4, v)), 0.022), trimMat);
      mirror(on(x1 - 0.55, 0.1), side);
    }
    // louvres over the engine
    if (b.mid) for (let i = 0; i < 5; i++) box(0.05, 0.02, 0.62, trimMat, x0 + 0.24 + i * 0.16, c(x0 + 0.24 + i * 0.16, 1, 1).y + 0.012, 0);
    if (b.fin) {
      const f = new THREE.Shape([[-0.7, 0.98], [-2.36, 0.66], [-2.36, 1.12], [-1.3, 1.12]].map(([x, y]) => new THREE.Vector2(x, y)));
      add(new THREE.ExtrudeGeometry(f, { depth: 0.03, bevelEnabled: false }), paint, 0, 0, -0.015);
    }
  } else {
    // an open cockpit: the tub, two seats with humps behind, and a wrap-round screen
    add(skin(s, steps(-0.82, 0.46, 12), steps(0.74, 1, 8), { lift: 0.012 }), trimMat);
    for (const side of [1, -1]) {
      const z = side * 0.36;
      add(new THREE.SphereGeometry(0.28, 24, 14), paint, -1.06, 0.88, z).scale.set(2.1, 0.72, 0.72);
      box(0.16, 0.36, 0.36, rimMat, -0.56, 0.98, z).rotation.z = 0.24;
      add(new THREE.TorusGeometry(0.15, 0.018, 8, 24, Math.PI), rimMat, -0.76, 1.04, z).rotation.y = Math.PI / 2;
      mirror(s(0.5, 0.68, side), side);
    }
    const screen: Surface = (x, v, side) => {
      const a = x * 1.2;
      return new THREE.Vector3(0.74 - v * 0.42 - (1 - Math.cos(a)) * 0.62, 0.85 + v * 0.36 * (1 - x * x * 0.22), Math.sin(a) * 0.82 * (1 - v * 0.14) * side);
    };
    add(skin(screen, steps(0, 1, 14), steps(0, 1, 6)), glassMat);
    add(seam([...steps(0, 1, 10).reverse().map((x) => screen(x, 1, -1)), ...steps(0, 1, 10).slice(1).map((x) => screen(x, 1, 1))], 0.018), trimMat);
    add(new THREE.TorusGeometry(0.15, 0.018, 8, 24), trimMat, 0.16, 1, 0.36).rotation.y = Math.PI / 2 - 0.3;
  }

  if (b.wing) {
    const { x, y, span, chord } = b.wing;
    const f = new THREE.Shape();
    f.moveTo(chord / 2, 0);
    f.quadraticCurveTo(chord * 0.1, 0.06, -chord / 2, 0.075);
    f.quadraticCurveTo(0, 0.01, chord / 2, 0);
    add(new THREE.ExtrudeGeometry(f, { depth: span, bevelEnabled: false, curveSegments: 10 }), trimMat, x, y + 0.1, -span / 2).castShadow = true;
    const deckY = s(x, 0.8, 1).y - 0.04;
    for (const side of [1, -1]) {
      box(chord * 1.1, 0.17, 0.02, paint, x, y + 0.11, (side * span) / 2);
      box(0.09, y + 0.13 - deckY, 0.025, trimMat, x + 0.04, (deckY + y + 0.13) / 2, side * span * 0.28).rotation.z = 0.12;
    }
  }

  // wheels: tyre, brake disc and caliper behind five split spokes
  const wheels: THREE.Object3D[] = [];
  const frontWheels: THREE.Object3D[] = [];
  const wide = 0.29;
  const tyreGeo = new THREE.LatheGeometry([[r * 0.72, -wide / 2], [r * 0.93, -wide / 2], [r, -wide / 2 + 0.05], [r, wide / 2 - 0.05], [r * 0.93, wide / 2], [r * 0.72, wide / 2]].map(([a, c]) => new THREE.Vector2(a, c)), 36);
  const drumGeo = new THREE.CylinderGeometry(r * 0.73, r * 0.73, wide * 0.5, 28);
  const discGeo = new THREE.CylinderGeometry(r * 0.52, r * 0.52, 0.02, 28);
  const hubGeo = new THREE.CylinderGeometry(r * 0.13, r * 0.13, 0.05, 14);
  for (const g of [tyreGeo, drumGeo, discGeo, hubGeo]) g.rotateX(Math.PI / 2);
  const lipGeo = new THREE.TorusGeometry(r * 0.73, r * 0.04, 8, 36);
  const spokeGeo = new THREE.BoxGeometry(r * 0.68, r * 0.07, 0.03);
  for (const x of [rx, fx]) {
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, r, side * (b.width / 2 - 0.15));
      const spin = new THREE.Group();
      const part = (g: THREE.BufferGeometry, m: THREE.Material, z: number) => {
        const mesh = new THREE.Mesh(g, m);
        mesh.position.z = side * z;
        spin.add(mesh);
        return mesh;
      };
      part(tyreGeo, tyreMat, 0).castShadow = true;
      part(drumGeo, tyreMat, 0);
      part(discGeo, discMat, wide * 0.3);
      part(lipGeo, rimMat, wide * 0.47);
      part(hubGeo, rimMat, wide * 0.43);
      for (let i = 0; i < 10; i++) {
        const a = (Math.floor(i / 2) / 5) * Math.PI * 2 + (i % 2 ? 0.15 : -0.15);
        const spoke = part(spokeGeo, rimMat, wide * 0.42);
        spoke.position.x = Math.cos(a) * r * 0.39;
        spoke.position.y = Math.sin(a) * r * 0.39;
        spoke.rotation.z = a;
      }
      // the caliper stays put while the wheel turns
      const caliper = new THREE.Mesh(new THREE.BoxGeometry(r * 0.2, r * 0.46, 0.04), caliperMat);
      caliper.position.set(-r * 0.42, r * 0.1, side * wide * 0.34);
      caliper.rotation.z = 0.24;
      pivot.add(spin, caliper);
      group.add(pivot);
      wheels.push(spin);
      if (x === fx) frontWheels.push(pivot);
    }
  }

  // nitro: a light-blue flame behind the car
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.1, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x8bc8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.rotation.z = Math.PI / 2;
  flame.position.set(-half - 0.6, 0.43, 0);
  flame.visible = false;
  group.add(flame);

  return { group, wheels, front: frontWheels, flame, brake, paint, radius: r };
}

/** A lone car on a turntable, for the garage. */
export function showroom(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(7.2, 2.6, 6.4);
  camera.lookAt(0, 0.6, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1f26, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 8, 5);
  key.castShadow = true;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8bc8ff, 1.4);
  rim.position.set(-6, 3, -4);
  scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64), new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.85, metalness: 0 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(4.18, 4.26, 96), new THREE.MeshBasicMaterial({ color: 0x8bc8ff }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.002;
  scene.add(ring);
  // reflections for the paint
  const pmrem = new THREE.PMREMGenerator(renderer);
  void import("three/examples/jsm/environments/RoomEnvironment.js").then(({ RoomEnvironment }) => {
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  });

  let car: CarModel | null = null;
  let raf = 0;
  let angle = 0.6;
  const set = (body: string, paint: string) => {
    if (car) scene.remove(car.group);
    car = buildCar(body, paint);
    car.group.rotation.y = angle;
    scene.add(car.group);
  };
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    // keep the whole car in frame whatever the panel shape: back off in tall panels
    const back = Math.max(1, 1.3 / camera.aspect);
    camera.position.set(7.2 * back, 2.6 * back, 6.4 * back);
    camera.lookAt(0, 0.6, 0);
    camera.updateProjectionMatrix();
  };
  const loop = () => {
    angle += 0.004;
    if (car) car.group.rotation.y = angle;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  resize();
  loop();
  window.addEventListener("resize", resize);
  return {
    set,
    paint: (hex: string) => car?.paint.color.set(hex),
    dispose: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      renderer.dispose();
      pmrem.dispose();
    },
  };
}
