"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";
import { PendingCard, Tile, bnbOr, short, usePending } from "../shared";

interface Mine {
  wallet: string | null;
  needsAgentId?: boolean;
  tokens: { collection: string; tokenId: string; name: string | null; image: string | null }[];
  listings: { id: number; nft: string; tokenId: string; price: string }[];
  offers: { id: number; nft: string; tokenId: string; amount: string }[];
  collectionOffers: { id: number; nft: string; price: string; remaining: number }[];
}

const key = (c: string, t: string) => `${c}:${t}`;

/** Your NFTs: list several at once, cancel listings, and your offers. */
export function MeView() {
  const { accountId, signIn, busy } = useWallet();
  const [m, setM] = useState<Mine | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [price, setPrice] = useState("");
  const p = usePending();

  const load = useCallback(async () => {
    setM(await api<Mine>("/api/nft/mine"));
    setPicked(new Set());
  }, []);
  useEffect(() => {
    if (accountId) load().catch((e) => setError((e as Error).message));
  }, [accountId, load]);

  if (!accountId) {
    return (
      <div className="container">
        <div className="chat-gate card">
          <h1>Your NFTs</h1>
          <button className="btn btn-primary btn-lg" onClick={() => signIn().catch(() => undefined)} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </div>
      </div>
    );
  }
  const listedKey = new Map((m?.listings ?? []).map((l) => [key(l.nft, l.tokenId), l]));
  const chosen = (m?.tokens ?? []).filter((t) => picked.has(key(t.collection, t.tokenId)));
  const chosenListings = chosen.map((t) => listedKey.get(key(t.collection, t.tokenId))).filter(Boolean) as Mine["listings"];
  const collections = [...new Set(chosen.map((t) => t.collection))];
  const toggle = (k: string) => setPicked((s) => {
    const n = new Set(s);
    if (n.has(k)) n.delete(k);
    else if (n.size < 50) n.add(k);
    return n;
  });

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow"><Link href="/nft">NFTs</Link></p>
          <h1>Your NFTs</h1>
          {m?.wallet && <p>In your Agent ID wallet {short(m.wallet)}.</p>}
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <PendingCard p={p} onDone={load} />
      {!m ? <p className="faint">Loading…</p> : m.needsAgentId ? (
        <div className="notice">Link your Binance Agent ID on your <Link href="/account#orvyn-id">Account page</Link>: only the wallet that holds it can use Orvyn&apos;s NFTs.</div>
      ) : (
        <>
          <section className="card">
            <div className="card-head">
              <h2>Collected ({m.tokens.length})</h2>
              <span className="faint">Select to list several at once.</span>
            </div>
            {m.tokens.length === 0 ? <div className="empty">None yet. <Link href="/nft">Explore NFTs</Link></div> : (
              <div className="grid grid-nft">
                {m.tokens.map((t) => {
                  const k = key(t.collection, t.tokenId);
                  const l = listedKey.get(k);
                  return <Tile key={k} href={`/nft/${t.collection}/${t.tokenId}`} image={t.image} title={t.name ? `${t.name} #${t.tokenId}` : `#${t.tokenId}`} price={l?.price ?? null} selected={picked.has(k)} onSelect={() => toggle(k)} />;
                })}
              </div>
            )}
          </section>

          {chosen.length > 0 && (
            <div className="nft-sweepbar">
              <span>{chosen.length} selected</span>
              <span className="aid-row">
                {collections.map((c) => <button key={c} type="button" className="btn btn-sm" onClick={() => void p.start({ action: "approve", collection: c })}>Allow the market{collections.length > 1 ? ` (${short(c)})` : ""}</button>)}
                <input placeholder="BNB each" value={price} onChange={(e) => setPrice(e.target.value)} style={{ width: 100 }} aria-label="Price each in BNB" />
                <button type="button" className="btn btn-sm btn-sky" disabled={!price} onClick={() => void p.start({ action: "listMany", items: chosen.map((t) => ({ collection: t.collection, tokenId: t.tokenId, price })) })}>List {chosen.length}</button>
                {chosenListings.length > 0 && <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "cancelListings", ids: chosenListings.map((l) => l.id) })}>Cancel {chosenListings.length} listing{chosenListings.length > 1 ? "s" : ""}</button>}
              </span>
            </div>
          )}

          <section className="card">
            <h2>Your offers</h2>
            {m.offers.length === 0 && m.collectionOffers.length === 0 ? <p className="faint">None. Your BNB is held by the market only while an offer is open.</p> : (
              <ul className="points-rules">
                {m.collectionOffers.map((o) => (
                  <li key={`c${o.id}`}>
                    <span>Collection offer on <Link href={`/nft/${o.nft}`}>{short(o.nft)}</Link> · {bnbOr(o.price)} each · {o.remaining} wanted</span>
                    <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "cancelCollectionOffer", id: o.id })}>Cancel and take it back</button>
                  </li>
                ))}
                {m.offers.map((o) => (
                  <li key={o.id}>
                    <span><Link href={`/nft/${o.nft}/${o.tokenId}`}>{short(o.nft)} #{o.tokenId}</Link> · {bnbOr(o.amount)}</span>
                    <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "cancelOffer", id: o.id })}>Cancel and take it back</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
