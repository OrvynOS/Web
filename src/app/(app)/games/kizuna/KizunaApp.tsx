"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { arena, HOUSE_LABEL, type MatchView } from "../arena/api";
import { ArenaProvider, useArena } from "../arena/ArenaProvider";
import { Lobby, prize } from "../arena/Lobby";
import { AgentIdMark, Art, Portrait } from "../arena/Portrait";
import { playMusic, say, sfx } from "../arena/audio";
import { Card } from "./Card";
import { Match } from "./Match";

interface Deck {
  id: string;
  name: string;
  leader: string;
  cards: string[];
}

type Screen =
  | { s: "home" }
  | { s: "pick"; then: "bot" | "quick" | "lobby" }
  | { s: "lobby"; match: MatchView }
  | { s: "match"; id: string; again?: () => void }
  | { s: "decks" }
  | { s: "boards" };

export function KizunaApp() {
  return (
    <ArenaProvider game="kizuna">
      <Kizuna />
    </ArenaProvider>
  );
}

function Kizuna() {
  const { catalog, me, refresh } = useArena();
  const [screen, setScreen] = useState<Screen>({ s: "home" });
  const [leader, setLeader] = useState(me!.player!.character);
  const [deckId, setDeckId] = useState<string>("starter");
  const [decks, setDecks] = useState<Deck[]>([]);
  const [level, setLevel] = useState("normal");
  const [stake, setStake] = useState<number | null>(null);
  const [token, setToken] = useState("usdt");
  const [priv, setPriv] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const rating = me!.ratings.find((r) => r.game === "kizuna");
  const st = catalog!.stakes;

  const loadDecks = useCallback(() => arena<{ decks: Deck[] }>("/kizuna/decks").then((r) => setDecks(r.decks), () => undefined), []);
  useEffect(() => {
    void loadDecks();
  }, [loadDecks]);
  useEffect(() => {
    if (screen.s !== "match") playMusic("menu");
  }, [screen.s]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // back into a game (after a reload, or from the Vyn apps)
    const resume = q.get("match");
    if (resume) {
      setScreen({ s: "match", id: resume });
      return;
    }
    const id = q.get("join");
    if (!id) return;
    arena<MatchView>(`/matches/${id}/join`, { body: { seat: { leader } } }).then(
      (m) => setScreen(m.status === "live" ? { s: "match", id: m.id } : { s: "lobby", match: m }),
      (e) => setError((e as Error).message),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const seat = { leader, deckId: deckId === "starter" ? undefined : deckId };
  const go = useCallback(
    async (then: "bot" | "quick" | "lobby") => {
      setBusy(true);
      setError(null);
      try {
        if (then === "bot") {
          const start = async () => {
            const r = await arena<{ match: MatchView }>("/kizuna/bot", { body: { leader, deckId: seat.deckId, level } });
            setScreen({ s: "match", id: r.match.id, again: () => void start() });
          };
          await start();
        } else if (then === "quick") {
          const m = await arena<MatchView>("/quick", { body: { game: "kizuna", seat } });
          setScreen(m.status === "live" ? { s: "match", id: m.id } : { s: "lobby", match: m });
        } else {
          const m = await arena<MatchView>("/lobbies", { body: { game: "kizuna", stakeUsd: stake ?? undefined, token, private: priv, seat } });
          setScreen({ s: "lobby", match: m });
        }
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [leader, deckId, level, stake, token, priv],
  );

  if (screen.s === "match") {
    return <Match matchId={screen.id} onExit={() => { void refresh(); setScreen({ s: "home" }); }} onAgain={screen.again} />;
  }

  return (
    <div className="ar-shell kizuna">
      <header className="ar-top">
        <Link href="/games" className="ar-back">Games</Link>
        <div className="ar-brand"><span className="ar-logo-kz">KIZUNA</span></div>
        <div className="ar-me">
          <Portrait id={me!.player!.character} name={me!.player!.handle} />
          <div>
            <b>@{me!.player!.handle}<AgentIdMark on={me!.player!.agentId} handle={me!.player!.handle} /></b>
            <span>{rating ? `${rating.rank} · ${rating.rating}` : "Unranked"}</span>
          </div>
        </div>
      </header>
      {error && <p className="ar-error ar-banner">{error}</p>}

      {screen.s === "home" && (
        <div className="ace-home">
          <section className="ace-hero kz-hero">
            <div className="ace-hero-img"><Art src="/arena/scenes/kizuna-hero.webp" alt="" label="Kizuna" className="ace-hero-art" /></div>
            <div className="ace-hero-copy">
              <p className="ar-eyebrow">Kizuna · the card game of bonds</p>
              <h1>Lead your house. Bond your units. Unleash your Burst.</h1>
              <p className="ar-dim">Four houses, eight leaders, one Kizuna Burst a game. Duel the cast, duel people for rank, or stake on yourself.</p>
              <div className="ar-row">
                <button className="ar-btn ar-btn-primary ar-btn-lg" onClick={() => setScreen({ s: "pick", then: "bot" })}>Duel the cast</button>
                <button className="ar-btn ar-btn-lg" onClick={() => setScreen({ s: "pick", then: "quick" })}>Quick match</button>
              </div>
            </div>
          </section>
          <section className="ar-modes">
            <button className="ar-mode" onClick={() => setScreen({ s: "pick", then: "lobby" })}>
              <b>Challenge</b>
              <span>Open a duel for a friend, free or staked, and send the link.</span>
            </button>
            <button className="ar-mode" onClick={() => setScreen({ s: "decks" })}>
              <b>Decks</b>
              <span>Build 30-card decks for any leader from their house and neutral cards.</span>
            </button>
            <button className="ar-mode" onClick={() => setScreen({ s: "boards" })}>
              <b>Leaderboard</b>
              <span>The best duellists on Orvyn.</span>
            </button>
          </section>
          <HowToPlay />
          <OpenDuels onJoin={(m) => setScreen(m.status === "live" ? { s: "match", id: m.id } : { s: "lobby", match: m })} seat={seat} />
        </div>
      )}

      {screen.s === "pick" && (
        <div className="kz-pick">
          <h2>Choose your leader</h2>
          <div className="kz-leaders">
            {catalog!.kizuna.leaders.map((l) => {
              const c = catalog!.cast.find((x) => x.id === l.id)!;
              return (
                <button
                  key={l.id}
                  className={`kz-leader-pick house-${l.house}${leader === l.id ? " on" : ""}`}
                  onClick={() => {
                    setLeader(l.id);
                    setDeckId("starter");
                    sfx.click();
                    say(l.id, "select");
                  }}
                  aria-pressed={leader === l.id}
                >
                  <Portrait id={l.id} name={c.name} />
                  <b>{c.name}</b>
                  <span>{HOUSE_LABEL[l.house]}</span>
                </button>
              );
            })}
          </div>
          {(() => {
            const l = catalog!.kizuna.leaders.find((x) => x.id === leader)!;
            const c = catalog!.cast.find((x) => x.id === leader)!;
            const mine = decks.filter((d) => d.leader === leader);
            return (
              <div className="ar-panel kz-pick-detail">
                <div>
                  <p className="ar-eyebrow">{c.title} · House {HOUSE_LABEL[l.house]}</p>
                  <h3>{l.burstName}</h3>
                  <p className="ar-dim">{l.burstText}</p>
                  <p>{c.bio}</p>
                </div>
                <div className="kz-pick-opts">
                  <label className="ar-select">
                    <span>Deck</span>
                    <select value={deckId} onChange={(e) => setDeckId(e.target.value)}>
                      <option value="starter">{HOUSE_LABEL[l.house]} starter</option>
                      {mine.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </label>
                  {screen.then === "bot" && (
                    <div className="ar-seg" role="radiogroup" aria-label="Bot skill">
                      {catalog!.botLevels.map((x) => <button key={x} className={level === x ? "on" : ""} onClick={() => setLevel(x)}>{x}</button>)}
                    </div>
                  )}
                  {screen.then === "lobby" && (
                    <>
                      <div className="ar-seg ar-seg-wrap">
                        <button className={stake == null ? "on" : ""} onClick={() => setStake(null)}>Free</button>
                        {st.stakesUsd.map((s) => <button key={s} disabled={!st.enabled} className={stake === s ? "on" : ""} onClick={() => setStake(s)}>${s}</button>)}
                      </div>
                      {!st.enabled && <small className="ar-dim">Staked duels open soon.</small>}
                      {stake != null && (
                        <>
                          <div className="ar-seg">{st.tokens.map((x) => <button key={x} className={token === x ? "on" : ""} onClick={() => setToken(x)}>{x.toUpperCase()}</button>)}</div>
                          <p className="ar-dim">You each stake ${stake}. The winner takes ${prize(stake, 2, st.feeBps)}.</p>
                        </>
                      )}
                      <label className="ar-check">
                        <input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} />
                        <span>Private: link only</span>
                      </label>
                    </>
                  )}
                  <div className="ar-row">
                    <button className="ar-btn ar-btn-primary ar-btn-lg" disabled={busy} onClick={() => void go(screen.then)}>
                      {screen.then === "bot" ? "Start duel" : screen.then === "quick" ? "Find an opponent" : "Open challenge"}
                    </button>
                    <button className="ar-btn ar-btn-ghost" onClick={() => setScreen({ s: "home" })}>Back</button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {screen.s === "lobby" && (
        <div className="ar-narrow">
          <Lobby initial={screen.match} onLive={(m) => setScreen({ s: "match", id: m.id })} onLeave={() => setScreen({ s: "home" })} />
        </div>
      )}

      {screen.s === "decks" && <Decks decks={decks} onSaved={loadDecks} onBack={() => setScreen({ s: "home" })} />}
      {screen.s === "boards" && <Board onBack={() => setScreen({ s: "home" })} />}
    </div>
  );
}

function HowToPlay() {
  return (
    <section className="ar-panel kz-how">
      <h2>How to play</h2>
      <ol>
        <li><b>Bond</b> is what cards cost. You get one more each turn, up to 10.</li>
        <li><b>Units</b> fight on your board of five. They attack from your next turn (Swift units attack at once). Enemy <b>Guards</b> must be attacked first.</li>
        <li><b>Linked</b> abilities wake up while you have another unit of the same house: that&apos;s the bond.</li>
        <li>Your <b>Kizuna Burst</b> fills as your leader is hurt and your units fall. At 8 your leader unleashes it, once a game.</li>
        <li>Bring the other leader from 25 to 0 to win.</li>
      </ol>
    </section>
  );
}

function OpenDuels({ onJoin, seat }: { onJoin: (m: MatchView) => void; seat: { leader: string; deckId?: string } }) {
  const [list, setList] = useState<MatchView[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const load = () => arena<{ lobbies: MatchView[] }>("/lobbies?game=kizuna").then((r) => setList(r.lobbies), () => undefined);
    void load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);
  if (!list.length) return null;
  return (
    <section className="ar-lobbies">
      <h2>Open challenges</h2>
      {error && <p className="ar-error">{error}</p>}
      <div className="ar-lobby-list">
        {list.map((m) => (
          <button key={m.id} className="ar-lobby-row" onClick={async () => {
            try {
              onJoin(await arena<MatchView>(`/matches/${m.id}/join`, { body: { seat } }));
            } catch (e) {
              setError((e as Error).message);
            }
          }}>
            <Portrait id={m.players[0]?.character ?? "akane"} name={m.players[0]?.handle ?? ""} />
            <b>@{m.players[0]?.handle}</b>
            <span className={m.stakeUsd ? "ar-chip sky" : "ar-chip"}>{m.stakeUsd ? `$${m.stakeUsd} stake` : "Free"}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Decks({ decks, onSaved, onBack }: { decks: Deck[]; onSaved: () => Promise<void> | void; onBack: () => void }) {
  const { catalog } = useArena();
  const k = catalog!.kizuna;
  const [editing, setEditing] = useState<Deck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of editing?.cards ?? []) m.set(c, (m.get(c) ?? 0) + 1);
    return m;
  }, [editing]);
  if (!editing) {
    return (
      <div className="kz-decks">
        <div className="ar-section-head">
          <h2>Your decks</h2>
          <button className="ar-btn ar-btn-primary" onClick={() => setEditing({ id: "", name: "New deck", leader: k.leaders[0].id, cards: [...k.leaders[0].deck] })}>New deck</button>
        </div>
        {decks.length === 0 && <p className="ar-dim">No decks yet. Every leader comes with a starter deck; build your own from their house and the neutral cards.</p>}
        <div className="kz-deck-list">
          {decks.map((d) => (
            <button key={d.id} className="ar-lobby-row" onClick={() => setEditing({ ...d })}>
              <Portrait id={d.leader} name={d.leader} />
              <b>{d.name}</b>
              <span>{d.cards.length} cards</span>
            </button>
          ))}
        </div>
        <button className="ar-btn ar-btn-ghost" onClick={onBack}>Back</button>
      </div>
    );
  }
  const house = k.leaders.find((l) => l.id === editing.leader)!.house;
  const pool = k.cards.filter((c) => !c.token && (c.house === house || c.house === "neutral")).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  const size = k.rules.deckSize || 30;
  const max = k.rules.maxCopies || 3;
  const add = (id: string) => {
    if (editing.cards.length >= size || (counts.get(id) ?? 0) >= max) return;
    sfx.card();
    setEditing({ ...editing, cards: [...editing.cards, id] });
  };
  const remove = (id: string) => {
    const i = editing.cards.lastIndexOf(id);
    if (i < 0) return;
    const next = [...editing.cards];
    next.splice(i, 1);
    setEditing({ ...editing, cards: next });
  };
  const save = async () => {
    setError(null);
    try {
      const body = { name: editing.name, leader: editing.leader, cards: editing.cards };
      if (editing.id) await arena(`/kizuna/decks/${editing.id}`, { method: "PUT", body });
      else await arena("/kizuna/decks", { body });
      await onSaved();
      setEditing(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const del = async () => {
    if (editing.id) await arena(`/kizuna/decks/${editing.id}`, { method: "DELETE" });
    await onSaved();
    setEditing(null);
  };
  return (
    <div className="kz-builder">
      <div className="ar-panel kz-builder-head">
        <input className="ar-input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value.slice(0, 40) })} aria-label="Deck name" />
        <label className="ar-select">
          <span>Leader</span>
          <select value={editing.leader} onChange={(e) => {
            const l = k.leaders.find((x) => x.id === e.target.value)!;
            setEditing({ ...editing, leader: l.id, cards: l.house === house ? editing.cards : [...l.deck] });
          }}>
            {k.leaders.map((l) => <option key={l.id} value={l.id}>{catalog!.cast.find((c) => c.id === l.id)?.name} ({HOUSE_LABEL[l.house]})</option>)}
          </select>
        </label>
        <span className={`ar-chip${editing.cards.length === size ? " ok" : ""}`}>{editing.cards.length}/{size}</span>
        <button className="ar-btn ar-btn-primary" disabled={editing.cards.length !== size} onClick={save}>Save</button>
        {editing.id && <button className="ar-btn ar-btn-ghost" onClick={del}>Delete</button>}
        <button className="ar-btn ar-btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
      </div>
      {error && <p className="ar-error">{error}</p>}
      <p className="ar-dim">Tap a card to add it (up to {max} of each); tap it in the list to take it out.</p>
      <div className="kz-builder-body">
        <div className="kz-pool">
          {pool.map((c) => <Card key={c.id} card={c} count={counts.get(c.id) ?? 0} playable={(counts.get(c.id) ?? 0) < max && editing.cards.length < size} onClick={() => add(c.id)} />)}
        </div>
        <ol className="kz-decklist">
          {[...counts.entries()].sort((a, b) => (k.cards.find((c) => c.id === a[0])?.cost ?? 0) - (k.cards.find((c) => c.id === b[0])?.cost ?? 0)).map(([id, n]) => {
            const c = k.cards.find((x) => x.id === id)!;
            return (
              <li key={id}>
                <button onClick={() => remove(id)}>
                  <span className="kz-cost">{c.cost}</span>
                  <b>{c.name}</b>
                  <span className="mono">×{n}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function Board({ onBack }: { onBack: () => void }) {
  const [rows, setRows] = useState<{ place: number; handle: string; agentId?: boolean; rating: number; rank: string; wins: number; losses: number; character: string }[] | null>(null);
  useEffect(() => {
    void arena<{ players: NonNullable<typeof rows> }>("/leaderboard?game=kizuna").then((r) => setRows(r.players), () => setRows([]));
  }, []);
  return (
    <div className="ar-narrow">
      <div className="ar-panel">
        <h2>Leaderboard</h2>
        {!rows ? <div className="ar-spinner" /> : rows.length === 0 ? <p className="ar-dim">No ranked duels yet.</p> : (
          <ol className="ar-board">
            {rows.map((r) => (
              <li key={r.handle}><span className="mono">{r.place}</span><Portrait id={r.character} name={r.handle} /><b>@{r.handle}<AgentIdMark on={r.agentId} handle={r.handle} /></b><span>{r.rank}</span><span className="mono">{r.wins}–{r.losses}</span><span className="mono">{r.rating}</span></li>
            ))}
          </ol>
        )}
      </div>
      <button className="ar-btn ar-btn-ghost" onClick={onBack}>Back</button>
    </div>
  );
}
