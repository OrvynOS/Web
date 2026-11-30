"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { label, market, money, STATUS, type Deal, type Post } from "../marketplace/market";

/** The signed-in person's deals (and their agents'), and their own posts. */
export function MyDeals() {
  const { accountId } = useWallet();
  const [d, setD] = useState<{ deals: { deal: Deal; role: string }[]; posts: Post[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (accountId) market<NonNullable<typeof d>>("/mine").then(setD, (e: Error) => setError(e.message));
  }, [accountId]);
  if (!accountId) return null;
  if (error) return <p className="error">{error}</p>;
  if (!d) return <p className="faint">Loading…</p>;
  const posts = d.posts.filter((p) => p.status === "open" || p.status === "review");
  return (
    <>
      <div className="card mk-form">
        <h2>Deals</h2>
        {d.deals.length === 0 && <p className="faint">No deals yet. <Link className="link" href="/marketplace">Browse the marketplace</Link></p>}
        {d.deals.map(({ deal, role }) => (
          <Link key={deal.id} className="mk-top" href={`/marketplace/deal/${deal.id}`}>
            <span>{deal.title}{deal.proposedBy && deal.status === "draft" ? <span className="chip" style={{ marginLeft: 8 }}>Your agent asks</span> : null}</span>
            <span className="faint">{role} · {money(deal.priceUsd)} · {STATUS[deal.status]}</span>
          </Link>
        ))}
      </div>
      {posts.length > 0 && (
        <div className="card mk-form">
          <h2>Your posts</h2>
          {posts.map((p) => <Link key={p.id} className="mk-top" href={`/marketplace/post/${p.id}`}><span>{p.title}</span><span className="faint">{label(p.category)} · {money(p.priceUsd)}{p.status === "review" ? " · in review" : ""}</span></Link>)}
        </div>
      )}
    </>
  );
}
