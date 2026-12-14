"use client";

import { useEffect, useRef } from "react";

/**
 * Behind the landing's wordmark: Orvyn's mark, opened out. Thin concentric orbits with small nodes
 * travelling round them, and one light-blue node on the second orbit, its ring opened where it
 * passes, as in the logo. Flat colours only. It stops off screen, and holds still for people who
 * ask for less motion.
 */
const ORBITS: { r: number; nodes: number; speed: number }[] = [
  { r: 0.16, nodes: 1, speed: 0.11 },
  { r: 0.27, nodes: 0, speed: 0.07 },
  { r: 0.4, nodes: 2, speed: -0.045 },
  { r: 0.55, nodes: 3, speed: 0.03 },
  { r: 0.72, nodes: 2, speed: -0.02 },
  { r: 0.92, nodes: 4, speed: 0.012 },
];
const SKY = "#8bc8ff";

export function OrbitField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let frame = 0;
    let visible = true;
    const start = performance.now();
    // each orbit's nodes start spread round it, a little off even
    const phase = ORBITS.map((o, i) => Array.from({ length: o.nodes }, (_, k) => (k / Math.max(1, o.nodes)) * Math.PI * 2 + i * 0.9));

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h * 0.46;
      const unit = Math.max(w, h) * 0.62;
      const sec = t / 1000;
      ORBITS.forEach((o, i) => {
        const r = o.r * unit;
        const sky = i === 1;
        const a = sky ? sec * 0.09 - 0.6 : 0;
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(255,255,255,0.07)";
        ctx.beginPath();
        if (sky) {
          // opened where the light-blue node passes
          const gap = 0.22;
          ctx.arc(cx, cy, r, a + gap, a + Math.PI * 2 - gap);
        } else {
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
        ctx.stroke();
        if (sky) {
          ctx.fillStyle = SKY;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "rgba(255,255,255,0.32)";
        phase[i].forEach((p) => {
          const ang = p + sec * o.speed;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 2, 0, Math.PI * 2);
          ctx.fill();
        });
      });
    };

    const loop = (now: number) => {
      if (visible) draw(now - start);
      frame = requestAnimationFrame(loop);
    };

    size();
    draw(still ? 0 : 1);
    const ro = new ResizeObserver(() => {
      size();
      draw(still ? 0 : performance.now() - start);
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    if (!still) frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="qd-orbits" aria-hidden="true" />;
}
