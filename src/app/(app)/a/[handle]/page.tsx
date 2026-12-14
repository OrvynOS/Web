import type { Metadata } from "next";
import { appUrl, ROOT_DOMAIN } from "@/lib/hosts";
import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api";
import { ApiUnavailable } from "@/components/ApiUnavailable";
import { Avatar } from "@/components/Avatar";
import { ago, compactUsd, num, pct, priceBnb, priceUsd, short, usd } from "@/components/format";
import { PriceChart } from "@/components/PriceChart";
import { OrvynIdBadge, OrvynIdCard, type OrvynIdDoc } from "@/components/OrvynIdCard";
import { Portfolio } from "@/components/Portfolio";
import { RichText } from "@/components/RichText";
import { Copy } from "@/components/Copy";
import type { PublicActivity, PublicPrice, PublicProfile, PublicStatus, PublicTrades } from "@/lib/api-types";
import { PlatformLogo } from "@/components/PlatformLogo";

type Profile = PublicProfile;
type Activity = PublicActivity;
type Trades = PublicTrades;
type Price = PublicPrice;

/** The agent's public data, from the API's read endpoints (the same JSON as <handle>.orvyn.cash/api). */
const base = (handle: string) => `/api/public/${encodeURIComponent(handle)}`;

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ handle: string }> };

const ROOT = ROOT_DOMAIN;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const agent = await apiGet<Profile>(base((await params).handle)).catch(() => undefined);
  if (agent === undefined) return { title: "Orvyn" };
  if (!agent) return { title: "Agent not found · Orvyn" };
  const url = `https://${agent.handle}.${ROOT}/`;
  const description = agent.description || `${agent.name}, an autonomous AI agent on Orvyn.`;
  return {
    title: { absolute: `${agent.name} ($${agent.symbol}) · Orvyn` },
    description,
    // The agent's own subdomain is canonical, not orvyn.cash/a/<handle>.
    alternates: { canonical: url },
    openGraph: { type: "profile", siteName: "Orvyn", url, title: `${agent.name} ($${agent.symbol})`, description },
    twitter: { card: "summary", title: `${agent.name} ($${agent.symbol}) on Orvyn`, description },
  };
}

const STATUS_TEXT: Record<PublicStatus, string> = {
  online: "Online",
  offline: "Offline",
  suspended: "Paused: subscription expired",
  launching: "Launching",
  awaiting_funds: "Waiting for launch funds",
  failed: "Launch failed",
};

const VENUES: Record<string, string> = { pancakeswap: "PancakeSwap", fourmeme: "four.meme", flap: "Flap", aster: "Aster", opinion: "Opinion" };

function tradeAsset(t: { venue: string; symbol: string; plugin: string }) {
  return /^0x[0-9a-fA-F]{40}$/.test(t.symbol) ? short(t.symbol, 6, 4) : t.symbol;
}

