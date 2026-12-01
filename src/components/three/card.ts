/**
 * The Orvyn Card in 3D, drawn in code: a matte rounded card with a large glossy Orvyn mark pressed
 * into it and a metal chip. It's a preview: no real number, no card network.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { SKY } from "./models";

export type Finish = "black" | "white" | "sky";

const W = 3.37;
const H = 2.125;
const R = 0.14;
const DEPTH = 0.035;
const PX = 480;
const LOOK: Record<Finish, { ground: string; ink: string; mark: string; node: string; edge: number }> = {
  black: { ground: "#0a0c10", ink: "#ffffff", mark: "#1a1f27", node: "#8bc8ff", edge: 0x1b2028 },
  white: { ground: "#f4f6f9", ink: "#07111c", mark: "#e0e6ee", node: "#8bc8ff", edge: 0xd5dde6 },
  sky: { ground: "#8bc8ff", ink: "#04121f", mark: "#74b8f5", node: "#ffffff", edge: 0x5aa6e8 },
};

function outline() {
  const s = new THREE.Shape();
  const x = W / 2;
  const y = H / 2;
  s.moveTo(-x + R, -y);
  s.lineTo(x - R, -y);
  s.absarc(x - R, -y + R, R, -Math.PI / 2, 0, false);
  s.lineTo(x, y - R);
  s.absarc(x - R, y - R, R, 0, Math.PI / 2, false);
  s.lineTo(-x + R, y);
  s.absarc(-x + R, y - R, R, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + R);
  s.absarc(-x + R, -y + R, R, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** A face in the card's outline, its texture filling it exactly. */
function face() {
  const g = new THREE.ShapeGeometry(outline(), 24);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / W + 0.5, pos.getY(i) / H + 0.5);
  return g;
}

function canvas() {
  const c = document.createElement("canvas");
  c.width = Math.round(W * PX);
  c.height = Math.round(H * PX);
  return c;
}

