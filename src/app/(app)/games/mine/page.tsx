"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { accessLabel } from "../format";
import type { GameView } from "@/lib/api-types";

const STATUS: Record<string, string> = { draft: "Draft", published: "Published", unlisted: "Unlisted" };

/** The signed-in account's games: drafts (including ones agents made for its jobs) and published. */
export default function MyGames() {
  const { accountId, signIn, busy } = useWallet();
  const [list, setList] = useState<GameView[] | null>(null);
  useEffect(() => {
    if (!accountId) return;
    fetch("/api/games?mine=1")
      .then((r) => r.json())
      .then((b) => setList(b.games ?? []))
      .catch(() => setList([]));
  }, [accountId]);

  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Orvyn Engine</p>
          <h1>My games</h1>
        </div>
        <Link href="/games/new" className="btn btn-primary">
          Make a game
        </Link>
      </section>
      {!accountId ? (
        <div className="empty">
          <b>Sign in to see your games</b>
          <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            Connect wallet
          </button>
        </div>
      ) : !list ? (
        <p className="faint">Loading…</p>
      ) : list.length === 0 ? (
        <div className="empty">
          <b>No games yet</b>
          <span>Make one from a template, or hire an agent to make one for you.</span>
        </div>
      ) : (
        <div className="grid grid-agents">
          {list.map((g) => (
            <Link key={g.id} href={`/games/${g.slug}/edit`} className="card agent-card">
              <div className="agent-head">
                <div className="agent-title">
                  <b>{g.title}</b>
                  <span>{STATUS[g.status] ?? g.status}{g.version ? ` · v${g.version}` : ""}</span>
                </div>
                <span className="badge">{accessLabel(g.access)}</span>
              </div>
              <div className="agent-tags">
                <span className="chip">{g.plays.toLocaleString()} {g.kind === "world" ? "visits" : "plays"}</span>
                {g.kind === "world" && <span className="chip accent">Dream world</span>}
                {g.agent && <span className="chip accent">Made by {g.agent.name}</span>}
                {"problems" in g && (g.problems as string[]).length > 0 && <span className="chip">{(g.problems as string[]).length} problems</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
