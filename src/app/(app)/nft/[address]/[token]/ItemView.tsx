"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";
import { ActivityList, Art, PendingCard, bnbOr, short, usePending, type Activity, type Collection } from "../../shared";

interface Detail {
  collection: Collection;
  tokenId: string;
  owner: string | null;
  meta: { name?: string | null; image?: string | null; description?: string | null; attributes?: { trait_type?: string; value?: unknown }[] } | null;
  listing: { id: number; seller: string; price: string } | null;
  offers: { id: number; buyer: string; amount: string }[];
  collectionOffers: { id: number; buyer: string; price: string; remaining: number }[];
  activity: Activity[];
}

export function ItemView({ address, token }: { address: string; token: string }) {
  const { accountId } = useWallet();
  const [d, setD] = useState<Detail | null>(null);
  const [wallet, setWallet] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [price, setPrice] = useState("");
  const [offer, setOffer] = useState("");
  const p = usePending();

  const load = useCallback(async () => {
    setD(await api<Detail>(`/api/nft/items/${address}/${token}`));
    if (accountId) setWallet((await api<{ wallet: string | null }>("/api/nft/mine")).wallet);
  }, [address, token, accountId]);
  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
  }, [load]);

  if (error) return <div className="container"><p className="error" role="alert">{error}</p><Link href={`/nft/${address}`}>The collection</Link></div>;
  if (!d) return <div className="container"><p className="faint">Loading…</p></div>;
  const c = d.collection;
  const mine = !!wallet && d.owner === wallet;
  const name = d.meta?.name ?? `${c.name} #${d.tokenId}`;
  const traits = (d.meta?.attributes ?? []).filter((a) => a && a.value !== undefined && a.value !== null);
  const bestCollectionOffer = d.collectionOffers.find((o) => o.remaining > 0 && o.buyer !== wallet);

  return (
    <div className="container">
      <PendingCard p={p} onDone={load} />
      <div className="nft-item">
        <div className="nft-item-art"><Art src={d.meta?.image ?? c.image} alt={name} /></div>
        <div className="stack">
          <div>
            <p className="eyebrow"><Link href={`/nft/${c.address}`}>{c.name}</Link></p>
            <h1 style={{ margin: "4px 0" }}>{name}</h1>
            <p className="faint">Owned by {d.owner ? (mine ? "you" : short(d.owner)) : "—"}</p>
          </div>

          <section className="card">
            {d.listing ? (
              <>
                <span className="label faint">Price</span>
                <b className="credits-big num">{bnbOr(d.listing.price)}</b>
                {mine ? (
                  <button type="button" className="btn" onClick={() => void p.start({ action: "cancelListing", id: d.listing!.id })}>Cancel the listing</button>
                ) : accountId ? (
                  <button type="button" className="btn btn-primary btn-lg" onClick={() => void p.start({ action: "buy", id: d.listing!.id })}>Buy now</button>
                ) : <span className="chip">Sign in to buy</span>}
              </>
            ) : <p className="faint">Not for sale.</p>}
            {mine && (
              <div className="stack" style={{ marginTop: 12 }}>
                <div className="aid-row">
                  <input placeholder="Price in BNB" value={price} onChange={(e) => setPrice(e.target.value)} style={{ width: 140 }} aria-label="Price in BNB" />
                  <button type="button" className="btn" onClick={() => void p.start({ action: "approve", collection: c.address })}>1. Allow the market</button>
                  <button type="button" className="btn btn-primary" disabled={!price} onClick={() => void p.start({ action: "list", collection: c.address, tokenId: d.tokenId, price })}>{d.listing ? "2. Change the price" : "2. List"}</button>
                </div>
                {bestCollectionOffer && (
                  <div className="aid-row">
                    <span>Best collection offer {bnbOr(bestCollectionOffer.price)}</span>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => void p.start({ action: "acceptCollectionOffer", id: bestCollectionOffer.id, tokenId: d.tokenId })}>Sell to it</button>
                  </div>
                )}
              </div>
            )}
            {!mine && accountId && (
              <form className="aid-row" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); void p.start({ action: "offer", collection: c.address, tokenId: d.tokenId, amount: offer }); }}>
                <input placeholder="BNB" value={offer} onChange={(e) => setOffer(e.target.value)} style={{ width: 120 }} aria-label="Offer in BNB" />
                <button type="submit" className="btn" disabled={!offer}>Make an offer</button>
              </form>
            )}
          </section>

          {d.meta?.description && <section className="card"><h2>About</h2><p className="muted" style={{ whiteSpace: "pre-wrap" }}>{d.meta.description}</p></section>}

          {traits.length > 0 && (
            <section className="card">
              <h2>Traits</h2>
              <div className="nft-traits">
                {traits.map((t, i) => <div key={i} className="stat"><div className="label">{t.trait_type ?? "Trait"}</div><div className="value">{String(t.value)}</div></div>)}
              </div>
            </section>
          )}

          <section className="card">
            <h2>Offers</h2>
            {d.offers.length === 0 ? <p className="faint">No offers on this NFT.</p> : (
              <ul className="points-rules">
                {d.offers.map((o) => (
                  <li key={o.id}>
                    <span>{bnbOr(o.amount)} from {o.buyer === wallet ? "you" : short(o.buyer)}</span>
                    {mine && (
                      <span className="aid-row">
                        <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "approve", collection: c.address })}>1. Allow</button>
                        <button type="button" className="btn btn-sm btn-primary" onClick={() => void p.start({ action: "acceptOffer", id: o.id })}>2. Accept</button>
                      </span>
                    )}
                    {o.buyer === wallet && <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "cancelOffer", id: o.id })}>Cancel</button>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      <section className="card">
        <h2>History</h2>
        <ActivityList rows={d.activity} />
      </section>
      <p className="faint">Contract <a href={`https://bscscan.com/token/${c.address}?a=${d.tokenId}`} target="_blank" rel="noreferrer">{short(c.address)}</a> · token #{d.tokenId}</p>
    </div>
  );
}
