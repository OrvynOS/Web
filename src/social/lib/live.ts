"use client";

/**
 * Live events from Orvyn Social (GET /api/social/stream, server-sent events over fetch so the
 * access token goes in a header): notifications, messages, typing, reads. One stream per tab,
 * shared by every listener, reconnecting with backoff. Screens also poll, so a dropped stream only
 * makes things slower, never wrong.
 */

import { useEffect, useRef } from "react";
import { API, signedIn } from "./auth";

export type LiveEvent =
  | { type: "hello"; unread: number; messages: number }
  | { type: "notification"; unread: number; kind?: string }
  | { type: "message"; conversationId: string; message: unknown; unread: number }
  | { type: "messages"; unread: number }
  | { type: "typing"; conversationId: string }
  | { type: "read"; conversationId: string; upTo: string }
  | { type: "deleted"; conversationId: string; messageId: string }
  | { type: "resync" };

type Listener = (e: LiveEvent) => void;
const listeners = new Set<Listener>();
let running = false;

async function token(): Promise<string | null> {
  // the auth module refreshes on any API call; read what it stored
  try {
    const raw = localStorage.getItem("orvyn.social.session");
    if (!raw) return null;
    const s = JSON.parse(raw) as { access: string; expiresAt: number };
    if (Date.now() > s.expiresAt) {
      // a cheap call refreshes it
      const { api } = await import("./auth");
      await api("/api/social/notifications?count=1").catch(() => undefined);
      return (JSON.parse(localStorage.getItem("orvyn.social.session") ?? "null") as { access: string } | null)?.access ?? null;
    }
    return s.access;
  } catch {
    return null;
  }
}

async function run() {
  if (running) return;
  running = true;
  let wait = 2000;
  while (listeners.size > 0 && signedIn()) {
    const started = Date.now();
    try {
      const t = await token();
      if (!t) break;
      const res = await fetch(`${API}/api/social/stream`, { headers: { authorization: `Bearer ${t}`, accept: "text/event-stream" } });
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      // the access token lives 15 minutes: reconnect before it does
      const until = Date.now() + 12 * 60_000;
      while (Date.now() < until && listeners.size > 0) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const chunk = buf.slice(0, i);
          buf = buf.slice(i + 2);
          const data = chunk.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("\n");
          if (!data) continue;
          try {
            const e = JSON.parse(data) as LiveEvent;
            listeners.forEach((l) => l(e));
          } catch {}
        }
      }
      reader.cancel().catch(() => undefined);
      wait = 2000;
    } catch {
      if (Date.now() - started < 5000) wait = Math.min(wait * 2, 60_000);
    }
    if (listeners.size > 0) await new Promise((r) => setTimeout(r, wait));
  }
  running = false;
}

/** Listen to live events while mounted. */
export function useLive(on: Listener, enabled = true) {
  const ref = useRef(on);
  ref.current = on;
  useEffect(() => {
    if (!enabled) return;
    const l: Listener = (e) => ref.current(e);
    listeners.add(l);
    void run();
    return () => {
      listeners.delete(l);
    };
  }, [enabled]);
}
