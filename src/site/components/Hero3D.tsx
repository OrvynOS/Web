"use client";

import type * as T from "three";
import { useEffect, useRef, useState } from "react";
import { HeroScene } from "./HeroScene";

/**
 * The landing hero in 3D (three.js, loaded only here): the Orvyn mark, lit and slowly turning,
 * with agents orbiting it on tilted rings; now and then a payment flashes from one agent to
 * another. Follows the pointer a little. Paused off screen; one still frame for reduced motion;
 * the 2D canvas version where WebGL isn't available.
 */
export function Hero3D() {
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

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.className = "hero-scene";
      renderer.domElement.setAttribute("aria-hidden", "true");
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
      camera.position.set(0, 0, 11);
      m.light(scene, 9);
      await m.studio(renderer, scene, 0.85);

      // Everything that orbits sits in one group, placed beside the copy.
      const world = new THREE.Group();
      scene.add(world);
      const mark = m.orvynMark();
      mark.scale.setScalar(0.9);
      world.add(mark);

      // Three tilted orbits with agents on them.
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.13 });
      const orbits = [
        { r: 1.85, tilt: [1.15, 0.2, -0.35], n: 5, speed: 0.32 },
        { r: 2.55, tilt: [1.3, -0.35, 0.25], n: 7, speed: -0.22 },
        { r: 3.25, tilt: [1.05, 0.5, 0.6], n: 9, speed: 0.15 },
      ];
      const skyMat = new THREE.MeshStandardMaterial({ color: m.SKY, emissive: m.SKY, emissiveIntensity: 0.9, roughness: 0.3 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.35 });
      const nodes: { mesh: T.Object3D; pivot: T.Group }[] = [];
      for (const o of orbits) {
        const pivot = new THREE.Group();
        pivot.rotation.set(o.tilt[0], o.tilt[1], o.tilt[2]);
        pivot.userData.speed = o.speed;
        pivot.add(new THREE.Mesh(new THREE.TorusGeometry(o.r, 0.006, 6, 220), ringMat));
        for (let i = 0; i < o.n; i++) {
          const a = (i / o.n) * Math.PI * 2 + Math.random() * 0.5;
          const big = Math.random() < 0.3;
          const node = new THREE.Group();
          const ball = new THREE.Mesh(new THREE.SphereGeometry(big ? 0.085 : 0.045, 24, 16), Math.random() < 0.55 ? skyMat : whiteMat);
          node.add(ball);
          if (big) {
            const halo = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.007, 6, 48), ringMat);
            halo.userData.halo = true;
            node.add(halo);
          }
          node.position.set(Math.cos(a) * o.r, Math.sin(a) * o.r, 0);
          pivot.add(node);
          nodes.push({ mesh: node, pivot });
        }
        world.add(pivot);
      }

      // Stars.
      const starCount = 700;
      const pos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const r = 9 + Math.random() * 18;
        const t = Math.random() * Math.PI * 2;
        const p = Math.acos(2 * Math.random() - 1);
        pos.set([r * Math.sin(p) * Math.cos(t), r * Math.sin(p) * Math.sin(t), -Math.abs(r * Math.cos(p)) - 2], i * 3);
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcfe7ff, size: 0.045, transparent: true, opacity: 0.75, sizeAttenuation: true }));
      scene.add(stars);

      // Payments: a bright bead travels from one agent to another along a fading line.
      const beadMat = new THREE.MeshBasicMaterial({ color: m.SKY });
      const pays: { line: T.Line; bead: T.Mesh; from: T.Vector3; to: T.Vector3; t: number }[] = [];
      const pay = () => {
        const a = nodes[Math.floor(Math.random() * nodes.length)];
        let b = nodes[Math.floor(Math.random() * nodes.length)];
        if (a === b) b = nodes[(nodes.indexOf(a) + 3) % nodes.length];
        const from = a.mesh.getWorldPosition(new THREE.Vector3());
        const to = b.mesh.getWorldPosition(new THREE.Vector3());
        world.worldToLocal(from);
        world.worldToLocal(to);
        const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: m.SKY, transparent: true, opacity: 0.6 }));
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), beadMat);
        world.add(line, bead);
        pays.push({ line, bead, from, to, t: 0 });
      };

      // Size and place: beside the copy on wide screens, above it on phones.
      let wide = true;
      const resize = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        wide = w >= 900;
        const visH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
        const visW = visH * camera.aspect;
        if (wide) {
          world.position.set(visW * 0.2, visH * 0.04, 0);
          world.scale.setScalar(Math.min(0.95, visW / 14.5));
        } else {
          world.position.set(0, visH * 0.27, 0);
          world.scale.setScalar(Math.min(0.8, visW / 6.6));
        }
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(el);

      // Pointer parallax.
      let px = 0;
      let py = 0;
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        px = ((e.clientX - r.left) / r.width - 0.5) * 2;
        py = ((e.clientY - r.top) / r.height - 0.5) * 2;
      };
      window.addEventListener("pointermove", move, { passive: true });

      let raf = 0;
      let visible = true;
      let last = performance.now();
      let nextPay = 1.2;
      let time = 0;
      const frame = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        time += dt;
        mark.rotation.y = Math.sin(time * 0.45) * 0.55;
        mark.rotation.x = Math.sin(time * 0.3) * 0.12;
        for (const c of world.children) if (c.userData.speed) c.rotation.z += c.userData.speed * dt;
        for (const n of nodes) for (const c of n.mesh.children) if (c.userData.halo) c.rotation.x += dt * 1.2;
        world.rotation.y += (px * 0.18 - world.rotation.y) * 0.04;
        world.rotation.x += (py * 0.12 - world.rotation.x) * 0.04;
        stars.rotation.y += dt * 0.006;
        nextPay -= dt;
        if (nextPay <= 0) {
          pay();
          nextPay = 0.9 + Math.random() * 1.4;
        }
        for (let i = pays.length - 1; i >= 0; i--) {
          const p = pays[i];
          p.t += dt / 1.1;
          p.bead.position.lerpVectors(p.from, p.to, Math.min(1, p.t));
          (p.line.material as T.LineBasicMaterial).opacity = Math.max(0, 0.6 * (1 - Math.max(0, p.t - 0.7) / 0.6));
          if (p.t > 1.3) {
            world.remove(p.line, p.bead);
            p.line.geometry.dispose();
            (p.line.material as T.Material).dispose();
            p.bead.geometry.dispose();
            pays.splice(i, 1);
          }
        }
        renderer.render(scene, camera);
        if (visible && !still) raf = requestAnimationFrame(frame);
      };

      const io = new IntersectionObserver(([e]) => {
        const was = visible;
        visible = e.isIntersecting && !document.hidden;
        if (visible && !was && !still) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      });
      io.observe(el);
      const vis = () => {
        const was = visible;
        visible = !document.hidden;
        if (visible && !was && !still) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      };
      document.addEventListener("visibilitychange", vis);
      raf = requestAnimationFrame(frame);
      el.dataset.ready = "1";

      stop = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        window.removeEventListener("pointermove", move);
        document.removeEventListener("visibilitychange", vis);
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

  if (fallback) return <HeroScene />;
  return <div ref={host} className="hero-3d" aria-hidden="true" />;
}
