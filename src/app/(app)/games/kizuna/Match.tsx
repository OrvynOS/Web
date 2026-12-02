"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { arena, openSocket, type CardDef } from "../arena/api";
import { useArena } from "../arena/ArenaProvider";
import { playMusic, say, sfx } from "../arena/audio";
import { CardArt, Portrait } from "../arena/Portrait";
import { Card, CardBack, keywordTip } from "./Card";

type Target = { kind: "unit"; uid: number } | { kind: "leader"; player: number };
type Action =
  | { type: "play"; uid: number; target: Target | null }
  | { type: "attack"; uid: number; target: Target }
  | { type: "burst"; target: Target | null }
  | { type: "endTurn" }
  | { type: "concede" };

interface UnitView {
  uid: number;
  card: string;
  atk: number;
  hp: number;
  maxHp: number;
  keywords: string[];
  attacksLeft: number;
  frozen: boolean;
}

interface SideView {
  leader: string;
  hp: number;
  bond: number;
  maxBond: number;
  burst: number;
  burstUsed: boolean;
  deck: number;
  handCount: number;
  hand: { uid: number; card: string }[] | null;
  board: UnitView[];
}

interface GameView {
  you: number;
  active: number;
  turn: number;
  over: boolean;
  winner: number | null;
  reason: string;
  sides: [SideView, SideView];
  legal: Action[];
  seq: number;
}

interface Ev {
  e: string;
  [k: string]: unknown;
}

interface View {
  id: string;
  seat: number | null;
  game: GameView;
  events: Ev[];
  players: { seat: number; handle: string; character: string; leader: string; bot: string | null }[];
  secondsLeft: number | null;
}

type Sel = { kind: "hand"; uid: number } | { kind: "unit"; uid: number } | { kind: "burst" } | null;

interface Floater {
  id: number;
  key: string;
  text: string;
  tone: "dmg" | "heal" | "block";
}

const sameTarget = (a: Target | null, b: Target | null) => JSON.stringify(a) === JSON.stringify(b);
const targetKey = (t: Target) => (t.kind === "unit" ? `u${t.uid}` : `l${t.player}`);

