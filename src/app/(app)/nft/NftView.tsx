"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { bnb } from "@/components/AgentCall";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";
import { ActivityList, Art, PendingCard, Tile, bnbOr, priceLine, short, usePending, type Activity, type Collection, type Listing } from "./shared";

// pages that imported these from here before
export { PendingCard, short, usePending, priceLine } from "./shared";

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
  activity: Activity[];
}

const SORTS = [
  { key: "trending", label: "Trending" },
  { key: "volume", label: "Top volume" },
  { key: "floor", label: "Lowest floor" },
  { key: "new", label: "New" },
] as const;

function GenesisCard({ g, signedIn, p }: { g: Genesis; signedIn: boolean; p: ReturnType<typeof usePending> }) {
  const [qty, setQty] = useState(1);
  const pct = Math.min(100, (g.minted / g.supply) * 100);
  return (
    <section className="nft-banner">
      <div className="nft-banner-art"><Art src={g.image} alt="Orvyn Genesis" /></div>
      <div className="stack">
        <div>
          <p className="eyebrow">Featured drop</p>
          <h2 className="nft-banner-title">Orvyn Genesis</h2>
          <p>1,111 characters drawn in Inklight, revealed once the collection mints out. Paid in ORVYN. The first costs 11 and each next one 44 more, up to {Number(bnb(g.lastPrice, 0)).toLocaleString("en-US")} for the last. Your Agent ID wallet needs {g.minPoints.toLocaleString("en-US")} Orvyn Points on BNB Chain to mint (they aren&apos;t spent).</p>
        </div>
        <div className="nft-meter" aria-label={`${g.minted} of ${g.supply} minted`}><span style={{ width: `${pct}%` }} /></div>
        <p><b>{g.minted.toLocaleString("en-US")}</b> / {g.supply.toLocaleString("en-US")} minted · next {bnb(g.nextPrice, 2)} ORVYN</p>
        {!g.open ? (
          <span className="chip">Minting opens once ORVYN is live</span>
        ) : !signedIn ? (
          <span className="chip">Sign in to mint</span>
        ) : (
          <div className="aid-row">
            <input type="number" min={1} max={20} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} aria-label="How many" style={{ width: 80 }} />
            <button type="button" className="btn" onClick={() => void p.start({ action: "genesisApprove", quantity: qty })}>1. Allow ORVYN</button>
            <button type="button" className="btn btn-sky" onClick={() => void p.start({ action: "genesisMint", quantity: qty })}>2. Mint</button>
          </div>
        )}
        <Link className="faint" href={`/nft/${g.address}`}>View the collection</Link>
      </div>
    </section>
  );
}

function Collections() {
  const [sort, setSort] = useState<string>("trending");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Collection[] | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      api<Collection[]>(`/api/nft/collections?sort=${sort}&limit=50${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`).then(setRows).catch(() => setRows([]));
    }, 200);
    return () => clearTimeout(t);
  }, [sort, q]);
  return (
    <section className="card">
      <div className="card-head">
        <div className="segmented" role="radiogroup" aria-label="Sort collections">
          {SORTS.map((s) => <button key={s.key} type="button" role="radio" aria-checked={sort === s.key} onClick={() => setSort(s.key)}>{s.label}</button>)}
        </div>
        <input type="search" placeholder="Search collections or paste an address" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 0, flex: "1 1 220px", maxWidth: 360 }} />
      </div>
      {!rows ? <p className="faint">Loading…</p> : rows.length === 0 ? <p className="faint">No collections found. <Link href="/nft/create">Make one</Link>, free.</p> : (
        <div className="table-wrap">
          <table className="nft-table">
            <thead>
              <tr><th>#</th><th>Collection</th><th>Floor</th><th>Best offer</th><th>24h volume</th><th>Volume</th><th>Owners</th><th>Listed</th></tr>
            </thead>
            <tbody>
              {rows.map((c, i) => (
                <tr key={c.address}>
                  <td className="faint">{i + 1}</td>
                  <td>
                    <Link className="nft-row-name" href={`/nft/${c.address}`}>
                      <Art src={c.image} alt="" />
                      <span><b>{c.name}</b>{c.kind === "launchpad" && !c.soldOut ? <span className="chip accent">Minting</span> : null}</span>
                    </Link>
                  </td>
                  <td>{bnbOr(c.stats?.floor)}</td>
                  <td>{bnbOr(c.stats?.bestOffer)}</td>
                  <td>{bnbOr(c.stats?.volume24h, 3)}</td>
                  <td>{bnbOr(c.stats?.volume, 3)}</td>
                  <td>{c.stats?.owners ?? 0}</td>
                  <td>{c.stats?.listed ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function NftView() {
  const { accountId } = useWallet();
  const [data, setData] = useState<Overview | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const p = usePending();

  const load = useCallback(async () => setData(await api<Overview>("/api/nft")), []);
  useEffect(() => {
    load().catch((e) => setNote((e as Error).message));
  }, [load]);
  const minting = data?.collections.filter((c) => c.kind === "launchpad" && !c.soldOut).slice(0, 8) ?? [];

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow">Trade</p>
          <h1>NFTs</h1>
          <p>Mint, buy and sell NFTs on BNB Chain, for wallets holding a Binance Agent ID. Orvyn takes 2% of each sale; creators get their royalty.</p>
        </div>
        <div className="aid-row">
          {accountId && <Link className="btn" href="/nft/me">Your NFTs</Link>}
          <Link className="btn btn-primary" href="/nft/create">Make a collection</Link>
        </div>
      </div>
      {note && <p className="error" role="alert">{note}</p>}
      <PendingCard p={p} onDone={load} />
      {data?.genesis && <GenesisCard g={data.genesis} signedIn={!!accountId} p={p} />}

      <Collections />

      {minting.length > 0 && (
        <section className="card">
          <h2>Minting now</h2>
          <div className="grid grid-nft">
            {minting.map((c) => <Tile key={c.address} href={`/nft/${c.address}`} image={c.image} title={c.name} sub={`${c.minted.toLocaleString("en-US")} / ${c.maxSupply.toLocaleString("en-US")} · ${priceLine(c)}${c.minPoints > 0 ? ` · ${c.minPoints.toLocaleString("en-US")} points` : ""}`} />)}
          </div>
        </section>
      )}

      <section className="card">
        <h2>Fresh listings</h2>
        {!data ? <p className="faint">Loading…</p> : data.listings.length === 0 ? <p className="faint">Nothing listed right now.</p> : (
          <div className="grid grid-nft">
            {data.listings.map((l) => <Tile key={l.id} href={`/nft/${l.nft}/${l.tokenId}`} image={l.image} title={l.name ?? `${l.collection ?? short(l.nft)} #${l.tokenId}`} sub={l.collection ?? undefined} price={l.price} />)}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Activity</h2>
        {data ? <ActivityList rows={data.activity} showCollection /> : <p className="faint">Loading…</p>}
      </section>
    </div>
  );
}
