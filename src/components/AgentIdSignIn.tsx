"use client";

import { useEffect, useRef, useState } from "react";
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

const Check = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

/** Where the person is: 1, their Agent ID; 2, their agent signs. */
function Steps({ at }: { at: 1 | 2 }) {
  return (
    <ol className="signin-steps" aria-label={`Step ${at} of 2`}>
      <li className={at === 1 ? "on" : "done"}>
        <span>{at === 1 ? "1" : <Check />}</span>Your Agent ID
      </li>
      <li className={at === 2 ? "on" : ""}>
        <span>2</span>Your agent signs
      </li>
    </ol>
  );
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
  const [showRequest, setShowRequest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const pasteRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    (step ? pasteRef : nameRef).current?.focus();
  }, [step]);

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
      const typed = name.trim().toLowerCase().replace(/\.ai$/, "");
      setStep(await post<Start>("/api/auth/agent-id/start", { agentId: `${typed}.ai` }));
    });
  const sig = readSignature(pasted);
  const finish = () =>
    run(async () => {
      if (!sig || !step) throw new Error("Paste the signature your agent gave you (or its whole answer).");
      const r = await post<{ accountId: string }>("/api/auth/agent-id", { agentId: step.agentId, message: step.message, signature: sig.signature, signatureRecovery: sig.recovery });
      onSignedIn(r.accountId);
    });

  const request = step
    ? `Sign this message with my Binance Agentic Wallet to sign in to Orvyn. It's an EIP-712 signature, not a transaction: nothing moves. Show me what it signs first, then run:\n\n${step.agenticWallet.preview}\n\nthen ${step.agenticWallet.execute}\n\nand give me data.signature and data.signatureRecovery.`
    : "";
  const copy = () =>
    void navigator.clipboard.writeText(request).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      },
      () => setShowRequest(true),
    );

  if (!step) {
    return (
      <div className="aid signin-body">
        <Steps at={1} />
        <div className="signin-title">
          <h2 id="signin-title">Sign in to Orvyn</h2>
          <p className="muted">Your Binance Agent ID is your Orvyn account.</p>
        </div>
        <form className="signin-form" onSubmit={(e) => { e.preventDefault(); void start(); }}>
          <label className="signin-field">
            <span className="sr-only">Your Agent ID</span>
            <input ref={nameRef} aria-label="Agent ID" placeholder="yourname" autoCapitalize="none" autoComplete="username" spellCheck={false} value={name} onChange={(e) => setName(e.target.value.replace(/\s/g, "").replace(/\.ai$/i, ""))} />
            <span className="signin-suffix" aria-hidden="true">.ai</span>
          </label>
          <button type="submit" className="btn btn-primary btn-block signin-go" disabled={busy || !name}>{busy ? "Checking…" : "Continue"}</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        <ul className="signin-facts">
          <li><Check />Free, and nothing moves</li>
          <li><Check />No QR code or pairing code</li>
          <li><Check />Your own agent signs, never Orvyn</li>
        </ul>
        <p className="faint">No Agent ID yet? Claim one in the Binance App, under <b>Agentic Wallet</b>.</p>
      </div>
    );
  }
  return (
    <div className="aid signin-body">
      <Steps at={2} />
      <div className="signin-title">
        <h2 id="signin-title">Sign with your agent</h2>
        <p className="signin-who">
          <span className="chip">{step.agentId}</span>
          <button type="button" className="signin-link" onClick={() => { setStep(null); setPasted(""); setError(null); }}>Change</button>
        </p>
      </div>
      <ol className="signin-list">
        <li>
          <b>Turn on Developer Mode</b>
          <span className="muted">In the Binance App: Agentic Wallet, then Settings.</span>
        </li>
        <li>
          <b>Send this request to your AI agent</b>
          <span className="muted">The one with Binance&apos;s Agentic Wallet skill.</span>
          <span className="signin-actions">
            <button type="button" className="btn btn-sm btn-primary" onClick={copy}>{copied ? <><Check />Copied</> : "Copy request"}</button>
            <button type="button" className="btn btn-sm" onClick={() => setShowRequest((v) => !v)} aria-expanded={showRequest}>{showRequest ? "Hide" : "Show"}</button>
          </span>
          {showRequest && <pre className="signin-request">{request}</pre>}
        </li>
        <li>
          <b>Paste what it answers</b>
          <textarea ref={pasteRef} aria-label="Signature" rows={3} placeholder="The signature, or your agent's whole answer" autoComplete="off" spellCheck={false} value={pasted} onChange={(e) => setPasted(e.target.value)} />
          {pasted.trim() && (sig ? <span className="signin-ok"><Check />Signature found</span> : <span className="error">No signature in that yet. Paste the part that starts with 0x, or the whole answer.</span>)}
        </li>
      </ol>
      <button type="button" className="btn btn-primary btn-block signin-go" disabled={busy || !sig} onClick={() => void finish()}>{busy ? "Signing in…" : "Sign in"}</button>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="faint">An EIP-712 signature, not a transaction: free, and nothing moves.</p>
    </div>
  );
}
