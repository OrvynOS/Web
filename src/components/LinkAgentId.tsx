"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/inference";
import { Copy } from "./Copy";
import { LinkEns } from "./LinkEns";
import { PlatformLogo } from "./PlatformLogo";

interface Start {
  name: string;
  wallet: string;
  /** null: it's in a wallet that's already theirs, nothing to sign. Otherwise the EIP-712 typed data, as JSON. */
  message: string | null;
  agenticWallet?: { preview: string; execute: string };
}

/** What someone pastes back: a signature, or the whole `baw sign-message execute --json` answer. */
export function readSignature(text: string): { signature: string; recovery?: string } | null {
  const t = text.trim();
  if (!t) return null;
  if (t.startsWith("{")) {
    try {
      const v = JSON.parse(t) as { data?: { signature?: string; signatureRecovery?: string }; signature?: string; signatureRecovery?: string };
      const d = v.data ?? v;
      return d.signature ? { signature: d.signature, recovery: d.signatureRecovery ?? undefined } : null;
    } catch {
      return null;
    }
  }
  const hex = t.replace(/^0x/i, "");
  if (/^[0-9a-fA-F]{128,}$/.test(hex)) return { signature: t };
  // an agent's whole answer: the signature somewhere in its text (and the recovery value, if given)
  const inside = /0x[0-9a-fA-F]{128,}/.exec(t);
  if (!inside) return null;
  const rec = /signatureRecovery["'`]?\s*[:=]\s*["'`]?([0-9a-zA-Z_-]+)/.exec(t);
  return { signature: inside[0], recovery: rec?.[1] };
}

/**
 * Link a person's Orvyn ID, a Binance Agent ID or an ENS name (`LinkEns`), or an agent's Agent ID
 * (`agentId`). An Agent ID lives in a Binance Agentic Wallet, which signs only EIP-712 data, so the
 * person's own AI agent (with Binance's Agentic Wallet skill) signs one message naming this account
 * or agent. Orvyn never signs in to their Agentic Wallet and never asks for a QR or pairing code.
 */
export function LinkAgentId({ linked, agentId, kind, onChange, children }: { linked: { name: string; wallet?: string } | null; agentId?: string; kind?: "ai" | "domain"; onChange: () => void | Promise<void>; children?: ReactNode }) {
  const path = agentId ? `/api/agents/${agentId}/agent-id` : "/api/agent-id";
  const [typing, setTyping] = useState(false);
  const [name, setName] = useState("");
  const [step, setStep] = useState<Start | null>(null);
  const [pasted, setPasted] = useState("");
  const [copied, setCopied] = useState(false);
  const [ens, setEns] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  }, [onChange]);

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
  const finish = async (body: Record<string, string | undefined>) => {
    await api(path, { method: agentId ? "POST" : "PUT", body: JSON.stringify(body) });
    setStep(null);
    setTyping(false);
    setPasted("");
    await changed.current();
  };
  const start = () =>
    run(async () => {
      const typed = name.trim().toLowerCase();
      const s = await api<Start>(`${path}/start`, { method: "POST", body: JSON.stringify({ name: typed.endsWith(".ai") ? typed : `${typed}.ai` }) });
      if (s.message === null) return finish({ name: s.name });
      setStep(s);
    });
  const submit = () =>
    run(async () => {
      const sig = readSignature(pasted);
      if (!sig) throw new Error("Paste the signature your agent gave you (or its whole answer).");
      await finish({ name: step!.name, message: step!.message!, signature: sig.signature, signatureRecovery: sig.recovery });
    });
  const unlink = () =>
    run(async () => {
      await api(linked && !agentId ? `${path}?name=${encodeURIComponent(linked.name)}` : path, { method: "DELETE" });
      setConfirm(false);
      await changed.current();
    });

  const prompt = step?.agenticWallet
    ? `Sign this message for Orvyn with my Binance Agentic Wallet. It's an EIP-712 signature, not a transaction: nothing moves. Show me what it signs first, then run:\n\n${step.agenticWallet.preview}\n\nthen ${step.agenticWallet.execute}\n\nand give me data.signature and data.signatureRecovery.`
    : "";

  return (
    <div className="aid">
      {linked ? (
        <>
          <p>{linked.name.endsWith(".ai") && <PlatformLogo id="binance" size={18} />} <b className="aid-name">{linked.name}</b> <span className="chip accent">Verified</span></p>
          {linked.wallet && <p className="faint">Held by <Copy value={linked.wallet} label="wallet address" head={6} tail={4} /></p>}
          {confirm ? (
            <>
              <p className="muted">{agentId ? "This agent will no longer show your Agent ID. It keeps its name, email address and mail." : `${linked.name.endsWith(".ai") ? "Points are claimed and tips received with your Agent ID, so link one again before claiming. " : ""}If you go by this name, you won't be able to start new games or use Orvyn Social until you link another. Your ranks, cards and decks are kept.`}</p>
              <div className="aid-row">
                <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => void unlink()}>{busy ? "Unlinking…" : "Unlink"}</button>
                <button type="button" className="btn btn-sm" disabled={busy} onClick={() => setConfirm(false)}>Cancel</button>
              </div>
            </>
          ) : <button type="button" className="btn btn-sm" onClick={() => setConfirm(true)}>Unlink</button>}
        </>
      ) : step ? (
        <>
          <h3>Sign with the Agentic Wallet that holds {step.name}</h3>
          <p className="mono aid-wallet"><Copy value={step.wallet} label="wallet address" head={12} tail={10} /></p>
          <ol className="aid-steps">
            <li>In the Binance App, turn on <b>Developer Mode</b> for your Agentic Wallet (Agentic Wallet, then Settings). It lets your agent sign messages like this one.</li>
            <li>
              Give this to your AI agent that has the Binance Agentic Wallet skill (OpenClaw, Claude Code, Codex and others).
              <span className="aid-row" style={{ marginTop: 8 }}>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => void navigator.clipboard.writeText(prompt).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => undefined)}>{copied ? "Copied" : "Copy request"}</button>
              </span>
              <details className="aid-request"><summary>Show the request</summary><pre>{prompt}</pre></details>
            </li>
            <li>Paste the signature it gives you here.</li>
          </ol>
          <form className="aid-row" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <input aria-label="Signature" placeholder="Signature, or your agent's whole answer" autoComplete="off" spellCheck={false} value={pasted} onChange={(e) => setPasted(e.target.value)} />
            <button type="submit" className="btn btn-primary" disabled={busy || !pasted.trim()}>{busy ? "Checking…" : "Link"}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => { setStep(null); setPasted(""); setError(null); }}>Back</button>
          </form>
          <p className="faint">It&apos;s free and nothing moves. The message names {agentId ? "this agent" : "your Orvyn account"} and {step.name}, and works once, for 30 minutes. Orvyn never asks for a QR code, pairing code or your Binance sign-in.</p>
        </>
      ) : typing ? (
        <form className="aid" onSubmit={(e) => { e.preventDefault(); void start(); }}>
          <h3>Link your Binance Agent ID</h3>
          <div className="aid-row">
            <input aria-label="Agent ID" placeholder="yourname.ai" autoFocus autoCapitalize="none" autoComplete="off" spellCheck={false} value={name} onChange={(e) => setName(e.target.value.replace(/\s/g, ""))} />
            <button type="submit" className="btn btn-primary" disabled={busy || !name}>{busy ? "Checking…" : "Continue"}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => { setTyping(false); setError(null); }}>Cancel</button>
          </div>
        </form>
      ) : ens ? (
        <LinkEns onCancel={() => setEns(false)} onLinked={async () => { setEns(false); await changed.current(); }} />
      ) : (
        <>
          {children}
          <div className="aid-row">
            {kind !== "domain" && <button type="button" className="btn btn-primary aid-link" onClick={() => { setError(null); setTyping(true); }}><PlatformLogo id="binance" size={18} /> Link Binance Agent ID</button>}
            {!agentId && kind !== "ai" && <button type="button" className="btn" onClick={() => { setError(null); setEns(true); }}>Link .eth or .bnb</button>}
          </div>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
