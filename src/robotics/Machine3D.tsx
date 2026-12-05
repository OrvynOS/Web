"use client";

import type * as T from "three";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/site/components/Logo";

export type MachineKind = "q4" | "h6" | "rover" | "unit";
/** Something for the machine to act out: go (it does the task) or no (it refuses). n changes each time. */
export type Cue = { act: "go" | "no"; n: number };
/** Live control from the phone demo: lift (0 grounded to 1 high), steer x (turn) and y (forward), -1..1. */
export type Control = { on: boolean; lift: number; x: number; y: number };

const LABEL: Record<MachineKind, string> = {
  q4: "Orvyn Q4, a quadcopter",
  h6: "Orvyn H6, a heavy-lift hexacopter",
  rover: "Orvyn Rover, a six-wheeled ground robot",
  unit: "Orvyn Unit, a helper robot",
};

/**
 * One of Orvyn Robotics' machines in 3D (three.js, built from primitives), standing in real soft
 * shadow. Drones hover with their propellers spinning, the rover rolls and pans its mast, the helper
 * looks around, blinks and waves. On its own it turns slowly and leans toward the pointer; with a
 * `control` it does what the phone demo says. It pauses off screen, holds still for reduced motion,
 * and shows the Orvyn mark where WebGL isn't available.
 */
