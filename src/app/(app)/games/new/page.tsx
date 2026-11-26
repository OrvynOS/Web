"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useWallet } from "@/lib/wallet";
import { TEMPLATES } from "../templates";

/** Start a game from a template (or a blank one), then edit it. */
export default function NewGame() {
  const { accountId, signIn, busy } = useWallet();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function start(game: Record<string, unknown>) {
    setError(null);
    setWorking(true);
    try {
      const res = await fetch("/api/games", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ draft: game }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Couldn't create the game.");
      router.push(`/games/${body.game.slug}/edit`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setWorking(false);
    }
  }

  const blank = { format: "orvyn-game/1", title: "My game", size: [480, 270], background: "#111318", start: "main", scenes: { main: { entities: [], rules: [] } } };
  const world = { format: "orvyn-world/1", title: "My world", description: "Fly over a land that's never been seen before.", model: "dream", prompt: "A golden dusk over endless dunes and still water", seconds: 300, size: [640, 360] };

  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Orvyn Engine</p>
          <h1>Make a game</h1>
          <p>Start from a template and change anything: levels, rules, scripts. No code needed for most games.</p>
        </div>
      </section>
      {!accountId ? (
        <div className="empty">
          <b>Sign in to make a game</b>
          <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            Connect wallet
          </button>
        </div>
      ) : (
        <div className="grid grid-agents">
          {TEMPLATES.map((t) => (
            <button key={t.id} className="card agent-card" style={{ textAlign: "left", cursor: "pointer" }} disabled={working} onClick={() => start(t.game)}>
              <div className="agent-title">
                <b>{t.name}</b>
                <span>{String(t.game.title)}</span>
              </div>
              <p className="agent-desc">{t.blurb}</p>
            </button>
          ))}
          <button className="card agent-card" style={{ textAlign: "left", cursor: "pointer" }} disabled={working} onClick={() => start(blank)}>
            <div className="agent-title">
              <b>Blank</b>
              <span>An empty scene</span>
            </div>
            <p className="agent-desc">Start from nothing.</p>
          </button>
          <button className="card agent-card" style={{ textAlign: "left", cursor: "pointer" }} disabled={working} onClick={() => start(world)}>
            <div className="agent-title">
              <b>Dream world</b>
              <span>A world generated as you explore</span>
            </div>
            <p className="agent-desc">Describe a place; players fly through it live. Orvyn Dream runs anywhere; GPU world models walk into your own picture.</p>
          </button>
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </>
  );
}
