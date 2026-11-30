"use client";

/**
 * The garage in 3D, built in code: each body style is a side silhouette (smoothed through its
 * points) extruded to the car's width, with a glasshouse, lights, wheels and wings. Paint is a
 * clear-coated metallic, so the cars pick up the sky. Forward is +x; the floor is y = 0.
 */
import * as THREE from "three";

type P = [number, number];

interface Body {
  length: number;
  width: number;
  /** side silhouette, rear to front over the top */
  profile: P[];
  /** the glass, rear to front */
  glass: P[];
  wing?: { x: number; y: number; span: number; chord: number };
  /** wheel centre x (rear, front) and radius */
  wheels: [number, number, number];
  /** open cockpit: no roof glass, a windscreen instead */
  open?: boolean;
  intake?: boolean;
}

export const BODIES: Record<string, Body> = {
  gt: {
    length: 4.7, width: 1.98,
    profile: [[-2.32, 0.32], [-2.36, 0.74], [-2.05, 0.94], [-0.95, 1.24], [0.05, 1.27], [0.62, 0.96], [1.9, 0.8], [2.33, 0.56], [2.3, 0.32]],
    glass: [[-1.75, 0.97], [-0.9, 1.2], [0.02, 1.23], [0.55, 0.97]],
    wheels: [-1.55, 1.48, 0.36],
  },
  hyper: {
    length: 4.8, width: 2.06,
    profile: [[-2.36, 0.3], [-2.4, 0.82], [-1.65, 0.96], [-0.62, 1.14], [0.12, 1.16], [0.82, 0.84], [2.0, 0.58], [2.42, 0.4], [2.38, 0.28]],
    glass: [[-0.95, 1.02], [-0.55, 1.11], [0.1, 1.13], [0.74, 0.86]],
    wing: { x: -2.05, y: 1.12, span: 1.9, chord: 0.42 },
    wheels: [-1.5, 1.52, 0.37],
    intake: true,
  },
  roadster: {
    length: 4.2, width: 1.9,
    profile: [[-2.05, 0.32], [-2.08, 0.8], [-1.25, 0.9], [-0.7, 0.94], [-0.5, 0.86], [0.25, 0.86], [0.55, 1.08], [0.72, 0.88], [1.8, 0.76], [2.1, 0.52], [2.06, 0.32]],
    glass: [[0.3, 0.88], [0.52, 1.07], [0.66, 0.9]],
    wheels: [-1.35, 1.36, 0.34],
    open: true,
  },
  wedge: {
    length: 4.6, width: 2.04,
    profile: [[-2.25, 0.3], [-2.3, 0.86], [-1.05, 1.06], [-0.2, 1.12], [0.48, 0.96], [2.22, 0.5], [2.28, 0.3]],
    glass: [[-0.85, 1.04], [-0.2, 1.09], [0.44, 0.96], [0.9, 0.86]],
    wing: { x: -2.0, y: 1.02, span: 1.8, chord: 0.32 },
    wheels: [-1.45, 1.45, 0.36],
    intake: true,
  },
  proto: {
    length: 4.95, width: 2.0,
    profile: [[-2.45, 0.26], [-2.5, 0.92], [-1.85, 0.96], [-0.55, 1.05], [0.12, 1.16], [0.62, 0.9], [1.6, 0.62], [2.48, 0.4], [2.48, 0.26]],
    glass: [[-0.4, 1.07], [0.1, 1.14], [0.56, 0.92]],
    wing: { x: -2.25, y: 1.18, span: 2.0, chord: 0.5 },
    wheels: [-1.6, 1.62, 0.37],
  },
  coupe: {
    length: 4.5, width: 1.9,
    profile: [[-2.22, 0.32], [-2.26, 0.86], [-1.92, 0.96], [-1.0, 1.3], [0.32, 1.33], [0.92, 0.98], [2.02, 0.86], [2.26, 0.6], [2.22, 0.32]],
    glass: [[-1.75, 1.0], [-0.95, 1.27], [0.3, 1.3], [0.86, 0.99]],
    wing: { x: -2.0, y: 1.16, span: 1.7, chord: 0.36 },
    wheels: [-1.42, 1.44, 0.35],
  },
  electric: {
    length: 4.75, width: 2.0,
    profile: [[-2.32, 0.32], [-2.36, 0.8], [-1.5, 1.02], [-0.42, 1.28], [0.42, 1.25], [1.12, 0.9], [2.12, 0.72], [2.36, 0.5], [2.32, 0.32]],
    glass: [[-1.35, 1.03], [-0.42, 1.25], [0.4, 1.22], [1.05, 0.92]],
    wheels: [-1.5, 1.52, 0.37],
  },
  muscle: {
    length: 4.9, width: 1.98,
    profile: [[-2.42, 0.32], [-2.46, 0.84], [-1.92, 0.96], [-1.22, 1.24], [-0.2, 1.27], [0.36, 0.98], [2.2, 0.88], [2.46, 0.62], [2.42, 0.32]],
    glass: [[-1.82, 0.98], [-1.18, 1.21], [-0.22, 1.24], [0.32, 0.99]],
    wheels: [-1.62, 1.6, 0.37],
  },
};

function silhouette(points: P[], bottom: number): THREE.Shape {
  const s = new THREE.Shape();
  const first = points[0];
  s.moveTo(first[0], bottom);
  s.lineTo(first[0], first[1]);
  s.splineThru(points.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
  const last = points[points.length - 1];
  s.lineTo(last[0], bottom);
  s.lineTo(first[0], bottom);
  return s;
}

function extrude(shape: THREE.Shape, depth: number, bevel = 0.1, steps = 1) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 4, curveSegments: 24, steps });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

