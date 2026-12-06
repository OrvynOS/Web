"use client";

import { useState } from "react";
import type { PublicAgent } from "@/lib/api-types";
import Link from "next/link";
import { PlatformLogo } from "@/components/PlatformLogo";
import { TitleIcon } from "@/components/Ico";

/**
 * Owner view: the agent's identity. A Binance Agent ID is a person's: the agent shows its owner's
 * ("by alice.ai"), linked on the owner's account. Also signs OrvynID proofs for other apps.
 */
export function OrvynIdPanel({ agent, onChange }: { agent: PublicAgent; onChange?: () => void }) {
  void onChange;
  const [audience, setAudience] = useState("");
  const [result, setResult] = useState<{ header?: string; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function prove() {
    setBusy(true);
    setResult(null);
    const res = await fetch(`/api/agents/${agent.id}/id/proof`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ audience: audience.trim(), ttlSeconds: 600 }) });
    const body = await res.json();
    setBusy(false);
    setResult(res.ok ? { header: body.header } : { error: body.error });
  }

  return (
    <div className="card stack" style={{ gap: 10 }}>
      <h2 className="h-ic" style={{ margin: 0 }}><TitleIcon n="id" />Identity</h2>
      {agent.premium && agent.agentIdName ? (
        <p style={{ margin: 0 }}>
          <PlatformLogo id="binance" size={18} /> Shows your Binance Agent ID <b>{agent.agentIdName}.ai</b> <span className="chip accent">Verified</span>
        </p>
      ) : (
        <p className="faint" style={{ margin: 0 }}>
          A Binance Agent ID is yours, not the agent&apos;s: <Link href="/account#orvyn-id">link it on your account</Link> and all your agents show it as verified.
        </p>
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
