"use client";

import { useEffect, useState } from "react";
import { PluginCard } from "./PluginCard";
import { SettingsForm } from "./SettingsForm";
import { CATEGORY_LABELS, type CatalogEntry, type SettingsValues } from "./types";

export interface PluginSelection {
  id: string;
  config: SettingsValues;
}

/**
 * Choose an agent's capabilities and Bliss plugins at launch. Nothing is selected by default:
 * an agent with no capabilities is a market-data and chat agent.
 */
export function PluginPicker({ value, onChange }: { value: PluginSelection[]; onChange: (v: PluginSelection[]) => void }) {
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);

  useEffect(() => {
    fetch("/api/bliss")
      .then((r) => r.json())
      // Launch takes first-party plugins; community plugins are installed from the agent page after launch.
      .then((all: CatalogEntry[]) => setCatalog(all.filter((p) => !p.thirdParty)))
      .catch(() => undefined);
  }, []);

  const selected = (id: string) => value.find((v) => v.id === id);
  const toggle = (p: CatalogEntry) =>
    onChange(selected(p.id) ? value.filter((v) => v.id !== p.id) : [...value, { id: p.id, config: { ...p.defaults } }]);
  const setConfig = (id: string, config: SettingsValues) => onChange(value.map((v) => (v.id === id ? { ...v, config } : v)));

  const feeShare = value.reduce((sum, v) => sum + (typeof v.config.feeSharePct === "number" ? v.config.feeSharePct : 0), 0);

  return (
    <div className="stack">
      {(["capability", "data", "knowledge"] as const).map((category) => {
        const plugins = catalog.filter((p) => p.category === category);
        if (plugins.length === 0) return null;
        return (
          <div key={category} className="stack" style={{ gap: 10 }}>
            <h3 style={{ margin: 0 }}>{CATEGORY_LABELS[category]}</h3>
            {category === "capability" && (
              <p className="faint" style={{ margin: 0 }}>
                What the agent can do with its funds. Pick any, or none for a chat-only agent. Trading plugins receive a share of fee
                income; the rest stays in the agent&apos;s wallet.
              </p>
            )}
            <div className="grid grid-plugins">
              {plugins.map((p) => {
                const sel = selected(p.id);
                return (
                  <PluginCard
                    key={p.id}
                    plugin={p}
                    action={
                      <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                        <input type="checkbox" checked={Boolean(sel)} onChange={() => toggle(p)} style={{ width: "auto" }} />
                        {sel ? "On" : "Off"}
                      </label>
                    }
                  >
                    {sel && p.settings.length > 0 && (
                      <details open={category === "capability"}>
                        <summary className="faint" style={{ cursor: "pointer" }}>
                          Settings
                        </summary>
                        <div style={{ marginTop: 10 }}>
                          <SettingsForm fields={p.settings} values={sel.config} onChange={(c) => setConfig(p.id, c)} idPrefix={`pick-${p.id}`} />
                        </div>
                      </details>
                    )}
                  </PluginCard>
                );
              })}
            </div>
          </div>
        );
      })}
      {feeShare > 0 && (
        <p className={feeShare > 100 ? "error" : "faint"} style={{ margin: 0 }}>
          Fee income routed to plugins: {feeShare}%{feeShare > 100 ? " (must be 100% or less)" : `; ${100 - feeShare}% stays free in the agent's wallet`}.
        </p>
      )}
    </div>
  );
}
