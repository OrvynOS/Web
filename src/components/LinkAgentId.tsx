"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/inference";
import { AgenticWalletCode } from "./AgenticWalletCode";
import { Copy } from "./Copy";
import { LinkEns } from "./LinkEns";
import { PlatformLogo } from "./PlatformLogo";

interface Signin {
  status: "none" | "pending" | "linked" | "failed";
  url?: string;
  pairingCode?: string | null;
  expiresAt?: string | null;
  error?: string | null;
}

/**
 * Link a person's Orvyn ID, a Binance Agent ID or an ENS name (`LinkEns`), or an agent's Agent ID
 * (`agentId`). An Agent ID is in their Agentic Wallet, so they sign in to that by scanning Binance's QR code in the Binance App. Orvyn reads the
 * Agent ID and signs out. Nothing is typed, and their Orvyn account stays the same.
 */
export function LinkAgentId({ linked, agentId, onChange, children }: { linked: { name: string; wallet?: string } | null; agentId?: string; onChange: () => void | Promise<void>; children: ReactNode }) {
  const path = agentId ? `/api/agents/${agentId}/agent-id` : "/api/agent-id";
  const [signin, setSignin] = useState<Signin | null>(null);
  const [ens, setEns] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  }, [onChange]);

  const follow = useCallback(async (s: Signin) => {
    setError(s.status === "failed" ? (s.error ?? "That didn't work. Start again.") : null);
    setSignin(s.status === "pending" ? s : null);
    if (s.status === "linked") await changed.current();
  }, []);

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
  const start = () => run(async () => follow(await api<Signin>(`${path}/signin`, { method: "POST" })));
  const cancel = () =>
    run(async () => {
      await api(`${path}/signin`, { method: "DELETE" });
      setSignin(null);
    });
  const unlink = () =>
    run(async () => {
      await api(path, { method: "DELETE" });
      setConfirm(false);
      await changed.current();
    });

  // A sign-in that's still waiting is picked up again if they come back to the page.
  const isLinked = linked !== null;
  useEffect(() => {
    if (isLinked) return;
    let gone = false;
    api<Signin>(`${path}/signin`)
      .then((s) => {
        if (!gone && s.status === "pending") setSignin(s);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [path, isLinked]);

  const waiting = signin !== null;
  useEffect(() => {
    if (!waiting) return;
    let gone = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      // a failed check only means trying again
      const s = await api<Signin>(`${path}/signin`).catch(() => null);
      if (gone) return;
      if (s && s.status !== "pending") return void follow(s);
      timer = setTimeout(check, 2500);
    };
    timer = setTimeout(check, 2500);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [waiting, path, follow]);

  return (
    <div className="aid">
      {linked ? (
        <>
          <p>{!linked.name.endsWith(".eth") && <PlatformLogo id="binance" size={18} />} <b className="aid-name">{linked.name}</b> <span className="chip accent">Verified</span></p>
          {linked.wallet && <p className="faint">Held by <Copy value={linked.wallet} label="wallet address" head={6} tail={4} /></p>}
          {confirm ? (
            <>
              <p className="muted">{agentId ? "This agent will lose its badge and premium features. It keeps its name, email address and mail. If you link this Agent ID to another of your agents, this one gets a new name and email address, but keeps its mail." : "You won't be able to start new games or use Orvyn Social until you link an Agent ID or ENS name again. Your ranks, cards and decks are kept."}</p>
              <div className="aid-row">
                <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => void unlink()}>{busy ? "Unlinking…" : "Unlink"}</button>
                <button type="button" className="btn btn-sm" disabled={busy} onClick={() => setConfirm(false)}>Cancel</button>
              </div>
            </>
          ) : <button type="button" className="btn btn-sm" onClick={() => setConfirm(true)}>Unlink</button>}
        </>
      ) : signin?.url ? (
        <>
          <h3>Sign in to Agentic Wallet</h3>
          <AgenticWalletCode url={signin.url} pairingCode={signin.pairingCode ?? null} expiresAt={signin.expiresAt ?? null} />
          <p className="faint">Only scan a code you started yourself on app.orvyn.cash, and don&apos;t share it. Orvyn reads your Agent ID and wallet address, then signs out, so linking doesn&apos;t need Secure Auto Sign. If another agent uses this wallet, check that it&apos;s still signed in afterwards.</p>
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => void cancel()}>Cancel</button>
        </>
      ) : ens ? (
        <LinkEns onCancel={() => setEns(false)} onLinked={async () => { setEns(false); await changed.current(); }} />
      ) : (
        <>
          {children}
          <div className="aid-row">
          <button type="button" className="btn btn-primary aid-link" disabled={busy} onClick={() => void start()}><PlatformLogo id="binance" size={18} /> {busy ? "Getting your code…" : "Link Binance Agent ID"}</button>
          {!agentId && <button type="button" className="btn" disabled={busy} onClick={() => { setError(null); setEns(true); }}>Link ENS name</button>}
          </div>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