export function Match({ matchId, onExit, onAgain }: { matchId: string; onExit: () => void; onAgain?: () => void }) {
  const { catalog, character } = useArena();
  const cards = useMemo(() => new Map(catalog!.kizuna.cards.map((c) => [c.id, c])), [catalog]);
  const leaders = useMemo(() => new Map(catalog!.kizuna.leaders.map((l) => [l.id, l])), [catalog]);
  const [view, setView] = useState<View | null>(null);
  const [sel, setSel] = useState<Sel>(null);
  const [error, setError] = useState<string | null>(null);
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [banner, setBanner] = useState<{ text: string; leader?: string } | null>(null);
  const [clock, setClock] = useState<number | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const seen = useRef(0);
  const nextId = useRef(1);

  const cardOf = (id: string): CardDef | undefined => cards.get(id);
  const nameOf = useCallback((uid: number, v: View | null) => {
    for (const s of v?.game.sides ?? []) {
      const u = s.board.find((b) => b.uid === uid);
      if (u) return cards.get(u.card)?.name ?? "a unit";
    }
    return "a unit";
  }, [cards]);

  const absorb = useCallback(
    (v: View) => {
      // updates come from the socket and from our own actions: show each event once, never go back
      if (v.game.seq < seen.current) return;
      const me = v.seat ?? 0;
      const fresh = v.events.slice(Math.max(0, seen.current - (v.game.seq - v.events.length)));
      let delay = 0;
      const lines: string[] = [];
      for (const ev of fresh) {
        const d = delay;
        switch (ev.e) {
          case "damage": {
            const t = ev.target as Target;
            const n = ev.n as number;
            setTimeout(() => {
              sfx.hit();
              const id = nextId.current++;
              setFloaters((f) => [...f, { id, key: targetKey(t), text: ev.blocked ? "Blocked" : `−${n}`, tone: ev.blocked ? "block" : "dmg" }]);
              setTimeout(() => setFloaters((f) => f.filter((x) => x.id !== id)), 1100);
            }, d);
            delay += 110;
            break;
          }
          case "heal": {
            const t = ev.target as Target;
            if ((ev.n as number) > 0) {
              setTimeout(() => {
                sfx.heal();
                const id = nextId.current++;
                setFloaters((f) => [...f, { id, key: targetKey(t), text: `+${ev.n}`, tone: "heal" }]);
                setTimeout(() => setFloaters((f) => f.filter((x) => x.id !== id)), 1100);
              }, d);
            }
            break;
          }
          case "play":
            setTimeout(() => sfx.card(), d);
            lines.push(`${ev.player === me ? "You" : "They"} played ${cards.get(ev.card as string)?.name ?? ev.card}.`);
            delay += 90;
            break;
          case "death":
            setTimeout(() => sfx.death(), d);
            lines.push(`${cards.get(ev.card as string)?.name ?? "A unit"} fell.`);
            break;
          case "burst": {
            const l = ev.leader as string;
            setTimeout(() => {
              sfx.burst();
              say(l, "burst");
              setBanner({ text: leaders.get(l)?.burstName ?? "Kizuna Burst", leader: l });
              setTimeout(() => setBanner(null), 1800);
            }, d);
            delay += 600;
            lines.push(`${ev.player === me ? "You" : "They"} unleashed ${leaders.get(l)?.burstName}.`);
            break;
          }
          case "turn":
            if (seen.current > 0) {
              setTimeout(() => {
                sfx.turn();
                setBanner({ text: ev.player === me ? "Your turn" : "Their turn" });
                setTimeout(() => setBanner(null), 900);
              }, d);
            }
            break;
          case "end": {
            const won = ev.winner === me;
            setTimeout(() => {
              const myLeader = v.game.sides[me].leader;
              if (ev.winner == null) sfx.lose();
              else if (won) {
                sfx.win();
                say(myLeader, "win");
              } else {
                sfx.lose();
                say(myLeader, "lose");
              }
            }, d + 300);
            break;
          }
        }
      }
      if (lines.length) setLog((l) => [...lines.reverse(), ...l].slice(0, 30));
      seen.current = v.game.seq;
      setView(v);
      setClock(v.secondsLeft);
    },
    [cards, leaders],
  );

  useEffect(() => {
    let socket: WebSocket | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    let stopped = false;
    playMusic("kizuna");
    arena<View>(`/kizuna/${matchId}`).then((v) => {
      if (stopped) return;
      absorb({ ...v, events: [] });
      const first = v.game.sides[v.seat ?? 0]?.leader;
      if (first) say(first, "select");
    }, (e) => setError((e as Error).message));
    openSocket(matchId)
      .then((s) => {
        if (stopped) {
          s.close();
          return;
        }
        socket = s;
        s.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.t === "state") {
            absorb(m.view as View);
          } else if (m.t === "error") setError(m.error);
        };
        s.onclose = () => {
          if (stopped) return;
          poll = setInterval(() => {
            arena<View>(`/kizuna/${matchId}?since=${seen.current}`).then(absorb, () => undefined);
          }, 1500);
        };
      })
      .catch(() => {
        poll = setInterval(() => {
          arena<View>(`/kizuna/${matchId}?since=${seen.current}`).then(absorb, () => undefined);
        }, 1500);
      });
    return () => {
      stopped = true;
      socket?.close();
      if (poll) clearInterval(poll);
      playMusic(null);
    };
  }, [matchId, absorb]);

  useEffect(() => {
    if (clock == null || view?.game.over) return;
    const t = setInterval(() => setClock((c) => (c == null ? c : Math.max(0, c - 1))), 1000);
    return () => clearInterval(t);
  }, [clock, view?.game.over]);

  const act = useCallback(
    async (a: Action) => {
      setSel(null);
      setError(null);
      try {
        const v = await arena<View>(`/kizuna/${matchId}/act`, { body: { action: a, since: seen.current } });
        absorb(v);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [matchId, absorb],
  );

  if (!view) {
    return <div className="ar-shell ar-center">{error ? <p className="ar-error">{error}</p> : <div className="ar-spinner" aria-label="Loading" />}</div>;
  }
  const g = view.game;
  const me = view.seat ?? 0;
  const them = 1 - me;
  const mine = g.sides[me];
  const theirs = g.sides[them];
  const myTurn = g.active === me && !g.over && view.seat != null;
  const legal = g.legal;

  // what the current selection can do
  const options: Action[] = !sel
    ? []
    : sel.kind === "hand"
      ? legal.filter((a) => a.type === "play" && a.uid === sel.uid)
      : sel.kind === "unit"
        ? legal.filter((a) => a.type === "attack" && a.uid === sel.uid)
        : legal.filter((a) => a.type === "burst");
  const targetable = (t: Target) => options.some((a) => "target" in a && a.target && sameTarget(a.target, t));
  const chooseTarget = (t: Target) => {
    const a = options.find((o) => "target" in o && o.target && sameTarget(o.target, t));
    if (a) void act(a);
  };

  const playableUids = new Set(legal.filter((a) => a.type === "play").map((a) => (a as { uid: number }).uid));
  const canAttack = new Set(legal.filter((a) => a.type === "attack").map((a) => (a as { uid: number }).uid));
  const burstReady = legal.some((a) => a.type === "burst");

  const clickHand = (uid: number) => {
    if (!myTurn || !playableUids.has(uid)) return;
    sfx.click();
    const opts = legal.filter((a) => a.type === "play" && a.uid === uid);
    if (opts.length === 1 && (opts[0] as { target: Target | null }).target == null) {
      // on a touch screen the first tap shows the card big, so it can be read; the second plays it
      const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
      if (touch && !(sel?.kind === "hand" && sel.uid === uid)) {
        setSel({ kind: "hand", uid });
        return;
      }
      void act(opts[0]);
      return;
    }
    setSel(sel?.kind === "hand" && sel.uid === uid ? null : { kind: "hand", uid });
  };
  const clickUnit = (u: UnitView, owner: number) => {
    const t: Target = { kind: "unit", uid: u.uid };
    if (sel && targetable(t)) return chooseTarget(t);
    if (owner === me && myTurn && canAttack.has(u.uid)) {
      sfx.click();
      setSel(sel?.kind === "unit" && sel.uid === u.uid ? null : { kind: "unit", uid: u.uid });
    }
  };
  const clickLeader = (player: number) => {
    const t: Target = { kind: "leader", player };
    if (sel && targetable(t)) chooseTarget(t);
  };
  const clickBurst = () => {
    if (!burstReady || !myTurn) return;
    const opts = legal.filter((a) => a.type === "burst");
    if (opts.length === 1 && (opts[0] as { target: Target | null }).target == null) void act(opts[0]);
    else setSel({ kind: "burst" });
  };

  const floatFor = (key: string) => floaters.filter((f) => f.key === key);
  const playerOf = (seat: number) => view.players.find((p) => p.seat === seat);

  const LeaderBox = ({ side, seat }: { side: SideView; seat: number }) => {
    const p = playerOf(seat);
    const l = leaders.get(side.leader);
    const c = character(side.leader);
    const t: Target = { kind: "leader", player: seat };
    const can = sel ? targetable(t) : false;
    return (
      <div className={`kz-leader house-${l?.house}${can ? " targetable" : ""}${g.active === seat && !g.over ? " active" : ""}`} onClick={() => clickLeader(seat)} role={can ? "button" : undefined}>
        <Portrait id={side.leader} name={c?.name ?? side.leader} />
        <div className="kz-leader-info">
          <b>{p?.bot ? c?.name : `@${p?.handle ?? ""}`}</b>
          <span className="kz-hp-big" aria-label={`${side.hp} health`}>{side.hp}</span>
          <span className="kz-bond" aria-label={`${side.bond} of ${side.maxBond} Bond`}>
            <b>{side.bond}<small>/{side.maxBond}</small></b>
            <span>{Array.from({ length: Math.max(side.maxBond, 1) }, (_, i) => <i key={i} className={i < side.bond ? "on" : ""} />)}</span>
          </span>
          <span className="kz-burst" title={l ? `${l.burstName}: ${l.burstText}` : ""}>
            <em style={{ width: side.burstUsed ? "0%" : `${(side.burst / (catalog!.kizuna.rules.burstCost || 8)) * 100}%` }} />
            <small>{side.burstUsed ? "Burst spent" : `Burst ${side.burst}/${catalog!.kizuna.rules.burstCost}`}</small>
          </span>
          <span className="ar-dim kz-deck">{side.deck} in deck</span>
        </div>
        {floatFor(targetKey(t)).map((f) => <span key={f.id} className={`kz-float ${f.tone}`}>{f.text}</span>)}
      </div>
    );
  };

  const selectedIsUnit = sel?.kind === "hand" && cardOf(mine.hand?.find((h) => h.uid === sel.uid)?.card ?? "")?.kind === "unit";
  const Board = ({ side, seat }: { side: SideView; seat: number }) => (
    <div className={`kz-board${seat === me ? " mine" : ""}${seat === me && sel?.kind === "hand" && selectedIsUnit ? " dropping" : ""}`}>
      {side.board.map((u) => {
        const c = cardOf(u.card);
        const t: Target = { kind: "unit", uid: u.uid };
        const can = sel ? targetable(t) : false;
        const ready = seat === me && myTurn && canAttack.has(u.uid);
        return (
          <button
            key={u.uid}
            className={`kz-unit house-${c?.house}${can ? " targetable" : ""}${ready ? " ready" : ""}${sel?.kind === "unit" && sel.uid === u.uid ? " selected" : ""}${u.frozen ? " frozen" : ""}${u.keywords.includes("guard") ? " guard" : ""}${u.keywords.includes("stealth") ? " stealth" : ""}`}
            onClick={() => clickUnit(u, seat)}
            title={[c?.name, c?.text, ...u.keywords.map(keywordTip)].filter(Boolean).join("\n")}
          >
            <span className="kz-unit-art">{c && <CardArt id={c.id} name={c.name} />}</span>
            <span className="kz-unit-name">{c?.name}</span>
            <span className="kz-stats">
              <i className="kz-atk">{u.atk}</i>
              <i className={`kz-hp${u.hp < u.maxHp ? " hurt" : ""}`}>{u.hp}</i>
            </span>
            {u.keywords.length > 0 && <span className="kz-kws">{u.keywords.map((k) => <i key={k} title={keywordTip(k)}>{k}</i>)}</span>}
            {floatFor(targetKey(t)).map((f) => <span key={f.id} className={`kz-float ${f.tone}`}>{f.text}</span>)}
          </button>
        );
      })}
      {Array.from({ length: Math.max(0, (catalog!.kizuna.rules.board || 5) - side.board.length) }, (_, i) => <span key={`e${i}`} className="kz-slot" />)}
    </div>
  );

  const selectedCard = sel?.kind === "hand" ? cardOf(mine.hand?.find((h) => h.uid === sel.uid)?.card ?? "") : null;
  const hint = !myTurn
    ? g.over
      ? ""
      : "Their turn…"
    : sel?.kind === "hand"
      ? `Choose a target for ${selectedCard?.name}.`
      : sel?.kind === "unit"
        ? "Choose what to attack."
        : sel?.kind === "burst"
          ? "Choose a target for your Burst."
          : "Play cards, attack, then end your turn.";

  return (
    <div className="kz-match">
      <div className="kz-top">
        <button className="ar-back" onClick={() => (g.over ? onExit() : confirm("Concede this game?") && void act({ type: "concede" }))}>{g.over ? "Leave" : "Concede"}</button>
        {!g.over && <span className={`kz-turn-pill${myTurn ? " mine" : ""}`}>{myTurn ? "Your turn" : "Their turn"}</span>}
        <span className="kz-turn">Turn {g.turn}</span>
        {clock != null && !g.over && <span className={`kz-clock${clock < 15 ? " low" : ""}`}>{clock}s</span>}
      </div>
      <div className="kz-side them">
        <LeaderBox side={theirs} seat={them} />
        <div className="kz-opp-hand" aria-label={`They hold ${theirs.handCount} cards`}>
          {Array.from({ length: theirs.handCount }, (_, i) => <CardBack key={i} />)}
          <span className="kz-opp-count">{theirs.handCount}</span>
        </div>
      </div>
      <Board side={theirs} seat={them} />
      <div className="kz-mid">
        <span className="kz-hint">{hint}</span>
        {error && <span className="ar-error">{error}</span>}
      </div>
      <Board side={mine} seat={me} />
      <div className="kz-side me">
        <LeaderBox side={mine} seat={me} />
        <div className="kz-actions">
          <button className={`ar-btn kz-burst-btn${burstReady && myTurn ? " ready" : ""}`} disabled={!burstReady || !myTurn} onClick={clickBurst} title={leaders.get(mine.leader)?.burstText}>
            {leaders.get(mine.leader)?.burstName ?? "Burst"}
          </button>
          <button className={`ar-btn ar-btn-primary kz-end${myTurn && playableUids.size === 0 && canAttack.size === 0 && !burstReady ? " nudge" : ""}`} disabled={!myTurn} onClick={() => void act({ type: "endTurn" })}>End turn</button>
          {sel && <button className="ar-btn ar-btn-ghost" onClick={() => setSel(null)}>Cancel</button>}
        </div>
      </div>
      <div className="kz-hand" role="list" aria-label="Your hand" style={{ "--n": mine.hand?.length ?? 0 } as React.CSSProperties}>
        {(mine.hand ?? []).map((h, i, arr) => {
          const c = cardOf(h.card);
          if (!c) return null;
          const mid = (arr.length - 1) / 2;
          return (
            <div key={h.uid} role="listitem" className="kz-hand-slot" style={{ "--fan": `${(i - mid) * 3}deg`, "--lift": `${Math.abs(i - mid) * 4}px` } as React.CSSProperties}>
              <Card card={c} playable={myTurn && playableUids.has(h.uid)} dim={myTurn && !playableUids.has(h.uid)} selected={sel?.kind === "hand" && sel.uid === h.uid} onClick={() => clickHand(h.uid)} />
            </div>
          );
        })}
      </div>
      {sel?.kind === "hand" && selectedCard && (
        <div className="kz-preview">
          <Card card={selectedCard} />
          {legal.some((a) => a.type === "play" && a.uid === sel.uid && (a as { target: Target | null }).target == null) ? (
            <div className="ar-row">
              <button className="ar-btn ar-btn-primary" onClick={() => void act(legal.find((a) => a.type === "play" && a.uid === sel.uid)!)}>Play {selectedCard.name}</button>
              <button className="ar-btn ar-btn-ghost" onClick={() => setSel(null)}>Cancel</button>
            </div>
          ) : (
            <p className="kz-preview-hint">Tap a glowing target</p>
          )}
        </div>
      )}
      {log.length > 0 && (
        <ol className="kz-log" aria-label="What happened">
          {log.slice(0, 6).map((l, i) => <li key={i}>{l}</li>)}
        </ol>
      )}
      {banner && (
        <div className={`kz-banner${banner.leader ? " burst" : ""}`}>
          {banner.leader && <Portrait id={banner.leader} name={banner.text} />}
          <b>{banner.text}</b>
        </div>
      )}
      {g.over && (
        <div className="ace-overlay">
          <div className="ar-panel kz-result">
            <Portrait id={mine.leader} name={mine.leader} />
            <p className="ar-eyebrow">{g.reason === "conceded" ? (g.winner === me ? "They conceded" : "You conceded") : g.reason}</p>
            <h2>{g.winner == null ? "Draw" : g.winner === me ? "Victory" : "Defeat"}</h2>
            <p className="ar-dim">{character(mine.leader)?.lines[g.winner === me ? "win" : "lose"]}</p>
            <div className="ar-row">
              {onAgain && <button className="ar-btn ar-btn-primary" onClick={onAgain}>Play again</button>}
              <button className="ar-btn" onClick={onExit}>Back</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
