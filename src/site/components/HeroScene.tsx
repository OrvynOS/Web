"use client";

import { useEffect, useRef } from "react";

/**
 * The landing hero's moving background: light-blue particles drift in and settle into tilted
 * orbits around the Orvyn mark, and now and then a short line links two of them (a payment
 * between agents). Drawn on a canvas in solid colours (no gradients); paused off screen and when
 * the tab is hidden; a single still frame for people who prefer reduced motion.
 */
const SKY = [139, 200, 255];

interface P {
  r: number; // orbit radius
  a: number; // angle
  w: number; // angular speed
  ring: number; // which tilted plane
  size: number;
  white: boolean;
  start: number; // radius it drifts in from
  born: number; // ms
}

export function HeroScene() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let cx = 0;
    let cy = 0;
    let scale = 1;
    let parts: P[] = [];
    let links: { a: number; b: number; t: number }[] = [];
    let raf = 0;
    let visible = true;
    let last = performance.now();
    let mx = 0;
    let my = 0;
    // Three tilted planes, like orbits seen at an angle.
    const TILTS = [
      { squash: 0.42, rot: -0.32 },
      { squash: 0.3, rot: 0.18 },
      { squash: 0.55, rot: 0.62 },
    ];

    const seed = (now: number, first: boolean) => {
      const mobile = w < 760;
      const n = mobile ? 70 : 150;
      const max = Math.min(w, h) * (mobile ? 0.62 : 0.56);
      parts = Array.from({ length: n }, (_, i) => {
        const r = 70 * scale + Math.pow(Math.random(), 0.8) * (max - 70 * scale);
        return {
          r,
          a: Math.random() * Math.PI * 2,
          w: (0.00018 + Math.random() * 0.00012) * Math.sqrt(220 / Math.max(r, 60)),
          ring: i % TILTS.length,
          size: 0.8 + Math.random() * 1.8,
          white: Math.random() < 0.18,
          start: first ? r + max * (0.8 + Math.random()) : r,
          born: now + (first ? Math.random() * 2600 : 0),
        };
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mobile = w < 760;
      cx = mobile ? w * 0.5 : w * 0.7;
      // Phones: above the copy, which starts about halfway down the screen.
      cy = mobile ? Math.min(h * 0.3, window.innerHeight * 0.25) : h * 0.5;
      scale = mobile ? 0.7 : 1;
      if (!parts.length) seed(performance.now(), !still);
    };

    const project = (p: P, radius: number) => {
      const t = TILTS[p.ring];
      const x0 = Math.cos(p.a) * radius;
      const y0 = Math.sin(p.a) * radius * t.squash;
      const x = x0 * Math.cos(t.rot) - y0 * Math.sin(t.rot);
      const y = x0 * Math.sin(t.rot) + y0 * Math.cos(t.rot);
      // Depth: the far half of each orbit is dimmer and smaller.
      const depth = (Math.sin(p.a) + 1) / 2;
      return { x: cx + x + mx * (0.5 + depth) * 10, y: cy + y + my * (0.5 + depth) * 10, depth };
    };

    const ease = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

    const drawMark = (now: number) => {
      const s = 46 * scale;
      // Halo: solid rings of falling opacity (no gradient).
      for (let i = 4; i >= 1; i--) {
        ctx.beginPath();
        ctx.arc(cx, cy, s * (0.9 + i * 0.42), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${SKY.join(",")},${0.022 * (5 - i)})`;
        ctx.fill();
      }
      // The mark: an open ring, a core, and a node travelling on the orbit.
      const turn = still ? 0 : now * 0.00025;
      ctx.lineWidth = s * 0.22;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.66, turn - 0.95 + Math.PI * 1.5 + 0.45, turn - 0.95 + Math.PI * 1.5 + 0.45 + Math.PI * 1.62);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      const na = turn - 0.95 + Math.PI * 1.5 + 0.45 - 0.42;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(na) * s * 0.66, cy + Math.sin(na) * s * 0.66, s * 0.17, 0, Math.PI * 2);
      ctx.fillStyle = `rgb(${SKY.join(",")})`;
      ctx.fill();
    };

    const frame = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      ctx.clearRect(0, 0, w, h);

      // Faint orbit paths (thin ellipses, one per plane).
      ctx.lineWidth = 1;
      for (const [i, t] of TILTS.entries()) {
        const rr = Math.min(w, h) * (0.3 + i * 0.1) * (w < 760 ? 1.05 : 1);
        ctx.beginPath();
        ctx.ellipse(cx + mx * 6, cy + my * 6, rr, rr * t.squash, t.rot, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${SKY.join(",")},0.09)`;
        ctx.stroke();
      }

      const pos: { x: number; y: number; depth: number; on: boolean }[] = [];
      // Far side first, so near particles draw over the mark.
      const order = parts.map((p, i) => i).sort((i, j) => Math.sin(parts[i].a) - Math.sin(parts[j].a));
      let markDrawn = false;
      for (const i of order) {
        const p = parts[i];
        if (!still) p.a += p.w * dt;
        const life = (now - p.born) / 2600;
        const radius = still ? p.r : p.start + (p.r - p.start) * ease(life);
        const q = project(p, radius);
        const on = life > 0 || still;
        pos[i] = { ...q, on };
        if (!markDrawn && Math.sin(p.a) > 0) {
          drawMark(now);
          markDrawn = true;
        }
        if (!on) continue;
        const fade = still ? 1 : Math.min(1, life * 1.6);
        const alpha = (0.25 + q.depth * 0.75) * fade;
        ctx.beginPath();
        ctx.arc(q.x, q.y, p.size * (0.6 + q.depth * 0.7) * scale + 0.3, 0, Math.PI * 2);
        ctx.fillStyle = p.white ? `rgba(255,255,255,${alpha})` : `rgba(${SKY.join(",")},${alpha})`;
        ctx.fill();
      }
      if (!markDrawn) drawMark(now);

      // Payments: a short-lived line between two nearby particles.
      if (!still && Math.random() < dt / 700) {
        const a = Math.floor(Math.random() * parts.length);
        let best = -1;
        let bestD = Infinity;
        for (let k = 0; k < 24; k++) {
          const b = Math.floor(Math.random() * parts.length);
          if (b === a || !pos[b]?.on || !pos[a]?.on) continue;
          const d = Math.hypot(pos[a].x - pos[b].x, pos[a].y - pos[b].y);
          if (d > 60 * scale && d < 220 * scale && d < bestD) {
            best = b;
            bestD = d;
          }
        }
        if (best >= 0) links.push({ a, b: best, t: now });
      }
      links = links.filter((l) => now - l.t < 1400);
      for (const l of links) {
        const k = (now - l.t) / 1400;
        const pa = pos[l.a];
        const pb = pos[l.b];
        if (!pa || !pb) continue;
        const alpha = Math.sin(k * Math.PI) * 0.55;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.strokeStyle = `rgba(${SKY.join(",")},${alpha})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        // The payment travelling along the line.
        ctx.beginPath();
        ctx.arc(pa.x + (pb.x - pa.x) * k, pa.y + (pb.y - pa.y) * k, 2.4 * scale, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${alpha + 0.3})`;
        ctx.fill();
      }

      if (!still && visible) raf = requestAnimationFrame(frame);
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (still) frame(performance.now());
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      const was = visible;
      visible = e.isIntersecting && document.visibilityState === "visible";
      if (visible && !was && !still) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(canvas);
    const onVis = () => {
      const was = visible;
      visible = document.visibilityState === "visible";
      if (visible && !was && !still) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      my = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    if (!still) window.addEventListener("pointermove", onMove, { passive: true });

    if (still) frame(performance.now());
    else raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return <canvas ref={ref} className="hero-scene" aria-hidden="true" />;
}
