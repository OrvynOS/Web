// Ace's cars, drawn in ink: the game's own 3D models (src/app/(app)/games/ace/cars3d.ts) with a
// hard-toned shader. The paint reflects a horizon line, the way cars are drawn by hand.
import * as THREE from "three";
import { buildCar } from "/src/app/(app)/games/ace/cars3d.ts";

const vert = `
uniform float grow;
varying vec3 vN; varying vec3 vP;
void main() {
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 p = modelMatrix * vec4(position, 1.0);
  p.xyz += vN * grow;
  vP = p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const frag = `
uniform vec3 base; uniform vec3 dark; uniform vec3 sky; uniform vec3 hot; uniform vec3 sun; uniform vec3 rim; uniform float gloss;
varying vec3 vN; varying vec3 vP;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vP);
  if (dot(N, V) < 0.0) N = -N;
  vec3 R = reflect(-V, N);
  float lit = dot(N, sun);
  vec3 c = lit > 0.35 ? base : lit > -0.1 ? mix(base, dark, 0.55) : dark;
  // the reflected horizon: ground below, a bright band of sky above
  if (gloss > 0.0) {
    if (R.y < -0.06) c = mix(c, dark, 0.5 * gloss);
    else if (R.y < 0.03) c = mix(c, dark, 0.95 * gloss);
    else if (R.y < 0.34) c = mix(c, sky, 0.62 * gloss);
    if (dot(R, sun) > 0.955) c = mix(c, hot, gloss);
  }
  float edge = 1.0 - max(dot(N, V), 0.0);
  if (edge > 0.8 && N.y > -0.2) c = mix(c, rim, 0.75);
  gl_FragColor = vec4(c, 1.0);
}`;

let gl;

/**
 * A picture of a car on nothing. turn: 0 is side-on facing right, and more turns its nose to us.
 * Returns a canvas of w × h pixels.
 */
export function car(body, paint, { turn = 0.7, high = 0.16, w = 1600, h = 900, zoom = 1, steer = 0.2, look = {}, fov = 19 } = {}) {
  const scale = 2;
  if (!gl) gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setSize(w * scale, h * scale, false);
  gl.setClearColor(0, 0);
  gl.outputColorSpace = THREE.LinearSRGBColorSpace;
  const hex = (x) => new THREE.Color().setStyle(x, THREE.LinearSRGBColorSpace);
  const L = { ink: "#04080f", sky: "#bfe6ff", hot: "#ffffff", rim: "#8fd3ff", ...look };
  const sun = new THREE.Vector3(...(look.sun ?? [-0.35, 0.8, 0.5])).normalize();
  const model = buildCar(body, paint);
  const scene = new THREE.Scene();
  scene.add(model.group);
  model.front.forEach((f) => (f.rotation.y = steer));
  model.wheels.forEach((x) => (x.rotation.z = 0.3));
  const tone = (color, gloss) =>
    new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, uniforms: { grow: { value: 0 }, base: { value: hex(color) }, dark: { value: hex(color).lerp(hex(L.ink), 0.72) }, sky: { value: hex(L.sky) }, hot: { value: hex(L.hot) }, rim: { value: hex(L.rim) }, sun: { value: sun }, gloss: { value: gloss } } });
  const ink = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: "uniform vec3 c; void main() { gl_FragColor = vec4(c, 1.0); }", side: THREE.BackSide, uniforms: { grow: { value: 0.018 }, c: { value: hex(L.ink) } } });
  const meshes = [];
  model.group.traverse((m) => m.isMesh && m.visible && meshes.push(m));
  for (const m of meshes) {
    const was = m.material;
    const css = "#" + (was.color?.getHexString(THREE.SRGBColorSpace) ?? "ffffff");
    if (was.emissiveIntensity > 1) m.material = new THREE.MeshBasicMaterial({ color: hex("#ffffff") });
    else if (was === model.brake) m.material = new THREE.MeshBasicMaterial({ color: hex("#ff3b4a") });
    else if (was === model.paint) m.material = tone(paint, 1);
    else if (was.transparent) m.material = tone("#142434", 0.9);
    else m.material = tone(was.metalness === 1 ? "#dfe8f2" : css === "#0b0c0e" ? "#12151a" : "#1a2028", was.metalness === 1 ? 0.5 : 0);
    const shell = new THREE.Mesh(m.geometry, ink);
    m.add(shell);
    // creases, as fine ink lines
    if (was === model.paint) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 32), new THREE.LineBasicMaterial({ color: hex(L.ink) })));
  }
  const cam = new THREE.PerspectiveCamera(fov, w / h, 0.1, 100);
  const d = 9.4 / zoom;
  const a = Math.PI / 2 - turn;
  cam.position.set(Math.cos(a) * d * Math.cos(high), 0.55 + Math.sin(high) * d, Math.sin(a) * d * Math.cos(high));
  cam.lookAt(0, 0.55, 0);
  scene.updateMatrixWorld(true);
  gl.render(scene, cam);
  const out = document.createElement("canvas");
  out.width = w * scale;
  out.height = h * scale;
  out.getContext("2d").drawImage(gl.domElement, 0, 0);
  scene.traverse((m) => m.geometry?.dispose());
  return out;
}
