/**
 * Orvyn's 3D models, built from primitives (no downloaded assets): the Orvyn mark and a
 * quadcopter. Palette: ink, white and sky only.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const SKY = 0x8bc8ff;
export const INK = 0x07111c;
export const WHITE = 0xffffff;

const white = () => new THREE.MeshPhysicalMaterial({ color: WHITE, roughness: 0.28, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.18 });
const sky = (glow = 0.55) => new THREE.MeshStandardMaterial({ color: SKY, emissive: SKY, emissiveIntensity: glow, roughness: 0.35 });
const ink = (rough = 0.5) => new THREE.MeshStandardMaterial({ color: INK, roughness: rough, metalness: 0.35 });

/**
 * The Orvyn mark (as the SVG: a 317° ring open at the top right, a centre dot and the sky dot in
 * the gap), one unit in radius, facing +z.
 */
export function orvynMark(opts: { ring?: THREE.Material; dot?: THREE.Material; accent?: THREE.Material } = {}) {
  const g = new THREE.Group();
  const tube = 3.5 / 21;
  const ringMat = opts.ring ?? white();
  const arc = (317.3 * Math.PI) / 180;
  const start = (72.3 * Math.PI) / 180;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, tube, 32, 160, arc), ringMat);
  ring.rotation.z = start;
  g.add(ring);
  for (const a of [start, start + arc]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(tube, 24, 16), ringMat);
    cap.position.set(Math.cos(a), Math.sin(a), 0);
    g.add(cap);
  }
  const centre = new THREE.Mesh(new THREE.SphereGeometry(6.5 / 21, 40, 24), opts.dot ?? ringMat);
  g.add(centre);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(5.2 / 21, 40, 24), opts.accent ?? sky(0.7));
  dot.position.set(15 / 21, 17.5 / 21, 0);
  g.add(dot);
  return g;
}

/** A quadcopter, about 3 units across, facing +z, with its four propellers to spin. */
export function quadcopter() {
  const g = new THREE.Group();
  const body = ink(0.42);
  const carbon = ink(0.62);
  const metal = new THREE.MeshStandardMaterial({ color: 0x2a3644, roughness: 0.3, metalness: 0.8 });
  const blade = new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.4 });
  const disc = new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false });

  // Body: a rounded hull with a lid and a battery underneath.
  const hull = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.34, 1.35, 4, 0.14), body);
  g.add(hull);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(0.82, 0.08, 1.0, 3, 0.04), new THREE.MeshPhysicalMaterial({ color: 0x0f1b28, roughness: 0.2, clearcoat: 1 }));
  lid.position.y = 0.2;
  g.add(lid);
  const battery = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.16, 0.9, 3, 0.05), metal);
  battery.position.y = -0.24;
  g.add(battery);
  // The Orvyn mark on the lid.
  const mark = orvynMark({ ring: new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.4 }) });
  mark.scale.setScalar(0.22);
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(0, 0.25, -0.12);
  g.add(mark);

  // Arms, motors and propellers.
  const props: THREE.Object3D[] = [];
  const reach = 1.25;
  [45, 135, 225, 315].forEach((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const x = Math.cos(a) * reach;
    const z = Math.sin(a) * reach;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, reach, 16), carbon);
    arm.position.set(x / 2, 0.02, z / 2);
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = -a;
    g.add(arm);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.2, 24), metal);
    motor.position.set(x, 0.08, z);
    g.add(motor);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 16), i < 2 ? sky(0.9) : new THREE.MeshStandardMaterial({ color: WHITE, emissive: WHITE, emissiveIntensity: 0.4 }));
    cap.position.set(x, 0.21, z);
    g.add(cap);
    const prop = new THREE.Group();
    prop.position.set(x, 0.22, z);
    for (const r of [0, Math.PI]) {
      const b = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.018, 0.09, 2, 0.008), blade);
      b.position.x = Math.cos(r) * 0.25;
      b.rotation.y = r;
      b.rotation.x = 0.18 * (r ? -1 : 1);
      prop.add(b);
    }
    prop.userData.dir = i % 2 ? -1 : 1;
    g.add(prop);
    props.push(prop);
    const blur = new THREE.Mesh(new THREE.CircleGeometry(0.52, 48), disc);
    blur.rotation.x = -Math.PI / 2;
    blur.position.set(x, 0.225, z);
    g.add(blur);
  });

  // Landing skids.
  for (const s of [-1, 1]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 12), carbon);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(s * 0.42, -0.52, 0);
    g.add(skid);
    for (const z of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 10), carbon);
      leg.position.set(s * 0.36, -0.36, z);
      leg.rotation.z = s * 0.35;
      g.add(leg);
    }
  }

  // Gimbal camera at the front.
  const gimbal = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 20), metal);
  gimbal.position.set(0, -0.2, 0.62);
  g.add(gimbal);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.075, 32), new THREE.MeshPhysicalMaterial({ color: 0x0b0f14, roughness: 0.05, clearcoat: 1 }));
  lens.position.set(0, -0.2, 0.781);
  g.add(lens);

  return { group: g, props };
}

/** Standard lighting: a soft fill, a white key light and a sky rim. */
export function light(scene: THREE.Scene, rim = 5) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x0a1420, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-3, 5, 6);
  scene.add(key);
  const back = new THREE.PointLight(SKY, rim, 30, 1.6);
  back.position.set(4, 2, -4);
  scene.add(back);
}

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Studio reflections (three's RoomEnvironment, prefiltered): what makes white read as glossy. */
export async function studio(renderer: THREE.WebGLRenderer, scene: THREE.Scene, intensity = 0.9) {
  const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = intensity;
  pmrem.dispose();
  return env;
}
