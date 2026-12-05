/**
 * Orvyn Robotics' machines, built from primitives like the quadcopter in models.ts (no downloaded
 * assets): a heavy-lift hexacopter, a six-wheeled rover and a helper robot. Palette: ink, white and
 * sky only. Each returns its group and the parts that move, for the stage to animate.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { INK, SKY, WHITE, orvynMark } from "./models";

const white = () => new THREE.MeshPhysicalMaterial({ color: WHITE, roughness: 0.26, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.16 });
const ink = (rough = 0.5) => new THREE.MeshStandardMaterial({ color: INK, roughness: rough, metalness: 0.35 });
const metal = () => new THREE.MeshStandardMaterial({ color: 0x2a3644, roughness: 0.3, metalness: 0.8 });
const glow = (i = 0.9) => new THREE.MeshStandardMaterial({ color: SKY, emissive: SKY, emissiveIntensity: i, roughness: 0.3 });
const glass = () => new THREE.MeshPhysicalMaterial({ color: 0x0b0f14, roughness: 0.05, clearcoat: 1 });
const markMat = () => new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.4 });
const inkMark = () => new THREE.MeshStandardMaterial({ color: INK, roughness: 0.45 });

function propeller(radius: number) {
  const blade = new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.4 });
  const p = new THREE.Group();
  for (const r of [0, Math.PI]) {
    const b = new THREE.Mesh(new RoundedBoxGeometry(radius, 0.02, radius * 0.18, 2, 0.008), blade);
    b.position.x = (Math.cos(r) * radius) / 2;
    b.rotation.y = r;
    b.rotation.x = 0.18 * (r ? -1 : 1);
    p.add(b);
  }
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 1.02, 48),
    new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false }),
  );
  disc.rotation.x = -Math.PI / 2;
  return { prop: p, disc };
}

/** Orvyn H6: a heavy-lift hexacopter with a sealed cargo pod, about 3.4 units across. */
export function hexacopter() {
  const g = new THREE.Group();
  const carbon = ink(0.62);
  // Hexagonal body: ink core with a white shell on top.
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.3, 6), ink(0.42));
  core.rotation.y = Math.PI / 6;
  g.add(core);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.6, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), white());
  shell.scale.set(1, 0.42, 1);
  shell.position.y = 0.14;
  g.add(shell);
  const mark = orvynMark({ ring: inkMark(), dot: inkMark() });
  mark.scale.setScalar(0.19);
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(0, 0.405, 0);
  g.add(mark);

  const props: THREE.Object3D[] = [];
  const reach = 1.45;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(a) * reach;
    const z = Math.sin(a) * reach;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, reach - 0.4, 16), carbon);
    arm.position.set((x / reach) * (0.4 + (reach - 0.4) / 2), 0.02, (z / reach) * (0.4 + (reach - 0.4) / 2));
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = -a;
    g.add(arm);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.2, 24), metal());
    motor.position.set(x, 0.08, z);
    g.add(motor);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 16), i % 2 ? glow(0.9) : new THREE.MeshStandardMaterial({ color: WHITE, emissive: WHITE, emissiveIntensity: 0.4 }));
    cap.position.set(x, 0.2, z);
    g.add(cap);
    const { prop, disc } = propeller(0.46);
    prop.position.set(x, 0.21, z);
    prop.userData.dir = i % 2 ? -1 : 1;
    g.add(prop);
    props.push(prop);
    disc.position.set(x, 0.215, z);
    g.add(disc);
  }
  // Cargo pod on a short mount, with a sky status light.
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 16), metal());
  mount.position.y = -0.26;
  g.add(mount);
  const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.62, 8, 24), white());
  pod.rotation.x = Math.PI / 2;
  pod.position.y = -0.62;
  g.add(pod);
  const status = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), glow(1.2));
  status.position.set(0, -0.62, 0.62);
  g.add(status);
  // Landing legs.
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 10), carbon);
    leg.position.set(sx * 0.42, -0.5, sz * 0.38);
    leg.rotation.z = sx * 0.3;
    leg.rotation.x = -sz * 0.2;
    g.add(leg);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), metal());
    foot.position.set(sx * 0.56, -0.95, sz * 0.47);
    g.add(foot);
  }
  return { group: g, props };
}

