"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { arena, type MatchView } from "./api";
import { Portrait } from "./Portrait";
import { useArena } from "./ArenaProvider";
import { sfx } from "./audio";

/** Winner's share of a pot: everyone's stake, minus Orvyn's fee. */
export function prize(stakeUsd: number, seats: number, feeBps: number) {
  return Math.round(stakeUsd * seats * (1 - feeBps / 10_000) * 100) / 100;
}

/**
 * A lobby: who's in, stakes and funding, and what happens next. Polls until the match goes live
 * (then `onLive`) or is cancelled.
 */
export function Lobby({ initial, onLive, onLeave }: { initial: MatchView; onLive: (m: MatchView) => void; onLeave: () => void }) {
  const { me } = useArena();
  const { sendCalls, busy: walletBusy } = useWallet();
  const [m, setM] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const host = m.config.host === me?.account;
  const staked = m.stakeUsd != null;
  const mine = m.players.find((p) => p.seat === m.yourSeat);

  useEffect(() => {
    if (m.status === "live") {
      onLive(m);
      return;
    }
    if (m.status === "done" || m.status === "cancelled") return;
    const t = setInterval(async () => {
      try {
        const next = await arena<MatchView>(`/matches/${m.id}`);
        if (next.players.length > m.players.length) sfx.turn();
        setM(next);
      } catch {}
    }, 2000);
    return () => clearInterval(t);
  }, [m, onLive]);

  async function pay() {
    if (!m.calls) return;
    setPaying(true);
    setError(null);
    try {
      await sendCalls(m.calls.calls);
      setM(await arena<MatchView>(`/matches/${m.id}/funded`, { method: "POST" }));
      sfx.win();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPaying(false);
    }
  }

  async function leave() {
    try {
      await arena(`/matches/${m.id}/leave`, { method: "POST" });
      onLeave();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function start() {
    try {
      setM(await arena<MatchView>(`/matches/${m.id}/start`, { method: "POST" }));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const link = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}?join=${m.id}` : "";
  const seats = Array.from({ length: m.seats }, (_, i) => m.players.find((p) => p.seat === i) ?? null);

  return (
    <div className="ar-panel ar-lobby">
      <div className="ar-lobby-head">
        <div>
          <p className="ar-eyebrow">{m.status === "cancelled" ? "Closed" : m.status === "funding" ? "Waiting for stakes" : m.config.quick ? "Finding players" : "Lobby"}</p>
          <h2>{staked ? `$${m.stakeUsd} stake, winner takes $${prize(m.stakeUsd!, m.seats, m.feeBps)}` : m.config.quick ? "Quick match" : "Free match"}</h2>
          {m.config.track && <p className="ar-dim">{m.config.track.replace(/-/g, " ")}</p>}
        </div>
        <span className="ar-chip">{m.players.length}/{m.seats}</span>
      </div>
      <div className="ar-seats">
        {seats.map((p, i) => (
          <div key={i} className={`ar-seat${p ? "" : " empty"}${p?.seat === m.yourSeat ? " you" : ""}`}>
            {p ? (
              <>
                <Portrait id={p.character} name={p.handle} />
                <b>{p.bot ? p.handle : `@${p.handle}`}</b>
                {staked && <span className={`ar-chip${p.funded ? " ok" : ""}`}>{p.funded ? "Stake in" : "Not paid"}</span>}
              </>
            ) : (
              <span className="ar-dim">Open seat</span>
            )}
          </div>
        ))}
      </div>
      {m.config.quick && m.game === "ace" && m.status === "waiting" && <p className="ar-dim">Bots fill any empty seats in a few seconds.</p>}
      {staked && mine && !mine.funded && m.status !== "cancelled" && (
        <div className="ar-stake">
          <p>
            Pay your ${m.stakeUsd} stake from your Orvyn wallet into the Orvyn Arena escrow. It&apos;s held by the contract, not by Orvyn. The winner gets the pot minus {m.feeBps / 100}%; a draw or a match that doesn&apos;t start returns every stake.
          </p>
          <button className="ar-btn ar-btn-primary" onClick={pay} disabled={paying || walletBusy}>{paying ? "Confirm in your wallet…" : `Pay $${m.stakeUsd} stake`}</button>
          <p className="ar-fine">Stakes are for adults, where playing games of skill for money is allowed.</p>
        </div>
      )}
      {error && <p className="ar-error">{error}</p>}
      <div className="ar-row">
        {!m.config.quick && m.status === "waiting" && (
          <button
            className="ar-btn"
            onClick={() => {
              void navigator.clipboard?.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "Link copied" : "Copy invite link"}
          </button>
        )}
        {host && !staked && m.game === "ace" && m.status === "waiting" && <button className="ar-btn ar-btn-primary" onClick={start}>Start with bots</button>}
        {m.status !== "cancelled" && !(mine?.funded) && <button className="ar-btn ar-btn-ghost" onClick={leave}>Leave</button>}
        {m.status === "cancelled" && <button className="ar-btn" onClick={onLeave}>Back</button>}
      </div>
    </div>
  );
}
