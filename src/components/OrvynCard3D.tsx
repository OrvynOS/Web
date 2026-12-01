"use client";

import type * as T from "three";
import { useEffect, useRef, useState } from "react";
import type { Finish } from "./three/card";

interface Props {
  finish?: Finish;
  name?: string;
  frozen?: boolean;
  /** Show the back. */
  back?: boolean;
  /** Counts payments: each one taps the card forward. */
  taps?: number;
}

/**
 * The Orvyn Card in 3D (three.js). Drag it to turn it; it leans toward the pointer. Paused off
 * screen, still for reduced motion, and a flat card where WebGL isn't available.
 */
export function OrvynCard3D({ finish = "black", name = "Your name", frozen = false, back = false, taps = 0 }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  const look = useRef({ finish, name, frozen, back });
  const update = useRef<(tap: boolean) => void>(() => {});
  const seen = useRef(taps);

  useEffect(() => {
    look.current = { finish, name, frozen, back };
    update.current(taps > seen.current);
    seen.current = taps;
  }, [finish, name, frozen, back, taps]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stop = () => {};
    let cancelled = false;

    (async () => {
      const [THREE, m, { orvynCard }] = await Promise.all([import("three"), import("./three/models"), import("./three/card")]);
      if (cancelled) return;
      if (!m.webglAvailable()) return setFallback(true);
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const mono = getComputedStyle(document.documentElement).getPropertyValue("--font-mono-stack").trim() || "monospace";
      // A canvas can't use var(), so let the browser work out the real font names.
      const probe = document.createElement("span");
      probe.style.fontFamily = mono;
      el.appendChild(probe);
      const fonts = { sans: getComputedStyle(document.body).fontFamily, mono: getComputedStyle(probe).fontFamily };
      probe.remove();
      await Promise.all([`800 40px ${fonts.sans}`, `700 40px ${fonts.sans}`, `500 40px ${fonts.mono}`].map((f) => document.fonts.load(f).catch(() => [])));
      if (cancelled) return;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2));
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
      m.light(scene, 3);
      const env = await m.studio(renderer, scene, 0.55);
      const card = orvynCard(fonts, renderer.capabilities.getMaxAnisotropy());
      const clean = () => {
        scene.traverse((o) => {
          const mesh = o as T.Mesh;
          mesh.geometry?.dispose?.();
          const mat = mesh.material as T.MeshPhysicalMaterial | undefined;
          for (const t of [mat?.map, mat?.roughnessMap, mat?.bumpMap]) t?.dispose();
          mat?.dispose?.();
        });
        env.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
      if (cancelled) return clean();
      scene.add(card.group);
      el.appendChild(renderer.domElement);

      let dragYaw = 0;
      let dragPitch = 0;
      let px = 0;
      let py = 0;
      let push = 0;
      let time = 0;
      const turn = () => ({ yaw: (look.current.back ? Math.PI : 0) - 0.3 + dragYaw + px * 0.2, pitch: 0.14 + dragPitch + py * 0.12 });
      let { yaw, pitch } = turn();
      const draw = () => {
        card.group.rotation.set(pitch + push * 0.25, yaw, -0.04);
        card.group.position.set(0, still ? 0 : Math.sin(time * 1.3) * 0.03, push * 0.4);
        renderer.render(scene, camera);
      };
      const snap = () => {
        ({ yaw, pitch } = turn());
        draw();
      };
      const resize = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // The whole card fits, with room to turn, in wide and narrow boxes alike.
        camera.position.z = Math.max(6, 8.6 / camera.aspect);
        camera.updateProjectionMatrix();
        draw();
      };

      let drag: { x: number; y: number } | null = null;
      const down = (e: PointerEvent) => {
        drag = { x: e.clientX, y: e.clientY };
      };
      const move = (e: PointerEvent) => {
        if (drag) {
          dragYaw += (e.clientX - drag.x) * 0.01;
          dragPitch = Math.max(-0.7, Math.min(0.7, dragPitch + (e.clientY - drag.y) * 0.006));
          drag = { x: e.clientX, y: e.clientY };
          if (still) snap();
        } else if (!still && e.pointerType === "mouse") {
          const r = el.getBoundingClientRect();
          px = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
          py = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
        }
      };
      const up = () => {
        if (!drag) return;
        drag = null;
        // Let go and it settles on whichever side it's nearest to showing.
        dragPitch = 0;
        dragYaw = Math.round(dragYaw / Math.PI) * Math.PI;
        if (still) snap();
      };
      el.addEventListener("pointerdown", down);
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);

      let raf = 0;
      let visible = false;
      let last = performance.now();
      const frame = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        time += dt;
        const to = turn();
        const k = 1 - Math.exp(-dt * (drag ? 20 : 6));
        yaw += (to.yaw - yaw) * k;
        pitch += (to.pitch - pitch) * k;
        push *= Math.exp(-dt * 5);
        draw();
        if (visible) raf = requestAnimationFrame(frame);
      };
      let wasBack = look.current.back;
      update.current = (tap) => {
        if (look.current.back !== wasBack) {
          // The flip button always shows the side it names, even after the card was turned by hand.
          wasBack = look.current.back;
          dragYaw = Math.round(dragYaw / (2 * Math.PI)) * 2 * Math.PI;
        }
        card.paint(look.current);
        if (tap && !still) push = 1;
        if (still) snap();
      };
      card.paint(look.current);
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      const io = new IntersectionObserver(([e]) => {
        const was = visible;
        visible = e.isIntersecting;
        if (visible && !was && !still) {
          last = performance.now();
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(frame);
        }
      });
      io.observe(el);

      stop = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        update.current = () => {};
        el.removeEventListener("pointerdown", down);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        clean();
      };
    })().catch(() => {
      if (!cancelled) setFallback(true);
    });

    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  const label = `Orvyn Card preview. ${name}${frozen ? ", frozen" : ""}`;
  if (fallback)
    return (
      <div className="oc" role="img" aria-label={label}>
        <div className={`oc-flat oc-${finish}${frozen ? " oc-frozen" : ""}`}>
          <b>orvyn</b>
          <span>{back ? "Sample details. This isn't a real card." : name}</span>
        </div>
      </div>
    );
  return <div ref={host} className="oc" role="img" aria-label={label} />;
}
