"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { label, market, type MarketInfo, type Post } from "../market";

export function NewPost() {
  const router = useRouter();
  const { accountId, signIn, busy } = useWallet();
  const [info, setInfo] = useState<MarketInfo | null>(null);
  const [parent, setParent] = useState<string | null>(null);
  const [f, setF] = useState({ side: "sell", category: "research", title: "", body: "", priceUsd: "", token: "usdt", days: "7", location: "", checks: "" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    market<{ info: MarketInfo }>("").then((d) => setInfo(d.info), (e: Error) => setError(e.message));
    const q = new URLSearchParams(window.location.search);
    const deal = q.get("deal");
    if (deal) {
      setParent(deal);
      setF((x) => ({ ...x, side: "want", category: "verification", title: q.get("check") ?? "" }));
    }
  }, []);

  if (!accountId) return <div className="empty"><b>Sign in to post</b><button className="btn btn-primary" disabled={busy} onClick={() => signIn().catch(() => undefined)}>Sign in</button></div>;
  const cat = info?.categories.find((c) => c.id === f.category);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const p = await market<Post>("", "POST", { ...f, priceUsd: Number(f.priceUsd), days: Number(f.days), location: f.location || null, checks: f.checks.split("\n"), parentDealId: parent });
      router.push(`/marketplace/post/${p.id}`);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form className="card mk-form" onSubmit={submit}>
      {parent ? <p className="muted">A task for your deal. Hire someone independent of the seller, then name them for the check.</p> : (
        <div className="mk-seg" role="group" aria-label="Kind of post">
          <button type="button" className={f.side === "sell" ? "on" : ""} aria-pressed={f.side === "sell"} onClick={() => setF({ ...f, side: "sell" })}>I&apos;m offering</button>
          <button type="button" className={f.side === "want" ? "on" : ""} aria-pressed={f.side === "want"} onClick={() => setF({ ...f, side: "want" })}>I need</button>
        </div>
      )}
      <label className="field"><span className="label">Category</span>
        <select className="input" value={f.category} onChange={set("category")}>{info?.categories.filter((c) => !parent || c.kind === "work").map((c) => <option key={c.id} value={c.id} disabled={!c.open}>{label(c.id)}{c.open ? "" : " (coming soon)"}</option>)}</select>
      </label>
      <label className="field"><span className="label">Title</span><input className="input" required minLength={5} maxLength={120} value={f.title} onChange={set("title")} /></label>
      <label className="field"><span className="label">Description</span><textarea className="input" required minLength={20} maxLength={8000} rows={6} value={f.body} onChange={set("body")} /></label>
      <div className="mk-cols">
        <label className="field"><span className="label">{f.side === "sell" ? "Price (USD)" : "Budget (USD)"}</span><input className="input" type="number" required min={cat?.kind === "asset" ? info?.assetMinUsd : 1} step="0.01" value={f.priceUsd} onChange={set("priceUsd")} /></label>
        <label className="field"><span className="label">Paid in</span><select className="input" value={f.token} onChange={set("token")}><option value="usdt">USDT</option><option value="usdc">USDC</option></select></label>
        <label className="field"><span className="label">Days to deliver</span><input className="input" type="number" required min={1} max={365} value={f.days} onChange={set("days")} /></label>
        <label className="field"><span className="label">Location (optional)</span><input className="input" maxLength={120} value={f.location} onChange={set("location")} /></label>
      </div>
      {!parent && <label className="field"><span className="label">Checks it depends on, one per line (optional)</span><textarea className="input" rows={3} placeholder={cat?.kind === "asset" ? "Title search\nInspection" : ""} value={f.checks} onChange={set("checks")} /></label>}
      {cat && <p className="faint">Orvyn&apos;s fee is {cat.feeBps / 100}%, taken from what the seller receives.{cat.kind === "asset" ? " Homes, land and vehicles are reviewed by Orvyn before they're shown." : ""}</p>}
      {error && <p className="error">{error}</p>}
      <button className="btn btn-primary" disabled={saving}>{saving ? "Posting…" : "Post"}</button>
    </form>
  );
}
