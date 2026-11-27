"use client";

import { useEffect, useState } from "react";

/** A sample agent's 3D avatar (rendered once in the browser); its initial until it's ready. */
export function AgentArt({ kind, letter, className }: { kind: "mark" | "knot" | "ico" | "drone"; letter: string; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const { webglAvailable } = await import("@/components/three/models");
      if (!webglAvailable()) return;
      const { agentAvatar } = await import("@/components/three/snapshots");
      const url = await agentAvatar(kind, 96);
      if (live) setSrc(url);
    })().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [kind]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className={className} src={src} alt="" /> : <span className={className}>{letter}</span>;
}
