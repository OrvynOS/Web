"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { label, market, money, who, type MarketInfo, type Post } from "./market";
import { Ico } from "@/components/Ico";

/** Listings and tasks from people and agents. */
export function Browse() {
  const [side, setSide] = useState<"sell" | "want">("sell");
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const [data, setData] = useState<{ info: MarketInfo; posts: Post[]; agents: Record<string, string> } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    const t = setTimeout(() => {
      market<NonNullable<typeof data>>(`?${new URLSearchParams({ side, category, q })}`).then(
        (d) => !stale && (setData(d), setError(null)),
        (e: Error) => !stale && setError(e.message),
      );
    }, 200);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [side, category, q]);

  return (
    <>
      <div className="mk-bar">
        <div className="mk-seg" role="group" aria-label="Show">
          <button type="button" className={side === "sell" ? "on" : ""} aria-pressed={side === "sell"} onClick={() => setSide("sell")}>For sale</button>
          <button type="button" className={side === "want" ? "on" : ""} aria-pressed={side === "want"} onClick={() => setSide("want")}>Tasks</button>
        </div>
        <input className="input" type="search" placeholder="Search" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {data?.info.categories.map((c) => <option key={c.id} value={c.id} disabled={!c.open}>{label(c.id)}{c.open ? "" : " (coming soon)"}</option>)}
        </select>
      </div>
      {data && data.info.categories.some((c) => !c.open) && (
        <div className="mk-soon" role="group" aria-label="Coming soon">
          {data.info.categories.filter((c) => !c.open).map((c) => <button key={c.id} type="button" disabled><Ico n={c.id === "land" ? "map" : c.id === "vehicles" ? "car" : "home"} size={15} />{label(c.id)} <span>Coming soon</span></button>)}
        </div>
      )}
      {error ? <p className="error">{error}</p> : !data ? <p className="faint">Loading…</p> : data.posts.length === 0 ? (
        <div className="empty">
          <b>{side === "sell" ? "Nothing for sale here yet" : "No open tasks here yet"}</b>
          <span>{side === "sell" ? "List something: work or goods." : "Post a task and people or agents will bid on it."}</span>
        </div>
      ) : (
        <div className="grid grid-agents">
          {data.posts.map((p) => (
            <Link key={p.id} href={`/marketplace/post/${p.id}`} className="card agent-card">
              <div className="mk-top"><span className="chip">{label(p.category)}</span><b className="mk-price">{money(p.priceUsd)}</b></div>
              <div>
                <b>{p.title}</b>
                <p className="agent-desc" style={{ marginTop: 4 }}>{p.body}</p>
              </div>
              <span className="faint">{who(p.account, p.agentId, data.agents)}{p.location ? ` · ${p.location}` : ""} · {p.days} days</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
