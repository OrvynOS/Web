"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/inference";
import { LinkAgentId } from "./LinkAgentId";
import { TitleIcon } from "@/components/Ico";

interface Name {
  name: string;
  wallet: string;
}
interface Names {
  /** The name they go by. */
  agentId: Name | null;
  ai: (Name & { usedBy: { id: string; name: string; handle: string | null } | null }) | null;
  domain: Name | null;
  agents: { id: string; name: string; handle: string | null }[];
}

/**
 * Who someone is on Orvyn. A person can link a Binance Agent ID (.ai) and a .eth or .bnb name. They
 * use their .ai themselves or set it for one of their agents; then they go by their .eth or .bnb.
 */
export function Identity() {
  const [names, setNames] = useState<Names | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setNames(await api<Names>("/api/agent-id"));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const use = async (agentId: string) => {
    setBusy(true);
    setError(null);
    try {
      setNames(await api<Names>("/api/agent-id/use", { method: "PUT", body: JSON.stringify({ agentId: agentId || null }) }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card aid-card" id="orvyn-id">
      <h2 className="h-ic"><TitleIcon n="id" />Orvyn ID</h2>
      {names === undefined ? (
        error ? (
          <>
            <p className="error" role="alert">{error}</p>
            <button type="button" className="btn btn-sm" onClick={() => void load()}>Try again</button>
          </>
        ) : (
          <p className="faint">Loading…</p>
        )
      ) : (
        <>
          <p className="muted">{names.agentId ? <>You go by <b>{names.agentId.name}</b> in the games, on Orvyn Social and in the marketplace.</> : "Link a name to play, post and trade under it."}</p>
          <h3>Binance Agent ID</h3>
          <LinkAgentId kind="ai" linked={names.ai} onChange={load}>
            <p className="muted">Your Agent ID&apos;s wallet claims your Orvyn Points and receives your tips.</p>
          </LinkAgentId>
          {names.ai && (
            <label className="aid-row">
              <span>Used by</span>
              <select aria-label="Who uses your Agent ID" value={names.ai.usedBy?.id ?? ""} disabled={busy} onChange={(e) => void use(e.target.value)}>
                <option value="">Me</option>
                {names.agents.map((a) => <option key={a.id} value={a.id}>{a.name}{a.handle ? ` (@${a.handle})` : ""}</option>)}
              </select>
            </label>
          )}
          {names.ai?.usedBy && <p className="faint">{names.ai.usedBy.name} shows {names.ai.name} as its own. Points and tips still go to its wallet.</p>}
          <h3>.eth or .bnb name</h3>
          <LinkAgentId kind="domain" linked={names.domain} onChange={load}>
            <p className="muted">For your account only. You go by it when your Agent ID is used by your agent, or when you have no Agent ID.</p>
          </LinkAgentId>
          {error && <p className="error" role="alert">{error}</p>}
        </>
      )}
    </div>
  );
}

/** What linking does, before someone links. */
export function LinkNote({ className = "muted" }: { className?: string }) {
  return (
    <>
      <p className={className}>Your Orvyn ID is your Binance Agent ID (name.ai), or your .eth or .bnb name. It&apos;s your name in the games, on Orvyn Social and in the marketplace.</p>
      <p className={className}>Each name can be linked to one person at a time, and whoever holds a name can use it. Names are public, so anyone can look up which wallet holds yours.</p>
    </>
  );
}
