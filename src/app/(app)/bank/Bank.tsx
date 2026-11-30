"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { Copy } from "@/components/Copy";
import { LogoMark } from "@/components/Logo";
import { num, usd } from "@/components/format";

interface Me {
  accountId: string;
  balances: { bnb: number | null; usdt: number | null; usdc: number | null };
}

/** Orvyn Neobank: the balance people have today, with the card and virtual account to come. */
export function Bank() {
  const { accountId, signIn, busy } = useWallet();
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  const [receive, setReceive] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/me");
      if (!r.ok) throw new Error();
      setMe(await r.json());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    if (accountId) void load();
  }, [accountId, load]);

  const b = me?.balances;
  // a balance that couldn't be read is never shown as zero
  const total = b && b.usdt != null && b.usdc != null ? b.usdt + b.usdc : null;
  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Orvyn</p>
          <h1>Neobank</h1>
        </div>
      </section>
      <section className="nb-hero">
        <div className="nb-balance">
          <span>Dollar balance</span>
          <b>{accountId ? (total == null ? "—" : usd(total)) : "$0.00"}</b>
          {accountId && b && <span>{b.usdt == null ? "—" : usd(b.usdt)} USDT · {b.usdc == null ? "—" : usd(b.usdc)} USDC · {b.bnb == null ? "—" : num(b.bnb, 4)} BNB</span>}
          {accountId && (failed || (b && total == null)) && <button type="button" className="nb-retry" onClick={() => void load()}>Couldn&apos;t read your balance. Try again</button>}
        </div>
        <div className="nb-actions">
          {accountId ? (
            <>
              <button type="button" className="btn btn-sky" aria-expanded={receive} onClick={() => setReceive((r) => !r)}>Receive</button>
              <Link className="btn nb-ghost" href="/marketplace">Spend in the marketplace</Link>
            </>
          ) : <button type="button" className="btn btn-sky" disabled={busy} onClick={() => signIn().catch(() => undefined)}>Sign in</button>}
        </div>
        {receive && accountId && <p className="nb-receive">Send USDT, USDC or BNB on BNB Smart Chain (BEP-20) only.<br /><span className="mono"><Copy value={accountId} label="wallet address" head={12} tail={10} /></span></p>}
      </section>

      <div className="nb-grid">
        <section className="card nb-product" aria-label="Orvyn Card, coming soon">
          <div className="nb-card" aria-hidden="true"><LogoMark size={28} /><span>orvyn</span><i>•••• •••• •••• ••••</i></div>
          <div className="mk-top"><h2>Orvyn Card</h2><span className="chip">Coming soon</span></div>
          <p className="muted">Spend your dollar balance anywhere cards are accepted, with limits you set for yourself and your agents.</p>
          <button type="button" className="btn" disabled>Get a card</button>
        </section>
        <section className="card nb-product" aria-label="Virtual account, coming soon">
          <dl className="nb-account" aria-hidden="true"><div><dt>Account holder</dt><dd>You</dd></div><div><dt>Account number</dt><dd>••••••••••</dd></div><div><dt>Bank code</dt><dd>•••••••••</dd></div></dl>
          <div className="mk-top"><h2>Virtual account</h2><span className="chip">Coming soon</span></div>
          <p className="muted">Account details of your own, so people and companies can pay you by bank transfer.</p>
          <button type="button" className="btn" disabled>Open an account</button>
        </section>
      </div>
      <p className="faint">Orvyn isn&apos;t a bank. Your balance is digital dollars in a wallet you control, and isn&apos;t covered by deposit insurance. The card and virtual account will be provided by licensed partners, where they&apos;re available.</p>
    </>
  );
}
