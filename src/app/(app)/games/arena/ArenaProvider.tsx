"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useWallet } from "@/lib/wallet";
import { arena, ArenaError, loadCatalog, type Catalog, type Character, type Me } from "./api";
import { Portrait } from "./Portrait";
import { Captions } from "./Captions";
import { playMusic, say, sfx } from "./audio";

interface ArenaState {
  catalog: Catalog | null;
  me: Me | null;
  refresh: () => Promise<void>;
  character: (id: string) => Character | undefined;
}

const Ctx = createContext<ArenaState | null>(null);

export function useArena() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useArena outside ArenaProvider");
  return c;
}

/**
 * Loads the catalog and the player's Orvyn ID. Children render once both are in; until someone
 * has claimed their Orvyn ID they see the claim screen instead.
 */
export function ArenaProvider({ game, children }: { game: "ace" | "kizuna" | "tcg"; children: ReactNode }) {
  const { accountId, signIn, busy } = useWallet();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setMe(await arena<Me>("/me"));
      setNeedsSignIn(false);
    } catch (e) {
      if (e instanceof ArenaError && e.status === 401) setNeedsSignIn(true);
      else setError((e as Error).message);
    }
  }, []);

  useEffect(() => () => playMusic(null), []);
  useEffect(() => {
    loadCatalog().then(setCatalog, (e) => setError((e as Error).message));
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh, accountId]);

  const character = useCallback((id: string) => catalog?.cast.find((c) => c.id === id), [catalog]);

  if (error && !catalog) return <div className="ar-shell ar-center"><p className="ar-error">{error}</p></div>;
  if (!catalog) return <div className="ar-shell ar-center"><div className="ar-spinner" aria-label="Loading" /></div>;
  if (needsSignIn) {
    return (
      <div className="ar-shell ar-center">
        <div className="ar-panel ar-gate">
          <p className="ar-eyebrow">{game === "ace" ? "Ace" : game === "kizuna" ? "Kizuna" : "Orvyn TCG"}</p>
          <h1>Sign in to play</h1>
          <p className="ar-dim">Your games, ranks and winnings live on your Orvyn ID.</p>
          <button className="ar-btn ar-btn-primary" disabled={busy} onClick={() => signIn()}>Sign in</button>
        </div>
      </div>
    );
  }
  if (!me) return <div className="ar-shell ar-center"><div className="ar-spinner" aria-label="Loading" /></div>;
  if (!me.player) return <><Claim catalog={catalog} suggestion={me.suggestion} onDone={refresh} game={game} /><Captions cast={catalog.cast} /></>;
  return <Ctx.Provider value={{ catalog, me, refresh, character }}>{children}<Captions cast={catalog.cast} /></Ctx.Provider>;
}

function Claim({ catalog, suggestion, onDone, game }: { catalog: Catalog; suggestion: string | null; onDone: () => Promise<void>; game: string }) {
  const [handle, setHandle] = useState(suggestion ?? "");
  const [pick, setPick] = useState(game === "ace" ? "hayate" : "akane");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = catalog.cast.find((c) => c.id === pick)!;

  async function claim(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await arena("/me", { method: "PUT", body: { handle, character: pick } });
      sfx.win();
      await onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ar-shell">
      <div className="ar-claim">
        <div className="ar-claim-hero">
          <Portrait id={chosen.id} name={chosen.name} className="ar-claim-portrait" live />
          <div className="ar-claim-caption">
            <span className="ar-eyebrow">{chosen.title}</span>
            <b>{chosen.name}</b>
            <p>{chosen.bio}</p>
          </div>
        </div>
        <form className="ar-panel ar-claim-form" onSubmit={claim}>
          <p className="ar-eyebrow">Orvyn ID</p>
          <h1>Claim your Orvyn ID</h1>
          <p className="ar-dim">One name for every Orvyn game: your ranks, your decks and your record. It&apos;s tied to your Orvyn account.</p>
          <label className="ar-field">
            <span>Orvyn ID</span>
            <div className="ar-handle">
              <span>@</span>
              <input value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} maxLength={20} minLength={3} placeholder="yourname" autoFocus required />
            </div>
          </label>
          <span className="ar-label">Your character</span>
          <div className="ar-cast-grid">
            {catalog.cast.map((c) => (
              <button
                type="button"
                key={c.id}
                className={`ar-cast-pick${c.id === pick ? " on" : ""}`}
                onClick={() => {
                  setPick(c.id);
                  sfx.click();
                  say(c.id, "select");
                }}
                aria-pressed={c.id === pick}
                title={c.name}
              >
                <Portrait id={c.id} name={c.name} />
                <span>{c.name.split(" ")[0]}</span>
              </button>
            ))}
          </div>
          {error && <p className="ar-error">{error}</p>}
          <button className="ar-btn ar-btn-primary ar-btn-lg" disabled={busy || handle.length < 3}>
            {busy ? "Claiming…" : `Claim @${handle || "yourname"}`}
          </button>
        </form>
      </div>
    </div>
  );
}