/**
 * Turn a slab into a car body: the sides lean in towards the roof (tumblehome), the nose and
 * tail round off in plan, and the shoulders swell over the wheels.
 */
function sculpt(g: THREE.BufferGeometry, length: number, wheels: [number, number, number], range?: [number, number]): [number, number] {
  const p = g.attributes.position;
  let [minY, maxY] = range ?? [Infinity, -Infinity];
  if (!range) {
    for (let i = 0; i < p.count; i++) {
      minY = Math.min(minY, p.getY(i));
      maxY = Math.max(maxY, p.getY(i));
    }
  }
  const half = length / 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const h = Math.max(0, Math.min(1, (y - minY) / (maxY - minY)));
    // tumblehome: the cabin is much narrower than the sills
    let s = 1 - 0.34 * Math.pow(Math.max(0, h - 0.35) / 0.65, 1.4);
    // rounded nose and tail in plan view
    const e = Math.abs(x) / half;
    if (e > 0.7) s *= 1 - 0.32 * Math.pow((e - 0.7) / 0.3, 2);
    // wheel-arch shoulders at mid height
    const arch = Math.min(Math.abs(x - wheels[0]), Math.abs(x - wheels[1]));
    if (arch < 0.7 && h > 0.15 && h < 0.6) s *= 1 + 0.06 * Math.cos((arch / 0.7) * (Math.PI / 2));
    p.setZ(i, z * s);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return [minY, maxY];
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
const rimMat = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.25 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0a0e14, metalness: 0.2, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.92 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.55, metalness: 0.3 });
const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf6ff, emissiveIntensity: 1.6 });

export function buildCar(bodyId: string, paintHex: string): CarModel {
  const b = BODIES[bodyId] ?? BODIES.gt;
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(paintHex), metalness: 0.65, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.04 });
  const w = b.width - 0.2;

  const bodyGeo = extrude(silhouette(b.profile, 0.26), w, 0.1, 8);
  const range = sculpt(bodyGeo, b.length, b.wheels);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.castShadow = true;
  group.add(body);
  // the floor and sills in dark trim
  const sill = new THREE.Mesh(new THREE.BoxGeometry(b.length * 0.9, 0.16, b.width - 0.02), trimMat);
  sill.position.y = 0.3;
  group.add(sill);

  // glass: the same silhouette idea, a little narrower, sitting proud of the body
  if (b.glass.length >= 3) {
    const gs = new THREE.Shape();
    const [g0, ...rest] = b.glass;
    gs.moveTo(g0[0], g0[1] - 0.02);
    for (const [x, y] of rest) gs.lineTo(x, y);
    gs.lineTo(g0[0], g0[1] - 0.02);
    // the same shaping as the body, a hair wider, so the glass sits on its surface
    const glassGeo = extrude(gs, b.open ? w * 0.9 : w + 0.03, 0.06);
    sculpt(glassGeo, b.length, b.wheels, range);
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.y = 0.015;
    group.add(glass);
  }

  // lights
  const front = b.profile[b.profile.length - 2];
  for (const side of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.42), headMat);
    head.position.set(front[0] + 0.02, front[1] - 0.06, side * (w / 2 - 0.22));
    group.add(head);
  }
  const brake = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2a2a, emissiveIntensity: 0.6 });
  const rear = b.profile[1];
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, w * 0.9), brake);
  tail.position.set(rear[0] - 0.06, rear[1] - 0.1, 0);
  group.add(tail);

  // wing
  if (b.wing) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(b.wing.chord, 0.05, b.wing.span), trimMat);
    wing.position.set(b.wing.x, b.wing.y + 0.18, 0);
    wing.rotation.z = 0.08;
    group.add(wing);
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.04), trimMat);
      strut.position.set(b.wing.x + 0.05, b.wing.y + 0.05, side * b.wing.span * 0.3);
      group.add(strut);
    }
  }
  if (b.intake) {
    for (const side of [-1, 1]) {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.05), trimMat);
      intake.position.set(-0.6, 0.62, side * (b.width / 2 - 0.02));
      group.add(intake);
    }
  }
  // diffuser and splitter
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, w * 0.8), trimMat);
  diffuser.position.set(-b.length / 2 + 0.1, 0.3, 0);
  group.add(diffuser);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, w), trimMat);
  splitter.position.set(b.length / 2 - 0.05, 0.27, 0);
  group.add(splitter);

  // wheels
  const [rx, fx, r] = b.wheels;
  const wheels: THREE.Object3D[] = [];
  const frontWheels: THREE.Object3D[] = [];
  const tyreGeo = new THREE.CylinderGeometry(r, r, 0.3, 28);
  tyreGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(r * 0.68, r * 0.68, 0.31, 10);
  rimGeo.rotateX(Math.PI / 2);
  for (const x of [rx, fx]) {
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, r, side * (b.width / 2 - 0.08));
      const spin = new THREE.Group();
      const tyre = new THREE.Mesh(tyreGeo, tyreMat);
      tyre.castShadow = true;
      spin.add(tyre, new THREE.Mesh(rimGeo, rimMat));
      pivot.add(spin);
      group.add(pivot);
      wheels.push(spin);
      if (x === fx) frontWheels.push(pivot);
    }
  }

  // nitro: a light-blue flame behind the car
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.1, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x8bc8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.rotation.z = Math.PI / 2;
  flame.position.set(-b.length / 2 - 0.5, 0.45, 0);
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
