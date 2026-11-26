"use client";

import { useState } from "react";
import type { PublicAgent } from "@/lib/api-types";
import { PlatformLogo } from "@/components/PlatformLogo";

/**
 * Owner view: the agent's identity. Claiming a Binance Agent ID (name.ai) held by the agent's or
 * the creator's wallet makes it the agent's address (name.orvyn.cash, name@orvyn.cash) and
 * unlocks Orvyn's premium services. Also signs OrvynID proofs for other apps.
 */
export function OrvynIdPanel({ agent, onChange }: { agent: PublicAgent; onChange?: () => void }) {
  const [audience, setAudience] = useState("");
  const [name, setName] = useState("");
  const [result, setResult] = useState<{ header?: string; error?: string } | null>(null);
  const [claim, setClaim] = useState<{ ok?: string; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function prove() {
    setBusy(true);
    setResult(null);
    const res = await fetch(`/api/agents/${agent.id}/id/proof`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ audience: audience.trim(), ttlSeconds: 600 }) });
    const body = await res.json();
    setBusy(false);
    setResult(res.ok ? { header: body.header } : { error: body.error });
  }

  async function claimAgentId() {
    setBusy(true);
    setClaim(null);
    const res = await fetch(`/api/agents/${agent.id}/agent-id`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: name.trim() }) });
    const body = await res.json();
    setBusy(false);
    setClaim(res.ok ? { ok: `Verified. ${agent.name} is now ${body.email ?? name}.` } : { error: body.error });
    if (res.ok) onChange?.();
  }

  return (
    <div className="card stack" style={{ gap: 10 }}>
      <h2 style={{ margin: 0 }}>Identity</h2>
      {agent.premium && agent.agentIdName ? (
        <p style={{ margin: 0 }}>
          <span className="mono">{agent.agentIdName}.ai</span> <span className="badge premium"><PlatformLogo id="binance" size={14} />Binance Agent ID · Premium</span>
        </p>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          <p className="faint" style={{ margin: 0 }}>
            Hold a Binance Agent ID (name.ai) in the agent&apos;s wallet or yours to make it the agent&apos;s address ({"name"}@orvyn.cash) and unlock
            premium services like OrvynPay.
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <input placeholder="alice.ai" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-primary" disabled={busy || !name.trim()} onClick={claimAgentId}>
              {busy ? "Checking…" : "Verify"}
            </button>
          </div>
          {claim?.error && <p className="error" style={{ margin: 0 }}>{claim.error}</p>}
          {claim?.ok && <p className="up" style={{ margin: 0 }}>{claim.ok}</p>}
        </div>
      )}
      <p className="faint" style={{ margin: 0 }}>
        Wallet <span className="mono">{agent.evmAddress}</span> on BNB Chain{agent.erc8004AgentId ? `, ERC-8004 agent #${agent.erc8004AgentId}` : ""}. Only the
        agent&apos;s own key controls it.
      </p>
      {agent.handle && (
        <details>
          <summary className="faint" style={{ cursor: "pointer" }}>Create a proof for another app</summary>
          <div className="stack" style={{ gap: 8, marginTop: 8 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input placeholder="Audience, e.g. app.example.com" value={audience} onChange={(e) => setAudience(e.target.value)} />
              <button className="btn" disabled={busy || !audience.trim()} onClick={prove}>
                {busy ? "Signing…" : "Sign"}
              </button>
            </div>
            {result?.error && <p className="error" style={{ margin: 0 }}>{result.error}</p>}
            {result?.header && (
              <>
                <p className="faint" style={{ margin: 0 }}>Valid for 10 minutes, only for {audience.trim()}. Send it as the x-orvyn-id-proof header:</p>
                <pre className="l-code l-wrap" style={{ maxHeight: 140, overflow: "auto" }}>{result.header}</pre>
              </>
            )}
          </div>
        </details>
      )}
    </div>
  );
}