/** Orvyn Rover: a six-wheeled ground robot with a sensor mast, about 2.6 units long. */
export function rover() {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  // Chassis: white top deck over an ink base.
  const base = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.32, 2.2, 4, 0.1), ink(0.45));
  base.position.y = 0.55;
  g.add(base);
  const deck = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.28, 1.9, 4, 0.12), white());
  deck.position.set(0, 0.84, -0.05);
  g.add(deck);
  // The Orvyn mark on each side.
  for (const s of [-1, 1]) {
    const mark = orvynMark({ ring: markMat(), dot: markMat() });
    mark.scale.setScalar(0.13);
    mark.rotation.y = (s * Math.PI) / 2;
    mark.position.set(s * 0.632, 0.56, 0.45);
    g.add(mark);
  }
  // Six wheels on two rocker arms.
  const tyre = ink(0.85);
  const hub = glow(0.6);
  for (const s of [-1, 1]) {
    const rocker = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.12, 1.9, 2, 0.04), metal());
    rocker.position.set(s * 0.74, 0.42, 0);
    g.add(rocker);
    for (const z of [-0.78, 0, 0.78]) {
      const w = new THREE.Group();
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 32), tyre);
      t.rotation.z = Math.PI / 2;
      w.add(t);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 20), hub);
      h.rotation.z = Math.PI / 2;
      w.add(h);
      // tread blocks, so the turning reads
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const blk = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.05, 0.08), tyre);
        blk.position.set(0, Math.cos(a) * 0.275, Math.sin(a) * 0.275);
        blk.rotation.x = a;
        w.add(blk);
      }
      w.position.set(s * 0.86, 0.28, z);
      g.add(w);
      wheels.push(w);
    }
  }
  // Sensor mast with a panning head: a dark lens and a sky light.
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.7, 16), metal());
  mast.position.set(0, 1.32, 0.55);
  g.add(mast);
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0.55);
  const box = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.26, 0.32, 3, 0.08), white());
  head.add(box);
  for (const x of [-0.12, 0.12]) {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.075, 32), glass());
    lens.position.set(x, 0, 0.161);
    head.add(lens);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), glow(1.3));
  lamp.position.set(0, 0.16, 0.06);
  head.add(lamp);
  g.add(head);
  // A short antenna at the back.
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 8), ink(0.4));
  ant.position.set(-0.38, 1.23, -0.82);
  g.add(ant);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), glow(1));
  tip.position.set(-0.38, 1.52, -0.82);
  g.add(tip);
  return { group: g, wheels, head };
}

/** Orvyn Unit: a friendly helper robot on a wheeled base, about 2.6 units tall. */
export function helper() {
  const g = new THREE.Group();
  const joint = metal();
  // Base: a rounded drum that hides its wheels.
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.32, 48), ink(0.45));
  base.position.y = 0.16;
  g.add(base);
  const status = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), glow(1.2));
  status.position.set(0, 0.2, 0.6);
  g.add(status);
  // Torso: a white capsule with an ink chest panel carrying the mark.
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.55, 10, 32), white());
  torso.position.y = 0.95;
  torso.scale.set(1, 1, 0.8);
  g.add(torso);
  const panel = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.34, 0.06, 3, 0.05), ink(0.35));
  panel.position.set(0, 1.02, 0.33);
  g.add(panel);
  const mark = orvynMark({ ring: markMat(), dot: markMat() });
  mark.scale.setScalar(0.1);
  mark.position.set(0, 1.02, 0.365);
  g.add(mark);
  // Neck and head: a white rounded head with a dark visor and two sky eyes.
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 16), joint);
  neck.position.y = 1.55;
  g.add(neck);
  const head = new THREE.Group();
  head.position.y = 1.86;
  const skull = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.46, 0.5, 5, 0.2), white());
  head.add(skull);
  const visor = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.22, 0.06, 3, 0.09), glass());
  visor.position.set(0, -0.01, 0.235);
  head.add(visor);
  const eyes: THREE.Mesh[] = [];
  for (const x of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 14), glow(1.4));
    eye.position.set(x, -0.01, 0.27);
    eye.scale.set(1, 1, 0.4);
    head.add(eye);
    eyes.push(eye);
  }
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 20), joint);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(s * 0.33, 0, 0);
    head.add(ear);
  }
  g.add(head);
  // Arms: shoulder, upper arm, elbow, forearm, hand; the right one waves.
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.5, 1.3, 0);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), joint);
    shoulder.add(ball);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.32, 6, 16), white());
    upper.position.y = -0.24;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.46;
    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), joint));
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.28, 6, 16), ink(0.4));
    fore.position.y = -0.2;
    elbow.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 14), white());
    hand.position.y = -0.42;
    elbow.add(hand);
    shoulder.add(elbow);
    shoulder.rotation.z = s * 0.12;
    shoulder.userData.elbow = elbow;
    g.add(shoulder);
    arms.push(shoulder);
  }
  return { group: g, head, arms, eyes };
}
