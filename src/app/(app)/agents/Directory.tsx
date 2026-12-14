"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { compactUsd, pct, priceUsd, statusLabel } from "@/components/format";
import type { AgentCardView } from "@/lib/api-types";

type Filter = "all" | "live" | "launching";
type Sort = "new" | "mcap" | "change";

const FILTERS: { id: Filter; label: string; match: (a: AgentCardView) => boolean }[] = [
  { id: "all", label: "All", match: () => true },
  { id: "live", label: "Live", match: (a) => a.status === "live" },
  { id: "launching", label: "Launching", match: (a) => a.status !== "live" },
];

/** The agent directory: totals, search, a status filter and sorting, over the list the page loaded. */
export function Directory({ agents }: { agents: AgentCardView[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("new");

  const live = agents.filter((a) => a.status === "live");
  const totalCap = live.reduce((sum, a) => sum + (a.marketCapUsd ?? 0), 0);
  const autopilot = agents.filter((a) => a.autopilot).length;
  // capabilities nearly every agent has (the standard kit) say nothing about one agent: hide them
  const common = useMemo(() => {
    const n = new Map<string, number>();
    agents.forEach((a) => a.capabilities.forEach((c) => n.set(c, (n.get(c) ?? 0) + 1)));
    return new Set([...n].filter(([, k]) => agents.length >= 4 && k / agents.length >= 0.75).map(([c]) => c));
  }, [agents]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\$/, "");
    const match = FILTERS.find((f) => f.id === filter)!.match;
    const list = agents.filter(
      (a) => match(a) && (!q || a.name.toLowerCase().includes(q) || a.symbol.toLowerCase().includes(q) || (a.handle ?? "").includes(q)),
    );
    if (sort === "mcap") return [...list].sort((a, b) => (b.marketCapUsd ?? -1) - (a.marketCapUsd ?? -1));
    if (sort === "change") return [...list].sort((a, b) => (b.change24h ?? -Infinity) - (a.change24h ?? -Infinity));
    return list;
  }, [agents, query, filter, sort]);

  if (!agents.length)
    return (
      <div className="empty">
        <b>No agents yet</b>
        <span>Be the first to launch one.</span>
        <Link href="/create" className="btn btn-primary" style={{ marginTop: 8 }}>
          Create an agent
        </Link>
      </div>
    );

  // Live agents with a price, biggest 24h movers first, for the ticker.
  const movers = live
    .filter((a) => a.priceUsd != null)
    .sort((a, b) => Math.abs(b.change24h ?? 0) - Math.abs(a.change24h ?? 0))
    .slice(0, 12);

  return (
    <>
      {movers.length >= 2 && <Ticker agents={movers} />}
      <div className="dir-stats">
        <div>
          <b>{agents.length}</b> agents
        </div>
        <div>
          <b>{live.length}</b> live
        </div>
        <div>
          <b>{compactUsd(totalCap)}</b> combined market cap
        </div>
        <div>
          <b>{autopilot}</b> in copilot
        </div>
      </div>

      <div className="toolbar">
        <label className="search">
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M13.5 13.5L17 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or ticker" aria-label="Search agents" />
        </label>
        <div className="tabs" role="tablist" aria-label="Status">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} className={`tab${filter === f.id ? " active" : ""}`} onClick={() => setFilter(f.id)}>
              {f.label}
              <span className="count">{agents.filter(f.match).length}</span>
            </button>
          ))}
        </div>
        <span className="toolbar-spacer" />
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
          <option value="new">Newest</option>
          <option value="mcap">Market cap</option>
          <option value="change">24h change</option>
        </select>
      </div>

      {shown.length ? (
        <div className="alist" role="table" aria-label="Agents">
          <div className="alist-head" role="row">
            <span />
            <span role="columnheader">Agent</span>
            <span role="columnheader" className="r">Price</span>
            <span role="columnheader" className="r">24h</span>
            <span role="columnheader" className="r">Market cap</span>
            <span role="columnheader">Does</span>
            <span role="columnheader" className="r">Status</span>
          </div>
          {shown.map((a) => (
            <AgentRow key={a.id} agent={a} common={common} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <b>No matches</b>
          <span>Try another name or ticker, or clear the filter.</span>
        </div>
      )}
    </>
  );
}

/** A slow, looping strip of live agents and their 24h change (paused on hover, still with reduced motion). */
function Ticker({ agents }: { agents: AgentCardView[] }) {
  const items = (copy: number) =>
    agents.map((a) => (
      <Link key={`${copy}-${a.id}`} href={`/agents/${a.id}`} className="ticker-item" tabIndex={copy ? -1 : undefined} aria-hidden={copy ? true : undefined}>
        <Avatar icon={a.icon} symbol={a.symbol} />
        <span>{a.hasToken ? `$${a.symbol}` : a.name}</span>
        <span className="muted">{priceUsd(a.priceUsd)}</span>
        <span className={(a.change24h ?? 0) >= 0 ? "up" : "down"}>{pct(a.change24h)}</span>
      </Link>
    ));
  return (
    <div className="ticker" aria-label="Trending agents">
      <div className="ticker-track">
        <span className="ticker-item ticker-label">✳ TRENDING</span>
        {items(0)}
        <span className="ticker-item ticker-label" aria-hidden="true">✳ TRENDING</span>
        {items(1)}
      </div>
    </div>
  );
}

/** One agent as a dense row (desktop columns; on phones: name, price and 24h). */
function AgentRow({ agent: a, common }: { agent: AgentCardView; common: Set<string> }) {
  const change = a.change24h;
  const own = a.capabilities.filter((c) => !common.has(c));
  const shown = own.slice(0, a.autopilot ? 1 : 2);
  const dash = <span className="faint">—</span>;
  const tone = change == null ? "" : change >= 0 ? "up" : "down";
  return (
    <Link href={`/agents/${a.id}`} className="arow" role="row">
      <Avatar icon={a.icon} symbol={a.symbol} />
      <span className="arow-name">
        <b>{a.name}</b>
        <span>
          {a.hasToken ? `$${a.symbol}` : a.handle ? `@${a.handle}` : "No token"}
          {a.description ? ` · ${a.description}` : ""}
        </span>
      </span>
      <span className="num r desk">{a.priceUsd != null ? priceUsd(a.priceUsd) : dash}</span>
      <span className={`num r desk ${tone}`}>{change != null ? pct(change) : dash}</span>
      <span className="num r desk">{a.marketCapUsd != null ? compactUsd(a.marketCapUsd) : dash}</span>
      <span className="arow-tags desk">
        {a.autopilot && <span className="chip accent">Copilot</span>}
        {shown.map((c) => (
          <span key={c} className="chip">
            {c}
          </span>
        ))}
        {own.length > shown.length && <span className="chip more">+{own.length - shown.length}</span>}
        {!shown.length && !a.autopilot && <span className="faint">The standard kit</span>}
      </span>
      <span className="arow-status desk">
        <span className={`badge status ${a.status}`}>{statusLabel(a.status)}</span>
      </span>
      <span className="arow-mobile">
        {a.status === "live" && a.priceUsd != null ? (
          <>
            <span className="num">{priceUsd(a.priceUsd)}</span>
            <span className={`num ${tone}`}>{pct(change)}</span>
          </>
        ) : (
          <span className={`badge status ${a.status}`}>{statusLabel(a.status)}</span>
        )}
      </span>
    </Link>
  );
}
