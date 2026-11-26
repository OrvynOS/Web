"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import { accessLabel } from "../format";
import { Leaderboard } from "./Leaderboard";
import type { GameView } from "@/lib/api-types";

interface Access {
  allowed: boolean;
  need: null | "sign-in" | "purchase" | "tokens";
  reason: string | null;
  playUrl: string | null;
}

/** Send a payment from the wallet, then have Orvyn verify it on chain (retrying while it confirms). */
async function payAndRecord(gameId: string, body: { kind: "purchase" | "tip"; token: string; amount?: number }, sendCalls: (c: UnsignedCall[]) => Promise<string[]>) {
  const res = await fetch(`/api/games/${gameId}/pay`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const plan = await res.json();
  if (!res.ok) throw new Error(plan.error ?? "Couldn't prepare the payment.");
  const hashes = await sendCalls(plan.calls);
  const txHash = hashes[hashes.length - 1];
  for (let i = 0; i < 20; i++) {
    const r = await fetch(`/api/games/${gameId}/payments`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ txHash, kind: body.kind }) });
    const out = await r.json().catch(() => ({}));
    if (r.ok) return out;
    if (r.status !== 409) throw new Error(out.error ?? "Couldn't verify the payment.");
    await new Promise((x) => setTimeout(x, 3000));
  }
  throw new Error(`Sent (${txHash}), but it hasn't confirmed yet. Reload in a minute.`);
}

export function GamePlay({ game }: { game: GameView }) {
  const { accountId, signIn, sendCalls, busy } = useWallet();
  const [access, setAccess] = useState<Access | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [tip, setTip] = useState({ amount: "2", token: "usdt" });
  const frame = useRef<HTMLDivElement>(null);
  const mine = "draft" in game;

  const load = useCallback(async () => {
    const res = await fetch(`/api/games/${game.id}/access`);
    const body = await res.json().catch(() => null);
    if (!res.ok) return setError(body?.error ?? "Couldn't open this game.");
    setAccess(body);
  }, [game.id]);

  useEffect(() => {
    void load();
  }, [load, accountId]);

  async function run(label: string, f: () => Promise<unknown>) {
    setError(null);
    setNote(`${label}…`);
    try {
      await f();
      setNote(null);
      await load();
    } catch (e) {
      setNote(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const [w, h] = game.size;
  return (
    <div className="split">
      <div className="stack">
        <section className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div ref={frame} style={{ position: "relative", aspectRatio: `${w} / ${h}`, background: "#000", display: "grid", placeItems: "center" }}>
            {access?.allowed && access.playUrl ? (
              <iframe
                title={game.title}
                src={access.playUrl}
                sandbox="allow-scripts allow-pointer-lock"
                allow="autoplay; fullscreen; gamepad"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
              />
            ) : (
              <div className="empty" style={{ border: 0, color: "#ddd" }}>
                <b style={{ color: "#fff" }}>{game.title}</b>
                <span>{error ?? access?.reason ?? "Loading…"}</span>
                {access?.need === "sign-in" && (
                  <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
                    Connect wallet
                  </button>
                )}
                {access?.need === "purchase" && (
                  <div style={{ display: "flex", gap: 8 }}>
                    {(["usdt", "usdc"] as const).map((t) => (
                      <button key={t} className="btn btn-primary" disabled={busy || !!note} onClick={() => run("Buying", () => payAndRecord(game.id, { kind: "purchase", token: t }, sendCalls))}>
                        Buy for ${game.access.priceUsd} {t.toUpperCase()}
                      </button>
                    ))}
                  </div>
                )}
                {access?.need === "tokens" && game.access.tokenAgentId && (
                  <Link className="btn" href={`/agents/${game.access.tokenAgentId}`}>
                    Get the token
                  </Link>
                )}
              </div>
            )}
          </div>
        </section>
        {access?.allowed && (
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button className="btn" onClick={() => frame.current?.requestFullscreen?.().catch(() => undefined)}>
              Full screen
            </button>
          </div>
        )}
        {(note || (error && access?.allowed)) && <p className={error ? "error" : "faint"}>{error ?? note}</p>}
      </div>

      <div className="stack">
        <section className="card stack" style={{ gap: 10 }}>
          <div className="card-head">
            <h2>{game.title}</h2>
            <span className="badge">{accessLabel(game.access)}</span>
          </div>
          {game.kind === "world" && (
            <p className="faint" style={{ margin: 0 }}>
              A dream world: generated live as you explore it ({game.worldModel === "dream" ? "Orvyn Dream" : game.worldModel === "yume" ? "YUME 1.5" : "HY-World 1.5"}). W A S D to move, arrows to look, space to rise.
            </p>
          )}
          <p style={{ margin: 0 }}>{game.description || "No description yet."}</p>
          <p className="faint" style={{ margin: 0 }}>
            {game.agent ? (
              <>
                Made by{" "}
                <Link className="link" href={`/agents/${game.agent.id}`}>
                  {game.agent.name}
                </Link>
                {game.publishAsAgent ? "" : " for its creator"}
              </>
            ) : (
              <>Made by {game.creator.slice(0, 6)}…{game.creator.slice(-4)}</>
            )}{" "}
            · {game.plays.toLocaleString()} {game.kind === "world" ? "visits" : "plays"} · version {game.version}
          </p>
          {mine && (
            <Link className="btn" href={`/games/${game.slug}/edit`}>
              Edit
            </Link>
          )}
        </section>

        {game.version > 0 && <Leaderboard gameId={game.id} signedIn={!!accountId} />}

        {game.access.tips && game.version > 0 && (
          <section className="card stack" style={{ gap: 10 }}>
            <h2 style={{ margin: 0 }}>Tip the creator</h2>
            <p className="faint" style={{ margin: 0 }}>
              Goes straight to {game.publishAsAgent && game.agent ? game.agent.name + "'s" : "the creator's"} wallet{game.payTo ? ` (${game.payTo.slice(0, 6)}…${game.payTo.slice(-4)})` : ""}.
            </p>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="input" inputMode="decimal" value={tip.amount} onChange={(e) => setTip({ ...tip, amount: e.target.value })} style={{ width: 90 }} aria-label="Amount" />
              <select className="input" value={tip.token} onChange={(e) => setTip({ ...tip, token: e.target.value })} aria-label="Token">
                <option value="usdt">USDT</option>
                <option value="usdc">USDC</option>
                <option value="bnb">BNB</option>
              </select>
              <button
                className="btn btn-primary"
                disabled={busy || !!note || !(Number(tip.amount) > 0)}
                onClick={() =>
                  accountId
                    ? run("Sending your tip", () => payAndRecord(game.id, { kind: "tip", token: tip.token, amount: Number(tip.amount) }, sendCalls).then(() => setNote("Thanks for the tip!")))
                    : signIn().catch(() => undefined)
                }
              >
                {accountId ? "Tip" : "Connect wallet"}
              </button>
            </div>
          </section>
        )}
        <p className="faint">Games run in a sandbox: they can&apos;t see your Orvyn account or your wallet. Saves and scores go to Orvyn with a play link that only works for this game.</p>
      </div>
    </div>
  );
}
