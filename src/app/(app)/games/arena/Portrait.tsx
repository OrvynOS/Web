"use client";

import { useState } from "react";

/**
 * Generated art for the cast, cards and scenes, from /arena. Until a picture exists, a clean
 * monochrome stand-in shows the name, so nothing looks broken.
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

export function Portrait({ id, name, className, style }: { id: string; name: string; className?: string; style?: React.CSSProperties }) {
  return <Art src={`/arena/cast/${id}.webp`} alt={name} label={name} className={`ar-portrait ${className ?? ""}`} style={style} />;
}

export function CardArt({ id, name, className }: { id: string; name: string; className?: string }) {
  return <Art src={`/arena/cards/${id}.webp`} alt={name} label={name} className={`ar-cardart ${className ?? ""}`} />;
}
