"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { AgentCall, bnb, type AgentCallData } from "@/components/AgentCall";
import { api } from "@/lib/inference";

export interface Stats {
  floor: string | null;
  volume: string;
  volume24h: string;
  owners: number;
  sales: number;
  listed: number;
  bestOffer: string | null;
}
export interface Collection {
  address: string;
  kind: "launchpad" | "genesis" | "external";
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
  banner?: string | null;
  stats?: Stats | null;
}
export interface Listing {
  id: number;
  seller: string;
  nft: string;
  tokenId: string;
  price: string;
  collection: string | null;
  name: string | null;
  image: string | null;
}
export interface Activity {
  event: "sale" | "mint";
  tx: string;
  from: string | null;
  to: string | null;
  nft: string;
  tokenId: string | null;
  quantity: number;
  amount: string;
  currency: string;
  at: string;
  collection: string | null;
}

export const short = (a: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
export const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};
/** BNB from wei, or a dash. */
export const bnbOr = (wei: string | null | undefined, digits = 4) => (wei ? `${bnb(wei.split(".")[0], digits)} BNB` : "—");

/** A price line for a collection's mint: free, fixed or rising. */
export function priceLine(c: Pick<Collection, "mode" | "price" | "step" | "nextPrice" | "currency">) {
  if (c.mode === "free") return "Free mint";
  if (c.mode === "fixed") return `${bnb(c.price)} ${c.currency}`;
  return `Next ${bnb(c.nextPrice)} ${c.currency} · +${bnb(c.step)} each`;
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
      window.scrollTo({ top: 0, behavior: "smooth" });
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
      {p.error && (
        <div className="aid-row">
          <p className="error" role="alert" style={{ margin: 0 }}>{p.error}</p>
          <button type="button" className="btn btn-sm" onClick={() => p.setError(null)}>Dismiss</button>
        </div>
      )}
    </section>
  );
}

/** The art, on black. */
export function Art({ src, alt }: { src: string | null | undefined; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="nft-art" src={src} alt={alt} loading="lazy" /> : <div className="nft-art nft-art-empty" aria-hidden="true" />;
}

/** A gallery tile: picture first, then name and price. */
export function Tile({ href, image, title, sub, price, selected, onSelect }: { href: string; image: string | null | undefined; title: string; sub?: string; price?: string | null; selected?: boolean; onSelect?: () => void }) {
  return (
    <div className={`nft-tile${selected ? " selected" : ""}`}>
      <Link href={href} className="nft-tile-link">
        <Art src={image} alt={title} />
        <div className="nft-tile-body">
          <b>{title}</b>
          {sub && <span className="faint">{sub}</span>}
          {price !== undefined && <span className="nft-price">{price ? bnbOr(price) : <span className="faint">Not listed</span>}</span>}
        </div>
      </Link>
      {onSelect && (
        <button type="button" className="nft-check" aria-pressed={!!selected} aria-label={selected ? "Remove from selection" : "Add to selection"} onClick={onSelect}>
          {selected ? "✓" : "+"}
        </button>
      )}
    </div>
  );
}

export function StatRow({ s, items }: { s: Stats | null | undefined; items?: number }) {
  if (!s) return null;
  return (
    <div className="stats nft-stats">
      <div className="stat"><div className="label">Floor</div><div className="value">{bnbOr(s.floor)}</div></div>
      <div className="stat"><div className="label">Best offer</div><div className="value">{bnbOr(s.bestOffer)}</div></div>
      <div className="stat"><div className="label">24h volume</div><div className="value">{bnbOr(s.volume24h, 3)}</div></div>
      <div className="stat"><div className="label">Total volume</div><div className="value">{bnbOr(s.volume, 3)}</div></div>
      <div className="stat"><div className="label">Owners</div><div className="value">{s.owners.toLocaleString("en-US")}</div></div>
      <div className="stat"><div className="label">Listed</div><div className="value">{s.listed.toLocaleString("en-US")}{items ? ` / ${items.toLocaleString("en-US")}` : ""}</div></div>
    </div>
  );
}

export function ActivityList({ rows, showCollection }: { rows: Activity[]; showCollection?: boolean }) {
  if (rows.length === 0) return <p className="faint">No sales or mints yet.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>Event</th><th>Item</th><th>Price</th><th>From</th><th>To</th><th>When</th></tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={`${a.tx}:${a.event}:${a.tokenId}`}>
              <td>{a.event === "sale" ? "Sale" : "Mint"}</td>
              <td>
                {a.tokenId ? <Link href={`/nft/${a.nft}/${a.tokenId}`}>{showCollection ? `${a.collection ?? short(a.nft)} ` : ""}#{a.tokenId}</Link> : <Link href={`/nft/${a.nft}`}>{showCollection ? a.collection ?? short(a.nft) : ""} ×{a.quantity}</Link>}
              </td>
              <td>{a.amount === "0" ? "Free" : `${bnb(a.amount)} ${a.currency}`}</td>
              <td className="faint">{a.from ? short(a.from) : "—"}</td>
              <td className="faint">{a.to ? short(a.to) : "—"}</td>
              <td><a className="faint" href={`https://bscscan.com/tx/${a.tx}`} target="_blank" rel="noreferrer">{ago(a.at)}</a></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
