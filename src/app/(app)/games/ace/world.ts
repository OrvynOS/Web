"use client";

/**
 * A race in 3D: the track built from its centre line (tarmac, kerbs, run-off, walls and the
 * embankment down to the ground), the scene around it, the cars, a chase camera and effects.
 * The sky is the track's drawn panorama (/arena/scenes/<scene>.webp) once it has loaded,
 * and a plain sky until then.
 */
import * as THREE from "three";
import { buildCar, type CarModel } from "./cars3d";
import type { CarFrame, TrackView } from "./physics";

interface SceneLook {
  sky: [string, string, string];
  ground: number;
  runoff: number;
  wall: number;
  fog: number;
  fogNear: number;
  sun: { color: number; intensity: number; pos: [number, number, number] };
  ambient: number;
  night: boolean;
  water?: number;
}

const LOOKS: Record<string, SceneLook> = {
  "harbor-night": { sky: ["#02040a", "#0a1626", "#1d3550"], ground: 0x0b0f15, runoff: 0x1a2129, wall: 0x8bc8ff, fog: 0x0a1320, fogNear: 120, sun: { color: 0x9fc8ff, intensity: 0.9, pos: [-200, 300, 100] }, ambient: 0.55, night: true, water: 0x06121f },
  "mountain-sakura": { sky: ["#7fb6e8", "#cfe5f7", "#fbe9ef"], ground: 0x4f7a3a, runoff: 0x6c7a52, wall: 0xf4f6f8, fog: 0xe9eef4, fogNear: 260, sun: { color: 0xfff4e6, intensity: 2.6, pos: [300, 400, -150] }, ambient: 1.0, night: false },
  "coast-day": { sky: ["#2d7fd3", "#7fbdf0", "#e6f4ff"], ground: 0xc9b98f, runoff: 0xb7aa86, wall: 0xffffff, fog: 0xd8ecfb, fogNear: 320, sun: { color: 0xffffff, intensity: 3.0, pos: [-250, 500, 300] }, ambient: 1.05, night: false, water: 0x1e6fb8 },
  "skyline-dusk": { sky: ["#1a2440", "#c46a3b", "#ffb36b"], ground: 0x1c2027, runoff: 0x2a3038, wall: 0xdfe6ee, fog: 0x6b5a5a, fogNear: 200, sun: { color: 0xffb27a, intensity: 2.0, pos: [400, 120, -300] }, ambient: 0.7, night: false },
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function gradientSky(c: [string, string, string]) {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 512;
  const g = canvas.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, c[0]);
  grad.addColorStop(0.45, c[1]);
  grad.addColorStop(0.62, c[2]);
  grad.addColorStop(1, c[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 512);
  const t = new THREE.CanvasTexture(canvas);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * The road surface, across the full width (u) and 12.5 m along it (v): aggregate, a darker band
 * where cars run, white lines at both edges and a dashed line down the middle.
 */
function asphaltTexture(night: boolean) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const W = c.width;
  const H = c.height;
  const g = c.getContext("2d")!;
  g.fillStyle = night ? "#23272d" : "#3a3e45";
  g.fillRect(0, 0, W, H);
  const r = rng(7);
  for (let i = 0; i < 26000; i++) {
    const v = (night ? 28 : 44) + Math.floor(r() * 34);
    g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    const sz = r() < 0.9 ? 1.5 : 3;
    g.fillRect(r() * W, r() * H, sz, sz);
  }
  // rubber laid down where the cars run: darker in the middle third
  const rub = g.createLinearGradient(0, 0, W, 0);
  rub.addColorStop(0.2, "rgba(0,0,0,0)");
  rub.addColorStop(0.38, "rgba(0,0,0,0.22)");
  rub.addColorStop(0.62, "rgba(0,0,0,0.22)");
  rub.addColorStop(0.8, "rgba(0,0,0,0)");
  g.fillStyle = rub;
  g.fillRect(0, 0, W, H);
  // a few patched seams across the road
  for (let i = 0; i < 3; i++) {
    const y = r() * H;
    g.fillStyle = "rgba(0,0,0,0.18)";
    g.fillRect(0, y, W, 2 + r() * 3);
  }
  // white edge lines, worn a little
  g.fillStyle = "rgba(240,244,248,0.92)";
  g.fillRect(W * 0.025, 0, W * 0.018, H);
  g.fillRect(W * (1 - 0.043), 0, W * 0.018, H);
  // the centre line: a 3 m dash every 12.5 m
  g.fillStyle = "rgba(240,244,248,0.85)";
  g.fillRect(W * 0.494, 0, W * 0.012, H * 0.24);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = "rgba(40,44,50,0.5)";
    const x = [W * 0.025, W * (1 - 0.043), W * 0.494][i % 3];
    g.fillRect(x + r() * W * 0.018, r() * H, 1.5, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

function windowsTexture(lit: number) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0b0f16";
  g.fillRect(0, 0, 64, 128);
  const r = rng(lit * 1000 + 3);
  for (let y = 4; y < 128; y += 8) {
    for (let x = 4; x < 64; x += 8) {
      if (r() < lit) {
        g.fillStyle = r() < 0.7 ? "#cfe8ff" : "#ffe2b0";
        g.fillRect(x, y, 4, 4);
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Edge {
  /** centre points, tangents and left normals in the ground plane */
  pts: THREE.Vector3[];
  nrm: THREE.Vector2[];
}

function edges(track: TrackView): Edge {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < track.line.length; i += 3) pts.push(new THREE.Vector3(track.line[i], track.line[i + 1], track.line[i + 2]));
  const n = pts.length;
  const nrm = pts.map((_, i) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const t = new THREE.Vector2(b.x - a.x, b.z - a.z).normalize();
    // left of the direction of travel
    return new THREE.Vector2(t.y, -t.x);
  });
  return { pts, nrm };
}

/** A closed ribbon between two lateral offsets (metres from the centre line). */
function ribbon(e: Edge, from: number, to: number, yFrom: number, yTo: number, uvScale = 0.1, colors?: (i: number) => THREE.Color) {
  const n = e.pts.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  let dist = 0;
  for (let i = 0; i <= n; i++) {
    const k = i % n;
    const p = e.pts[k];
    const q = e.nrm[k];
    if (i > 0) dist += p.distanceTo(e.pts[(i - 1) % n]);
    pos.push(p.x + q.x * from, p.y + yFrom, p.z + q.y * from, p.x + q.x * to, p.y + yTo, p.z + q.y * to);
    uv.push(0, dist * uvScale, 1, dist * uvScale);
    if (colors) {
      const c = colors(k);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
    if (i < n) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if (colors) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export interface RacerLook {
  body: string;
  paint: string;
}

export class World {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  cars: CarModel[] = [];
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private smoke: THREE.Mesh[] = [];
  private smokeNext = 0;
  private edge: Edge;
  private look: SceneLook;
  private disposed = false;
  private camReady = false;

  constructor(private canvas: HTMLCanvasElement, public track: TrackView, racers: RacerLook[], quality: "high" | "low") {
    this.look = LOOKS[track.scene] ?? LOOKS["coast-day"];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === "high", powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(quality === "high" ? 2 : 1.25, window.devicePixelRatio));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.look.night ? 1.1 : 1.0;
    this.renderer.shadowMap.enabled = quality === "high";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.3, 4000);
    this.edge = edges(track);

    const L = this.look;
    this.scene.background = gradientSky(L.sky);
    this.scene.fog = new THREE.Fog(L.fog, L.fogNear, L.fogNear * 6);
    // the drawn panorama, once it has loaded
    new THREE.TextureLoader().load(`/arena/scenes/${track.scene}.webp`, (t) => {
      if (this.disposed) return;
      t.mapping = THREE.EquirectangularReflectionMapping;
      t.colorSpace = THREE.SRGBColorSpace;
      this.scene.background = t;
    }, undefined, () => undefined);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    void import("three/examples/jsm/environments/RoomEnvironment.js").then(({ RoomEnvironment }) => {
      if (!this.disposed) this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    });

    this.scene.add(new THREE.HemisphereLight(0xffffff, L.ground, L.ambient));
    const sun = new THREE.DirectionalLight(L.sun.color, L.sun.intensity);
    sun.position.set(...L.sun.pos);
    sun.castShadow = quality === "high";
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -60;
    sun.shadow.camera.right = sun.shadow.camera.top = 60;
    sun.shadow.camera.far = 1200;
    this.scene.add(sun, sun.target);
    this.sun = sun;

    this.buildTrack();
    this.buildScenery();
    for (const r of racers) {
      const c = buildCar(r.body, r.paint);
      this.scene.add(c.group);
      this.cars.push(c);
    }
    // a pool of drift smoke puffs
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0xdfe6ee, transparent: true, opacity: 0, depthWrite: false });
    for (let i = 0; i < 60; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), smokeMat.clone());
      m.visible = false;
      this.scene.add(m);
      this.smoke.push(m);
    }
    this.resize();
  }

  private sun: THREE.DirectionalLight;

  private buildTrack() {
    const e = this.edge;
    const w = this.track.width / 2;
    const L = this.look;
    const asphalt = asphaltTexture(L.night);
    asphalt.repeat.set(1, 1);
    // at night the road is damp: smoother, so it catches the lamps and the windows
    const road = new THREE.Mesh(ribbon(e, -w, w, 0.02, 0.02, 0.08), new THREE.MeshStandardMaterial({ map: asphalt, roughness: L.night ? 0.62 : 0.88, metalness: L.night ? 0.12 : 0.04, envMapIntensity: L.night ? 0.22 : 0.35 }));
    road.receiveShadow = true;
    this.scene.add(road);
    // kerbs: white and dark blocks every 4 m
    const kerb = (i: number) => new THREE.Color(Math.floor(i / 1) % 2 ? 0xffffff : 0x1a2433);
    for (const side of [-1, 1]) {
      const g = ribbon(e, side * w, side * (w + 1.3), 0.04, 0.09, 0.1, kerb);
      this.scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })));
      const run = ribbon(e, side * (w + 1.3), side * (w + 5), 0.0, 0.0, 0.1);
      const runMesh = new THREE.Mesh(run, new THREE.MeshStandardMaterial({ color: L.runoff, roughness: 1, side: THREE.DoubleSide }));
      runMesh.receiveShadow = true;
      this.scene.add(runMesh);
    }
    // walls: a light barrier on each side, carried down to the ground where the road is raised
    const ground = Math.min(...e.pts.map((p) => p.y)) - 0.4;
    this.ground = ground;
    for (const side of [-1, 1]) {
      const n = e.pts.length;
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= n; i++) {
        const k = i % n;
        const p = e.pts[k];
        const q = e.nrm[k];
        const x = p.x + q.x * side * (w + 5.2);
        const z = p.z + q.y * side * (w + 5.2);
        pos.push(x, p.y + 1.1, z, x, ground, z);
        if (i < n) {
          const a = i * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      this.scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: L.wall, roughness: 0.5, side: THREE.DoubleSide, emissive: L.night ? L.wall : 0x000000, emissiveIntensity: L.night ? 0.18 : 0 })));
      // a glowing strip along the top of the wall at night
      if (L.night) {
        const strip = ribbon(e, side * (w + 5.15), side * (w + 5.25), 1.12, 1.12, 0.1);
        this.scene.add(new THREE.Mesh(strip, new THREE.MeshBasicMaterial({ color: 0x8bc8ff, side: THREE.DoubleSide })));
      }
    }
    // start line: a chequered band
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 8;
    const g2 = c.getContext("2d")!;
    for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) {
      g2.fillStyle = (x + y) % 2 ? "#ffffff" : "#0b0d10";
      g2.fillRect(x * 4, y * 4, 4, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    const p0 = e.pts[0];
    const n0 = e.nrm[0];
    // the plane and the gantry run across the track: their x axis along the normal
    const across = Math.atan2(-n0.y, n0.x);
    const lineGeo = new THREE.PlaneGeometry(this.track.width, 2.4);
    lineGeo.rotateX(-Math.PI / 2);
    const line = new THREE.Mesh(lineGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    line.rotation.y = across;
    line.position.set(p0.x, p0.y + 0.035, p0.z);
    this.scene.add(line);
    // a gantry over the line
    const gantryMat = new THREE.MeshStandardMaterial({ color: 0x0d1117, metalness: 0.6, roughness: 0.35 });
    const span = this.track.width + 12;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(span, 0.8, 0.8), gantryMat);
    const group = new THREE.Group();
    beam.position.y = 7.5;
    group.add(beam);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(span * 0.5, 1.2, 0.1), new THREE.MeshBasicMaterial({ color: 0x8bc8ff }));
    sign.position.set(0, 7.5, 0.46);
    group.add(sign);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 0.6), gantryMat);
      post.position.set((s * span) / 2, 3.6, 0);
      group.add(post);
    }
    group.position.set(p0.x, p0.y, p0.z);
    group.rotation.y = across;
    this.scene.add(group);

    // grandstands: stepped seating with a crowd of tiny lights, behind the wall on the start straight
    const crowd = document.createElement("canvas");
    crowd.width = 256;
    crowd.height = 64;
    const cg = crowd.getContext("2d")!;
    cg.fillStyle = "#151b24";
    cg.fillRect(0, 0, 256, 64);
    const cr = rng(11);
    for (let i = 0; i < 1400; i++) {
      const pick = cr();
      cg.fillStyle = pick < 0.45 ? "#e8eef5" : pick < 0.75 ? "#8bc8ff" : pick < 0.9 ? "#3a4a5e" : "#ffffff";
      cg.fillRect(cr() * 256, cr() * 64, 2, 2);
    }
    const crowdTex = new THREE.CanvasTexture(crowd);
    crowdTex.colorSpace = THREE.SRGBColorSpace;
    crowdTex.wrapS = THREE.RepeatWrapping;
    crowdTex.repeat.set(4, 1);
    const standMat = new THREE.MeshStandardMaterial({ map: crowdTex, roughness: 0.8, emissive: 0xffffff, emissiveMap: crowdTex, emissiveIntensity: L.night ? 0.3 : 0.05 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2a3240, roughness: 0.5, metalness: 0.4 });
    const n = e.pts.length;
    for (const side of [-1, 1]) {
      for (const at of [n - 18, 6]) {
        const p = e.pts[((at % n) + n) % n];
        const q = e.nrm[((at % n) + n) % n];
        const stand = new THREE.Group();
        for (let row = 0; row < 5; row++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(46, 1.4, 2.6), standMat);
          step.position.set(0, row * 1.4 + 0.7, row * 2.4);
          stand.add(step);
        }
        const roof = new THREE.Mesh(new THREE.BoxGeometry(48, 0.4, 14), roofMat);
        roof.position.set(0, 11.5, 5.5);
        roof.rotation.x = -0.12;
        stand.add(roof);
        const off = side * (w + 9);
        stand.position.set(p.x + q.x * off, p.y, p.z + q.y * off);
        // the seats rise away from the track: local +z points out along this side's normal
        stand.rotation.y = Math.atan2(q.x * side, q.y * side);
        this.scene.add(stand);
      }
    }
    // marker boards before the line and after the long straights: 300, 200, 100, glowing
    const board = (label: string) => {
      const cv = document.createElement("canvas");
      cv.width = 128;
      cv.height = 64;
      const bg = cv.getContext("2d")!;
      bg.fillStyle = "#0b0f15";
      bg.fillRect(0, 0, 128, 64);
      bg.strokeStyle = "#8bc8ff";
      bg.lineWidth = 6;
      bg.strokeRect(3, 3, 122, 58);
      bg.fillStyle = "#ffffff";
      bg.font = "900 40px system-ui, sans-serif";
      bg.textAlign = "center";
      bg.textBaseline = "middle";
      bg.fillText(label, 64, 34);
      const tx = new THREE.CanvasTexture(cv);
      tx.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({ map: tx });
    };
    const boardGeo = new THREE.PlaneGeometry(2.4, 1.2);
    for (const [dist, label] of [[300, "300"], [200, "200"], [100, "100"]] as const) {
      const i = ((n - Math.round(dist / 4)) % n + n) % n;
      const p = e.pts[i];
      const q = e.nrm[i];
      const t = e.pts[(i + 1) % n].clone().sub(p);
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(boardGeo, board(label));
        const off = side * (w + 4.4);
        m.position.set(p.x + q.x * off, p.y + 1.1, p.z + q.y * off);
        // facing the oncoming cars
        m.rotation.y = Math.atan2(-t.x, -t.z);
        this.scene.add(m);
      }
    }
  }

  private ground = 0;

  /** Distance from (x, z) to the nearest point on the centre line (coarse). */
  private clearance(x: number, z: number) {
    let best = Infinity;
    for (let i = 0; i < this.edge.pts.length; i += 2) {
      const p = this.edge.pts[i];
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  private buildScenery() {
    const L = this.look;
    const pts = this.edge.pts;
    const xs = pts.map((p) => p.x);
    const zs = pts.map((p) => p.z);
    const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const size = Math.max(maxX - minX, maxZ - minZ) + 1600;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ color: L.ground, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(cx, this.ground, cz);
    ground.receiveShadow = true;
    this.scene.add(ground);
    const r = rng(this.track.id.length * 977 + this.track.length);
    const clear = this.track.width / 2 + 14;
    const spot = (spread: number) => {
      for (let tries = 0; tries < 30; tries++) {
        const x = minX - spread + r() * (maxX - minX + spread * 2);
        const z = minZ - spread + r() * (maxZ - minZ + spread * 2);
        if (this.clearance(x, z) > clear) return [x, z] as const;
      }
      return null;
    };
    const scene = this.track.scene;
    if (L.water != null) {
      const water = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.5), new THREE.MeshStandardMaterial({ color: L.water, roughness: 0.15, metalness: 0.6 }));
      water.rotation.x = -Math.PI / 2;
      water.position.set(cx, this.ground + 0.05, maxZ + size * 0.25 + 60);
      this.scene.add(water);
    }
    if (scene === "harbor-night" || scene === "skyline-dusk") {
      const n = 160;
      const geo = new THREE.BoxGeometry(1, 1, 1);
      geo.translate(0, 0.5, 0);
      const mats = [0.25, 0.4, 0.55].map((lit) => {
        const t = windowsTexture(lit);
        return new THREE.MeshStandardMaterial({ color: 0x1a2230, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: scene === "harbor-night" ? 1.2 : 0.6, roughness: 0.5, metalness: 0.4 });
      });
      for (let m = 0; m < mats.length; m++) {
        const inst = new THREE.InstancedMesh(geo, mats[m], n / 3);
        const d = new THREE.Object3D();
        for (let i = 0; i < n / 3; i++) {
          const s = spot(260);
          if (!s) continue;
          const h = 20 + r() * (scene === "skyline-dusk" ? 160 : 90);
          const wdt = 12 + r() * 22;
          d.position.set(s[0], this.ground, s[1]);
          d.scale.set(wdt, h, 10 + r() * 22);
          d.rotation.y = r() * Math.PI;
          d.updateMatrix();
          inst.setMatrixAt(i, d.matrix);
        }
        (inst.material as THREE.MeshStandardMaterial).map!.repeat.set(2, 6);
        this.scene.add(inst);
      }
      // the towers again, narrower and higher: setbacks and crowns, so the skyline isn't all boxes
      {
        const crownMat = new THREE.MeshStandardMaterial({ color: 0x141b26, roughness: 0.4, metalness: 0.6, emissive: 0x8bc8ff, emissiveIntensity: scene === "harbor-night" ? 0.08 : 0.03 });
        const tops = new THREE.InstancedMesh(geo, crownMat, 90);
        const beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.9, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff5040 }), 90);
        const d = new THREE.Object3D();
        let k = 0;
        for (let i = 0; i < 90; i++) {
          const sp = spot(240);
          if (!sp) continue;
          const h = 60 + r() * (scene === "skyline-dusk" ? 170 : 110);
          const wdt = 10 + r() * 12;
          d.position.set(sp[0], this.ground, sp[1]);
          d.rotation.y = r() * Math.PI;
          d.scale.set(wdt, h, wdt * (0.8 + r() * 0.4));
          d.updateMatrix();
          tops.setMatrixAt(k, d.matrix);
          d.position.y = this.ground + h + 2;
          d.scale.set(1, 1, 1);
          d.updateMatrix();
          beacons.setMatrixAt(k, d.matrix);
          k++;
        }
        tops.count = beacons.count = k;
        this.scene.add(tops, beacons);
      }
      // streetlights along the track
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x202631 });
      const lampMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff });
      const pole = new THREE.CylinderGeometry(0.12, 0.15, 8, 6);
      const lamp = new THREE.SphereGeometry(0.4, 8, 6);
      const count = Math.floor(pts.length / 12);
      const poles = new THREE.InstancedMesh(pole, poleMat, count * 2);
      const lamps = new THREE.InstancedMesh(lamp, lampMat, count * 2);
      const d = new THREE.Object3D();
      let k = 0;
      for (let i = 0; i < pts.length && k < count * 2; i += 12) {
        for (const side of [-1, 1]) {
          const p = pts[i];
          const q = this.edge.nrm[i];
          const off = side * (this.track.width / 2 + 7);
          d.position.set(p.x + q.x * off, p.y + 4, p.z + q.y * off);
          d.scale.set(1, 1, 1);
          d.updateMatrix();
          poles.setMatrixAt(k, d.matrix);
          d.position.y = p.y + 8.1;
          d.updateMatrix();
          lamps.setMatrixAt(k, d.matrix);
          k++;
        }
      }
      this.scene.add(poles, lamps);
    } else {
      // trees: blossom on the mountain, palms by the coast
      const blossom = scene === "mountain-sakura";
      const n = blossom ? 420 : 220;
      const trunk = new THREE.CylinderGeometry(0.25, 0.4, blossom ? 3.2 : 6, 6);
      trunk.translate(0, blossom ? 1.6 : 3, 0);
      const crown = blossom ? new THREE.IcosahedronGeometry(2.6, 1) : new THREE.ConeGeometry(2.6, 1.6, 7);
      crown.translate(0, blossom ? 4.2 : 6.3, 0);
      const trunks = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: blossom ? 0x5a3d31 : 0x7a6145, roughness: 1 }), n);
      const crowns = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ color: blossom ? 0xf6b8cf : 0x3f8a4a, roughness: 0.9 }), n);
      trunks.castShadow = crowns.castShadow = true;
      const d = new THREE.Object3D();
      for (let i = 0; i < n; i++) {
        const s = spot(220);
        if (!s) continue;
        const sc = 0.7 + r() * 0.8;
        d.position.set(s[0], this.ground, s[1]);
        d.scale.set(sc, sc * (0.8 + r() * 0.5), sc);
        d.rotation.y = r() * Math.PI * 2;
        d.updateMatrix();
        trunks.setMatrixAt(i, d.matrix);
        crowns.setMatrixAt(i, d.matrix);
      }
      this.scene.add(trunks, crowns);
      // mountains or cliffs far away
      const far = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5), new THREE.MeshStandardMaterial({ color: blossom ? 0x5f7d6b : 0x9c8a6c, roughness: 1, flatShading: true }), 26);
      const d2 = new THREE.Object3D();
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + r() * 0.2;
        const dist = size * 0.36 + r() * 120;
        const h = blossom ? 160 + r() * 220 : 40 + r() * 60;
        d2.position.set(cx + Math.cos(a) * dist, this.ground + h / 2, cz + Math.sin(a) * dist);
        d2.scale.set(h * 1.4, h, h * 1.4);
        d2.updateMatrix();
        far.setMatrixAt(i, d2.matrix);
      }
      this.scene.add(far);
    }
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  /** Place the cars and move the camera behind `focus`. */
  update(frames: CarFrame[], focus: number, dt: number, braking: boolean[]) {
    for (let i = 0; i < frames.length && i < this.cars.length; i++) {
      const f = frames[i];
      const c = this.cars[i];
      c.group.position.set(f.x, f.y + 0.02, f.z);
      // body roll in corners and squat under power, for feel
      c.group.rotation.set(0, -f.heading, 0);
      c.group.rotateX(-f.slip * 0.012);
      const spin = (f.speed / c.radius) * dt;
      for (const w of c.wheels) w.rotation.z -= spin;
      for (const w of c.front) w.rotation.y = -f.steer * 0.45;
      c.flame.visible = f.boosting;
      if (f.boosting) c.flame.scale.set(1, 0.8 + Math.random() * 0.5, 1);
      c.brake.emissiveIntensity = braking[i] ? 3.2 : 0.6;
      if (f.drifting && Math.random() < 0.6) this.puff(f);
    }
    for (const s of this.smoke) {
      if (!s.visible) continue;
      const m = s.material as THREE.MeshBasicMaterial;
      m.opacity -= dt * 0.7;
      s.scale.multiplyScalar(1 + dt * 1.4);
      s.position.y += dt * 0.6;
      s.lookAt(this.camera.position);
      if (m.opacity <= 0) s.visible = false;
    }
    const f = frames[focus];
    if (!f) return;
    const fx = Math.cos(f.heading);
    const fz = Math.sin(f.heading);
    const speed = Math.max(0, f.speed);
    const back = 7.4 + speed * 0.025;
    const want = new THREE.Vector3(f.x - fx * back, f.y + 2.5 + speed * 0.006, f.z - fz * back);
    const look = new THREE.Vector3(f.x + fx * 5, f.y + 1.0, f.z + fz * 5);
    if (!this.camReady) {
      this.camPos.copy(want);
      this.camLook.copy(look);
      this.camReady = true;
    }
    const k = 1 - Math.exp(-dt * 7);
    this.camPos.lerp(want, k);
    this.camLook.lerp(look, 1 - Math.exp(-dt * 12));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    const fov = 60 + Math.min(16, speed * 0.14) + (f.boosting ? 6 : 0);
    this.camera.fov += (fov - this.camera.fov) * k;
    this.camera.updateProjectionMatrix();
    // keep the sun's shadows around the focused car
    this.sun.target.position.set(f.x, f.y, f.z);
    this.sun.position.set(f.x + this.look.sun.pos[0] * 0.2, f.y + this.look.sun.pos[1] * 0.2, f.z + this.look.sun.pos[2] * 0.2);
  }

  private puff(f: CarFrame) {
    const s = this.smoke[this.smokeNext++ % this.smoke.length];
    const fx = Math.cos(f.heading);
    const fz = Math.sin(f.heading);
    s.position.set(f.x - fx * 2 + (Math.random() - 0.5), f.y + 0.4, f.z - fz * 2 + (Math.random() - 0.5));
    s.scale.setScalar(0.8);
    (s.material as THREE.MeshBasicMaterial).opacity = 0.45;
    s.visible = true;
  }

  /** Where a car is on screen (for name tags), or null if behind the camera. */
  project(i: number): { x: number; y: number } | null {
    const c = this.cars[i];
    if (!c) return null;
    const v = c.group.position.clone();
    v.y += 2.2;
    v.project(this.camera);
    if (v.z > 1) return null;
    return { x: (v.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * this.canvas.clientHeight };
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.renderer.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
    });
  }
}
