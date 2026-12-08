"use client";

import { useState } from "react";

/**
 * Art for the cast, cards and scenes, from /arena (drawn by apps/web/art). If a picture can't
 * load, a clean monochrome stand-in shows the name, so nothing looks broken.
 */
export function Art({ src, alt, label, className, style }: { src: string; alt: string; label?: string; className?: string; style?: React.CSSProperties }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className={`ar-art-fallback ${className ?? ""}`} style={style} role="img" aria-label={alt}>
        <span>{(label ?? alt).split(/\s+/).slice(0, 2).map((w) => w[0]).join("")}</span>
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} style={style} src={src} alt={alt} loading="lazy" draggable={false} onError={() => setFailed(true)} />;
}

/** Someone from the cast. `live`: they blink (for large portraits). */
export function Portrait({ id, name, className, style, live }: { id: string; name: string; className?: string; style?: React.CSSProperties; live?: boolean }) {
  if (live) {
    return (
      <span className={`ar-live ${className ?? ""}`} style={style}>
        <Portrait id={id} name={name} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={id} className="ar-portrait ar-blink" src={`/arena/cast/${id}-blink.webp`} alt="" draggable={false} onError={(e) => (e.currentTarget.hidden = true)} />
      </span>
    );
  }
  return <Art src={`/arena/cast/${id}.webp`} alt={name} label={name} className={`ar-portrait ${className ?? ""}`} style={style} />;
}

/** Next to a player whose Orvyn ID is linked: an Agent ID, or a .bnb name (@name.bnb). */
export function AgentIdMark({ on, handle }: { on?: boolean; handle: string }) {
  if (!on) return null;
  const kind = handle.endsWith(".bnb") ? ".bnb" : "Agent ID";
  return <span className="ar-aid" title={`Verified ${kind === ".bnb" ? ".bnb name" : kind}`}>{kind}</span>;
}

export function CardArt({ id, name, className }: { id: string; name: string; className?: string }) {
  return <Art src={`/arena/cards/${id}.webp`} alt={name} label={name} className={`ar-cardart ${className ?? ""}`} />;
}
