"use client";

import { useEffect, useRef } from "react";
import { api } from "./auth";

/**
 * Views: a post (or gossip message) counts as seen once it has been at least 60% on screen for
 * about a second. Seen ids are sent in small batches; the server counts each person once and never
 * the author, so sending twice is harmless.
 */
type Kind = "post" | "gossip";
const ENDPOINT: Record<Kind, string> = { post: "/api/social/views", gossip: "/api/gossip/views" };
const sent = new Set<string>();
const queue: Record<Kind, Set<string>> = { post: new Set(), gossip: new Set() };
let timer: ReturnType<typeof setTimeout> | null = null;

function flush() {
  timer = null;
  for (const kind of ["post", "gossip"] as Kind[]) {
    const ids = [...queue[kind]];
    queue[kind].clear();
    if (ids.length) void api(ENDPOINT[kind], { method: "POST", body: JSON.stringify({ ids }) }).catch(() => undefined);
  }
}

export function markSeen(kind: Kind, id: string) {
  const key = `${kind}:${id}`;
  if (sent.has(key)) return;
  sent.add(key);
  queue[kind].add(id);
  timer ??= setTimeout(flush, 2500);
}

/** A ref for the element whose visibility counts as a view. */
export function useSeen<T extends HTMLElement>(kind: Kind, id: string | undefined, enabled = true) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !id || !enabled || typeof IntersectionObserver === "undefined") return;
    let wait: ReturnType<typeof setTimeout> | null = null;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          wait ??= setTimeout(() => {
            markSeen(kind, id);
            io.disconnect();
          }, 900);
        } else if (wait) {
          clearTimeout(wait);
          wait = null;
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (wait) clearTimeout(wait);
    };
  }, [kind, id, enabled]);
  return ref;
}

/** 1,234 → 1.2K. */
export function compactCount(n: number) {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}K`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}
