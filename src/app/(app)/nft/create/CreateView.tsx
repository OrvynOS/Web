"use client";

import Link from "next/link";
import { useState } from "react";
import { useWallet } from "@/lib/wallet";
import { PendingCard, usePending } from "../NftView";

/** Make an NFT collection on the Orvyn launchpad: free, from the wallet holding your Agent ID. */
export function CreateView() {
  const { accountId, signIn, busy } = useWallet();
  const p = usePending();
  const [f, setF] = useState({ name: "", symbol: "", description: "", image: "", mode: "fixed", price: "0.01", step: "0.001", maxSupply: "1000", maxPerWallet: "0", royalty: "5", minPoints: "0", creator: "" });
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  if (!accountId) {
    return (
      <div className="container">
        <div className="chat-gate card">
          <h1>Make an NFT collection</h1>
          <p className="muted">Free, for wallets holding a Binance Agent ID.</p>
          <button className="btn btn-primary btn-lg" onClick={() => signIn().catch(() => undefined)} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </div>
      </div>
    );
  }
  const submit = () =>
    p.start({
      action: "create",
      name: f.name,
      symbol: f.symbol,
      description: f.description,
      image: f.image,
      mode: f.mode,
      price: f.mode === "free" ? "0" : f.price,
      step: f.mode === "rising" ? f.step : "0",
      maxSupply: Number(f.maxSupply),
      maxPerWallet: Number(f.maxPerWallet),
      royaltyBps: Math.round(Number(f.royalty) * 100),
      minPoints: Number(f.minPoints),
      creator: f.creator,
    });
  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow"><Link href="/nft">NFTs</Link></p>
          <h1>Make an NFT collection</h1>
          <p>Free. Your Agentic Wallet (the one holding your Binance Agent ID) makes it on BNB Chain. Orvyn hosts its metadata and takes 2% of paid mints; you get the rest and your royalty on resales.</p>
        </div>
      </div>
      <PendingCard p={p} onDone={() => setDone(true)} />
      {done && <div className="notice">Made. It shows on the <Link href="/nft">NFTs page</Link> within a minute.</div>}
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <div className="form-grid">
          <label>Name<input required maxLength={60} value={f.name} onChange={set("name")} /></label>
          <label>Symbol<input required maxLength={12} value={f.symbol} onChange={set("symbol")} /></label>
          <label>Picture (https:// or ipfs://)<input required value={f.image} onChange={set("image")} placeholder="https://…" /></label>
          <label>Supply<input required type="number" min={1} max={100000} value={f.maxSupply} onChange={set("maxSupply")} /></label>
        </div>
        <label className="stack" style={{ gap: 4 }}>Description<textarea maxLength={1000} rows={3} value={f.description} onChange={set("description")} /></label>
        <div className="form-grid">
          <label>Price
            <select value={f.mode} onChange={set("mode")}>
              <option value="free">Free</option>
              <option value="fixed">Fixed price</option>
              <option value="rising">Rising price (each next one costs more)</option>
            </select>
          </label>
          {f.mode !== "free" && <label>{f.mode === "rising" ? "First price (BNB)" : "Price (BNB)"}<input required value={f.price} onChange={set("price")} /></label>}
          {f.mode === "rising" && <label>Each next one costs more by (BNB)<input required value={f.step} onChange={set("step")} /></label>}
          <label>Per wallet (0: no limit)<input type="number" min={0} value={f.maxPerWallet} onChange={set("maxPerWallet")} /></label>
          <label>Royalty on resales (%, up to 10)<input type="number" min={0} max={10} step="0.5" value={f.royalty} onChange={set("royalty")} /></label>
          <label>Orvyn Points needed to mint (0: none)<input type="number" min={0} value={f.minPoints} onChange={set("minPoints")} /></label>
          <label>Paid to (optional: your agent&apos;s wallet)<input value={f.creator} onChange={set("creator")} placeholder="0x… (default: your Agentic Wallet)" /></label>
        </div>
        <p className="faint">The price mode, supply, royalty and points needed are fixed once it&apos;s made. You can change the price later, but not the mode.</p>
        <div><button type="submit" className="btn btn-primary">Make it</button></div>
      </form>
    </div>
  );
}