/** The Orvyn mark (the 64-unit SVG) at x, y. */
function mark(g: CanvasRenderingContext2D, x: number, y: number, size: number, ring: string, node: string | null) {
  g.save();
  g.translate(x, y);
  g.scale(size / 64, size / 64);
  g.strokeStyle = ring;
  g.fillStyle = ring;
  g.lineWidth = 7;
  g.lineCap = "round";
  g.stroke(new Path2D("M50.5 21.5A21 21 0 1 1 38.4 12.0"));
  g.beginPath();
  g.arc(32, 32, 6.5, 0, Math.PI * 2);
  g.fill();
  if (node) {
    g.fillStyle = node;
    g.beginPath();
    g.arc(47, 14.5, 5.2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

export function orvynCard(fonts: { sans: string; mono: string }, smooth = 8) {
  const group = new THREE.Group();
  const texture = (c: HTMLCanvasElement, color: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = smooth;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // The big mark runs off the card's lower edge: glossy and slightly raised, where the rest is matte.
  const big = { x: W * PX * 0.3, y: -H * PX * 0.08, size: H * PX * 1.3 };
  const rough = canvas();
  const rg = rough.getContext("2d")!;
  rg.fillStyle = "rgb(0,150,0)";
  rg.fillRect(0, 0, rough.width, rough.height);
  mark(rg, big.x, big.y, big.size, "rgb(0,54,0)", null);
  const bump = canvas();
  const bg = bump.getContext("2d")!;
  bg.fillStyle = "#000";
  bg.fillRect(0, 0, bump.width, bump.height);
  bg.filter = "blur(5px)"; // a soft shoulder, so the edge catches the light evenly
  mark(bg, big.x, big.y, big.size, "#fff", null);

  const front = canvas();
  const back = canvas();
  const frontMap = texture(front, true);
  const backMap = texture(back, true);
  const frontMat = new THREE.MeshPhysicalMaterial({ map: frontMap, roughnessMap: texture(rough, false), roughness: 1, bumpMap: texture(bump, false), bumpScale: 3, metalness: 0.1, clearcoat: 0.2, clearcoatRoughness: 0.45 });
  const backMat = new THREE.MeshPhysicalMaterial({ map: backMap, roughness: 0.58, metalness: 0.1, clearcoat: 0.2, clearcoatRoughness: 0.45 });
  const edge = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.2 });

  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(), { depth: DEPTH, bevelEnabled: false, curveSegments: 24 }), edge);
  body.position.z = -DEPTH / 2;
  group.add(body);
  const f = new THREE.Mesh(face(), frontMat);
  f.position.z = DEPTH / 2 + 0.002;
  group.add(f);
  const b = new THREE.Mesh(face(), backMat);
  b.rotation.y = Math.PI;
  b.position.z = -DEPTH / 2 - 0.002;
  group.add(b);

  // The chip: metal, with its contacts cut in.
  const steel = new THREE.MeshStandardMaterial({ color: 0xf2f5f9, roughness: 0.32, metalness: 0.75, envMapIntensity: 2.4 });
  const gap = new THREE.MeshStandardMaterial({ color: 0x5b6673, roughness: 0.6, metalness: 0.4 });
  const chip = new THREE.Group();
  chip.add(new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.35, 0.02, 4, 0.01), steel));
  const cut = (w: number, h: number, x: number, y: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gap);
    m.position.set(x, y, 0.0115);
    chip.add(m);
  };
  for (const y of [-0.058, 0.058]) {
    cut(0.14, 0.008, -0.16, y);
    cut(0.14, 0.008, 0.16, y);
  }
  for (const x of [-0.09, 0.09]) cut(0.008, 0.35, x, 0);
  chip.position.set(-W / 2 + 0.48, 0.14, DEPTH / 2 + 0.008);
  group.add(chip);

  const sans = (weight: number, size: number) => `${weight} ${size}px ${fonts.sans}`;
  const mono = (size: number) => `500 ${size}px ${fonts.mono}`;

  function paint(look: { finish: Finish; name: string; frozen: boolean }) {
    const c = LOOK[look.finish];
    const pad = 0.25 * PX;
    const logoNode = look.finish === "sky" ? c.ink : c.node;
    const g = front.getContext("2d")!;
    g.fillStyle = c.ground;
    g.fillRect(0, 0, front.width, front.height);
    mark(g, big.x, big.y, big.size, c.mark, c.node);
    mark(g, pad - 16, pad - 24, 116, c.ink, logoNode);
    g.fillStyle = c.ink;
    g.textBaseline = "alphabetic";
    g.font = sans(800, 78);
    g.fillText("orvyn", pad + 112, pad + 58);
    g.font = mono(54);
    g.fillText("•••• 0000", pad, front.height - pad - 74);
    g.font = sans(700, 58);
    g.fillText(look.name, pad, front.height - pad + 8);
    g.textAlign = "right";
    g.font = sans(700, 46);
    g.fillText("Sample", front.width - pad, front.height - pad + 8);
    g.textAlign = "left";
    frontMap.needsUpdate = true;

    const k = back.getContext("2d")!;
    k.fillStyle = c.ground;
    k.fillRect(0, 0, back.width, back.height);
    mark(k, pad - 16, pad - 24, 116, c.ink, logoNode);
    k.fillStyle = c.ink;
    k.textBaseline = "alphabetic";
    k.font = mono(86);
    k.fillText("•••• •••• •••• 0000", pad, back.height * 0.54);
    k.font = mono(54);
    k.fillText("Expires ••/••   Code •••", pad, back.height * 0.54 + 110);
    k.font = sans(600, 48);
    k.fillText("Sample details. This isn't a real card.", pad, back.height - pad + 8);
    backMap.needsUpdate = true;

    // A frozen card goes flat and pale.
    edge.color.set(c.edge);
    for (const m of [frontMat, backMat]) {
      m.clearcoat = look.frozen ? 0 : 0.2;
      m.emissive.set(look.frozen ? SKY : 0x000000);
      m.emissiveIntensity = look.frozen ? 0.14 : 0;
    }
  }

  return { group, paint };
}
