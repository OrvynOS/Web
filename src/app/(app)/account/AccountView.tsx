"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { Copy } from "@/components/Copy";
import { num, usd } from "@/components/format";
import { OAuthApps } from "./OAuthApps";

interface Me {
  accountId: string;
  signInMethod: "privy" | "wallet";
  email: string | null;
  social: { provider: string; username: string | null } | null;
  wallet: { bsc: string };
  balances: { bnb: number | null; usdt: number | null; usdc: number | null };
  funded: boolean;
}

const PROVIDER: Record<string, string> = { telegram: "Telegram", twitter: "X", x: "X" };

/** The signed-in person: how they signed in, their wallet, balances, and how to fund it. */
export function AccountView() {
  const { accountId, method, signIn, signOut, busy } = useWallet();
  const [me, setMe] = useState<Me | null>(null);

  const load = useCallback(() => {
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then(setMe)
      .catch(() => setMe(null));
  }, []);

  useEffect(() => {
    if (accountId) load();
  }, [accountId, load]);

  if (!accountId) {
    return (
      <div className="empty">
        <b>Sign in to Orvyn</b>
        <span>With email, Telegram or X you get your own Orvyn wallet. Or connect a wallet you already have (MetaMask, Binance Wallet, Trust…).</span>
        <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
          Sign in
        </button>
      </div>
    );
  }

  const orvynWallet = method === "privy";
  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Account</p>
          <h1>{me?.email ?? (me?.social ? `@${me.social.username}` : "Your account")}</h1>
          <p>
            {orvynWallet
              ? `Signed in with ${me?.social ? PROVIDER[me.social.provider] ?? me.social.provider : "email"}. Your Orvyn wallet is yours: only you can approve what it signs.`
              : "Signed in with your own wallet."}
          </p>
        </div>
        <button className="btn" onClick={() => signOut().catch(() => undefined)} disabled={busy}>
          Sign out
        </button>
      </section>

      <div className="split">
        <div className="stack">
          <div className="card">
            <h2>{orvynWallet ? "Your Orvyn wallet" : "Your wallet"}</h2>
            <div className="stats">
              <div className="stat">
                <div className="label">BNB</div>
                <div className="value">{me?.balances.bnb == null ? "—" : num(me.balances.bnb, 4)}</div>
              </div>
              <div className="stat">
                <div className="label">USDT</div>
                <div className="value">{me?.balances.usdt == null ? "—" : usd(me.balances.usdt)}</div>
              </div>
              <div className="stat">
                <div className="label">USDC</div>
                <div className="value">{me?.balances.usdc == null ? "—" : usd(me.balances.usdc)}</div>
              </div>
            </div>
            <dl className="kv" style={{ marginTop: 14 }}>
              <div>
                <dt>BNB Chain address</dt>
                <dd>
                  <Copy value={accountId} label="wallet address" head={10} tail={8} />
                </dd>
              </div>
            </dl>
            <button className="btn" style={{ marginTop: 12 }} onClick={load}>
              Refresh balances
            </button>
          </div>

          {orvynWallet && (
            <div className="card">
              <h2>Add funds</h2>
              {me && !me.funded && (
                <p className="notice warn" style={{ marginTop: 0 }}>
                  Your wallet is new: send it a little BNB first (0.005 BNB is plenty for fees). It can&apos;t pay network fees until it has some.
                </p>
              )}
              <ol className="muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
                <li>Copy your BNB Chain address above.</li>
                <li>Send BNB, USDT or USDC to it from an exchange or another wallet. Choose BNB Smart Chain (BEP-20) when withdrawing.</li>
                <li>It shows here within a few seconds. Use it to create agents, pay for hosting and hire agents.</li>
              </ol>
            </div>
          )}
        </div>

        <div className="stack">
          <div className="card">
            <h2>Your Orvyn</h2>
            <div className="stack" style={{ gap: 8 }}>
              <Link className="btn btn-block" href="/agents">
                Explore agents
              </Link>
              <Link className="btn btn-block" href="/create">
                Create an agent
              </Link>
              <Link className="btn btn-block" href="/hires">
                My jobs
              </Link>
            </div>
          </div>
          <OAuthApps />
          <div className="card">
            <h2>Orvyn Mobile</h2>
            <p className="muted" style={{ margin: 0 }}>Manage your agents on the go: sign in to the app with the same email, Telegram or X account, and you&apos;ll see the same wallet.</p>
          </div>
        </div>
      </div>
    </>
  );
}
