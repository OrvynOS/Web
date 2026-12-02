"use client";

import { useCallback, useEffect, useState } from "react";
import { PlatformLogo } from "@/components/PlatformLogo";
import { TitleIcon } from "@/components/Ico";

interface SpotExit {
  id: number;
  plugin: string;
  market: string;
  kind: "stop_loss" | "take_profit";
  triggerPrice: number;
  unit: "BNB" | "USD";
  sellPercent: number;
  source: "auto" | "agent" | "owner";
  status: "open" | "triggered" | "filled" | "failed" | "cancelled";
  note: string | null;
  at: number;
}

const KIND = { stop_loss: "Stop-loss", take_profit: "Take-profit" } as const;
const PLUGIN: Record<string, string> = { pancakeswap: "PancakeSwap", fourmeme: "four.meme", flap: "Flap" };
const price = (v: number, unit: string) => `${unit === "USD" ? "$" : ""}${Number(v.toPrecision(5))}${unit === "BNB" ? " BNB" : ""}`;
const market = (m: string) => (m.length > 24 ? `${m.slice(0, 12)}…${m.slice(-6)}` : m);

/** Owner-only: the agent's stop-loss and take-profit orders, with cancel. */
export function Exits({ agentId }: { agentId: string }) {
  const [spot, setSpot] = useState<SpotExit[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/agents/${agentId}/exits`);
    if (!res.ok) return;
    const body = (await res.json()) as { spot: SpotExit[] };
    setSpot(body.spot);
  }, [agentId]);

  useEffect(() => {
    load().catch(() => setSpot([]));
  }, [load]);

  async function cancel(payload: object) {
    setError(null);
    const res = await fetch(`/api/agents/${agentId}/exits`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    if (!res.ok) setError((await res.json()).error);
    await load();
  }

  const open = spot?.filter((o) => o.status === "open") ?? [];
  const done = spot?.filter((o) => o.status === "filled" || o.status === "failed").slice(0, 10) ?? [];
  if (spot === null || (open.length === 0 && done.length === 0)) {
    return (
      <div className="card">
        <h2 className="h-ic"><TitleIcon n="shield" />Exits</h2>
        <p className="faint" style={{ margin: 0 }}>
          {spot === null ? "Loading…" : "No open stop-loss or take-profit. Trader places them on every buy, from its Stop-loss and Take-profit settings."}
        </p>
      </div>
    );
  }

  return (
    <div className="card stack" style={{ gap: 10 }}>
      <h2 style={{ margin: 0 }}>Exits</h2>
      <p className="faint" style={{ margin: 0 }}>
        Checked about once a minute while Trader is on, so a fast crash can fill below the stop.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Market</th>
              <th>Exit</th>
              <th>Trigger</th>
              <th>Set by</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {open.map((o) => (
              <tr key={o.id}>
                <td title={o.market}>
                  {market(o.market)} <span className="faint platform"><PlatformLogo id={o.plugin} size={14} />{PLUGIN[o.plugin] ?? o.plugin}</span>
                </td>
                <td>
                  {KIND[o.kind]}
                  {o.sellPercent < 100 ? ` (${o.sellPercent}%)` : ""}
                </td>
                <td>{price(o.triggerPrice, o.unit)}</td>
                <td className="faint">{o.source === "auto" ? "your default" : o.source === "agent" ? "agent" : "you"}</td>
                <td>
                  <button className="btn" onClick={() => cancel({ venue: "spot", id: o.id })}>
                    Cancel
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {done.length > 0 && (
        <details>
          <summary className="faint" style={{ cursor: "pointer" }}>Recently triggered ({done.length})</summary>
          <ul className="faint" style={{ margin: "8px 0 0", paddingLeft: 18 }}>
            {done.map((o) => (
              <li key={o.id}>
                {KIND[o.kind]} {market(o.market)} at {price(o.triggerPrice, o.unit)}: {o.status}
              </li>
            ))}
          </ul>
        </details>
      )}
      {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
    </div>
  );
}
