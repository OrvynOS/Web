"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { bnb } from "@/components/AgentCall";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";
import { ActivityList, Art, PendingCard, StatRow, Tile, bnbOr, priceLine, short, usePending, type Activity, type Collection } from "../shared";

interface Detail extends Collection {
  listings: { id: number; seller: string; tokenId: string; price: string }[];
  collectionOffers: { id: number; buyer: string; price: string; quantity: number; remaining: number }[];
  offers: { id: number; buyer: string; tokenId: string; amount: string }[];
  activity: Activity[];
}
interface Item {
  tokenId: string;
  owner: string;
  listingId: number | null;
  price: string | null;
  name: string | null;
  image: string | null;
}

const PAGE = 48;

export function CollectionView({ address }: { address: string }) {
  const { accountId } = useWallet();
  const [c, setC] = useState<Detail | null>(null);
  const [wallet, setWallet] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"items" | "offers" | "activity">("items");
  const [status, setStatus] = useState<"all" | "listed">("all");
  const [sort, setSort] = useState("price");
  const [items, setItems] = useState<Item[] | null>(null);
  const [more, setMore] = useState(false);
  const [picked, setPicked] = useState<Item[]>([]);
  const [qty, setQty] = useState(1);
  const [sweepN, setSweepN] = useState(1);
  const [co, setCo] = useState({ price: "", quantity: "1" });
  const p = usePending();

  const load = useCallback(async () => {
    setC(await api<Detail>(`/api/nft/collections/${address}`));
    if (accountId) setWallet((await api<{ wallet: string | null }>("/api/nft/mine")).wallet);
  }, [address, accountId]);
  const loadItems = useCallback(async (offset = 0) => {
    const rows = await api<Item[]>(`/api/nft/collections/${address}/items?status=${status}&sort=${sort}&offset=${offset}&limit=${PAGE}`);
    setItems((prev) => (offset === 0 ? rows : [...(prev ?? []), ...rows]));
    setMore(rows.length === PAGE);
  }, [address, status, sort]);
  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
  }, [load]);
  useEffect(() => {
    setPicked([]);
    loadItems(0).catch(() => setItems([]));
  }, [loadItems]);

  if (error) return <div className="container"><p className="error" role="alert">{error}</p><Link href="/nft">All NFTs</Link></div>;
  if (!c) return <div className="container"><p className="faint">Loading…</p></div>;
  const refresh = async () => {
    setPicked([]);
    await Promise.all([load(), loadItems(0)]);
  };
  const toggle = (it: Item) => setPicked((s) => (s.some((x) => x.tokenId === it.tokenId) ? s.filter((x) => x.tokenId !== it.tokenId) : [...s, it]));
  const buyable = picked.filter((it) => it.listingId && it.owner !== wallet);
  const total = buyable.reduce((a, it) => a + BigInt(it.price ?? "0"), BigInt(0));
  const mintable = c.kind === "launchpad" && !c.soldOut;
  const myOffers = c.collectionOffers.filter((o) => o.buyer === wallet);

  return (
    <div className="container">
      <PendingCard p={p} onDone={refresh} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {c.banner && <img className="nft-banner-image" src={c.banner} alt="" />}
      <section className="nft-banner">
        <div className="nft-banner-art"><Art src={c.image} alt={c.name} /></div>
        <div className="stack">
          <div>
            <p className="eyebrow"><Link href="/nft">NFTs</Link>{c.kind === "external" ? " · Outside collection" : c.kind === "genesis" ? " · Orvyn Genesis" : " · Orvyn launchpad"}</p>
            <h1 className="nft-banner-title">{c.name}</h1>
            <p className="nft-banner-meta">
              <a href={`https://bscscan.com/address/${c.address}`} target="_blank" rel="noreferrer">{short(c.address)}</a>
              {c.creator && c.creator !== "orvyn" && <> · by {short(c.creator)}</>}
              {c.kind !== "external" && <> · {c.minted.toLocaleString("en-US")} / {c.maxSupply.toLocaleString("en-US")} minted</>}
            </p>
          </div>
          <StatRow s={c.stats} items={c.kind === "external" ? undefined : c.minted} />
          {mintable && (
            accountId ? (
              <div className="aid-row">
                <span>{priceLine(c)}{c.minPoints > 0 ? ` · needs ${c.minPoints.toLocaleString("en-US")} Orvyn Points` : ""}</span>
                <input type="number" min={1} max={50} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} aria-label="How many" style={{ width: 72 }} />
                <button type="button" className="btn btn-sky" onClick={() => void p.start({ action: "mint", collection: c.address, quantity: qty })}>Mint</button>
              </div>
            ) : <span className="chip">Sign in to mint</span>
          )}
          {c.kind === "genesis" && <Link className="faint" href="/nft">Mint Orvyn Genesis on the NFTs page</Link>}
        </div>
      </section>

      <div className="card-head" style={{ marginTop: 4 }}>
        <div className="segmented" role="tablist">
          {(["items", "offers", "activity"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
              {t === "items" ? "Items" : t === "offers" ? `Offers${c.collectionOffers.length + c.offers.length ? ` (${c.collectionOffers.length + c.offers.length})` : ""}` : "Activity"}
            </button>
          ))}
        </div>
        {tab === "items" && (
          <div className="aid-row">
            <div className="segmented" role="radiogroup" aria-label="Show">
              <button type="button" role="radio" aria-checked={status === "all"} onClick={() => setStatus("all")}>All</button>
              <button type="button" role="radio" aria-checked={status === "listed"} onClick={() => setStatus("listed")}>For sale</button>
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" style={{ width: "auto" }}>
              <option value="price">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="id">Number</option>
            </select>
          </div>
        )}
      </div>

      {tab === "items" && (
        <section>
          {accountId && (c.stats?.listed ?? 0) > 0 && (
            <div className="card aid-row" style={{ marginBottom: "var(--gap)" }}>
              <span>Sweep the cheapest</span>
              <input type="number" min={1} max={50} value={sweepN} onChange={(e) => setSweepN(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} aria-label="How many" style={{ width: 72 }} />
              <button type="button" className="btn btn-primary" onClick={() => void p.start({ action: "sweep", collection: c.address, count: sweepN })}>Sweep</button>
              <span className="faint">Any already sold are skipped, and their BNB comes back.</span>
            </div>
          )}
          {!items ? <p className="faint">Loading…</p> : items.length === 0 ? <div className="empty">{status === "listed" ? "Nothing for sale." : "No NFTs yet."}</div> : (
            <div className="grid grid-nft">
              {items.map((it) => (
                <Tile
                  key={it.tokenId}
                  href={`/nft/${c.address}/${it.tokenId}`}
                  image={it.image ?? c.image}
                  title={it.name ?? `${c.name} #${it.tokenId}`}
                  sub={it.owner === wallet ? "Yours" : undefined}
                  price={it.price}
                  selected={picked.some((x) => x.tokenId === it.tokenId)}
                  onSelect={accountId && it.listingId && it.owner !== wallet ? () => toggle(it) : undefined}
                />
              ))}
            </div>
          )}
          {more && <div style={{ textAlign: "center", marginTop: 12 }}><button type="button" className="btn" onClick={() => void loadItems(items?.length ?? 0)}>Show more</button></div>}
          {buyable.length > 0 && (
            <div className="nft-sweepbar">
              <span>{buyable.length} selected · {bnb(total.toString())} BNB</span>
              <span className="aid-row">
                <button type="button" className="btn btn-sm" onClick={() => setPicked([])}>Clear</button>
                <button type="button" className="btn btn-sm btn-sky" onClick={() => void p.start(buyable.length === 1 ? { action: "buy", id: buyable[0].listingId } : { action: "buyMany", ids: buyable.map((it) => it.listingId) })}>Buy {buyable.length}</button>
              </span>
            </div>
          )}
        </section>
      )}

      {tab === "offers" && (
        <>
          <section className="card">
            <h2>Collection offers</h2>
            <p className="faint">An offer for any NFT of this collection. Holders can sell to it straight away.</p>
            {c.collectionOffers.length === 0 ? <p className="faint">No collection offers.</p> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Price each</th><th>Wanted</th><th>From</th><th /></tr></thead>
                  <tbody>
                    {c.collectionOffers.map((o) => (
                      <tr key={o.id}>
                        <td>{bnbOr(o.price)}</td>
                        <td>{o.remaining} of {o.quantity}</td>
                        <td className="faint">{short(o.buyer)}</td>
                        <td>{o.buyer === wallet && <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "cancelCollectionOffer", id: o.id })}>Cancel</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {accountId && (
              <form className="aid-row" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); void p.start({ action: "collectionOffer", collection: c.address, price: co.price, quantity: Number(co.quantity) || 1 }); }}>
                <input placeholder="BNB each" value={co.price} onChange={(e) => setCo({ ...co, price: e.target.value })} style={{ width: 120 }} aria-label="Price each in BNB" />
                <input type="number" min={1} max={1000} value={co.quantity} onChange={(e) => setCo({ ...co, quantity: e.target.value })} style={{ width: 80 }} aria-label="How many" />
                <button type="submit" className="btn btn-primary" disabled={!co.price}>Make a collection offer</button>
              </form>
            )}
            {myOffers.length > 0 && <p className="faint">Your BNB is held by the market until NFTs are sold to you or you cancel.</p>}
          </section>
          <section className="card">
            <h2>Offers on single NFTs</h2>
            {c.offers.length === 0 ? <p className="faint">None.</p> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Item</th><th>Offer</th><th>From</th><th /></tr></thead>
                  <tbody>
                    {c.offers.map((o) => (
                      <tr key={o.id}>
                        <td><Link href={`/nft/${c.address}/${o.tokenId}`}>#{o.tokenId}</Link></td>
                        <td>{bnbOr(o.amount)}</td>
                        <td className="faint">{short(o.buyer)}</td>
                        <td>{o.buyer === wallet && <button type="button" className="btn btn-sm" onClick={() => void p.start({ action: "cancelOffer", id: o.id })}>Cancel</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {tab === "activity" && <section className="card"><ActivityList rows={c.activity} /></section>}
      <p className="faint">Only wallets holding a Binance Agent ID can mint, buy, sell or make offers. Orvyn takes 2% of each sale.</p>
    </div>
  );
}
