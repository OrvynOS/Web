"use client";

import type { ReactNode } from "react";
import { Ico, type IcoName } from "@/components/Ico";
import { PlatformLogo } from "@/components/PlatformLogo";
import { MARKS, PERMISSION_LABELS, type CatalogEntry } from "./types";

/** Its platform's logo, or an icon (craft guides get a brush). */
export function CapabilityMark({ id, size = 34 }: { id: string; size?: number }) {
  const m = MARKS[id] ?? (id.startsWith("craft-") ? { icon: "brush" } : { icon: "layers" });
  return <span className="cap-mark" style={{ width: size, height: size }}>{m.logo ? <PlatformLogo id={m.logo} size={Math.round(size * 0.62)} /> : <Ico n={(m.icon ?? "layers") as IcoName} size={Math.round(size * 0.5)} />}</span>;
}

export function CapabilityCard({ capability, children, action }: { capability: CatalogEntry; children?: ReactNode; action?: ReactNode }) {
  const risky = capability.permissions.some((p) => p === "trade" || p === "spend-bnb" || p === "pay" || p === "burn");
  return (
    <div className="card plugin-card">
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <CapabilityMark id={capability.id} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>
            {capability.name}
          </div>
          <div className="muted" style={{ fontSize: 14 }}>
            {capability.summary}
          </div>
        </div>
        {action}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {capability.permissions.map((p) => (
          <span key={p} className={risky && p !== "read-market-data" && p !== "knowledge" ? "chip accent" : "badge"}>
            {PERMISSION_LABELS[p] ?? p}
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}
