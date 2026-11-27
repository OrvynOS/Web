"use client";

import type * as T from "three";
import { useEffect, useRef, useState } from "react";
import { DroneArt } from "./DroneArt";

/**
 * The robotics section's drone in 3D (three.js): an Orvyn quadcopter hovering, its propellers
 * spinning, turning slowly and leaning toward the pointer, over its own shadow. Paused off
 * screen; a still for reduced motion; the flat drawing where WebGL isn't available.
 */
export function Drone3D() {
  const host = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stop = () => {};
    let cancelled = false;

    (async () => {
      const [THREE, m] = await Promise.all([import("three"), import("@/components/three/models")]);
      if (cancelled) return;
      if (!m.webglAvailable()) return setFallback(true);
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
      camera.position.set(0, 2.3, 5.4);
      camera.lookAt(0, -0.25, 0);
      m.light(scene, 4);
      await m.studio(renderer, scene, 0.7);

      const { group: drone, props } = m.quadcopter();
      drone.rotation.y = -0.5;
      scene.add(drone);
      // A solid shadow on the card (no gradient), shrinking as the drone rises.
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.35, 64), new THREE.MeshBasicMaterial({ color: m.INK, transparent: true, opacity: 0.14, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = -1.05;
      shadow.scale.set(1, 0.62, 1);
      scene.add(shadow);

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
      window.addEventListener("pointermove", move, { passive: true });

      let raf = 0;
      let visible = false;
      let last = performance.now();
      let time = 0;
      const frame = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        time += dt;
        const bob = Math.sin(time * 1.6) * 0.12;
        drone.position.y = bob;
        drone.rotation.y += dt * 0.25;
        drone.rotation.z += (-px * 0.22 - drone.rotation.z) * 0.05;
        drone.rotation.x += (py * 0.16 + Math.sin(time * 0.9) * 0.03 - drone.rotation.x) * 0.05;
        for (const p of props) p.rotation.y += dt * 38 * (p.userData.dir as number);
        const s = 1 - bob * 0.35;
        shadow.scale.set(s, 0.62 * s, s);
        (shadow.material as T.MeshBasicMaterial).opacity = 0.14 - bob * 0.15;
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
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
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
  }, []);

  if (fallback) return <DroneArt />;
  return <div ref={host} className="drone-3d" role="img" aria-label="An Orvyn quadcopter" />;
}
