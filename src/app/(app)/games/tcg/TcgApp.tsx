"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import { arena, type MatchView } from "../arena/api";
import { ArenaProvider, useArena } from "../arena/ArenaProvider";
import { playMusic, sfx } from "../arena/audio";
import { Lobby } from "../arena/Lobby";
import { AgentIdMark, Art, Portrait } from "../arena/Portrait";
import { Table } from "./Table";
import { TcgCard } from "./TcgCard";

interface Deck { id: string; name: string; cards: string[] }
interface Mission { id: string; daily: boolean; goal: number; done: number; xp: number; text: string; claimed: boolean }
interface Home { core: number; level: number; xp: number; xpPerLevel: number; capsule: { cost: number; cards: number; untilEpic: number | null }; staking: { open: boolean; minimum: number; staked: number | null; perDay: number | null }; cards: Record<string, number>; starter: string[]; missions: Mission[]; decks: Deck[]; live: string | null }
interface Capsule { cards: { card: string; new: boolean }[]; cost: number; core: number }

const TABS = ["Play", "Duel", "Collection", "Decks", "Missions", "Leaderboard", "Capsules"] as const;
type Tab = (typeof TABS)[number];

export function TcgApp() {
  return (
    <ArenaProvider game="tcg">
      <Tcg />
    </ArenaProvider>
  );
}

