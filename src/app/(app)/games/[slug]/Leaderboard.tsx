"use client";

import { useCallback, useEffect, useState } from "react";

interface Board {
  board: { var: string; order: "high" | "low"; label: string };
  players: number;
  top: { rank: number; name: string; value: number; runs: number; at: string; me: boolean }[];
  me: { rank: number; value: number } | null;
}

/** "$time" boards show m:ss.cc; others the number. */
function show(b: Board["board"], v: number) {
  if (b.var !== "$time") return Number.isInteger(v) ? v.toLocaleString() : v.toFixed(2);
  const m = Math.floor(v / 60);
  const s = v - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
}

/**
 * The game's leaderboard. Runs are sent by the game itself (the play page); Orvyn replays each one
 * in the engine before it counts. This listens for the result and refreshes.
 */
export function Leaderboard({ gameId, signedIn }: { gameId: string; signedIn: boolean }) {
  const [data, setData] = useState<Board | null | undefined>(undefined);
  const [last, setLast] = useState<{ text: string; good: boolean } | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/games/${gameId}/scores`).then((x) => x.json()).catch(() => null);
    setData(r?.leaderboard ?? null);
  }, [gameId]);

  useEffect(() => {
    void load();
  }, [load, signedIn]);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      const m = e.data as { type?: string; counted?: boolean; newBest?: boolean; rank?: number; value?: number; reason?: string; error?: string };
      if (m?.type !== "orvyn-score") return;
      if (m.counted) setLast({ text: m.newBest ? `New best! You're #${m.rank}.` : `Run checked. Your best is still #${m.rank}.`, good: true });
      else setLast({ text: m.reason ?? m.error ?? "That run didn't count.", good: false });
      void load();
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [load]);

  if (!data) return null;
  const { board, top, me, players } = data;
  return (
    <section className="card stack" style={{ gap: 10 }}>
      <div className="card-head">
        <h2 style={{ margin: 0 }}>Leaderboard</h2>
        <span className="faint">
          {players.toLocaleString()} player{players === 1 ? "" : "s"}
        </span>
      </div>
      {last && <p className={last.good ? "" : "faint"} style={{ margin: 0 }}>{last.text}</p>}
      {top.length ? (
        <table className="table" style={{ width: "100%" }}>
          <thead>
            <tr>
              <th style={{ width: 36 }}>#</th>
              <th>Player</th>
              <th style={{ textAlign: "right" }}>{board.label}</th>
            </tr>
          </thead>
          <tbody>
            {top.map((r) => (
              <tr key={r.rank + r.name} style={r.me ? { color: "var(--brand)" } : undefined}>
                <td className="num">{r.rank}</td>
                <td>{r.me ? `${r.name} (you)` : r.name}</td>
                <td className="num" style={{ textAlign: "right" }}>
                  {show(board, r.value)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="faint" style={{ margin: 0 }}>No scores yet. Be the first.</p>
      )}
      {me && !top.some((r) => r.me) && (
        <p className="faint" style={{ margin: 0 }}>
          You: #{me.rank} · {show(board, me.value)}
        </p>
      )}
      <p className="faint" style={{ margin: 0 }}>
        {signedIn ? "" : "Sign in to get on the board. "}Every score is checked by replaying the run in the engine.
      </p>
    </section>
  );
}
