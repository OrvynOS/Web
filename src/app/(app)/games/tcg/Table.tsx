"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { arena } from "../arena/api";
import { useArena } from "../arena/ArenaProvider";
import { sfx } from "../arena/audio";
import { TcgCard } from "./TcgCard";

type Action = { type: "play" | "move"; uid: number; node: number } | { type: "endTurn" } | { type: "concede" };
interface Unit { uid: number; card: string; power: number; moved: boolean }
interface Side { signal: number; energy: number; deck: number; handCount: number; board: Unit[][]; hand: { uid: number; card: string }[] | null }
interface View {
  id: string;
  seat: number | null;
  version: number;
  ranked: boolean;
  bot: boolean;
  secondsLeft: number | null;
  players: { seat: number; handle: string; bot: string | null }[];
  game: { active: number; round: number; lastTurn: boolean; over: boolean; winner: number | null; reason: string; sides: [Side, Side]; legal: Action[]; log: { player: number | null; text: string }[] };
}

/** A match: pick a card or a drone, then the node. */
export function Table({ id, onExit }: { id: string; onExit: () => void }) {
  const { catalog } = useArena();
  const tcg = catalog!.tcg;
  const defs = useMemo(() => new Map(tcg.cards.map((c) => [c.id, c])), [tcg]);
  const [v, setV] = useState<View | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const latest = useRef<View | null>(null);

  const show = useCallback((n: View) => {
    const old = latest.current;
    // an older answer that arrives late
    if (old && n.version < old.version) return;
    latest.current = n;
    setV(n);
    setLeft(n.secondsLeft);
    if (old && n.seat != null) {
      if (n.game.over && !old.game.over) (n.game.winner === n.seat ? sfx.win : sfx.lose)();
      else if (n.game.active === n.seat && old.game.active !== n.seat) sfx.turn();
    }
  }, []);

  useEffect(() => {
    let stop = false;
    let t: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const n = await arena<View>(`/tcg/matches/${id}`);
        if (stop) return;
        show(n);
        setError((e) => (e?.startsWith("Reconnecting") ? null : e));
        if (n.game.over) return;
      } catch (e) {
        if (stop) return;
        setError(latest.current ? "Reconnecting…" : (e as Error).message);
      }
      t = setTimeout(tick, 1500);
    };
    void tick();
    const clock = setInterval(() => setLeft((s) => (s == null ? s : Math.max(0, s - 1))), 1000);
    return () => {
      stop = true;
      clearTimeout(t);
      clearInterval(clock);
    };
  }, [id, show]);

  if (!v) return <div className="ar-shell ar-center">{error ? <><p className="ar-error">{error}</p><button className="ar-btn" onClick={onExit}>Back</button></> : <div className="ar-spinner" aria-label="Loading" />}</div>;

  const g = v.game;
  const me = v.seat ?? 0;
  const mine = g.sides[me];
  const theirs = g.sides[1 - me];
  const myTurn = v.seat != null && g.active === v.seat && !g.over;
  const spots = g.legal.filter((a) => (a.type === "play" || a.type === "move") && a.uid === sel) as { type: "play" | "move"; uid: number; node: number }[];
  const can = new Set(g.legal.map((a) => ("uid" in a ? a.uid : -1)));
  const name = (seat: number) => {
    const p = v.players.find((x) => x.seat === seat);
    return p ? (p.bot ? p.handle : `@${p.handle}`) : "";
  };
  const power = (units: Unit[]) => units.reduce((n, u) => n + u.power, 0);

  async function act(a: Action) {
    setBusy(true);
    setSel(null);
    setError(null);
    try {
      show(await arena<View>(`/tcg/matches/${id}`, { body: a }));
      if (a.type === "play" || a.type === "move") sfx.card();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const pick = (uid: number) => {
    if (!myTurn || busy || !can.has(uid)) return;
    sfx.click();
    setSel(sel === uid ? null : uid);
  };

  const Units = ({ units, own }: { units: Unit[]; own: boolean }) => (
    <div className="tc-units">
      {Array.from({ length: tcg.perNode }, (_, i) => {
        const u = units[i];
        if (!u) return <span key={i} className="tc-slot" />;
        const c = defs.get(u.card);
        const movable = own && myTurn && can.has(u.uid);
        const label = `${c?.name}, ${u.power} power${movable ? ", can move" : ""}. ${c?.text ?? ""}`;
        // eslint-disable-next-line @next/next/no-img-element
        const inner = <><img src={`/arena/tcg/${u.card}.webp`} alt="" draggable={false} /><span>{c?.name}</span><b>{u.power}</b>{movable && <i className="tc-move-tag">Move</i>}</>;
        return movable ? (
          <button key={u.uid} type="button" className={`tc-unit own move${sel === u.uid ? " selected" : ""}`} aria-pressed={sel === u.uid} aria-label={label} title={label} onClick={() => pick(u.uid)}>{inner}</button>
        ) : (
          <div key={u.uid} className={`tc-unit${own ? " own" : ""}`} role="img" aria-label={label} title={label}>{inner}</div>
        );
      })}
    </div>
  );

  const Score = ({ seat, side }: { seat: number; side: Side }) => (
    <div className={`tc-score${g.active === seat && !g.over ? " active" : ""}${seat === me ? " me" : ""}`}>
      <div><b>{name(seat)}</b><span>{side.handCount} in hand · {side.deck} in deck</span></div>
      <div className="tc-signal"><b>{side.signal}</b><span>/{tcg.target} signal</span></div>
      <span className="tc-meter" aria-hidden><i style={{ width: `${Math.min(100, (side.signal / tcg.target) * 100)}%` }} /></span>
    </div>
  );

  return (
    <div className="tc-table">
      <header className="tc-top">
        {leaving && !g.over ? (
          <span className="ar-row"><span>Concede?</span><button className="ar-btn" onClick={() => void act({ type: "concede" })}>Yes</button><button className="ar-btn ar-btn-ghost" onClick={() => setLeaving(false)}>No</button></span>
        ) : (
          <button className="ar-back" onClick={() => (g.over || v.seat == null ? onExit() : setLeaving(true))}>{g.over || v.seat == null ? "Leave" : "Concede"}</button>
        )}
        <span>Round {g.round}/{tcg.rounds} · {g.lastTurn ? "scores after this turn" : "one more turn before scoring"}</span>
        {left != null && !g.over && <span className={`kz-clock${left < 15 ? " low" : ""}`}>{left}s</span>}
      </header>
      <Score seat={1 - me} side={theirs} />
      <div className="tc-grid">
        {tcg.nodes.map((value, n) => {
          const a = power(mine.board[n]);
          const b = power(theirs.board[n]);
          const spot = spots.find((x) => x.node === n);
          const state = a > b ? "ahead" : b > a ? "behind" : "tied";
          return (
            <section key={n} className={`tc-node ${state}${spot ? " open" : ""}`} aria-label={`Node ${n + 1}, worth ${value}. You have ${a}, they have ${b}.`} onClick={() => spot && !busy && void act(spot)}>
              <Units units={theirs.board[n]} own={false} />
              <button type="button" className="tc-value" disabled={!spot || busy} aria-label={spot ? `${spot.type === "play" ? "Play" : "Move"} to node ${n + 1}` : `Node ${n + 1}`} onClick={(e) => { e.stopPropagation(); if (spot) void act(spot); }}>
                <span className="tc-them" title="Their power here">{b}</span>
                <b>{spot ? (spot.type === "play" ? "Play here" : "Move here") : <>+{value}<small>signal</small></>}</b>
                <span className="tc-you" title="Your power here">{a}</span>
              </button>
              <Units units={mine.board[n]} own />
            </section>
          );
        })}
      </div>
      <Score seat={me} side={mine} />
      <div className="tc-controls">
        <span className="tc-energy" aria-label={`${mine.energy} energy`}><b>{mine.energy}</b><span className="tc-gems">{Array.from({ length: Math.min(10, mine.energy) }, (_, i) => <i key={i} />)}</span> energy</span>
        <span className="tc-hint" aria-live="polite">{error ?? (g.over ? "" : !myTurn ? (v.seat == null ? "Watching" : `${name(1 - me)}'s turn`) : sel != null ? "Choose a node" : "Choose a card, or a drone to move")}</span>
        <button className="ar-btn ar-btn-primary" disabled={!myTurn || busy} onClick={() => void act({ type: "endTurn" })}>End turn</button>
      </div>
      <div className="tc-hand" role="group" aria-label="Your hand" style={{ "--n": mine.hand?.length ?? 0 } as React.CSSProperties}>
        {(mine.hand ?? []).map((h) => {
          const c = defs.get(h.card);
          return c && <TcgCard key={h.uid} card={c} selected={sel === h.uid} dim={!myTurn || !can.has(h.uid)} onClick={() => pick(h.uid)} />;
        })}
      </div>
      {g.log.length > 0 && <ol className="tc-log" aria-label="What happened">{g.log.slice(0, 5).map((l, i) => <li key={i}>{l.player == null ? "" : l.player === me ? "You " : `${name(l.player)} `}{l.text}</li>)}</ol>}
      {g.over && (
        <div className="ace-overlay" role="dialog" aria-modal="true" aria-label="Result">
          <div className="ar-panel">
            <p className="ar-eyebrow">{g.winner == null ? "Level on signal" : g.reason === "conceded" ? (g.winner === me ? "They conceded" : "You conceded") : g.reason === "forfeit" ? "Out of time" : g.reason}</p>
            <h2>{g.winner == null ? "Draw" : v.seat == null ? `${name(g.winner)} wins` : g.winner === me ? "Victory" : "Defeat"}</h2>
            <p className="ar-dim">{mine.signal} to {theirs.signal} signal. {v.ranked ? "Ranked match." : "Not ranked."}{g.round < 3 ? " It ended before round 3, so it doesn't count for missions." : ""}</p>
            <button className="ar-btn ar-btn-primary" autoFocus onClick={onExit}>Continue</button>
          </div>
        </div>
      )}
    </div>
  );
}
