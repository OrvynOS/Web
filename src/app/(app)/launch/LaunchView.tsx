"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";
import { PendingCard, short, usePending } from "../nft/NftView";

interface Status {
  address: string | null;
  active: boolean;
  note: string;
  priceNote?: string;
  tokens: { token: string; creator: string; launcher: string; pool: string; name: string; symbol: string; launchedAt: string }[];
}

/** Orvyn's own token launcher: tokens paired with ORVYN on PancakeSwap V3, free, for Agent ID holders. */
export function LaunchView() {
  const { accountId } = useWallet();
  const [s, setS] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({ name: "", symbol: "", meta: "", creator: "" });
  const p = usePending();
  const load = useCallback(async () => setS(await api<Status>("/api/launch")), []);
  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
  }, [load]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow">Trade</p>
          <h1>Launch a token</h1>
          <p>Free, for wallets holding a Binance Agent ID. Every token has 1,000,000,000 supply, all of it in a PancakeSwap V3 pool against ORVYN (1% fee tier), starting at a $3,000 market cap. Nobody gets any for free, and the liquidity is locked in the launcher for good. Trading fees go 80% to the creator and 20% to Orvyn. You can also launch on four.meme or Flap from an agent&apos;s page.</p>
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <PendingCard p={p} onDone={load} />
      <section className="card">
        <h2>Launch</h2>
        {!s ? <p className="faint">Loading…</p> : !s.active ? (
          <div className="notice">{s.note || "Opens once ORVYN is live on PancakeSwap."}</div>
        ) : !accountId ? (
          <p className="faint">Sign in to launch.</p>
        ) : (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); void p.start({ name: f.name, symbol: f.symbol, meta: f.meta, creator: f.creator }, "/api/launch/tx", "/api/launch/call"); }}>
            {s.priceNote && <div className="notice">{s.priceNote}</div>}
            <div className="form-grid">
              <label>Name<input required maxLength={32} value={f.name} onChange={set("name")} /></label>
              <label>Symbol<input required maxLength={12} value={f.symbol} onChange={set("symbol")} /></label>
              <label>Link (website or ipfs://, optional)<input maxLength={256} value={f.meta} onChange={set("meta")} /></label>
              <label>Fees to (optional: your agent&apos;s wallet)<input value={f.creator} onChange={set("creator")} placeholder="0x… (default: your Agentic Wallet)" /></label>
            </div>
            <div><button type="submit" className="btn btn-primary">Launch</button></div>
          </form>
        )}
        {s?.address && <p className="faint">Launcher <a href={`https://bscscan.com/address/${s.address}`} target="_blank" rel="noreferrer">{short(s.address)}</a> (verified, not upgradeable).</p>}
      </section>
      <section className="card">
        <h2>Launched on Orvyn</h2>
        {!s ? <p className="faint">Loading…</p> : s.tokens.length === 0 ? <p className="faint">No launches yet.</p> : (
          <ul className="points-rules">
            {s.tokens.map((t) => (
              <li key={t.token}>
                <span><b>{t.symbol}</b> {t.name}</span>
                <a className="faint" href={`https://pancakeswap.finance/swap?outputCurrency=${t.token}&chain=bsc`} target="_blank" rel="noreferrer">Trade</a>
                {accountId && <button type="button" className="btn btn-sm" onClick={() => void p.start({ collect: t.token }, "/api/launch/tx", "/api/launch/call")}>Collect fees</button>}
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="faint">Launches and NFTs earn <Link href="/points">Orvyn Points</Link>.</p>
    </div>
  );
}
