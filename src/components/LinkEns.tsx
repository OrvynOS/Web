"use client";

import { useEffect, useState } from "react";
import { discoverWallets, signWith, type InjectedWallet } from "@/lib/evm";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";
import { Copy } from "./Copy";

interface Start {
  name: string;
  wallet: string;
  message: string;
}

/**
 * Link an ENS name (ENSv2 or ENSv1) to a person: the wallet that owns it signs a message. That can be
 * the wallet they signed in with, another one in this browser, or one on their phone. It never signs
 * them in, so their Orvyn account stays the same.
 */
export function LinkEns({ onLinked, onCancel }: { onLinked: () => void | Promise<void>; onCancel: () => void }) {
  const { accountId, signMessage, connectPhone } = useWallet();
  const [name, setName] = useState("");
  const [step, setStep] = useState<Start | null>(null);
  const [wallets, setWallets] = useState<InjectedWallet[]>([]);
  const [phone, setPhone] = useState<InjectedWallet | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
  const start = () =>
    run(async () => {
      const typed = name.trim().toLowerCase();
      setStep(await api<Start>("/api/agent-id/start", { method: "POST", body: JSON.stringify({ name: typed.endsWith(".eth") || typed.endsWith(".bnb") ? typed : `${typed}.eth` }) }));
    });
  const link = async (signature: string) => {
    await api("/api/agent-id", { method: "PUT", body: JSON.stringify({ name: step!.name, message: step!.message, signature }) });
    await onLinked();
  };
  async function sign(w: InjectedWallet) {
    const accounts = ((await w.provider.request({ method: "eth_requestAccounts" })) as string[]).map((a) => a.toLowerCase());
    if (!accounts.includes(step!.wallet)) throw new Error(`${step!.name} is owned by ${step!.wallet.slice(0, 6)}…${step!.wallet.slice(-4)}. Switch to that account in ${w.name}, then try again.`);
    await link(await signWith(w.provider, step!.wallet, step!.message));
  }
  const mine = step?.wallet === accountId?.toLowerCase();

  if (!step)
    return (
      <form className="aid" onSubmit={(e) => { e.preventDefault(); void start(); }}>
        <h3>Link your .eth or .bnb name</h3>
        <p className="muted">An ENS name (alice.eth, on ENSv2 or ENSv1) or a .bnb name (alice.bnb, SPACE ID on BNB Chain). Not a subname.</p>
        <div className="aid-row">
          <input aria-label="Name" placeholder="yourname.eth or yourname.bnb" autoFocus autoCapitalize="none" autoComplete="off" spellCheck={false} value={name} onChange={(e) => setName(e.target.value.replace(/\s/g, ""))} />
          <button type="submit" className="btn btn-primary" disabled={busy || !name}>{busy ? "Checking…" : "Continue"}</button>
          <button type="button" className="btn" disabled={busy} onClick={onCancel}>Cancel</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    );

  return (
    <div className="aid">
      <h3>Sign with the wallet that owns {step.name}</h3>
      <p className="mono aid-wallet"><Copy value={step.wallet} label="wallet address" head={12} tail={10} /></p>
      <p className="muted">
        {mine ? "That's the wallet you signed in with. " : "The owner isn't always the address the name points to. "}
        Signing is free, nothing moves, and it doesn&apos;t give Orvyn access to the wallet. You&apos;ll stay signed in to this Orvyn account. Only sign if the message names your own account.
      </p>
      <div className="aid-row">
        {mine && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void run(async () => link((await signMessage(step.message)).signature))}>{busy ? "Check your wallet…" : "Sign"}</button>}
        {wallets.map((w) => <button key={w.id} type="button" className={mine ? "btn" : "btn btn-primary"} disabled={busy} onClick={() => void run(() => sign(w))}>{busy && !mine ? "Check your wallet…" : `Sign with ${w.name}`}</button>)}
        {phone && <button type="button" className="btn" disabled={busy} onClick={() => void run(() => sign(phone))}>Sign with {phone.name}</button>}
        {connectPhone && (
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const w = await connectPhone();
                setPhone(w);
                await sign(w);
              })
            }
          >
            {phone ? "Use another phone wallet" : "Scan with a wallet on your phone"}
          </button>
        )}
        <button type="button" className="btn" disabled={busy} onClick={() => { setStep(null); setPhone(null); setError(null); }}>Back</button>
      </div>
      {!mine && wallets.length === 0 && !connectPhone && <p className="muted">There&apos;s no wallet in this browser. Open app.orvyn.cash in the browser inside the wallet app that owns {step.name}, sign in to this same Orvyn account, and link it there.</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
