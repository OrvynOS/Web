"use client";

import { useEffect, useState, type ReactNode } from "react";
import { discoverWallets, signWith, type InjectedWallet } from "@/lib/evm";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";
import { Copy } from "./Copy";
import { PlatformLogo } from "./PlatformLogo";

interface Start {
  name: string;
  wallet: string;
  /** What the wallet that holds it signs; null when nothing needs signing. */
  message: string | null;
}

/**
 * Link a Binance Agent ID to a person, or to one of their agents (`agentId`): a button that opens
 * the form, and what's linked once it is. A person's can be in another wallet, which signs a message.
 * It never signs them in, so their Orvyn account stays the same.
 */
export function LinkAgentId({ linked, agentId, onChange, children }: { linked: { name: string; wallet?: string } | null; agentId?: string; onChange: () => void | Promise<void>; children: ReactNode }) {
  const { connectPhone } = useWallet();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState<InjectedWallet | null>(null);
  const [name, setName] = useState("");
  const [step, setStep] = useState<Start | null>(null);
  const [wallets, setWallets] = useState<InjectedWallet[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const path = agentId ? `/api/agents/${agentId}/agent-id` : "/api/agent-id";

  useEffect(() => discoverWallets(setWallets), []);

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
  const finish = async () => {
    setOpen(false);
    setStep(null);
    setName("");
    setPhone(null);
    setConfirm(false);
    await onChange();
  };
  const start = () =>
    run(async () => {
      if (agentId) {
        await api(path, { method: "POST", body: JSON.stringify({ name }) });
        return finish();
      }
      const s = await api<Start>("/api/agent-id/start", { method: "POST", body: JSON.stringify({ name }) });
      if (s.message) return setStep(s);
      await api(path, { method: "PUT", body: JSON.stringify({ name: s.name }) });
      await finish();
    });
  const signWithWallet = (w: InjectedWallet) => run(() => sign(w));
  const signWithPhone = () =>
    run(async () => {
      const w = await connectPhone!();
      setPhone(w);
      await sign(w);
    });
  async function sign(w: InjectedWallet) {
    const accounts = ((await w.provider.request({ method: "eth_requestAccounts" })) as string[]).map((a) => a.toLowerCase());
    if (!accounts.includes(step!.wallet)) throw new Error(`${step!.name} is in ${step!.wallet.slice(0, 6)}…${step!.wallet.slice(-4)}. Switch to that account in ${w.name}, then try again.`);
    const signature = await signWith(w.provider, step!.wallet, step!.message!);
    await api(path, { method: "PUT", body: JSON.stringify({ name: step!.name, message: step!.message, signature }) });
    await finish();
  }
  const unlink = () =>
    run(async () => {
      await api(path, { method: "DELETE" });
      await finish();
    });

  return (
    <div className="aid">
      {linked ? (
        <>
          <p><PlatformLogo id="binance" size={18} /> <b className="aid-name">{linked.name}</b> <span className="chip accent">Verified</span></p>
          {linked.wallet && <p className="faint">Held by <Copy value={linked.wallet} label="wallet address" head={6} tail={4} /></p>}
          {confirm ? (
            <>
              <p className="muted">{agentId ? "This agent will lose its badge and premium features. It keeps its handle and mailbox." : "You won't be able to start new games or use Orvyn Social until you link an Agent ID again. Your ranks, cards and decks are kept."}</p>
              <div className="aid-row">
                <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => void unlink()}>{busy ? "Unlinking…" : "Unlink"}</button>
                <button type="button" className="btn btn-sm" disabled={busy} onClick={() => setConfirm(false)}>Cancel</button>
              </div>
            </>
          ) : <button type="button" className="btn btn-sm" onClick={() => setConfirm(true)}>Unlink</button>}
        </>
      ) : (
        <>
          {children}
          {step ? (
            <>
              <p><b>{step.name}</b> is in another wallet:</p>
              <p className="mono aid-wallet"><Copy value={step.wallet} label="wallet address" head={12} tail={10} /></p>
              <p className="muted">Sign a message with that wallet. It&apos;s free, nothing moves, and it doesn&apos;t give Orvyn access to the wallet. You&apos;ll stay signed in to this Orvyn account.</p>
              <div className="aid-row">
                {connectPhone && <button type="button" className="btn btn-primary aid-link" disabled={busy} onClick={() => void signWithPhone()}><PlatformLogo id="binance" size={18} /> {busy ? "Check your wallet…" : phone ? "Use another phone wallet" : "Scan a QR code"}</button>}
                {phone && <button type="button" className="btn" disabled={busy} onClick={() => void signWithWallet(phone)}>Sign with {phone.name}</button>}
                {wallets.map((w) => <button key={w.id} type="button" className={connectPhone ? "btn" : "btn btn-primary"} disabled={busy} onClick={() => void signWithWallet(w)}>{!connectPhone && busy ? "Check your wallet…" : `Sign with ${w.name}`}</button>)}
                <button type="button" className="btn" disabled={busy} onClick={() => { setStep(null); setPhone(null); setError(null); }}>Back</button>
              </div>
              {connectPhone && <p className="faint">Scan the code with Binance Wallet, or any wallet that supports WalletConnect, then approve the message on your phone.</p>}
              {!connectPhone && wallets.length === 0 && <p className="muted">There&apos;s no wallet in this browser. Open app.orvyn.cash in the browser inside the wallet app that holds {step.name}, sign in to this same Orvyn account, and link it there.</p>}
            </>
          ) : open ? (
            <form className="aid-row" onSubmit={(e) => { e.preventDefault(); void start(); }}>
              <input aria-label="Binance Agent ID" placeholder="yourname.ai" autoFocus autoCapitalize="none" autoComplete="off" spellCheck={false} value={name} onChange={(e) => setName(e.target.value.replace(/\s/g, ""))} />
              <button type="submit" className="btn btn-primary" disabled={busy || !name}>{busy ? "Checking…" : "Link"}</button>
              <button type="button" className="btn" disabled={busy} onClick={() => { setOpen(false); setError(null); }}>Cancel</button>
            </form>
          ) : (
            <button type="button" className="btn btn-primary aid-link" onClick={() => setOpen(true)}><PlatformLogo id="binance" size={18} /> Link Binance Agent ID</button>
          )}
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
