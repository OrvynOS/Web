"use client";

import { useMemo } from "react";
import { encode } from "uqr";

/** A QR code, drawn here: what's in it is never sent anywhere. Always black on white, so any camera can read it. */
export function QrCode({ value, label, size = 208 }: { value: string; label: string; size?: number }) {
  const { path, width } = useMemo(() => {
    const qr = encode(value, { ecc: "M", border: 4 });
    const squares = qr.data.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : [])));
    return { path: squares.join(""), width: qr.size };
  }, [value]);
  return (
    <svg className="qr" role="img" aria-label={label} viewBox={`0 0 ${width} ${width}`} width={size} height={size} shapeRendering="crispEdges">
      <rect width={width} height={width} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
