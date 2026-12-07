"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AgentCall, bnb, type AgentCallData } from "@/components/AgentCall";
import { TitleIcon } from "@/components/Ico";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";

export interface Collection {
  address: string;
  kind: string;
  name: string;
  symbol: string;
  image: string | null;
  maxSupply: number;
  minted: number;
  soldOut: boolean;
  mode: "free" | "fixed" | "rising";
  price: string;
  step: string;
  nextPrice: string;
  currency: string;
  minPoints: number;
  creator: string;
}
export interface Listing {
  id: number;
  seller: string;
  nft: string;
  tokenId: string;
  price: string;
  collection: string | null;
  image: string | null;
}
interface Genesis {
  address: string;
  supply: number;
  minted: number;
  open: boolean;
  nextPrice: string;
  lastPrice: string;
  minPoints: number;
  image: string;
}
interface Overview {
  genesis: Genesis | null;
  collections: Collection[];
  listings: Listing[];
}
interface Mine {
  wallet: string | null;
  needsAgentId?: boolean;
  tokens: { collection: string; tokenId: string; name: string | null }[];
  listings: { id: number; nft: string; tokenId: string; price: string }[];
  offers: { id: number; nft: string; tokenId: string; amount: string }[];
}

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** A price line for a collection: free, fixed or rising. */
export function priceLine(c: Pick<Collection, "mode" | "price" | "step" | "nextPrice" | "currency">) {
  const unit = c.currency;
  if (c.mode === "free") return "Free";
  if (c.mode === "fixed") return `${bnb(c.price)} ${unit}`;
  return `Next ${bnb(c.nextPrice)} ${unit} · +${bnb(c.step)} each`;
}

