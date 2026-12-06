"use client";

import { useState } from "react";
import { readSignature } from "./LinkAgentId";

interface Start {
  agentId: string;
  signer: string;
  message: string;
  agenticWallet: { preview: string; execute: string };
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

/**
 * Sign in to Orvyn with a Binance Agent ID: the Agentic Wallet that holds it signs one EIP-712
 * message (through the person's own AI agent, with `baw`). No QR code, pairing code or Binance
 * sign-in. A new Agent ID becomes an Orvyn account; a linked one signs in to its account.
 */
export function AgentIdSignIn({ onSignedIn }: { onSignedIn: (accountId: string) => void }) {
  const [name, setName] = useState("");
  const [step, setStep] = useState<Start | null>(null);
  const [pasted, setPasted] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(f: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const start = () =>
    run(async () => {
      const typed = name.trim().toLowerCase();
      setStep(await post<Start>("/api/auth/agent-id/start", { agentId: typed.endsWith(".ai") ? typed : `${typed}.ai` }));
    });
  const finish = () =>
    run(async () => {
      const sig = readSignature(pasted);
      if (!sig || !step) throw new Error("Paste the signature your agent gave you (or its whole answer).");
      const r = await post<{ accountId: string }>("/api/auth/agent-id", { agentId: step.agentId, message: step.message, signature: sig.signature, signatureRecovery: sig.recovery });
      onSignedIn(r.accountId);
    });

  const request = step
    ? `Sign this message with my Binance Agentic Wallet to sign in to Orvyn. It's an EIP-712 signature, not a transaction: nothing moves. Show me what it signs first, then run:\n\n${step.agenticWallet.preview}\n\nthen ${step.agenticWallet.execute}\n\nand give me data.signature and data.signatureRecovery.`
    : "";

  if (!step) {
    return (
      <form className="aid" onSubmit={(e) => { e.preventDefault(); void start(); }}>
        <div className="aid-row">
          <input aria-label="Agent ID" placeholder="yourname.ai" autoCapitalize="none" autoComplete="off" spellCheck={false} value={name} onChange={(e) => setName(e.target.value.replace(/\s/g, ""))} />
          <button type="submit" className="btn" disabled={busy || !name}>{busy ? "Checking…" : "Continue"}</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    );
  }
  return (
    <div className="aid">
      <ol className="aid-steps">
        <li>In the Binance App, turn on <b>Developer Mode</b> for your Agentic Wallet (Agentic Wallet, then Settings).</li>
        <li>
          Give this to your AI agent that has the Binance Agentic Wallet skill.
          <span className="aid-row" style={{ marginTop: 8 }}>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => void navigator.clipboard.writeText(request).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => undefined)}>{copied ? "Copied" : "Copy request"}</button>
          </span>
        </li>
        <li>Paste the signature it gives you.</li>
      </ol>
      <form className="aid-row" onSubmit={(e) => { e.preventDefault(); void finish(); }}>
        <input aria-label="Signature" placeholder="Signature, or your agent's whole answer" autoComplete="off" spellCheck={false} value={pasted} onChange={(e) => setPasted(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={busy || !pasted.trim()}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="faint">Free, and nothing moves. Orvyn never asks for a QR code, a pairing code or your Binance sign-in.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
