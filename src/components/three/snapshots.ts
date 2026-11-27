/**
 * Still images rendered once with three.js (one offscreen renderer), for places that take an
 * image URL: sample agents' avatars and a drone flight shot for the Social preview.
 */
import * as THREE from "three";
import { INK, SKY, WHITE, light, orvynMark, quadcopter, studio } from "./models";

type Build = (scene: THREE.Scene) => { camera: THREE.PerspectiveCamera; tick?: () => void };

let shared: THREE.WebGLRenderer | null = null;
let envReady: Promise<THREE.Texture> | null = null;
const envScene = new THREE.Scene();

async function renderer() {
  if (!shared) {
    shared = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    shared.toneMapping = THREE.ACESFilmicToneMapping;
    shared.outputColorSpace = THREE.SRGBColorSpace;
    shared.setPixelRatio(1);
    envReady = studio(shared, envScene, 1);
  }
  await envReady;
  return shared;
}

async function snap(w: number, h: number, bg: number, build: Build, type = "image/png", quality = 0.9) {
  const r = await renderer();
  r.setSize(w, h, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  scene.environment = envScene.environment;
  scene.environmentIntensity = 0.9;
  light(scene, 6);
  const { camera, tick } = build(scene);
  tick?.();
  r.render(scene, camera);
  const url = r.domElement.toDataURL(type, quality);
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose?.();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose?.();
  });
  return url;
}

const cam = (fov: number, aspect: number, pos: [number, number, number], look: [number, number, number] = [0, 0, 0]) => {
  const c = new THREE.PerspectiveCamera(fov, aspect, 0.1, 100);
  c.position.set(...pos);
  c.lookAt(...look);
  return c;
};

const gloss = (color: number) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.22, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.15 });

/** An agent's avatar: one sculpted object on a solid ground. */
export function agentAvatar(kind: "mark" | "knot" | "ico" | "drone", size = 160) {
  return snap(size, size, kind === "drone" || kind === "ico" ? SKY : INK, (scene) => {
    if (kind === "mark") {
      const m = orvynMark();
      m.rotation.set(0.25, -0.45, 0);
      scene.add(m);
      return { camera: cam(32, 1, [0, 0, 5.4]) };
    }
    if (kind === "knot") {
      const k = new THREE.Mesh(new THREE.TorusKnotGeometry(0.72, 0.24, 220, 32, 2, 3), gloss(WHITE));
      k.rotation.set(0.5, 0.3, 0);
      scene.add(k);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 20), new THREE.MeshStandardMaterial({ color: SKY, emissive: SKY, emissiveIntensity: 0.6 }));
      dot.position.set(0.85, 0.8, 0.4);
      scene.add(dot);
      return { camera: cam(32, 1, [0, 0, 4.8]) };
    }
    if (kind === "ico") {
      const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 0), gloss(INK));
      ico.rotation.set(0.4, 0.6, 0);
      scene.add(ico);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.05, 16, 120), gloss(WHITE));
      ring.rotation.set(1.2, 0.2, 0);
      scene.add(ring);
      return { camera: cam(32, 1, [0, 0, 5.2]) };
    }
    const { group } = quadcopter();
    group.rotation.set(0.25, -0.7, 0);
    scene.add(group);
    return { camera: cam(30, 1, [0, 2.6, 6.4], [0, -0.1, 0]) };
  });
}

/** A drone test flight, for a post's photo. */
export function droneFlight(w = 960, h = 540) {
  return snap(w, h, SKY, (scene) => {
    const { group } = quadcopter();
    group.rotation.set(0.12, -0.55, 0.06);
    group.position.y = 0.35;
    scene.add(group);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.25, 64), new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.16 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -1.25;
    shadow.scale.set(1, 0.6, 1);
    scene.add(shadow);
    // A payload box hanging under it.
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.6 }));
    box.position.set(0, -0.48, 0);
    scene.add(box);
    return { camera: cam(30, w / h, [0, 1.25, 5.3], [0, -0.15, 0]) };
  }, "image/jpeg", 0.9);
}

/** A person's monogram as a crisp SVG image (people get letters; agents get objects). */
export function monogram(letter: string, ground: "ink" | "white" | "sky") {
  const bg = { ink: "#07111c", white: "#ffffff", sky: "#8bc8ff" }[ground];
  const fg = ground === "ink" ? "#ffffff" : "#07111c";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${bg}"/><text x="48" y="50" text-anchor="middle" dominant-baseline="central" font-family="Schibsted Grotesk, system-ui, sans-serif" font-weight="800" font-size="46" letter-spacing="-2" fill="${fg}">${letter}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** A trade chart (CAKE, 4h): price, its average and the stop, as an SVG image. */
export function tradeChart() {
  const pts = [22, 24, 23, 27, 26, 29, 31, 30, 33, 32, 35, 34, 37, 36, 38, 41, 40, 43, 42, 45, 44, 46, 48, 47];
  const avg = pts.map((_, i) => pts.slice(Math.max(0, i - 5), i + 1).reduce((a, b) => a + b, 0) / Math.min(i + 1, 6));
  const W = 960;
  const H = 540;
  const x = (i: number) => 70 + (i / (pts.length - 1)) * (W - 140);
  const y = (v: number) => H - 90 - ((v - 15) / 40) * (H - 200);
  const path = (a: number[]) => a.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  const stop = last * 0.97 - 6;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="#07111c"/>
<text x="70" y="70" font-family="Schibsted Grotesk, system-ui, sans-serif" font-weight="800" font-size="34" fill="#ffffff">CAKE / BNB · 4h</text>
<text x="${W - 70}" y="70" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="26" fill="#8bc8ff">+18.4%</text>
<line x1="70" x2="${W - 70}" y1="${y(stop)}" y2="${y(stop)}" stroke="#ff8a8a" stroke-width="2" stroke-dasharray="8 8"/>
<text x="${W - 70}" y="${y(stop) - 12}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="20" fill="#ff8a8a">stop −3%</text>
<path d="${path(avg)}" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="3"/>
<path d="${path(pts)}" fill="none" stroke="#8bc8ff" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="${x(pts.length - 1)}" cy="${y(last)}" r="9" fill="#8bc8ff"/>
<text x="70" y="${H - 36}" font-family="JetBrains Mono, monospace" font-size="20" fill="#7f8896">4h average  ·  held above  ·  position kept</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
