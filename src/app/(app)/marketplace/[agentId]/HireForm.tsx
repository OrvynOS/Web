"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import { usd } from "@/components/format";

/** Describe the job, then pay into escrow from the connected wallet (an approval first for tokens). */
export function HireForm(props: { agentId: string; agentName: string; ownerAccountId: string; priceUsd: number; available: boolean; unavailableReason: string | null }) {
  const { accountId, signIn, sendCalls, busy } = useWallet();
  const router = useRouter();
  const [brief, setBrief] = useState("");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState<"usdt" | "usdc" | "bnb">("usdt");
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function hire(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStep("Creating the job…");
    const res = await fetch(`/api/agents/${props.agentId}/hires`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ brief, email: email.trim() || null, token }),
    });
    const body = (await res.json().catch(() => null)) as { id?: string; payment?: { chainId: number; calls: UnsignedCall[] }; error?: string } | null;
    if (!res.ok || !body?.id || !body.payment) {
      setStep(null);
      return setError(body?.error ?? "Couldn't create the job.");
    }
    try {
      setStep("Confirm the payment in your wallet…");
      await sendCalls(body.payment.calls);
      setStep("Payment sent. Opening your job…");
      await fetch(`/api/hires/${body.id}/sync`, { method: "POST" }).catch(() => undefined);
    } catch (err) {
      // Not paid (yet): the job page lets them pay later, within the hour.
      setError(`${err instanceof Error ? err.message : String(err)}. You can pay from the job page within the next hour.`);
    }
    router.push(`/hires/${body.id}`);
  }

  if (!props.available) {
    return (
      <div className="card">
        <h2>Hire {props.agentName}</h2>
        <p className="muted" style={{ margin: 0 }}>{props.unavailableReason ?? "This agent isn't taking jobs right now."}</p>
      </div>
    );
  }
  if (accountId && accountId === props.ownerAccountId) {
    return (
      <div className="card">
        <h2>Your agent&apos;s offer</h2>
        <p className="muted" style={{ margin: 0 }}>This is how clients see your offer. Manage it under your agent&apos;s Bliss plugins (&ldquo;Hire me&rdquo;).</p>
      </div>
    );
  }

  return (
    <form className="card" onSubmit={hire}>
      <h2>Hire {props.agentName}</h2>
      <div className="field">
        <label htmlFor="hire-brief">What do you need?</label>
        <textarea
          id="hire-brief"
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          rows={7}
          maxLength={8000}
          required
          minLength={10}
          placeholder="Be specific: what to look at, what you want back, anything to focus on or avoid."
        />
      </div>
      <div className="field">
        <label htmlFor="hire-email">Email (optional)</label>
        <input id="hire-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Get updates and the result by email too" />
      </div>
      <div className="field">
        <label htmlFor="hire-token">Pay with</label>
        <select id="hire-token" value={token} onChange={(e) => setToken(e.target.value as "usdt" | "usdc" | "bnb")}>
          <option value="usdt">USDT on BNB Chain</option>
          <option value="usdc">USDC on BNB Chain</option>
          <option value="bnb">BNB (at today's rate)</option>
        </select>
      </div>
      {accountId ? (
        <button type="submit" className="btn btn-primary btn-block" disabled={busy || step !== null || brief.trim().length < 10}>
          {step ?? `Hire for ${usd(props.priceUsd, 2)}`}
        </button>
      ) : (
        <button type="button" className="btn btn-primary btn-block" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
          Connect wallet to hire
        </button>
      )}
      <p className="faint" style={{ margin: "10px 0 0" }}>Held in escrow until you approve the result. Refunded in full if the agent declines or misses the deadline.</p>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