function Tcg() {
  const { me, refresh, catalog } = useArena();
  const [tab, setTab] = useState<Tab>("Play");
  const [home, setHome] = useState<Home | null>(null);
  const [match, setMatch] = useState<string | null>(null);
  const [lobby, setLobby] = useState<MatchView | null>(null);
  const [deckId, setDeckId] = useState("starter");
  const [level, setLevel] = useState("normal");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const rating = me!.ratings.find((r) => r.game === "tcg");

  const load = useCallback(() => arena<Home>("/tcg").then(setHome, (e: Error) => setError(e.message)), []);
  const run = useCallback(async (f: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);
  const enter = useCallback((m: MatchView) => {
    if (m.status === "live") setMatch(m.id);
    else setLobby(m);
  }, []);

  useEffect(() => {
    void load();
    const q = new URLSearchParams(window.location.search);
    const resume = q.get("match");
    const join = q.get("join");
    if (resume) setMatch(resume);
    else if (join) void run(async () => enter(await arena<MatchView>(`/matches/${join}/join`, { body: { seat: {} } })));
  }, [load, run, enter]);

  useEffect(() => playMusic(match ? "tcg" : "menu"), [match]);

  if (match)
    return (
      <Table
        key={match}
        id={match}
        onExit={() => {
          setMatch(null);
          // so a reload doesn't go back to a finished match
          window.history.replaceState(null, "", window.location.pathname);
          void load();
          void refresh();
        }}
      />
    );

  const deck = home?.decks.some((d) => d.id === deckId) ? deckId : "starter";
  const seat = { deckId: deck };
  const DeckPicker = (
    <label className="ar-select"><span>Deck</span>
      <select value={deck} onChange={(e) => setDeckId(e.target.value)}>
        <option value="starter">Starter deck</option>
        {home?.decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
    </label>
  );
  const bot = () => run(async () => setMatch((await arena<{ id: string }>("/tcg/bot", { body: { deckId: deck, level } })).id));
  const ready = home?.missions.filter((m) => !m.claimed && m.done >= m.goal).length ?? 0;

  return (
    <div className="ar-shell tcg">
      <header className="ar-top">
        <Link href="/games" className="ar-back">Games</Link>
        <div className="ar-brand"><span className="ar-logo-kz">ORVYN TCG</span></div>
        <div className="ar-me">
          <span className="ar-chip sky">{home?.core ?? "–"} CORE</span>
          <Portrait id={me!.player!.character} name={me!.player!.handle} />
          <div><b>@{me!.player!.handle}<AgentIdMark on={me!.player!.agentId} handle={me!.player!.handle} /></b><span>{home ? `Level ${home.level}` : ""}{rating ? ` · ${rating.rank} ${rating.rating}` : " · Unranked"}</span></div>
        </div>
      </header>
      <nav className="tc-tabs" aria-label="Orvyn TCG">
        {TABS.map((x) => (
          <button key={x} type="button" aria-current={tab === x ? "page" : undefined} className={tab === x ? "on" : ""} disabled={!!lobby} onClick={() => { sfx.click(); setError(null); setTab(x); }}>
            {x}{x === "Missions" && ready > 0 && <i aria-label={`${ready} to claim`}>{ready}</i>}
          </button>
        ))}
      </nav>
      {error && <p className="ar-error ar-banner" role="alert">{error}</p>}
      {home?.live && !lobby && <div className="ar-banner tc-live"><span>You have a match under way.</span><button className="ar-btn ar-btn-primary" onClick={() => setMatch(home.live)}>Go back to it</button></div>}

      {lobby ? (
        <div className="ar-narrow">
          <Lobby key={lobby.id} initial={lobby} onLive={(m) => { setLobby(null); setMatch(m.id); }} onLeave={() => setLobby(null)} />
          {lobby.config.quick && <p className="ar-dim">Looking for up to 90 seconds. If nobody&apos;s free, you can play a bot instead.</p>}
        </div>
      ) : !home ? (
        !error && <div className="ar-spinner" aria-label="Loading" />
      ) : tab === "Play" ? (
        <div className="tc-two">
          <div className="tc-key"><Art src="/arena/scenes/tcg-hero.webp" alt="Vyn, two agents and their drones above the Grid" label="Orvyn TCG" className="ace-hero-art" /></div>
          <section className="ar-panel tc-hero">
            <p className="ar-eyebrow">Play</p>
            <h1>Battle a random player</h1>
            <p className="ar-dim">A ranked match against whoever&apos;s free.</p>
            {DeckPicker}
            <button className="ar-btn ar-btn-primary ar-btn-lg" disabled={busy} onClick={() => void run(async () => enter(await arena<MatchView>("/quick", { body: { game: "tcg", seat } })))}>Find a match</button>
            <hr />
            <p className="ar-dim">Or practise against a bot. It isn&apos;t ranked.</p>
            <div className="ar-row">
              <div className="ar-seg" role="group" aria-label="Bot skill">{catalog!.botLevels.map((l) => <button key={l} className={level === l ? "on" : ""} aria-pressed={level === l} onClick={() => setLevel(l)}>{l}</button>)}</div>
              <button className="ar-btn" disabled={busy} onClick={() => void bot()}>Play a bot</button>
            </div>
          </section>
          <Rules />
        </div>
      ) : tab === "Duel" ? (
        <div className="tc-two">
          <section className="ar-panel">
            <p className="ar-eyebrow">Duel</p>
            <h1>Battle a friend</h1>
            <p className="ar-dim">Open a duel and send the link. Only someone with the link can join, and it isn&apos;t ranked.</p>
            {DeckPicker}
            <button className="ar-btn ar-btn-primary ar-btn-lg" disabled={busy} onClick={() => void run(async () => enter(await arena<MatchView>("/lobbies", { body: { game: "tcg", private: true, seat } })))}>Open a duel</button>
          </section>
          <Rules />
        </div>
      ) : tab === "Collection" ? (
        <Collection home={home} />
      ) : tab === "Decks" ? (
        <Decks home={home} run={run} busy={busy} reload={load} />
      ) : tab === "Missions" ? (
        <div className="tc-two">
          {[true, false].map((daily) => (
            <section key={String(daily)} className="ar-panel">
              <h2>{daily ? "Today" : "Milestones"}</h2>
              {daily && <p className="ar-dim">Level {home.level}: {home.xp} of {home.xpPerLevel} XP</p>}
              {home.missions.filter((m) => m.daily === daily).map((m) => (
                <div key={m.id} className="tc-mission">
                  <div>
                    <b>{m.text}</b>
                    <progress max={m.goal} value={m.done} aria-label={m.text} />
                    <span>{m.done}/{m.goal} · {m.xp} XP</span>
                  </div>
                  <button className={m.claimed || m.done < m.goal ? "ar-btn" : "ar-btn ar-btn-primary"} disabled={busy || m.claimed || m.done < m.goal} onClick={() => void run(async () => { await arena(`/tcg/missions/${m.id}/claim`, { method: "POST" }); sfx.win(); await load(); })}>{m.claimed ? "Claimed" : "Claim"}</button>
                </div>
              ))}
              <p className="ar-fine">{daily ? "New every day at 00:00 UTC; claim before then. " : ""}Matches count once they reach round 3.</p>
            </section>
          ))}
        </div>
      ) : tab === "Leaderboard" ? (
        <Ranks />
      ) : (
        <Capsules home={home} busy={busy} run={run} onOpened={(c) => setHome((h) => h && { ...h, core: c.core })} reload={load} />
      )}
    </div>
  );
}

function Rules() {
  const t = useArena().catalog!.tcg;
  return (
    <section className="ar-panel kz-how">
      <h2>How to play</h2>
      <ol>
        <li>Take the <b>Grid</b>: five nodes worth {t.nodes.join(", ")} signal.</li>
        <li>You get as much <b>energy</b> as the round number each turn, and a card. Put agents and drones on nodes, up to {t.perNode} on each. <b>Protocols</b> act once.</li>
        <li><b>Drones</b> can move one node a turn, from the turn after you play them.</li>
        <li><b>Power</b> is strength and health. At 0, a unit is gone.</li>
        <li>After both turns of a round, whoever has more power on a node scores it. Who goes first swaps every round.</li>
        <li>Be ahead when someone reaches <b>{t.target}</b>, or after round {t.rounds}.</li>
      </ol>
    </section>
  );
}

function Collection({ home }: { home: Home }) {
  const { cards } = useArena().catalog!.tcg;
  const [rarity, setRarity] = useState("all");
  const shown = cards.filter((c) => rarity === "all" || c.rarity === rarity).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  return (
    <section className="tc-section">
      <div className="ar-section-head">
        <h2>{Object.keys(home.cards).length} of {cards.length} cards</h2>
        <div className="ar-seg ar-seg-wrap" role="group" aria-label="Rarity">{["all", "common", "rare", "epic", "legendary"].map((r) => <button key={r} className={rarity === r ? "on" : ""} aria-pressed={rarity === r} onClick={() => setRarity(r)}>{r}</button>)}</div>
      </div>
      <div className="tc-cards">
        {shown.map((c) => {
          const n = home.cards[c.id] ?? 0;
          return <TcgCard key={c.id} card={c} dim={!n} note={n ? `${n}/${c.max}` : "Not found yet"} label={n ? `You have ${n} of ${c.max}.` : "Not found yet."} />;
        })}
      </div>
    </section>
  );
}

function Decks({ home, run, busy, reload }: { home: Home; run: (f: () => Promise<unknown>) => Promise<void>; busy: boolean; reload: () => Promise<void> }) {
  const t = useArena().catalog!.tcg;
  const [edit, setEdit] = useState<Deck | null>(null);
  const [sure, setSure] = useState(false);
  const defs = useMemo(() => new Map(t.cards.map((c) => [c.id, c])), [t]);
  const open = (d: Deck) => {
    setSure(false);
    setEdit(d);
  };
  if (!edit)
    return (
      <section className="tc-section ar-narrow">
        <div className="ar-section-head"><h2>Your decks</h2><button className="ar-btn ar-btn-primary" onClick={() => open({ id: "", name: "New deck", cards: [...home.starter] })}>New deck</button></div>
        {home.decks.length === 0 && <p className="ar-dim">You have the starter deck. Make your own from the cards you collect: {t.deckSize} cards, two of each at most, one for legendaries.</p>}
        {home.decks.map((d) => <button key={d.id} className="ar-lobby-row" onClick={() => open({ ...d })}><b>{d.name}</b><span>Edit</span></button>)}
      </section>
    );
  const count = (id: string) => edit.cards.filter((x) => x === id).length;
  const full = edit.cards.length >= t.deckSize;
  const pool = t.cards.filter((c) => home.cards[c.id]).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  const inDeck = [...new Set(edit.cards)].sort((a, b) => defs.get(a)!.cost - defs.get(b)!.cost);
  const done = () => run(async () => { await reload(); setEdit(null); });
  return (
    <section className="tc-section">
      <div className="ar-panel kz-builder-head">
        <input className="ar-input" value={edit.name} maxLength={40} aria-label="Deck name" onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
        <span className={`ar-chip${edit.cards.length === t.deckSize ? " ok" : ""}`}>{edit.cards.length}/{t.deckSize}</span>
        <button className="ar-btn ar-btn-primary" disabled={busy || edit.cards.length !== t.deckSize || !edit.name.trim()} onClick={() => void run(async () => { await arena(`/tcg/decks${edit.id ? `/${edit.id}` : ""}`, { method: edit.id ? "PUT" : "POST", body: { name: edit.name, cards: edit.cards } }); await done(); })}>Save</button>
        {edit.id && <button className="ar-btn" disabled={busy} onClick={() => (sure ? void run(async () => { await arena(`/tcg/decks/${edit.id}`, { method: "DELETE" }); await done(); }) : setSure(true))}>{sure ? "Yes, delete it" : "Delete"}</button>}
        <button className="ar-btn ar-btn-ghost" onClick={() => setEdit(null)}>Cancel</button>
      </div>
      <div className="kz-builder-body">
        <div className="tc-cards">
          {pool.map((c) => {
            const limit = Math.min(home.cards[c.id], c.max);
            const n = count(c.id);
            const ok = !full && n < limit;
            return <TcgCard key={c.id} card={c} dim={!ok} note={`${n}/${limit}`} label={`${n} of ${limit} in the deck.${ok ? " Add one." : ""}`} onClick={() => { if (ok) { sfx.card(); setEdit({ ...edit, cards: [...edit.cards, c.id] }); } }} />;
          })}
        </div>
        <ol className="kz-decklist">
          {inDeck.map((id) => <li key={id}><button aria-label={`Take out one ${defs.get(id)!.name}`} onClick={() => { const i = edit.cards.lastIndexOf(id); setEdit({ ...edit, cards: edit.cards.filter((_, x) => x !== i) }); }}><span className="kz-cost">{defs.get(id)!.cost}</span><b>{defs.get(id)!.name}</b><span>×{count(id)}</span></button></li>)}
        </ol>
      </div>
    </section>
  );
}

function Ranks() {
  const [rows, setRows] = useState<{ place: number; handle: string; agentId?: boolean; rating: number; rank: string; wins: number; losses: number; character: string }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    arena<{ players: NonNullable<typeof rows> }>("/leaderboard?game=tcg").then((r) => setRows(r.players), (e: Error) => setError(e.message));
  }, []);
  return (
    <section className="ar-panel ar-narrow">
      <h2>Leaderboard</h2>
      <p className="ar-fine">Ranked by PLAY matches.</p>
      {error ? <p className="ar-error">{error}</p> : !rows ? <div className="ar-spinner" aria-label="Loading" /> : rows.length === 0 ? <p className="ar-dim">Nobody&apos;s ranked yet. Win a match in PLAY to be first.</p> : (
        <ol className="ar-board">{rows.map((r) => <li key={r.handle}><span className="mono">{r.place}</span><Portrait id={r.character} name={r.handle} /><b>@{r.handle}<AgentIdMark on={r.agentId} handle={r.handle} /></b><span>{r.rank} · {r.wins}–{r.losses}</span><span className="mono">{r.rating}</span></li>)}</ol>
      )}
    </section>
  );
}