/** One call at a time, handed to the person's agent. */
export function usePending() {
  const [pending, setPending] = useState<{ call: AgentCallData; record: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const start = useCallback(async (body: Record<string, unknown>, record = "/api/nft/tx", path = "/api/nft/call") => {
    setError(null);
    try {
      setPending({ call: await api<AgentCallData>(path, { method: "POST", body: JSON.stringify(body) }), record });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  return { pending, setPending, error, setError, start };
}

export function PendingCard({ p, onDone }: { p: ReturnType<typeof usePending>; onDone: () => void | Promise<void> }) {
  if (!p.pending && !p.error) return null;
  return (
    <section className="card">
      {p.pending && (
        <>
          <div className="card-head">
            <h2>Your agent makes this call</h2>
            <button type="button" className="btn btn-sm" onClick={() => p.setPending(null)}>Cancel</button>
          </div>
          <AgentCall call={p.pending.call} recordPath={p.pending.record} onDone={async () => { p.setPending(null); await onDone(); }} />
        </>
      )}
      {p.error && <p className="error" role="alert">{p.error}</p>}
    </section>
  );
}

function GenesisCard({ g, signedIn, p }: { g: Genesis; signedIn: boolean; p: ReturnType<typeof usePending> }) {
  const [qty, setQty] = useState(1);
  const pct = Math.min(100, (g.minted / g.supply) * 100);
  return (
    <section className="card nft-hero">
      <img className="nft-art" src={g.image} alt="Orvyn Genesis" />
      <div className="stack">
        <div>
          <p className="eyebrow">Orvyn Genesis</p>
          <h2 style={{ fontSize: 24 }}>1,111 NFTs, paid in ORVYN</h2>
          <p className="muted">The first costs 11 ORVYN and each next one 44 more, up to {bnb(g.lastPrice, 0)} ORVYN for the last. To mint, your Agent ID wallet needs at least {g.minPoints.toLocaleString("en-US")} Orvyn Points on BNB Chain (minting doesn&apos;t spend them).</p>
        </div>
        <div className="nft-meter" aria-label={`${g.minted} of ${g.supply} minted`}><span style={{ width: `${pct}%` }} /></div>
        <p><b>{g.minted.toLocaleString("en-US")}</b> of {g.supply.toLocaleString("en-US")} minted · next {bnb(g.nextPrice, 2)} ORVYN</p>
        {!g.open ? (
          <div className="notice">Minting opens once ORVYN is live.</div>
        ) : !signedIn ? (
          <p className="faint">Sign in to mint.</p>
        ) : (
          <div className="aid-row">
            <input type="number" min={1} max={20} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} aria-label="How many" style={{ width: 80 }} />
            <button type="button" className="btn" onClick={() => void p.start({ action: "genesisApprove", quantity: qty })}>1. Allow ORVYN</button>
            <button type="button" className="btn btn-primary" onClick={() => void p.start({ action: "genesisMint", quantity: qty })}>2. Mint</button>
          </div>
        )}
      </div>
    </section>
  );
}

export function NftView() {
  const { accountId } = useWallet();
  const [data, setData] = useState<Overview | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const p = usePending();
  const [price, setPrice] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setData(await api<Overview>("/api/nft"));
    if (accountId) setMine(await api<Mine>("/api/nft/mine"));
  }, [accountId]);
  useEffect(() => {
    load().catch((e) => setNote((e as Error).message));
  }, [load]);

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow">Trade</p>
          <h1>NFTs</h1>
          <p>Make, mint, buy and sell NFTs on BNB Chain. Only wallets holding a Binance Agent ID can take part. Orvyn takes 2% of each sale and paid mint; creators get their royalty.</p>
        </div>
        <Link className="btn btn-primary" href="/nft/create">Make a collection</Link>
      </div>
      {note && <p className="error" role="alert">{note}</p>}
      <PendingCard p={p} onDone={load} />
      {data?.genesis && <GenesisCard g={data.genesis} signedIn={!!accountId} p={p} />}

      <section className="card">
        <h2 className="h-ic"><TitleIcon n="network" />Collections</h2>
        {!data ? <p className="faint">Loading…</p> : data.collections.length === 0 ? <p className="faint">No collections yet. Make the first one, free.</p> : (
          <div className="grid grid-nft">
            {data.collections.map((c) => (
              <Link key={c.address} className="card nft-card" href={`/nft/${c.address}`}>
                {c.image ? <img className="nft-art" src={c.image} alt={c.name} /> : <div className="nft-art" />}
                <b>{c.name}</b>
                <span className="faint">{c.minted.toLocaleString("en-US")} / {c.maxSupply.toLocaleString("en-US")} · {priceLine(c)}{c.minPoints > 0 ? ` · ${c.minPoints.toLocaleString("en-US")} points` : ""}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2>For sale</h2>
        {!data ? <p className="faint">Loading…</p> : data.listings.length === 0 ? <p className="faint">Nothing listed right now.</p> : (
          <div className="grid grid-nft">
            {data.listings.map((l) => (
              <div key={l.id} className="card nft-card">
                {l.image ? <img className="nft-art" src={l.image} alt="" /> : <div className="nft-art" />}
                <Link href={`/nft/${l.nft}`}><b>{l.collection ?? short(l.nft)} #{l.tokenId}</b></Link>
                <span>{bnb(l.price)} BNB</span>
                {accountId && <button type="button" className="btn btn-sm btn-primary" onClick={() => void p.start({ action: "buy", id: l.id })}>Buy</button>}
              </div>
            ))}
          </div>
        )}
      </section>

      {accountId && mine && (
        <section className="card">
          <h2>Your NFTs</h2>
          {mine.needsAgentId ? (
            <div className="notice">Link your Binance Agent ID on your <Link href="/account#orvyn-id">Account page</Link>: only the wallet that holds it can use Orvyn&apos;s NFTs.</div>
          ) : mine.tokens.length === 0 ? (
            <p className="faint">None yet in {short(mine.wallet ?? "")}.</p>
          ) : (
            <ul className="points-rules">
              {mine.tokens.map((t) => {
                const key = `${t.collection}:${t.tokenId}`;
                const listed = mine.listings.find((l) => l.nft === t.collection && l.tokenId === t.tokenId);
                return (
                  <li key={key}>
                    <Link href={`/nft/${t.collection}`}>{t.name ?? short(t.collection)} #{t.tokenId}</Link>
                    {listed ? (
                      <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "cancelListing", id: listed.id })}>Listed at {bnb(listed.price)} BNB · cancel</button>
                    ) : (
                      <span className="aid-row">
                        <input placeholder="Price in BNB" value={price[key] ?? ""} onChange={(e) => setPrice({ ...price, [key]: e.target.value })} style={{ width: 120 }} />
                        <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "approve", collection: t.collection })}>1. Allow the market</button>
                        <button type="button" className="btn btn-sm btn-primary" disabled={!price[key]} onClick={() => void p.start({ action: "list", collection: t.collection, tokenId: t.tokenId, price: price[key] })}>2. List</button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {mine.offers.length > 0 && (
            <>
              <h3>Your offers</h3>
              <ul className="points-rules">
                {mine.offers.map((o) => (
                  <li key={o.id}>
                    <span>{short(o.nft)} #{o.tokenId} · {bnb(o.amount)} BNB</span>
                    <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "cancelOffer", id: o.id })}>Cancel and take it back</button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
