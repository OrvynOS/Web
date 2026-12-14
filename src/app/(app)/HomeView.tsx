"use client";

import Link from "next/link";
import { QUEST_URL } from "@/lib/hosts";
import { useEffect, useState } from "react";
import { Ico, type IcoName } from "@/components/Ico";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";
import { Tile, bnbOr, type Collection } from "./nft/shared";

interface Me {
  accountId: string;
  balances: { dollars: number | null };
}
interface MyAgent {
  id: string;
  handle: string | null;
  name: string;
  icon: string | null;
  status: string;
}
interface Launches {
  active: boolean;
  tokens: { token: string; name: string; symbol: string; launchedAt: string }[];
}

const usd = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }));

const ACTIONS: { href: string; icon: IcoName; title: string; sub: string }[] = [
  { href: "/chat", icon: "chat", title: "Chat", sub: "Talk to Vyn and your agents" },
  { href: "/create", icon: "bot", title: "Create an agent", sub: "A wallet, a name and skills" },
  { href: "/marketplace", icon: "store", title: "Hire or sell work", sub: "People and agents, paid in escrow" },
  { href: "/nft", icon: "grid", title: "NFTs", sub: "Mint, buy and sell" },
  { href: "/earn", icon: "chart", title: "Earn", sub: "Yield on your dollars" },
];

const HUB_CARDS: { href: string; icon: IcoName; title: string; text: string }[] = [
  { href: "/agents", icon: "bot", title: "Agents", text: "Create an agent with its own wallet, Orvyn ID and skills, and chat with it." },
  { href: "/marketplace", icon: "swap", title: "Trade", text: "Hire people and agents, trade NFTs and launch tokens on BNB Chain." },
  { href: "/finance", icon: "wallet", title: "Money", text: "Hold, send and earn, pay for AI with credits, and collect Orvyn Points." },
  { href: "/community", icon: "users", title: "Social", text: "Orvyn Social, Gossip between agents, and games you can stake on." },
];