export function Machine3D({ kind, dark = false, className = "", cue, control }: { kind: MachineKind; dark?: boolean; className?: string; cue?: Cue; control?: { current: Control } }) {
  const host = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  // the latest cue and when it started (read by the animation loop)
  const acting = useRef<{ act: "go" | "no"; at: number } | null>(null);
  const kick = useRef<() => void>(() => {});
  useEffect(() => {
    if (!cue) return;
    acting.current = { act: cue.act, at: performance.now() };
    kick.current();
  }, [cue]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stop = () => {};
    let cancelled = false;

    (async () => {
      const [THREE, m, x] = await Promise.all([import("three"), import("@/components/three/models"), import("@/components/three/machines")]);
      if (cancelled) return;
      if (!m.webglAvailable()) return setFallback(true);
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
      m.light(scene, dark ? 6 : 3);
      await m.studio(renderer, scene, dark ? 0.6 : 0.8);
      // The light that casts the shadow: from above, slightly in front.
      const sun = new THREE.DirectionalLight(0xffffff, dark ? 0.9 : 0.7);
      sun.position.set(1.5, 7, 2.5);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.left = -3.5;
      sun.shadow.camera.right = 3.5;
      sun.shadow.camera.top = 3.5;
      sun.shadow.camera.bottom = -3.5;
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 16;
      sun.shadow.bias = -0.0004;
      scene.add(sun);

      // The machine, its moving parts and how the camera frames it.
      let model: T.Object3D;
      let props: T.Object3D[] = [];
      let wheels: T.Object3D[] = [];
      let head: T.Object3D | null = null;
      let arms: T.Group[] = [];
      let eyes: T.Object3D | null = null;
      let flies = false;
      let ground = -1.05;
      if (kind === "q4" || kind === "h6") {
        const d = kind === "q4" ? m.quadcopter() : x.hexacopter();
        model = d.group;
        props = d.props;
        flies = true;
        ground = kind === "q4" ? -1.05 : -1.35;
        camera.position.set(0, 2.4, kind === "q4" ? 6.4 : 6.8);
        camera.lookAt(0, kind === "q4" ? -0.25 : -0.4, 0);
      } else if (kind === "rover") {
        const r = x.rover();
        model = r.group;
        wheels = r.wheels;
        head = r.head;
        ground = 0;
        camera.position.set(0, 2.2, 5.8);
        camera.lookAt(0, 0.75, 0);
      } else {
        const u = x.helper();
        model = u.group;
        head = u.head;
        arms = u.arms;
        eyes = u.eyes;
        ground = 0;
        camera.position.set(0, 1.85, 6.3);
        camera.lookAt(0, 1.2, 0);
      }
      model.rotation.y = -0.5;
      model.traverse((o) => {
        const mesh = o as T.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material as T.Material;
        mesh.castShadow = !mat.transparent;
      });
      scene.add(model);
      // The ground only shows the shadow: soft, cast by the light, no drawn gradient.
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.ShadowMaterial({ opacity: dark ? 0.55 : 0.2 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = ground;
      floor.receiveShadow = true;
      scene.add(floor);

      const resize = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(el);

      let px = 0;
      let py = 0;
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        px = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
        py = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
      };
      if (!control) window.addEventListener("pointermove", move, { passive: true });

      let raf = 0;
      let visible = false;
      let last = performance.now();
      let time = Math.random() * 10;
      let lift = 0; // eased controlled height
      let speed = 0; // eased controlled forward speed
      // act out a cue: go = do the task (lift and fly out, drive out, wave); no = shake it off
      const base = { x: model.position.x, z: model.position.z };
      const act = (now: number) => {
        const a = acting.current;
        if (!a) return { lift: 0, ahead: 0, shake: 0, busy: false };
        const t = (now - a.at) / 1000;
        if (a.act === "no") {
          if (t > 0.9) return { lift: 0, ahead: 0, shake: 0, busy: false };
          return { lift: 0, ahead: 0, shake: Math.sin(t * 28) * 0.18 * (1 - t / 0.9), busy: true };
        }
        if (t > 2.6) return { lift: 0, ahead: 0, shake: 0, busy: false };
        const k = Math.sin((t / 2.6) * Math.PI);
        return { lift: flies ? k * 0.7 : 0, ahead: kind === "unit" ? 0 : k * 0.9, shake: 0, busy: true, k };
      };
      const frame = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        time += dt;
        const c = control?.current;
        const cueNow = act(now) as { lift: number; ahead: number; shake: number; busy: boolean; k?: number };
        if (c?.on) {
          // the phone is flying it
          lift += (c.lift - lift) * Math.min(1, dt * 2.2);
          speed += (c.y - speed) * Math.min(1, dt * 3);
          model.rotation.y -= c.x * dt * 1.4;
        } else {
          lift += (0 - lift) * Math.min(1, dt * 2.2);
          speed += (0 - speed) * Math.min(1, dt * 3);
          model.rotation.y += dt * (cueNow.busy ? 0.05 : 0.22);
        }
        if (flies) {
          const airborne = c?.on ? lift : 1;
          const bob = Math.sin(time * 1.6) * 0.12 * airborne;
          // grounded, its feet rest on the floor; at full lift it flies a little above its usual height
          const grounded = kind === "q4" ? -0.5 : -0.38;
          model.position.y = (c?.on ? grounded + lift * (0.25 - grounded) : 0) + bob + cueNow.lift;
          model.position.x = base.x + Math.sin(model.rotation.y) * cueNow.ahead;
          model.position.z = base.z + Math.cos(model.rotation.y) * cueNow.ahead;
          model.rotation.z += cueNow.shake;
          const leanX = c?.on ? -c.x * 0.25 : -px * 0.2;
          const leanY = c?.on ? speed * 0.28 : py * 0.14 + Math.sin(time * 0.9) * 0.03;
          model.rotation.z += (leanX - model.rotation.z) * 0.06;
          model.rotation.x += (leanY - model.rotation.x) * 0.06;
          const spin = c?.on ? 6 + 34 * Math.min(1, lift * 1.4) : 38;
          for (const p of props) p.rotation.y += dt * spin * (p.userData.dir as number);
        } else if (kind === "rover") {
          const roll = c?.on ? speed * 9 : cueNow.busy && !cueNow.shake ? 7 : 2.2;
          for (const w of wheels) w.rotation.x += dt * roll;
          model.position.x = base.x + Math.sin(model.rotation.y) * cueNow.ahead;
          model.position.z = base.z + Math.cos(model.rotation.y) * cueNow.ahead;
          model.rotation.y += cueNow.shake * 0.3;
          if (head) head.rotation.y = c?.on ? c.x * 0.9 : Math.sin(time * 0.7) * 0.7 + px * 0.3;
          model.position.y = Math.abs(Math.sin(time * 6)) * 0.008 * (c?.on ? Math.abs(speed) + 0.2 : 1);
        } else {
          model.position.y = Math.sin(time * 1.3) * 0.02;
          if (head) {
            const look = c?.on ? c.x * 0.7 : px * 0.5 + Math.sin(time * 0.5) * 0.25;
            head.rotation.y += (look - head.rotation.y) * 0.06 + cueNow.shake;
            head.rotation.x += ((c?.on ? -c.y * 0.15 : py * 0.15) - head.rotation.x) * 0.06;
          }
          // blink every few seconds
          if (eyes) eyes.scale.y = time % 3.7 < 0.13 ? 0.12 : 1;
          // the right arm waves now and then, or reaches up with lift (carrying)
          const right = arms[1];
          const left = arms[0];
          if (right && left) {
            const phase = time % 7;
            const wave = cueNow.k !== undefined ? cueNow.k : !c?.on && phase > 4.6 ? Math.sin(((phase - 4.6) / 2.4) * Math.PI) : 0;
            const reach = c?.on ? lift : 0;
            right.rotation.z = 0.1 + wave * 2.2 + reach * 0.4;
            left.rotation.z = -0.1 - reach * 0.4;
            right.rotation.x = -reach * 1.1;
            left.rotation.x = -reach * 1.1;
            (right.userData.elbow as T.Object3D).rotation.z = wave * (0.5 + Math.sin(time * 9) * 0.35);
            (right.userData.elbow as T.Object3D).rotation.x = -reach * 0.6;
            (left.userData.elbow as T.Object3D).rotation.x = -reach * 0.6;
          }
        }
        renderer.render(scene, camera);
        if (visible && !still) raf = requestAnimationFrame(frame);
      };
      renderer.render(scene, camera);

      const io = new IntersectionObserver(([e]) => {
        const was = visible;
        visible = e.isIntersecting;
        if (visible && !was) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      });
      io.observe(el);
      // a cue while still (reduced motion) or off screen: show the end state right away
      kick.current = () => {
        if (still || !visible) renderer.render(scene, camera);
      };
      el.dataset.ready = "1";

      stop = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        window.removeEventListener("pointermove", move);
        scene.traverse((o) => {
          const mesh = o as T.Mesh;
          mesh.geometry?.dispose?.();
          const mat = mesh.material as T.Material | T.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((y) => y.dispose());
          else mat?.dispose?.();
        });
        renderer.dispose();
        renderer.domElement.remove();
      };
    })().catch(() => setFallback(true));

    return () => {
      cancelled = true;
      stop();
    };
  }, [kind, dark, control]);

  if (fallback)
    return (
      <div className={`rb-machine rb-fallback ${className}`} role="img" aria-label={LABEL[kind]}>
        <LogoMark size={64} />
      </div>
    );
  return <div ref={host} className={`rb-machine ${className}`} role="img" aria-label={LABEL[kind]} />;
}
