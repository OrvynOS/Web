"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { bnb } from "@/components/AgentCall";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";
import { PendingCard, priceLine, short, usePending, type Collection, type Listing } from "../NftView";

interface Detail extends Collection {
  tokens: { tokenId: string; owner: string }[];
  listings: Listing[];
  offers: { id: number; buyer: string; tokenId: string; amount: string }[];
}

export function CollectionView({ address }: { address: string }) {
  const { accountId } = useWallet();
  const [c, setC] = useState<Detail | null>(null);
  const [mineWallet, setMineWallet] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [offer, setOffer] = useState({ tokenId: "", amount: "" });
  const p = usePending();

  const load = useCallback(async () => {
    setC(await api<Detail>(`/api/nft/collections/${address}`));
    if (accountId) setMineWallet((await api<{ wallet: string | null }>("/api/nft/mine")).wallet);
  }, [address, accountId]);
  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
  }, [load]);

  if (error) return <div className="container"><p className="error" role="alert">{error}</p><Link href="/nft">All NFTs</Link></div>;
  if (!c) return <div className="container"><p className="faint">Loading…</p></div>;
  const genesis = c.kind === "genesis";
  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow"><Link href="/nft">NFTs</Link></p>
          <h1>{c.name}</h1>
          <p>{c.minted.toLocaleString("en-US")} of {c.maxSupply.toLocaleString("en-US")} minted · {priceLine(c)}{c.minPoints > 0 ? ` · needs ${c.minPoints.toLocaleString("en-US")} Orvyn Points to mint` : ""}</p>
        </div>
      </div>
      <PendingCard p={p} onDone={load} />
      <section className="card nft-hero">
        {c.image ? <img className="nft-art" src={c.image} alt={c.name} /> : <div className="nft-art" />}
        <div className="stack">
          <p className="faint">Contract <a href={`https://bscscan.com/address/${c.address}`} target="_blank" rel="noreferrer">{short(c.address)}</a>{c.creator !== "orvyn" && <> · creator {short(c.creator)}</>}</p>
          {genesis ? (
            <p className="muted">Mint Orvyn Genesis on the <Link href="/nft">NFTs page</Link>.</p>
          ) : c.soldOut ? (
            <div className="notice">Minted out.</div>
          ) : !accountId ? (
            <p className="faint">Sign in to mint.</p>
          ) : (
            <div className="aid-row">
              <input type="number" min={1} max={50} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} aria-label="How many" style={{ width: 80 }} />
              <button type="button" className="btn btn-primary" onClick={() => void p.start({ action: "mint", collection: c.address, quantity: qty })}>Mint</button>
            </div>
          )}
          <p className="faint">Only wallets holding a Binance Agent ID can mint, buy or sell.</p>
        </div>
      </section>

      <section className="card">
        <h2>For sale</h2>
        {c.listings.length === 0 ? <p className="faint">Nothing listed.</p> : (
          <ul className="points-rules">
            {c.listings.map((l) => (
              <li key={l.id}>
                <span>#{l.tokenId} · {bnb(l.price)} BNB · {short(l.seller)}</span>
                {accountId && l.seller !== mineWallet && <button type="button" className="btn btn-sm btn-primary" onClick={() => void p.start({ action: "buy", id: l.id })}>Buy</button>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>Offers</h2>
        {c.offers.length === 0 ? <p className="faint">No offers.</p> : (
          <ul className="points-rules">
            {c.offers.map((o) => {
              const holds = c.tokens.some((t) => t.tokenId === o.tokenId && t.owner === mineWallet);
              return (
                <li key={o.id}>
                  <span>#{o.tokenId} · {bnb(o.amount)} BNB from {short(o.buyer)}</span>
                  {holds && (
                    <span className="aid-row">
                      <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "approve", collection: c.address })}>1. Allow the market</button>
                      <button type="button" className="btn btn-sm btn-primary" onClick={() => void p.start({ action: "acceptOffer", id: o.id })}>2. Accept</button>
                    </span>
                  )}
                  {o.buyer === mineWallet && <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "cancelOffer", id: o.id })}>Cancel</button>}
                </li>
              );
            })}
          </ul>
        )}
        {accountId && (
          <form className="aid-row" onSubmit={(e) => { e.preventDefault(); void p.start({ action: "offer", collection: c.address, tokenId: offer.tokenId, amount: offer.amount }); }}>
            <input placeholder="Token #" value={offer.tokenId} onChange={(e) => setOffer({ ...offer, tokenId: e.target.value.replace(/\D/g, "") })} style={{ width: 100 }} />
            <input placeholder="BNB" value={offer.amount} onChange={(e) => setOffer({ ...offer, amount: e.target.value })} style={{ width: 120 }} />
            <button type="submit" className="btn" disabled={!offer.tokenId || !offer.amount}>Make an offer</button>
          </form>
        )}
      </section>

      <section className="card">
        <h2>Holders</h2>
        {c.tokens.length === 0 ? <p className="faint">None minted yet.</p> : (
          <ul className="points-rules">
            {c.tokens.slice(0, 200).map((t) => <li key={t.tokenId}><span>#{t.tokenId}</span><span className="faint">{short(t.owner)}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