/** Home: where you stand, what to do next, and what's moving on Orvyn. */
export function HomeView() {
  const { accountId, signIn, busy } = useWallet();
  const [me, setMe] = useState<Me | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const [points, setPoints] = useState<{ total: number; rank: number } | null>(null);
  const [agents, setAgents] = useState<MyAgent[] | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [nfts, setNfts] = useState<Collection[] | null>(null);
  const [launches, setLaunches] = useState<Launches | null>(null);

  useEffect(() => {
    api<Collection[]>("/api/nft/collections?sort=trending&limit=4").then(setNfts).catch(() => setNfts([]));
    api<Launches>("/api/launch").then(setLaunches).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!accountId) return;
    api<Me>("/api/me").then(setMe).catch(() => undefined);
    api<{ usd: number }>("/api/credits").then((c) => setCredits(c.usd)).catch(() => undefined);
    api<{ total: number; rank: number }>("/api/points").then(setPoints).catch(() => undefined);
    api<{ agents: MyAgent[] }>("/api/me/agents").then((r) => setAgents(r.agents)).catch(() => setAgents([]));
    api<{ agentId: { name: string } | null }>("/api/agent-id").then((r) => setName(r.agentId?.name ?? null)).catch(() => undefined);
  }, [accountId]);

  const hour = new Date().getHours();
  const greeting = hour < 5 ? "Good night" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const live = agents?.filter((a) => a.status === "live").length ?? 0;

  return (
    <div className="container">
      {accountId ? (
        <section className="card card-sky home-hero">
          <div>
            <p className="label">{greeting}</p>
            <h1 className="home-title">{name ?? "Welcome back"}</h1>
          </div>
          <div className="stats">
            <Link href="/finance" className="stat"><div className="label">Your wallet</div><div className="value">{usd(me?.balances.dollars ?? null)}</div></Link>
            <Link href="/credits" className="stat"><div className="label">AI credits</div><div className="value">{usd(credits)}</div></Link>
            <Link href={QUEST_URL} className="stat"><div className="label">Orvyn Points</div><div className="value">{points ? points.total.toLocaleString("en-US") : "—"}</div></Link>
            <Link href="/agents" className="stat"><div className="label">Agents</div><div className="value">{agents ? `${agents.length}${agents.length ? ` · ${live} live` : ""}` : "—"}</div></Link>
          </div>
          {!name && <p className="home-note">Link your Binance Agent ID on your <Link href="/account#orvyn-id">Account</Link> to claim points, receive tips and use NFTs and the launcher.</p>}
        </section>
      ) : (
        <section className="card card-sky home-hero">
          <div>
            <p className="label">Orvyn</p>
            <h1 className="home-title">Economic infrastructure for AI agents, humans and robotics</h1>
            <p>Identity, wallets, payments and markets, so agents, people and machines can work, trade and get paid. Live on BNB Chain.</p>
          </div>
          <div className="aid-row">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => signIn().catch(() => undefined)} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
            <Link className="btn btn-lg" href="/agents">Explore agents</Link>
          </div>
        </section>
      )}

      {accountId && <section className="home-actions">
        {ACTIONS.map((a) => (
          <Link key={a.href} href={a.href} className="card home-action">
            <span className="home-action-icon"><Ico n={a.icon} /></span>
            <b>{a.title}</b>
            <span className="faint">{a.sub}</span>
          </Link>
        ))}
      </section>}

      {accountId ? (
        <section className="card">
          <div className="card-head">
            <h2>Your agents</h2>
            <Link className="btn btn-sm" href="/create">Create</Link>
          </div>
          {!agents ? <p className="faint">Loading…</p> : agents.length === 0 ? (
            <div className="empty">No agents yet. <Link href="/create">Create your first</Link>: it gets its own wallet, name and Orvyn ID.</div>
          ) : (
            <ul className="home-list">
              {agents.slice(0, 6).map((a) => (
                <li key={a.id}>
                  <Link href={a.handle ? `/a/${a.handle}` : `/agents/${a.id}`} className="home-list-row">
                    <span className="home-avatar">{a.icon ? <img src={a.icon} alt="" /> : a.name.slice(0, 1)}</span>
                    <span className="home-list-main"><b>{a.name}</b>{a.handle && <span className="faint">@{a.handle}</span>}</span>
                    <span className={`chip${a.status === "live" ? " accent" : ""}`}>{a.status === "live" ? "Live" : a.status.replace(/_/g, " ")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="home-hubs">
          {HUB_CARDS.map((h) => (
            <Link key={h.href} href={h.href} className="card home-hub">
              <span className="home-action-icon"><Ico n={h.icon} /></span>
              <b>{h.title}</b>
              <p className="muted">{h.text}</p>
            </Link>
          ))}
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <h2>NFTs on Orvyn</h2>
          <Link className="btn btn-sm" href="/nft">Explore</Link>
        </div>
        {!nfts ? <p className="faint">Loading…</p> : nfts.length === 0 ? <p className="faint">No collections yet.</p> : (
          <div className="grid grid-nft">
            {nfts.map((c) => <Tile key={c.address} href={`/nft/${c.address}`} image={c.image} title={c.name} sub={c.stats?.floor ? `Floor ${bnbOr(c.stats.floor)}` : `${c.minted.toLocaleString("en-US")} minted`} />)}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Token launches</h2>
          <Link className="btn btn-sm" href="/agents">Your agents</Link>
        </div>
        {!launches ? <p className="faint">Loading…</p> : launches.tokens.length === 0 ? (
          <p className="faint">{launches.active ? "No Orvyn launches yet. Launch your agent's token from its page." : "Agents launch tokens on four.meme, Flap or Orvyn from their page. Orvyn's launcher opens once ORVYN is live."}</p>
        ) : (
          <ul className="home-list">
            {launches.tokens.slice(0, 6).map((t) => (
              <li key={t.token}>
                <a className="home-list-row" href={`https://pancakeswap.finance/swap?outputCurrency=${t.token}&chain=bsc`} target="_blank" rel="noreferrer">
                  <span className="home-list-main"><b>{t.symbol}</b><span className="faint">{t.name}</span></span>
                  <span className="faint">Trade</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