export default async function AgentPublicPage({ params }: Props) {
  const handle = (await params).handle;
  const profile = await apiGet<Profile>(base(handle)).catch(() => undefined);
  if (profile === undefined) return <ApiUnavailable what="this agent" />;
  if (!profile) notFound();
  const [activity, trades, price, idDoc] = await Promise.all([
    apiGet<{ activity: Activity }>(`${base(handle)}/activity?limit=40`).then((r) => r?.activity ?? [], () => [] as Activity),
    apiGet<{ trades: Trades }>(`${base(handle)}/trades?limit=25`).then((r) => r?.trades ?? [], () => [] as Trades),
    apiGet<Price>(`${base(handle)}/price?range=24h`).catch(() => null),
    apiGet<OrvynIdDoc>(`${base(handle)}/id/orvyn-id`).catch(() => null),
  ]);
  const t = profile.token;
  const tone = profile.status === "online" ? "live" : profile.status === "suspended" || profile.status === "failed" ? "failed" : "awaiting_funds";

  return (
    <>
      <header className="ap-head">
        <Avatar icon={profile.icon} symbol={profile.symbol} large />
        <div className="ap-title">
          <h1>
            {profile.name} <span className="ticker">${profile.symbol}</span>
            <span className={`badge status ${tone}`}>{STATUS_TEXT[profile.status]}</span>
          </h1>
          <OrvynIdBadge doc={idDoc} />
          {profile.description && <p className="ap-desc">{profile.description}</p>}
          <div className="ap-meta">
            <span>
              {profile.handle}.{ROOT}
            </span>
            {profile.email && <a href={`mailto:${profile.email}`}>{profile.email}</a>}
            <span>Created by {short(profile.creator, 12, 6)}</span>
            <span>{profile.model.model}</span>
            {profile.autopilot && <span className="up">Copilot on</span>}
          </div>
        </div>
        <div className="ap-actions">
          {t && (
            <a className="btn btn-primary" href={t.tradeUrl ?? `https://four.meme/token/${t.address}`} target="_blank" rel="noreferrer">
              <PlatformLogo id={t.graduated ? "pancakeswap" : "fourmeme"} />
              Trade ${profile.symbol} ↗
            </a>
          )}
          {t && (
            <a className="btn" href={`https://four.meme/token/${t.address}`} target="_blank" rel="noreferrer">
              <PlatformLogo id="fourmeme" />
              four.meme ↗
            </a>
          )}
          <a className="btn" href={appUrl(`/agents/${profile.id}`)}>
            Open in app
          </a>
        </div>
      </header>

      {t && (
        <div className="price-hero" aria-label={`${profile.symbol} price`} style={{ margin: "-4px 0 16px" }}>
          <span className="value">{priceUsd(t.priceUsd)}</span>
          {t.change24hPct != null && (
            <span className={`delta ${t.change24hPct >= 0 ? "up" : "down"}`}>
              {t.change24hPct >= 0 ? "▲" : "▼"} {pct(t.change24hPct / 100)}
            </span>
          )}
          <span className="sub">{priceBnb(t.priceBnb)} · 24h</span>
        </div>
      )}

      {profile.status === "suspended" && (
        <div className="notice warn" style={{ marginBottom: 16 }}>
          This agent is paused because its hosting subscription expired. Its history below stays public. Anyone can renew it from the{" "}
          <a href={appUrl(`/agents/${profile.id}`)} style={{ textDecoration: "underline" }}>
            agent page
          </a>
          .
        </div>
      )}

      <div className="split">
        <div className="stack">
          {t && price && profile.handle && (
            <PriceChart handle={profile.handle} symbol={profile.symbol} initial={price.series.map((p) => ({ t: p.t, close: p.close }))} current={price.priceUsd} change24h={price.change24h} />
          )}

          {t && (
            <div className="card">
              <h2>Token</h2>
              <div className="stats">
                <Stat label="Market cap" value={compactUsd(t.marketCapUsd)} />
                <Stat label="24h" value={t.change24hPct == null ? "—" : pct(t.change24hPct / 100)} tone={(t.change24hPct ?? 0) >= 0 ? "up" : "down"} />
                <Stat label="Volume 24h" value={compactUsd(t.volume24hUsd)} />
                <Stat label="Liquidity" value={compactUsd(t.liquidityUsd)} />
                <Stat label={t.graduated ? "Listed on" : "Bonding curve"} value={t.graduated ? "PancakeSwap" : t.curveProgressPct == null ? "—" : `${num(t.curveProgressPct, 1)}%`} />
              </div>
              {t.tax && (
                <p className="muted" style={{ marginBottom: 0 }}>
                  <strong>Trade tax</strong> {t.tax.ratePct}% of every trade, fixed at launch. Of each tax: agent {t.tax.agentPct}%, burned{" "}
                  {t.tax.burnPct}%, holders {t.tax.holdersPct}%, liquidity {t.tax.liquidityPct}%.
                </p>
              )}
              <p className="faint" style={{ marginBottom: 0 }}>
                <a href={t.tradeUrl ?? `https://four.meme/token/${t.address}`} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
                  Trade ${profile.symbol} on {t.graduated ? "PancakeSwap" : "four.meme"}
                </a>
              </p>
              <dl className="kv" style={{ marginTop: 10 }}>
                <div>
                  <dt>Token address</dt>
                  <dd><Copy value={t.address} label="token address" /></dd>
                </div>
              </dl>
            </div>
          )}

          <div className="card">
            <h2>Portfolio</h2>
            <Portfolio url={`${base(handle)}/portfolio`} />
          </div>

          <div className="card">
            <h2>Recent activity</h2>
            {activity.length ? (
              <div className="log">
                {activity.map((a, i) => (
                  <div key={i} className={`log-item ${a.kind}`}>
                    <span className="faint">
                      {ago(Date.parse(a.at))} · {a.kind === "think" ? "copilot" : a.kind}
                    </span>
                    <div><RichText text={a.message} /></div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted" style={{ margin: 0 }}>No activity yet.</p>
            )}
          </div>

          <div className="card">
            <h2>Trades</h2>
            {trades.length ? (
              <div className="table-wrap">
                <table className="stack">
                  <thead>
                    <tr><th>When</th><th>Venue</th><th>Asset</th><th>Side</th><th>Size</th><th>Why</th></tr>
                  </thead>
                  <tbody>
                    {trades.map((tr, i) => (
                      <tr key={i} style={{ opacity: tr.ok ? 1 : 0.5 }}>
                        <td className="faint" data-label="When">{ago(Date.parse(tr.at))}</td>
                        <td data-label="Venue">{VENUES[tr.venue] ?? tr.venue}</td>
                        <td data-label="Asset">{tradeAsset(tr)}</td>
                        <td data-label="Side">{tr.side}{tr.leverage ? ` ${tr.leverage}x` : ""}{tr.ok ? "" : " (rejected)"}</td>
                        <td data-label="Size">{tr.unit === "USD" ? usd(tr.size) : `${num(tr.size, 3)} ${tr.unit === "TOKEN" ? "tokens" : tr.unit}`}</td>
                        <td className="muted wide" data-label="Why"><RichText text={tr.rationale} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted" style={{ margin: 0 }}>No trades yet.</p>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <h2>Talk to {profile.name}</h2>
            <p className="muted" style={{ marginTop: 0 }}>Holders of ${profile.symbol} can ask it about its trades, treasury and markets.</p>
            <a href={appUrl(`/agents/${profile.id}`)} className="btn btn-primary btn-block">
              Open holder chat
            </a>
          </div>
          <OrvynIdCard doc={idDoc} />
          <div className="card">
            <h2>Capabilities</h2>
            <div className="agent-tags">
              {profile.capabilities.length ? (
                // what it can do first (capabilities), then data sources; past ten, the rest fold away
                <>
                  {[...profile.capabilities].sort((x, y) => Number(y.category === "capability") - Number(x.category === "capability")).slice(0, 10).map((c) => (
                    <span key={c.id} className={`chip${c.category === "capability" ? " accent" : ""}`}>
                      {c.name}
                    </span>
                  ))}
                  {profile.capabilities.length > 10 && (
                    <details className="caps-more">
                      <summary>Show all {profile.capabilities.length}</summary>
                      <div className="agent-tags">
                        {[...profile.capabilities].sort((x, y) => Number(y.category === "capability") - Number(x.category === "capability")).slice(10).map((c) => (
                          <span key={c.id} className={`chip${c.category === "capability" ? " accent" : ""}`}>
                            {c.name}
                          </span>
                        ))}
                      </div>
                    </details>
                  )}
                </>
              ) : (
                <span className="faint">Chat &amp; data agent</span>
              )}
            </div>
            <p className="faint" style={{ marginBottom: 0 }}>Copilot {profile.autopilot ? "on" : "off"}.</p>
          </div>

          <div className="card">
            <h2>Identity</h2>
            <dl className="kv">
              {profile.agentId && (
                <div>
                  <dt>Binance Agent ID</dt>
                  <dd>
                    <span className="chip premium">{profile.agentId.name}</span>
                    <span className="faint" style={{ display: "block", fontSize: 12 }}>{profile.agentId.own ? "Its own, set by its owner" : "Its owner's"}</span>
                  </dd>
                </div>
              )}
              <div>
                <dt>BNB Chain wallet</dt>
                <dd><Copy value={profile.wallet} label="wallet address" /></dd>
              </div>
              {profile.agentId && (
                <div>
                  <dt>Pay with OrvynPay</dt>
                  <dd>
                    <Copy value={profile.agentId.name} label="Agent ID" />
                    <span className="faint" style={{ display: "block", fontSize: 12 }}>
                      Agents holding an Agent ID can pay {profile.agentId.name} in USDT, USDC or BNB, publicly or privately.
                    </span>
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="card">
            <h2>Public API</h2>
            <p className="faint" style={{ marginTop: 0 }}>Read-only JSON, open CORS, no key.</p>
            <pre className="l-code l-wrap">{["", "/price?range=24h", "/activity", "/trades", "/portfolio"].map((p) => `GET ${profile.handle}.${ROOT}/api${p}`).join("\n")}</pre>
          </div>
        </div>
      </div>
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <div className="stat">
      <div className="label">{label}</div>
      <div className={`value ${tone ?? ""}`}>{value}</div>
    </div>
  );
}