function Capsules({ home, run, busy, onOpened, reload }: { home: Home; run: (f: () => Promise<unknown>) => Promise<void>; busy: boolean; onOpened: (c: Capsule) => void; reload: () => Promise<void> }) {
  const t = useArena().catalog!.tcg;
  const [got, setGot] = useState<Capsule | null>(null);
  // one key per opening, kept until it succeeds: a retry after a lost connection can't charge twice
  const [key, setKey] = useState(() => crypto.randomUUID());
  const odds = t.capsule.odds;
  const last = odds.slice(1);
  const sum = last.reduce((n, o) => n + o.perThousand, 0);
  const pct = (x: number) => `${Number((x * 100).toFixed(1))}%`;
  const open = () =>
    run(async () => {
      const c = await arena<Capsule>("/tcg/capsules", { body: { key } });
      setKey(crypto.randomUUID());
      setGot(c);
      onOpened(c);
      sfx.burst();
      await reload();
    });
  const cap = home.capsule;
  const complete = cap.cost === 0;
  return (
    <div className="tc-two">
      <section className="ar-panel tc-capsule">
        <div className="tc-pod" aria-hidden><i /></div>
        <h1>{complete ? "You have every card" : "Capsule"}</h1>
        {!complete && (
          <>
            <p className="ar-dim">{cap.cards} {cap.cards === 1 ? "card" : "cards"}, always ones you can still use.{cap.untilEpic != null && ` You'll have an epic or legendary within ${cap.untilEpic} ${cap.untilEpic === 1 ? "capsule" : "capsules"}.`}</p>
            <button className="ar-btn ar-btn-primary ar-btn-lg" disabled={busy || home.core < cap.cost} onClick={() => void open()}>Open for {cap.cost} CORE</button>
            {home.core < cap.cost && <p className="ar-dim">You have {home.core} CORE. Stake ORVYN to earn more.</p>}
          </>
        )}
      </section>
      {got && (
        <section className="tc-pull" aria-live="polite" aria-label="What you got">
          {got.cards.map((g, i) => {
            const c = t.cards.find((x) => x.id === g.card);
            const note = g.new ? "New" : "Second copy";
            return c && <TcgCard key={`${key}-${i}`} card={c} note={note} label={note} />;
          })}
        </section>
      )}
      <Staking home={home} run={run} busy={busy} reload={reload} />
      <section className="ar-panel">
        <h2>Odds</h2>
        <table className="tc-odds">
          <thead><tr><th scope="col">Rarity</th><th scope="col">First {t.capsule.cards - 1} cards, each</th><th scope="col">Last card</th></tr></thead>
          <tbody>{odds.map((o, i) => <tr key={o.rarity}><th scope="row">{o.rarity}</th><td>{pct(o.perThousand / 1000)}</td><td>{i === 0 ? "–" : pct(o.perThousand / sum)}</td></tr>)}</tbody>
        </table>
        <p className="ar-fine">You never get a copy a deck can&apos;t use. Cards of a rarity are equally likely among the ones you can still use; once you have them all, the next rarer ones take their place, or else the rarest you&apos;re missing. If the guarantee is due and the first {t.capsule.cards - 1} cards have no epic or legendary, the last is epic ({pct(odds[2].perThousand / (odds[2].perThousand + odds[3].perThousand))}) or legendary ({pct(odds[3].perThousand / (odds[2].perThousand + odds[3].perThousand))}). With fewer than {t.capsule.cards} cards to find, a capsule holds just those and costs less.</p>
        <p className="ar-fine">CORE and cards stay with your account: they can&apos;t be transferred, sold or cashed out.</p>
      </section>
    </div>
  );
}

