"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { arena, type CarSpec, type MatchView, type SoloSetup } from "../arena/api";
import { ArenaProvider, useArena } from "../arena/ArenaProvider";
import { Lobby, prize } from "../arena/Lobby";
import { AgentIdMark, Art, Portrait } from "../arena/Portrait";
import { playMusic, say, sfx } from "../arena/audio";
import { showroom } from "./cars3d";
import { Race } from "./Race";

const PAINTS = ["#e8eef5", "#ffffff", "#0b0d10", "#8bc8ff", "#3a4150", "#c9ced6", "#1f6fb2", "#9fb3c8"];

type Screen =
  | { s: "home" }
  | { s: "garage"; then: "solo" | "quick" | "lobby" }
  | { s: "tracks"; then: "solo" | "lobby" }
  | { s: "lobby-new"; track: string }
  | { s: "lobby"; match: MatchView }
  | { s: "race-solo"; solo: SoloSetup; again: () => void }
  | { s: "race-online"; matchId: string }
  | { s: "boards" };

export function AceApp() {
  return (
    <ArenaProvider game="ace">
      <Ace />
    </ArenaProvider>
  );
}

function Ace() {
  const { catalog, me, refresh } = useArena();
  const [screen, setScreen] = useState<Screen>({ s: "home" });
  const [car, setCar] = useState(me!.player!.car);
  const [paint, setPaint] = useState(me!.player!.paint);
  const [level, setLevel] = useState("normal");
  const [bots, setBots] = useState(5);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cat = catalog!;
  const rating = me!.ratings.find((r) => r.game === "ace");

  useEffect(() => {
    if (screen.s === "home" || screen.s === "garage" || screen.s === "tracks") playMusic("menu");
  }, [screen.s]);

  // an invite link: ?join=<match>
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const resume = q.get("race");
    if (resume) {
      setScreen({ s: "race-online", matchId: resume });
      return;
    }
    const id = q.get("join");
    if (!id) return;
    arena<MatchView>(`/matches/${id}/join`, { body: { seat: { car, paint } } }).then(
      (m) => setScreen(m.status === "live" ? { s: "race-online", matchId: m.id } : { s: "lobby", match: m }),
      (e) => setError((e as Error).message),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveLook = useCallback(async (c: string, p: string) => {
    try {
      await arena("/me", { method: "PUT", body: { car: c, paint: p } });
    } catch {}
  }, []);

  const startSolo = useCallback(
    async (track: string) => {
      setBusy(true);
      setError(null);
      try {
        const r = await arena<{ solo: SoloSetup }>("/ace/solo", { body: { track, car, paint, bots, level } });
        setScreen({ s: "race-solo", solo: r.solo, again: () => void startSolo(track) });
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [car, paint, bots, level],
  );

  const quick = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const m = await arena<MatchView>("/quick", { body: { game: "ace", seat: { car, paint } } });
      setScreen(m.status === "live" ? { s: "race-online", matchId: m.id } : { s: "lobby", match: m });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [car, paint]);

  if (screen.s === "race-solo") {
    return <Race kind="solo" solo={screen.solo} cars={cat.cars} onExit={() => { void refresh(); setScreen({ s: "home" }); }} onAgain={screen.again} />;
  }
  if (screen.s === "race-online") {
    return <Race kind="online" matchId={screen.matchId} cars={cat.cars} onExit={() => { void refresh(); setScreen({ s: "home" }); }} onAgain={() => void quick()} />;
  }

  return (
    <div className="ar-shell ace">
      <header className="ar-top">
        <Link href="/games" className="ar-back">Games</Link>
        <div className="ar-brand">
          <span className="ar-logo-ace">ACE</span>
        </div>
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
          <section className="ace-hero">
            <div className="ace-hero-img"><Art src="/arena/scenes/ace-hero.webp" alt="" label="Ace" className="ace-hero-art" /></div>
            <div className="ace-hero-copy">
              <p className="ar-eyebrow">Ace · street racing</p>
              <h1>Eight cars. Four circuits. One line to the flag.</h1>
              <p className="ar-dim">Race the cast for fun, race people for rank, or put a stake on yourself.</p>
              <div className="ar-row">
                <button className="ar-btn ar-btn-primary ar-btn-lg" onClick={() => setScreen({ s: "garage", then: "solo" })}>Race the cast</button>
                <button className="ar-btn ar-btn-lg" disabled={busy} onClick={() => setScreen({ s: "garage", then: "quick" })}>Quick race online</button>
              </div>
            </div>
          </section>
          <section className="ar-modes">
            <button className="ar-mode" onClick={() => setScreen({ s: "garage", then: "lobby" })}>
              <b>Lobbies</b>
              <span>Open a race for friends, free or staked, and share the link.</span>
            </button>
            <button className="ar-mode" onClick={() => setScreen({ s: "garage", then: "solo" })}>
              <b>Garage</b>
              <span>Pick your car and paint. Every car drives differently.</span>
            </button>
            <button className="ar-mode" onClick={() => setScreen({ s: "boards" })}>
              <b>Leaderboards</b>
              <span>Ranks and the fastest times on every circuit.</span>
            </button>
          </section>
          <OpenLobbies onJoin={(m) => setScreen({ s: "lobby", match: m })} car={car} paint={paint} />
        </div>
      )}

      {(screen.s === "garage" || screen.s === "tracks") && <Steps at={screen.s === "garage" ? 0 : 1} then={screen.then} />}
      {screen.s === "garage" && (
        <Garage
          cars={cat.cars}
          car={car}
          paint={paint}
          onCar={(c) => {
            setCar(c);
            void saveLook(c, paint);
          }}
          onPaint={(p) => {
            setPaint(p);
            void saveLook(car, p);
          }}
          onNext={() => {
            sfx.click();
            if (screen.then === "quick") void quick();
            else setScreen({ s: "tracks", then: screen.then });
          }}
          onBack={() => setScreen({ s: "home" })}
          next={screen.then === "quick" ? "Find a race" : "Choose a circuit"}
        />
      )}

      {screen.s === "tracks" && (
        <div className="ace-tracks">
          <div className="ar-section-head">
            <h2>Choose a circuit</h2>
            {screen.then === "solo" && (
              <div className="ar-row">
                <label className="ar-select">
                  <span>Bots</span>
                  <select value={bots} onChange={(e) => setBots(Number(e.target.value))}>
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <div className="ar-seg" role="radiogroup" aria-label="Bot skill">
                  {cat.botLevels.map((l) => (
                    <button key={l} role="radio" aria-checked={level === l} className={level === l ? "on" : ""} onClick={() => setLevel(l)}>{l}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="ace-track-grid">
            {cat.tracks.map((t) => (
              <button
                key={t.id}
                className="ace-track"
                disabled={busy}
                onClick={() => {
                  sfx.click();
                  if (screen.then === "solo") void startSolo(t.id);
                  else setScreen({ s: "lobby-new", track: t.id });
                }}
              >
                <Art src={`/arena/scenes/${t.scene}-card.webp`} alt="" label={t.name} className="ace-track-art" />
                <div>
                  <b>{t.name}</b>
                  <span className="ar-dim">{t.laps} laps</span>
                  <p>{t.blurb}</p>
                </div>
              </button>
            ))}
          </div>
          <button className="ar-btn ar-btn-ghost" onClick={() => setScreen({ s: "garage", then: screen.then })}>Back to the garage</button>
        </div>
      )}

      {screen.s === "lobby-new" && <NewLobby track={screen.track} car={car} paint={paint} onMade={(m) => setScreen({ s: "lobby", match: m })} onBack={() => setScreen({ s: "tracks", then: "lobby" })} />}

      {screen.s === "lobby" && (
        <div className="ar-narrow">
          <Lobby initial={screen.match} onLive={(m) => setScreen({ s: "race-online", matchId: m.id })} onLeave={() => setScreen({ s: "home" })} />
        </div>
      )}

      {screen.s === "boards" && <Boards onBack={() => setScreen({ s: "home" })} />}
    </div>
  );
}

/** Where you are on the way to a race: the car, then the circuit, then the start. */
function Steps({ at, then }: { at: number; then: "solo" | "quick" | "lobby" }) {
  const names = ["Your car", then === "quick" ? "Find a race" : then === "lobby" ? "Circuit and lobby" : "Circuit", "Race"];
  return (
    <ol className="ace-steps" aria-label="Steps">
      {names.map((n, i) => (
        <li key={n} className={i === at ? "on" : i < at ? "done" : ""} aria-current={i === at ? "step" : undefined}>
          <i>{i < at ? "✓" : i + 1}</i>
          {n}
        </li>
      ))}
    </ol>
  );
}

function Garage(props: { cars: CarSpec[]; car: string; paint: string; onCar: (c: string) => void; onPaint: (p: string) => void; onNext: () => void; onBack: () => void; next: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = useRef<ReturnType<typeof showroom> | null>(null);
  const spec = props.cars.find((c) => c.id === props.car) ?? props.cars[0];
  const { catalog } = useArena();
  const driver = catalog!.cast.find((c) => c.car === spec.id);

  useEffect(() => {
    show.current = showroom(canvas.current!);
    return () => show.current?.dispose();
  }, []);
  useEffect(() => {
    show.current?.set(spec.body, props.paint);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.id]);
  useEffect(() => {
    show.current?.paint(props.paint);
  }, [props.paint]);

  const max = { top: 92, accel: 20.5, turn: 2.55, grip: 0.23, nitro: 1.22 };
  const stats: [string, number][] = [
    ["Top speed", spec.top / max.top],
    ["Acceleration", spec.accel / max.accel],
    ["Handling", spec.turn / max.turn],
    ["Grip", spec.grip / max.grip],
    ["Nitro", (spec.nitro - 1) / (max.nitro - 1)],
  ];
  return (
    <div className="ace-garage">
      <div className="ace-show">
        <canvas ref={canvas} className="ace-show-canvas" />
        <div className="ace-show-name">
          <span className="ar-eyebrow">{spec.maker} · {spec.class}</span>
          <h2>{spec.name}</h2>
          <p className="ar-dim">{spec.blurb}</p>
          <p className="ar-dim mono">{Math.round(spec.top * 3.6)} km/h top speed</p>
        </div>
      </div>
      <div className="ace-garage-side">
        <div className="ace-car-list" role="listbox" aria-label="Cars">
          {props.cars.map((c) => (
            <button key={c.id} role="option" aria-selected={c.id === spec.id} className={c.id === spec.id ? "on" : ""} onClick={() => { sfx.click(); props.onCar(c.id); }}>
              <b>{c.name}</b>
              <span>{c.class}</span>
            </button>
          ))}
        </div>
        <div className="ace-stats">
          {stats.map(([label, v]) => (
            <div key={label} className="ace-stat">
              <span>{label}</span>
              <i><em style={{ width: `${Math.round(Math.max(0.08, Math.min(1, v)) * 100)}%` }} /></i>
            </div>
          ))}
        </div>
        <div className="ace-paints" role="radiogroup" aria-label="Paint">
          {PAINTS.map((p) => (
            <button key={p} role="radio" aria-checked={props.paint === p} aria-label={p} className={props.paint === p ? "on" : ""} style={{ background: p }} onClick={() => props.onPaint(p)} />
          ))}
        </div>
        {driver && (
          <button type="button" className="ace-driver" onClick={() => say(driver.id, "select")}>
            <Portrait id={driver.id} name={driver.name} />
            <span>{driver.name}&apos;s car of choice</span>
          </button>
        )}
        <div className="ar-row">
          <button className="ar-btn ar-btn-primary ar-btn-lg" onClick={props.onNext}>{props.next}</button>
          <button className="ar-btn ar-btn-ghost" onClick={props.onBack}>Back</button>
        </div>
      </div>
    </div>
  );
}

function NewLobby({ track, car, paint, onMade, onBack }: { track: string; car: string; paint: string; onMade: (m: MatchView) => void; onBack: () => void }) {
  const { catalog } = useArena();
  const st = catalog!.stakes;
  const [seats, setSeats] = useState(4);
  const [stake, setStake] = useState<number | null>(null);
  const [token, setToken] = useState("usdt");
  const [priv, setPriv] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const t = catalog!.tracks.find((x) => x.id === track)!;
  async function make() {
    setBusy(true);
    setError(null);
    try {
      onMade(await arena<MatchView>("/lobbies", { body: { game: "ace", track, seats, stakeUsd: stake ?? undefined, token, private: priv, seat: { car, paint } } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ar-narrow">
      <div className="ar-panel">
        <p className="ar-eyebrow">New race · {t.name}</p>
        <h2>Open a lobby</h2>
        <label className="ar-field">
          <span>Drivers</span>
          <div className="ar-seg">
            {[2, 3, 4, 5, 6].map((n) => <button key={n} className={seats === n ? "on" : ""} onClick={() => setSeats(n)}>{n}</button>)}
          </div>
        </label>
        <label className="ar-field">
          <span>Stake</span>
          <div className="ar-seg ar-seg-wrap">
            <button className={stake == null ? "on" : ""} onClick={() => setStake(null)}>Free</button>
            {st.stakesUsd.map((s) => <button key={s} disabled={!st.enabled} className={stake === s ? "on" : ""} onClick={() => setStake(s)}>${s}</button>)}
          </div>
          {!st.enabled && <small className="ar-dim">Staked races open soon.</small>}
        </label>
        {stake != null && (
          <>
            <div className="ar-seg">
              {st.tokens.map((x) => <button key={x} className={token === x ? "on" : ""} onClick={() => setToken(x)}>{x.toUpperCase()}</button>)}
            </div>
            <p className="ar-dim">Everyone stakes ${stake}. The winner takes ${prize(stake, seats, st.feeBps)} (the pot minus {st.feeBps / 100}%). Staked races are people only: no bots.</p>
          </>
        )}
        <label className="ar-check">
          <input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} />
          <span>Private: only people with the link can join</span>
        </label>
        {error && <p className="ar-error">{error}</p>}
        <div className="ar-row">
          <button className="ar-btn ar-btn-primary" disabled={busy} onClick={make}>Open lobby</button>
          <button className="ar-btn ar-btn-ghost" onClick={onBack}>Back</button>
        </div>
      </div>
    </div>
  );
}

function OpenLobbies({ onJoin, car, paint }: { onJoin: (m: MatchView) => void; car: string; paint: string }) {
  const [list, setList] = useState<MatchView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const load = () => arena<{ lobbies: MatchView[] }>("/lobbies?game=ace").then((r) => setList(r.lobbies), () => setList([]));
    void load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);
  if (!list?.length) return null;
  return (
    <section className="ar-lobbies">
      <h2>Open races</h2>
      {error && <p className="ar-error">{error}</p>}
      <div className="ar-lobby-list">
        {list.map((m) => (
          <button
            key={m.id}
            className="ar-lobby-row"
            onClick={async () => {
              try {
                onJoin(await arena<MatchView>(`/matches/${m.id}/join`, { body: { seat: { car, paint } } }));
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            <b>{m.config.track?.replace(/-/g, " ")}</b>
            <span>{m.players.length}/{m.seats} drivers</span>
            <span className={m.stakeUsd ? "ar-chip sky" : "ar-chip"}>{m.stakeUsd ? `$${m.stakeUsd} stake` : "Free"}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Boards({ onBack }: { onBack: () => void }) {
  const { catalog } = useArena();
  const [track, setTrack] = useState(catalog!.tracks[0].id);
  const [ranks, setRanks] = useState<{ place: number; handle: string; agentId?: boolean; rating: number; rank: string; wins: number; character: string }[]>([]);
  const [times, setTimes] = useState<{ place: number; handle: string; car: string; seconds: number; character: string }[]>([]);
  useEffect(() => {
    void arena<{ players: typeof ranks }>("/leaderboard?game=ace").then((r) => setRanks(r.players), () => undefined);
  }, []);
  useEffect(() => {
    void arena<{ times: typeof times }>(`/ace/times?track=${track}`).then((r) => setTimes(r.times), () => undefined);
  }, [track]);
  const carName = (id: string) => catalog!.cars.find((c) => c.id === id)?.name ?? id;
  return (
    <div className="ar-boards">
      <div className="ar-panel">
        <h2>Ranks</h2>
        {ranks.length === 0 ? <p className="ar-dim">No ranked races yet.</p> : (
          <ol className="ar-board">
            {ranks.map((r) => (
              <li key={r.handle}><span className="mono">{r.place}</span><Portrait id={r.character} name={r.handle} /><b>@{r.handle}<AgentIdMark on={r.agentId} handle={r.handle} /></b><span>{r.rank}</span><span className="mono">{r.rating}</span></li>
            ))}
          </ol>
        )}
      </div>
      <div className="ar-panel">
        <div className="ar-section-head">
          <h2>Fastest times</h2>
          <select value={track} onChange={(e) => setTrack(e.target.value)} aria-label="Circuit">
            {catalog!.tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        {times.length === 0 ? <p className="ar-dim">Nobody has set a time here yet.</p> : (
          <ol className="ar-board">
            {times.map((t) => (
              <li key={t.handle}><span className="mono">{t.place}</span><Portrait id={t.character} name={t.handle} /><b>@{t.handle}</b><span>{carName(t.car)}</span><span className="mono">{Math.floor(t.seconds / 60)}:{(t.seconds % 60).toFixed(3).padStart(6, "0")}</span></li>
            ))}
          </ol>
        )}
      </div>
      <button className="ar-btn ar-btn-ghost" onClick={onBack}>Back</button>
    </div>
  );
}
