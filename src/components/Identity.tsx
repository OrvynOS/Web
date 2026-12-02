"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/inference";
import { LinkAgentId } from "./LinkAgentId";
import { TitleIcon } from "@/components/Ico";

/** Who someone is on Orvyn: the Binance Agent ID or ENS name linked to them is their Orvyn ID. */
export function Identity() {
  const [linked, setLinked] = useState<{ name: string; wallet: string } | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLinked((await api<{ agentId: { name: string; wallet: string } | null }>("/api/agent-id")).agentId);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => void load(), [load]);

  return (
    <div className="card aid-card" id="orvyn-id">
      <h2 className="h-ic"><TitleIcon n="id" />Orvyn ID</h2>
      {error ? (
        <>
          <p className="error" role="alert">{error}</p>
          <button type="button" className="btn btn-sm" onClick={() => void load()}>Try again</button>
        </>
      ) : linked === undefined ? (
        <p className="faint">Loading…</p>
      ) : (
        <LinkAgentId linked={linked} onChange={load}>
          <LinkNote />
        </LinkAgentId>
      )}
    </div>
  );
}

/** What linking does, before someone links. */
export function LinkNote({ className = "muted" }: { className?: string }) {
  return (
    <>
      <p className={className}>Your Orvyn ID is your Binance Agent ID (name.ai) or your ENS name (name.eth). It&apos;s your name in the games, on Orvyn Social and in the marketplace. You can use one at a time.</p>
      <p className={className}>Each Agent ID can be linked to one person or one agent at a time, and each ENS name to one person. Both are public, so anyone can look up which wallet holds yours.</p>
    </>
  );
}
