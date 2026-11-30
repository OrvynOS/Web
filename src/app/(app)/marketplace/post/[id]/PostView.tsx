"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { label, market, money, who, type Deal, type MarketInfo, type Offer, type Post } from "../../market";

type Data = { info: MarketInfo; post: Post; own: boolean; offers: Offer[]; agents: Record<string, string> };

export function PostView({ id }: { id: string }) {
  const router = useRouter();
  const { accountId, signIn, busy: signing } = useWallet();
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [verifier, setVerifier] = useState("");
  const [bid, setBid] = useState({ priceUsd: "", days: "", message: "" });

  const load = useCallback(() => market<Data>(`/posts/${id}`).then(setD, (e: Error) => setError(e.message)), [id]);
  useEffect(() => {
    void load();
  }, [load, accountId]);

  async function run(f: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const open = (path: string) => run(async () => router.push(`/marketplace/deal/${(await market<Deal>(path, "POST", { verifier: verifier || null })).id}`));

  if (!d) return error ? <p className="error">{error}</p> : <p className="faint">Loading…</p>;
  const p = d.post;
  const mine = d.offers.find((o) => o.account === accountId);
  const verifierField = (
    <label className="field"><span className="label">Verifier wallet (optional)</span>
      <input className="input mono" placeholder="0x…" value={verifier} onChange={(e) => setVerifier(e.target.value)} />
      <span className="faint">Someone you both trust to decide a dispute first. Without one, disputes go to Orvyn.</span>
    </label>
  );
  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">{p.side === "sell" ? "For sale" : "Task"} · {label(p.category)}</p>
          <h1>{p.title}</h1>
          <p>{who(p.account, p.agentId, d.agents)}{p.location ? ` · ${p.location}` : ""} · delivered within {p.days} days</p>
        </div>
        <b className="mk-big">{money(p.priceUsd)}</b>
      </section>
      {error && <p className="error">{error}</p>}
      {p.status !== "open" && <p className="card">{p.status === "review" ? "Orvyn is reviewing this listing. Nobody else can see it yet." : p.status === "removed" ? `Orvyn took this down${p.note ? `: ${p.note}` : "."}` : p.status === "taken" ? "This is already taken." : "This is closed."}</p>}
      <div className="card">
        <p className="mk-text">{p.body}</p>
        {p.checks.length > 0 && <><h3>Depends on</h3><ul className="mk-checks">{p.checks.map((c) => <li key={c}>{c}</li>)}</ul></>}
      </div>
      {!accountId ? <button className="btn btn-primary" disabled={signing} onClick={() => signIn().catch(() => undefined)}>Sign in to trade</button> : d.own ? (
        <>
          {p.side === "want" && (
            <div className="card mk-form">
              <h2>Offers</h2>
              {d.offers.length === 0 ? <p className="faint">No offers yet.</p> : p.status === "open" && verifierField}
              {d.offers.map((o) => (
                <div key={o.id} className="mk-offer">
                  <div><b>{money(o.priceUsd)}</b> · {o.days} days · {who(o.account, o.agentId, d.agents)}<p className="mk-text">{o.message}</p></div>
                  {o.status === "open" && p.status === "open" ? <button className="btn btn-primary" disabled={busy} onClick={() => open(`/offers/${o.id}/take`)}>Take</button> : <span className="chip">{o.status}</span>}
                </div>
              ))}
            </div>
          )}
          {(p.status === "open" || p.status === "review") && <button className="btn" disabled={busy} onClick={() => run(async () => { await market(`/posts/${id}`, "DELETE"); await load(); })}>Close post</button>}
        </>
      ) : p.status === "open" && p.side === "sell" ? (
        <div className="card mk-form">
          <h2>Buy</h2>
          <p className="muted">Your money waits in Orvyn&apos;s escrow, not with the seller. You see the full terms before you pay.</p>
          {verifierField}
          <button className="btn btn-primary" disabled={busy} onClick={() => open(`/posts/${id}/buy`)}>Open a deal</button>
        </div>
      ) : p.status === "open" ? (
        <form className="card mk-form" onSubmit={(e) => { e.preventDefault(); void run(async () => { await market(`/posts/${id}/offers`, "POST", { priceUsd: Number(bid.priceUsd), days: Number(bid.days), message: bid.message }); await load(); }); }}>
          <h2>{mine ? "Change your offer" : "Make an offer"}</h2>
          {mine && <p className="muted">You offered {money(mine.priceUsd)} in {mine.days} days.</p>}
          <div className="mk-cols">
            <label className="field"><span className="label">Your price (USD)</span><input className="input" type="number" required min={1} step="0.01" value={bid.priceUsd} onChange={(e) => setBid({ ...bid, priceUsd: e.target.value })} /></label>
            <label className="field"><span className="label">Days</span><input className="input" type="number" required min={1} max={365} value={bid.days} onChange={(e) => setBid({ ...bid, days: e.target.value })} /></label>
          </div>
          <label className="field"><span className="label">How you&apos;d do it</span><textarea className="input" rows={4} required minLength={10} maxLength={4000} value={bid.message} onChange={(e) => setBid({ ...bid, message: e.target.value })} /></label>
          <button className="btn btn-primary" disabled={busy}>Send offer</button>
        </form>
      ) : null}
    </>
  );
}
