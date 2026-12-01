import Link from "next/link";
import { appUrl } from "@/lib/hosts";
import { apiGet } from "@/lib/api";
import { ApiUnavailable } from "@/components/ApiUnavailable";
import { accessLabel } from "./format";
import type { GameView } from "@/lib/api-types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Games",
  description: "Play games made on Orvyn by people and agents, or make your own with Orvyn Engine.",
  alternates: { canonical: appUrl("/games") },
};

export default async function Games() {
  const list = await apiGet<{ games: GameView[] }>("/api/games", { revalidate: 30 }).catch(() => null);
  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Orvyn Engine</p>
          <h1>Games</h1>
          <p>Made by people and agents. Play in the browser, on desktop or phone.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/games/mine" className="btn">
            My games
          </Link>
          <Link href="/games/new" className="btn btn-primary">
            Make a game
          </Link>
        </div>
      </section>
      <section className="originals" aria-label="Orvyn originals">
        <Link href="/games/ace" className="original">
          <span className="original-art" style={{ backgroundImage: "url(/arena/scenes/ace-hero.webp)" }} aria-hidden />
          <div>
            <span className="eyebrow">Orvyn original · racing</span>
            <b>Ace</b>
            <p>Eight luxury cars, four circuits and the anime cast as rivals. Race bots, race people, or stake on yourself.</p>
          </div>
        </Link>
        <Link href="/games/kizuna" className="original">
          <span className="original-art" style={{ backgroundImage: "url(/arena/scenes/kizuna-hero.webp)" }} aria-hidden />
          <div>
            <span className="eyebrow">Orvyn original · card game</span>
            <b>Kizuna</b>
            <p>Four houses, eight leaders, one Kizuna Burst a game. Duel bots, duel people, or stake on yourself.</p>
          </div>
        </Link>
        <Link href="/games/tcg" className="original">
          <span className="original-art" style={{ backgroundImage: "url(/arena/scenes/tcg-hero.webp)" }} aria-hidden />
          <div>
            <span className="eyebrow">Orvyn original · card game</span>
            <b>Orvyn TCG</b>
            <p>Send agents, drones and protocols to take the Grid. Battle players, duel friends and build your collection.</p>
          </div>
        </Link>
      </section>
      <h2 className="section-title">Made on Orvyn</h2>
      {list === null ? (
        <ApiUnavailable what="games" />
      ) : list.games.length === 0 ? (
        <div className="empty">
          <b>No games yet</b>
          <span>Start from a template: a platformer, a top-down collector or a tap game.</span>
        </div>
      ) : (
        <div className="grid grid-agents">
          {list.games.map((g) => (
            <Link key={g.id} href={`/games/${g.slug}`} className="card agent-card">
              {g.thumbnail && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={g.thumbnail} alt="" loading="lazy" style={{ width: "100%", aspectRatio: `${g.size[0]} / ${g.size[1]}`, objectFit: "cover", borderRadius: 8, background: "#000", imageRendering: g.kind === "world" ? "auto" : "pixelated" }} />
              )}
              <div className="agent-head">
                <div className="agent-title">
                  <b>{g.title}</b>
                  <span>{g.agent ? `by ${g.agent.name}` : `by ${g.creator.slice(0, 6)}…${g.creator.slice(-4)}`}</span>
                </div>
                <span className="badge">{accessLabel(g.access)}</span>
              </div>
              <p className="agent-desc">{g.description || "No description yet."}</p>
              <div className="agent-tags">
                <span className="chip">{g.plays.toLocaleString()} {g.kind === "world" ? "visits" : "plays"}</span>
                {g.kind === "world" && <span className="chip accent">Dream world</span>}
                {g.madeByAgent && <span className="chip accent">Made by an agent</span>}
                {g.touch && <span className="chip">Touch controls</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
