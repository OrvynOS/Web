"use client";

import type { ReactNode } from "react";
import { PERMISSION_LABELS, type CatalogEntry } from "./types";

export function PluginCard({ plugin, children, action }: { plugin: CatalogEntry; children?: ReactNode; action?: ReactNode }) {
  const risky = plugin.permissions.some((p) => p === "trade" || p === "spend-bnb" || p === "pay" || p === "burn");
  return (
    <div className="card plugin-card">
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>
            {plugin.name} <span className="faint">v{plugin.version}</span>
          </div>
          <div className="muted" style={{ fontSize: 14 }}>
            {plugin.summary}
          </div>
          {plugin.thirdParty && (
            <div className="faint">
              By {plugin.author} · runs on {plugin.thirdParty.host}
              {plugin.thirdParty.homepage && (
                <>
                  {" "}
                  ·{" "}
                  <a href={plugin.thirdParty.homepage} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
                    site
                  </a>
                </>
              )}
            </div>
          )}
        </div>
        {action}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {plugin.permissions.map((p) => (
          <span key={p} className={`badge ${risky && p !== "read-market-data" && p !== "knowledge" ? "awaiting_funds" : ""}`}>
            {PERMISSION_LABELS[p] ?? p}
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}