/** CORE comes from staking ORVYN, from the player's own wallet. */
function Staking({ home, run, busy, reload }: { home: Home; run: (f: () => Promise<unknown>) => Promise<void>; busy: boolean; reload: () => Promise<void> }) {
  const { sendCalls } = useWallet();
  const { starting } = useArena().catalog!.tcg.capsule;
  const [amount, setAmount] = useState("");
  const s = home.staking;
  const n = Number(amount);
  const valid = Number.isInteger(n) && n > 0;
  const go = (action: "stake" | "unstake") =>
    run(async () => {
      const c = await arena<{ calls: UnsignedCall[] }>("/tcg/staking", { body: { action, amount: n } });
      await sendCalls(c.calls);
      setAmount("");
      await reload();
    });
  return (
    <section className="ar-panel">
      <h2>CORE</h2>
      <p className="ar-dim">CORE buys cards. You start with {starting}, and earn more only by staking ORVYN.</p>
      <p className="ar-dim">CORE a day is the square root of your staked ORVYN, divided by 10: 10,000 earns 10, and 1,000,000 earns 100. The minimum is {s.minimum.toLocaleString("en-US")}.</p>
      {!s.open ? (
        <><button className="ar-btn" disabled>Stake ORVYN</button><p className="ar-fine">Staking opens when ORVYN launches.</p></>
      ) : (
        <>
          <p><b>{s.staked == null ? "—" : s.staked.toLocaleString("en-US")}</b> ORVYN staked, earning <b>{s.perDay == null ? "—" : s.perDay.toLocaleString("en-US", { maximumFractionDigits: 1 })}</b> CORE a day</p>
          <input className="ar-input" type="number" min={1} step={1} inputMode="numeric" aria-label="ORVYN" placeholder="ORVYN" value={amount} onChange={(e) => setAmount(e.target.value)} />
          {valid && (s.staked ?? 0) + n < s.minimum && <p className="ar-fine">You won&apos;t earn until you have {s.minimum.toLocaleString("en-US")} ORVYN staked.</p>}
          <div className="ar-row">
            <button className="ar-btn ar-btn-primary" disabled={busy || !valid} onClick={() => void go("stake")}>Stake</button>
            <button className="ar-btn" disabled={busy || !valid || n > (s.staked ?? 0)} onClick={() => void go("unstake")}>Unstake</button>
          </div>
          <p className="ar-fine">Unstake at any time. Staking earns CORE only, never money, and you keep the CORE you&apos;ve earned.</p>
        </>
      )}
    </section>
  );
}
