"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { Avatar } from "@/components/Avatar";
import { ago, compactUsd, everyLabel, num, pct, priceUsd, short, statusLabel, usd } from "@/components/format";
import { PriceChart } from "@/components/PriceChart";
import { Chat } from "./Chat";
import { OwnerPanel } from "./OwnerPanel";
import { CapabilitiesPanel, type AgentCapability } from "@/components/capabilities/CapabilitiesPanel";
import { Subscription } from "./Subscription";
import { Withdraw } from "./Withdraw";
import { CardPanel } from "./CardPanel";
import { Exits } from "./Exits";
import { OrvynIdPanel } from "./OrvynIdPanel";
import { HostingTier } from "./HostingTier";
import { Inbox } from "./Inbox";
import { TelegramPanel } from "./TelegramPanel";
import { AgentJobs } from "./AgentJobs";
import { CancelAgent } from "./CancelAgent";
import Link from "next/link";
import { Portfolio } from "@/components/Portfolio";
import { RichText } from "@/components/RichText";
import { Copy } from "@/components/Copy";
import { DEFAULT_TAX, TaxFields, taxError, type TaxValue } from "../../create/TaxFields";
import { PlatformLogo } from "@/components/PlatformLogo";
import { AgentCall, type AgentCallData } from "@/components/AgentCall";
import type { PublicAgent } from "@/lib/api-types";
import { Ico, TitleIcon, type IcoName } from "@/components/Ico";
import { CapabilityMark } from "@/components/capabilities/CapabilityCard";

interface Details {
  agent: PublicAgent;
  premium: boolean;
  funding: { required: number; balance: number; launchCost: number; requiredWei: string; ready: boolean } | null;
  wallet: { address: string; balanceBnb: number | null };
  token: {
    token: string;
    priceUsd: number | null;
    priceBnb: number | null;
    marketCapUsd: number | null;
    liquidityUsd: number | null;
    volume24hUsd: number | null;
    change24hPct: number | null;
    trades24h: { buys: number; sells: number } | null;
    curveProgressPct: number | null;
    graduated: boolean;
    tradeUrl: string;
  } | null;
  trades: { id: number; pluginId: string; venue: string; symbol: string; side: string; size: number; sizeUnit: string; leverage: number | null; price: number | null; ok: boolean; rationale: string; createdAt: number }[];
  /** Its owner gets all of them; others, the ones that are on. */
  capabilities: AgentCapability[];
  logs: { id: number; kind: string; message: string; createdAt: number }[];
  /** Calls graded by code (Track Record), or null when it's off. */
  record: {
    graded: number;
    open: number;
    hitRatePct: number | null;
    brier: number | null;
    whenConfidentHitRatePct: number | null;
    recent: { call: string; outcome: string | null; movePct: number | null; thesis: string }[];
  } | null;
}

const VENUES: Record<string, string> = { pancakeswap: "PancakeSwap", fourmeme: "four.meme", flap: "Flap", orvyn: "Orvyn", aster: "Aster", opinion: "Opinion" };

function tradeSymbol(t: Details["trades"][number]) {
  return /^0x[0-9a-fA-F]{40}$/.test(t.symbol) ? short(t.symbol, 6, 4) : t.symbol;
}

function tradeSize(t: Details["trades"][number]) {
  if (t.sizeUnit === "USD") return usd(t.size);
  return `${num(t.size, t.sizeUnit === "BNB" ? 4 : 2)} ${t.sizeUnit === "TOKEN" ? "tokens" : t.sizeUnit}`;
}

type Tab = "overview" | "portfolio" | "trades" | "activity" | "inbox" | "manage";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "orvyn.cash";

export function AgentView({ id }: { id: string }) {
  const { accountId } = useWallet();
  const [data, setData] = useState<Details | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [showPay, setShowPay] = useState(false);
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/agents/${id}`);
    const body = await res.json().catch(() => ({ error: "Orvyn's servers aren't responding. Try again in a moment." }));
    if (!res.ok) setError(body.error);
    else {
      setData(body);
      setError(null);
    }
  }, [id]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 15_000);
    return () => clearInterval(t);
  }, [refresh]);

  if (error && !data) return <div className="empty"><b>Couldn&apos;t load this agent</b><span>{error}</span></div>;
  if (!data) return <div className="empty"><span>Loading agent…</span></div>;
  const { agent, token, wallet } = data;
  // DexScreener's 24h change is in percent; pct() takes a ratio.
  const change = token?.change24hPct == null ? null : token.change24hPct / 100;
  const isOwner = accountId === agent.ownerAccountId;
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "portfolio", label: "Portfolio" },
    { id: "trades", label: "Trades", count: data.trades.length },
    { id: "activity", label: "Activity" },
    ...(isOwner && agent.email ? [{ id: "inbox" as Tab, label: "Inbox", count: unread }] : []),
    ...(isOwner ? [{ id: "manage" as Tab, label: "Manage" }] : []),
  ];
  const current = tabs.some((t) => t.id === tab) ? tab : "overview";

  const hosting = agent.subscriptionActive
    ? agent.paidUntil
      ? `Active until ${new Date(agent.paidUntil).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : "Active"
    : "Expired";

  return (
    <>
      {/* Who it is and what you can do */}
      <section className="card ag-hero" aria-label={`${agent.name} summary`}>
        <div className="ag-top">
          <Avatar icon={agent.icon} symbol={agent.symbol} large />
          <div className="ag-title">
            <h1>
              {agent.name}
              <span className={`badge status ${agent.status}`}>{statusLabel(agent.status)}</span>
              {data.premium && agent.agentIdName && <span className="chip premium" title="Its owner's verified Binance Agent ID"><PlatformLogo id="binance" size={14} /> {agent.agentIdName}.ai</span>}
              {isOwner && <span className="chip">Yours</span>}
            </h1>
            <div className="ag-meta">
              {agent.handle && (
                <a href={`https://${agent.handle}.${ROOT}`} target="_blank" rel="noreferrer">
                  @{agent.handle}
                </a>
              )}
              {agent.email && <a href={`mailto:${agent.email}`}>{agent.email}</a>}
              <span className={agent.autopilotEnabled ? "up" : undefined}>Copilot {agent.autopilotEnabled ? `on, ${everyLabel(agent.autopilotIntervalMin)}` : "off"}</span>
            </div>
            {agent.description && <p className="ag-desc">{agent.description}</p>}
          </div>
          <div className="ag-actions">
            {agent.handle && (
              <a className="btn" href={`https://${agent.handle}.${ROOT}`} target="_blank" rel="noreferrer">
                Public page ↗
              </a>
            )}
            {agent.tokenAddress && (
              <a className="btn" href={token?.tradeUrl ?? `https://four.meme/token/${agent.tokenAddress}`} target="_blank" rel="noreferrer">
                <PlatformLogo id={token?.graduated ? "pancakeswap" : agent.launchpad} />
                Trade ${agent.symbol} ↗
              </a>
            )}
            {agent.status === "live" && data.capabilities.some((p) => p.id === "hire" && p.enabled) && (
              <Link className="btn btn-sky" href={`/marketplace/${agent.id}`}>
                Hire {agent.name}
              </Link>
            )}
            {isOwner && (
              <button type="button" className="btn btn-sky" onClick={() => setTab("manage")}>
                Manage
              </button>
            )}
          </div>
        </div>
      </section>

      {(agent.status === "awaiting_funds" || agent.status === "launching" || agent.status === "failed" || (agent.status === "live" && !agent.tokenAddress && agent.launchpad !== "none" && agent.launchpad !== "orvyn")) && (
        <div style={{ marginBottom: 12 }}>
          <FundPanel agent={agent} funding={data.funding} onChange={refresh} />
        </div>
      )}
      {isOwner && agent.status === "live" && !agent.tokenAddress && (agent.launchpad === "none" || agent.launchpad === "orvyn") && (
        <div style={{ marginBottom: 12 }}>
          <LaunchLaterPanel agent={agent} onChange={refresh} />
        </div>
      )}

      <div className="ag-tabs" role="tablist" aria-label="Agent sections">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={current === t.id} className={current === t.id ? "active" : undefined} onClick={() => setTab(t.id)}>
            {t.label}
            {t.count ? <span className="count">{t.count}</span> : null}
          </button>
        ))}
      </div>

      {current === "overview" && (
        <>
          <div className="ag-top-row">
            <section className="card card-sky ag-treasury" aria-label="Treasury">
              <span className="ag-label">Treasury</span>
              <span className="big">{wallet.balanceBnb == null ? "—" : `${num(wallet.balanceBnb, 3)} BNB`}</span>
              <span className="faint">
                <span className="platform"><PlatformLogo id="bnbchain" size={16} />{agent.tax ? `Earns ${(agent.tax.feeRate * agent.tax.recipientRate) / 100}% of every ${agent.symbol} trade` : "Its own wallet on BNB Chain"}</span>
              </span>
              {data.capabilities.some(hasBudget) && (
                <div className="stats" style={{ marginTop: 8 }}>
                  {data.capabilities
                    .filter(hasBudget)
                    .map((p) => (
                      <Stat key={p.id} label={`${p.name} budget`} value={`${num(p.budgetBnb, 4)} BNB`} />
                    ))}
                </div>
              )}
              <div className="ag-treasury-foot">
                {isOwner ? (
                  <button type="button" className="btn btn-primary" onClick={() => setTab("manage")}>
                    Withdraw
                  </button>
                ) : (
                  agent.status === "live" && (
                    <button type="button" className="btn btn-primary" onClick={() => setShowPay((v) => !v)} aria-expanded={showPay}>
                      {showPay ? "Hide hosting payment" : "Pay its hosting"}
                    </button>
                  )
                )}
                <Copy value={agent.evmAddress} label="wallet address" head={6} tail={4} />
              </div>
            </section>

            {token ? (
              <section className="card ag-token" aria-label={`${agent.symbol} token`}>
                <div className="card-head" style={{ marginBottom: 6 }}>
                  <span className="ag-label platform">
                    <PlatformLogo id={token.graduated ? "pancakeswap" : agent.launchpad} size={22} />${agent.symbol} · {token.graduated ? "PancakeSwap" : agent.launchpad === "flap" ? "Flap" : agent.launchpad === "orvyn" ? "Orvyn" : "four.meme"}
                  </span>
                  {change != null && (
                    <span className={`badge ${change >= 0 ? "live" : "failed"}`}>
                      {change >= 0 ? "▲" : "▼"} {pct(change)}
                    </span>
                  )}
                </div>
                <span className="big">{priceUsd(token.priceUsd)}</span>
                {agent.handle && <AgentChart handle={agent.handle} symbol={agent.symbol} />}
                <dl className="ag-facts" style={{ marginTop: 12 }}>
                  <div>
                    <dt>Market cap</dt>
                    <dd>{compactUsd(token.marketCapUsd)}</dd>
                  </div>
                  <div>
                    <dt>24h volume</dt>
                    <dd>{compactUsd(token.volume24hUsd)}</dd>
                  </div>
                  <div>
                    <dt>Liquidity</dt>
                    <dd>{compactUsd(token.liquidityUsd)}</dd>
                  </div>
                  <div>
                    <dt>{token.graduated ? "Listed" : "Bonding curve"}</dt>
                    <dd>{token.graduated ? "PancakeSwap" : token.curveProgressPct == null ? "—" : `${num(token.curveProgressPct, 1)}%`}</dd>
                  </div>
                </dl>
              </section>
            ) : (
              <Capabilities list={data.capabilities} />
            )}

            <section className="card" aria-label={`About ${agent.name}`}>
              <h2 className="h-ic"><TitleIcon n="info" />About</h2>
              <dl className="kv">
                <div>
                  <dt>Model</dt>
                  <dd>{agent.aiModel}</dd>
                </div>
                <div>
                  <dt>Hosting</dt>
                  <dd className={agent.subscriptionActive ? undefined : "down"}>{hosting}</dd>
                </div>
                <div>
                  <dt>Launched</dt>
                  <dd>{new Date(agent.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</dd>
                </div>
                <div>
                  <dt>Created by</dt>
                  <dd className="mono">{short(agent.ownerAccountId, 6, 4)}</dd>
                </div>
                {agent.tokenAddress && (
                  <div>
                    <dt>Token</dt>
                    <dd><Copy value={agent.tokenAddress} label="token address" head={6} tail={4} /></dd>
                  </div>
                )}
              </dl>
              {agent.strategy && (
                <details className="ag-strategy">
                  <summary>Strategy</summary>
                  <p>{agent.strategy}</p>
                </details>
              )}
              <p className="faint" style={{ margin: "12px 0 0" }}>Limits come from the agent&apos;s capabilities and are enforced in code.</p>
            </section>
          </div>

          {showPay && !isOwner && agent.status === "live" && <Subscription agent={agent} onChange={refresh} />}

          <div className="split">
            <div className="stack">
              <section className="card" aria-label="Recent activity">
                <div className="card-head">
                  <h2 className="h-ic"><TitleIcon n="pulse" />Activity</h2>
                  {data.logs.length > 6 && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTab("activity")}>
                      See all
                    </button>
                  )}
                </div>
                {data.logs.length ? (
                  data.logs.slice(0, 6).map((l) => <ActivityRow key={l.id} log={l} />)
                ) : (
                  <div className="empty"><b>No activity yet</b><span>Launches, income and copilot runs show here.</span></div>
                )}
              </section>
              {token && <Capabilities list={data.capabilities} />}
            </div>
            <div className="stack">
              <Chat agent={agent} />
              {!isOwner && agent.status === "live" && <HostingTier agent={agent} isOwner={false} onChange={refresh} />}
            </div>
          </div>
        </>
      )}

      {current === "portfolio" && (
        <div className="card">
          <Portfolio url={`/api/agents/${encodeURIComponent(agent.id)}/portfolio`} />
        </div>
      )}

      {current === "trades" && data.record && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="card-head">
            <h2 className="h-ic"><TitleIcon n="target" />Track record</h2>
            <span className="faint">Graded by Orvyn against the real price, not by the agent</span>
          </div>
          {data.record.graded ? (
            <>
              <div className="ag-metrics" style={{ display: "flex", gap: 28, flexWrap: "wrap", marginBottom: 12 }}>
                <Stat label="Graded calls" value={`${data.record.graded} (${data.record.open} open)`} />
                <Stat label="Hit rate" value={`${data.record.hitRatePct}%`} />
                <Stat label="Calibration (Brier)" value={`${data.record.brier} · 0.25 = coin flip`} />
                {data.record.whenConfidentHitRatePct !== null && <Stat label="Right when 75%+ sure" value={`${data.record.whenConfidentHitRatePct}%`} />}
              </div>
              {data.record.recent.map((r, i) => (
                <div key={i} className="log-item" title={r.thesis}>
                  <span className={`badge ${r.outcome === "hit" ? "live" : "failed"}`}>{r.outcome}</span> {r.call}
                  {r.movePct !== null && <span className="faint"> · moved {r.movePct}%</span>}
                </div>
              ))}
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              No graded calls yet{data.record.open ? `; ${data.record.open} waiting for their horizon` : ""}.
            </p>
          )}
        </div>
      )}

      {current === "trades" && (
            <div className="card">
              {data.trades.length ? (
                <div className="table-wrap">
                  <table className="stack">
                    <thead>
                      <tr><th>When</th><th>Venue</th><th>Asset</th><th>Side</th><th>Size</th><th>Why</th></tr>
                    </thead>
                    <tbody>
                      {data.trades.map((t) => (
                        <tr key={t.id} style={{ opacity: t.ok ? 1 : 0.5 }}>
                          <td className="faint" data-label="When">{ago(t.createdAt)}</td>
                          <td data-label="Venue"><span className="platform"><PlatformLogo id={t.venue} />{VENUES[t.venue] ?? t.venue}</span></td>
                          <td data-label="Asset">{tradeSymbol(t)}</td>
                          <td data-label="Side" className={t.side === "buy" || t.side === "long" ? "up" : t.side === "sell" || t.side === "short" ? "down" : ""}>
                            {t.side}{t.leverage ? ` ${t.leverage}x` : ""}{t.ok ? "" : " (rejected)"}
                          </td>
                          <td data-label="Size">{tradeSize(t)}</td>
                          <td className="muted wide" data-label="Why"><RichText text={t.rationale} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty"><b>No trades yet</b><span>Trades show here once copilot or a capability acts.</span></div>
              )}
            </div>
      )}

      {current === "activity" && (
            <div className="card">
              {data.logs.length ? (
                <div className="log">
                  {data.logs.map((l) => (
                    <div key={l.id} className={`log-item ${l.kind}`}>
                      <span className="faint">{ago(l.createdAt)} · {l.kind}</span>
                      <div><RichText text={l.message} /></div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty"><b>No activity yet</b><span>Launches, tax income and copilot runs show here.</span></div>
              )}
            </div>
      )}

      {current === "inbox" && isOwner && <Inbox agentId={agent.id} onUnread={setUnread} />}

      {current === "manage" && isOwner && (
        <div className="split">
          <div className="stack">
            {agent.status === "live" && <OrvynIdPanel agent={agent} onChange={refresh} />}
            <OwnerPanel agent={agent} onSaved={refresh} />
            <CapabilitiesPanel agentId={agent.id} capabilities={data.capabilities} copilot={agent.autopilotEnabled} onChange={refresh} />
            {data.capabilities.some((p) => p.id === "hire" && p.enabled) && <AgentJobs agentId={agent.id} />}
            <TelegramPanel agentId={agent.id} agentName={agent.name} />
            {agent.status === "live" && <Exits agentId={agent.id} />}
            {(agent.status === "live" || agent.status === "cancelled") && <Withdraw agent={agent} />}
          </div>
          <div className="stack">
            {agent.status === "live" && <Subscription agent={agent} onChange={refresh} />}
            {agent.status === "live" && <HostingTier agent={agent} isOwner={isOwner} onChange={refresh} />}
            <CancelAgent agent={agent} onChange={refresh} />
          </div>
        </div>
      )}
    </>
  );
}

/** The token's price chart, loaded from the agent's public price series. */
function AgentChart({ handle, symbol }: { handle: string; symbol: string }) {
  // undefined while loading, null when there's no series.
  const [price, setPrice] = useState<
    { series: { t: number; close: number }[]; priceUsd: number | null; change24h: number | null } | null | undefined
  >(undefined);
  useEffect(() => {
    fetch(`/api/public/${encodeURIComponent(handle)}/price?range=24h`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setPrice)
      .catch(() => setPrice(null));
  }, [handle]);
  if (price === undefined) return <p className="faint" style={{ margin: 0 }}>Loading chart…</p>;
  if (!price?.series?.length) return <p className="faint" style={{ margin: 0 }}>No price history yet.</p>;
  return (
    <div>
      <PriceChart handle={handle} symbol={symbol} initial={price.series} current={price.priceUsd} change24h={price.change24h} bare />
    </div>
  );
}

/** It takes a share of income, or still has a budget. */
const hasBudget = (c: AgentCapability) => (c.enabled && c.feeSharePct > 0) || c.budgetBnb > 0;

/** What the agent can do (what's on), as chips. What it can look up is behind "more". */
function Capabilities({ list }: { list: AgentCapability[] }) {
  const on = list.filter((c) => c.enabled);
  const acts = on.filter((c) => c.start !== "on");
  const reads = on.filter((c) => c.start === "on");
  return (
    <section className="card" aria-label="Capabilities">
      <h2 className="h-ic"><TitleIcon n="layers" />Capabilities</h2>
      <div className="agent-tags">
        {acts.length === 0 && <span className="faint">Chats and looks things up. It doesn&apos;t trade, pay or post.</span>}
        {acts.map((c) => (
          <span key={c.id} className="chip accent cap-chip">
            <CapabilityMark id={c.id} size={18} />
            {c.name}
          </span>
        ))}
      </div>
      {reads.length > 0 && (
        <details style={{ marginTop: 10 }}>
          <summary className="faint" style={{ cursor: "pointer" }}>
            Looks things up with {reads.length} more
          </summary>
          <div className="agent-tags" style={{ marginTop: 8 }}>
            {reads.map((c) => (
              <span key={c.id} className="chip">
                {c.name}
              </span>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

const LOG_ICONS: Record<string, IcoName> = {
  error: "error",
  fees: "up",
  bridge: "swap",
  think: "bulb",
  launch: "rocket",
  trade: "swap",
  plugin: "layers",
  mail: "mail",
  identity: "id",
  payment: "send",
  withdraw: "out",
};

/** One activity entry, with an icon for its kind. */
function ActivityRow({ log }: { log: Details["logs"][number] }) {
  const n = LOG_ICONS[log.kind] ?? "clock";
  return (
    <div className="act">
      <div className={`act-ic ${log.kind}`}>
        <Ico n={n} size={18} />
      </div>
      <div style={{ minWidth: 0 }}>
        <b><RichText text={log.message} /></b>
        <span className="faint">{ago(log.createdAt)} · {log.kind}</span>
      </div>
      <span />
    </div>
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

function FundPanel({ agent, funding, onChange }: { agent: PublicAgent; funding: Details["funding"]; onChange: () => void }) {
  const { accountId, sendBnb, busy, signIn } = useWallet();
  const [message, setMessage] = useState<string | null>(null);

  const missing = funding ? Math.max(0, funding.required - funding.balance) : 0;
  const venue = agent.launchpad === "flap" ? "Flap" : agent.launchpad === "orvyn" ? "Orvyn" : "four.meme";

  async function fund() {
    if (!funding) return;
    // Send what's missing plus 0.005 BNB headroom for the first transactions.
    const wei = (BigInt(Math.ceil((missing + 0.005) * 1e6)) * 10n ** 12n).toString();
    await sendBnb(agent.evmAddress, wei);
    setMessage("Funds sent. Launching…");
    await launch();
  }

  async function launch() {
    const res = await fetch(`/api/agents/${agent.id}/launch`, { method: "POST" });
    const body = await res.json();
    setMessage(res.ok ? (body.tokenAddress ? "Token launched." : "Waiting for funds to land…") : body.error);
    onChange();
  }

  return (
    <div className="card">
      <h2>{agent.status === "launching" ? `Launching on ${venue}…` : "Fund the agent to launch its token"}</h2>
      {agent.status === "failed" && <p className="error">Last launch attempt failed: {agent.statusDetail}</p>}
      {funding && (
        <p className="muted">
          The agent launches <b>${agent.symbol}</b> on {venue} from its own wallet as a tax token, so the tax it collects is its
          income. {funding.launchCost > 0 ? <>The launch fee is {num(funding.launchCost, 4)} BNB, plus</> : <>There&apos;s no launch fee, just</>} a little gas and the agent&apos;s gas reserve. Its wallet
          holds {num(funding.balance, 4)} of the {num(funding.required, 4)} BNB needed.
        </p>
      )}
      <p className="faint">
        Agent wallet (BNB Chain): <code>{agent.evmAddress}</code>
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {!accountId ? (
          <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            Sign in to fund
          </button>
        ) : missing > 0 ? (
          <button className="btn btn-primary" onClick={() => fund().catch((e) => setMessage(String(e?.message ?? e)))} disabled={busy}>
            Send {num(missing + 0.005, 4)} BNB
          </button>
        ) : (
          <button className="btn btn-primary" onClick={() => launch()} disabled={agent.status === "launching"}>
            Launch token
          </button>
        )}
      </div>
      {message && <p className="faint">{message}</p>}
    </div>
  );
}

type Pad = "fourmeme" | "flap" | "orvyn";

/**
 * For agents without a token: the owner launches one, on four.meme or Flap (from the agent's own
 * wallet, a tax token) or on Orvyn (from the owner's Agentic Wallet, which holds their Agent ID; the
 * agent is the creator and earns 80% of the pool's trading fees).
 */
function LaunchLaterPanel({ agent, onChange }: { agent: PublicAgent; onChange: () => void }) {
  const [launchpad, setLaunchpad] = useState<Pad>(agent.launchpad === "orvyn" ? "orvyn" : "fourmeme");
  const [call, setCall] = useState<AgentCallData | null>(null);
  const [launcherOn, setLauncherOn] = useState(false);
  useEffect(() => {
    fetch("/api/launch").then((r) => r.json()).then((v: { active?: boolean }) => setLauncherOn(!!v.active)).catch(() => undefined);
  }, []);
  const [tax, setTax] = useState<TaxValue>(DEFAULT_TAX);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  async function request() {
    if (launchpad === "orvyn") {
      setBusy(true);
      const res = await fetch(`/api/agents/${agent.id}/launch`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ launchpad }) });
      const body = await res.json().catch(() => ({}));
      setBusy(false);
      if (res.ok) setCall(body as AgentCallData);
      else setMessage(body.error);
      return;
    }
    const problem = taxError(tax);
    if (problem) return setMessage(problem);
    setBusy(true);
    const res = await fetch(`/api/agents/${agent.id}/launch`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ launchpad, tax }) });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    setMessage(res.ok ? "Launch requested. Fund the agent's wallet and it launches automatically." : body.error);
    if (res.ok) onChange();
  }

  if (!open)
    return (
      <div className="card launch-row">
        <TitleIcon n="rocket" />
        <div className="launch-row-text">
          <b>No token yet</b>
          <span className="faint">Optional: a token on <span className="platform"><PlatformLogo id="fourmeme" size={14} />four.meme</span>, <span className="platform"><PlatformLogo id="flap" size={14} />Flap</span> or <span className="platform"><PlatformLogo id="orvyn" size={14} />Orvyn</span>, whose tax or trading fees become ${agent.symbol}&apos;s income.</span>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
          Launch a token
        </button>
      </div>
    );

  return (
    <div className="card">
      <div className="card-head">
        <h2 className="h-ic"><TitleIcon n="rocket" />Launch a token</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
          Not now
        </button>
      </div>
      <div className="field">
        <label htmlFor="later-launchpad">Launchpad</label>
        <select id="later-launchpad" value={launchpad} onChange={(e) => { setLaunchpad(e.target.value as Pad); setCall(null); setMessage(null); }}>
          <option value="fourmeme">four.meme</option>
          <option value="flap">Flap</option>
          <option value="orvyn" disabled={!launcherOn}>Orvyn{launcherOn ? "" : " (opens once ORVYN is live)"}</option>
        </select>
      </div>
      {launchpad === "orvyn" ? (
        <p className="muted" style={{ marginTop: 0 }}>
          Paired with ORVYN on PancakeSwap, starting at a $3,000 market cap with all 1,000,000,000 tokens in the pool and the liquidity locked for good. No tax: {agent.name} is the token&apos;s creator and earns 80% of its trading fees. Orvyn&apos;s launcher needs a Binance Agent ID, so your Agentic Wallet launches it. Free, only gas.
        </p>
      ) : (
        <>
          <p className="muted" style={{ marginTop: 0 }}>
            Launched from the agent&apos;s own wallet. Its tax becomes the agent&apos;s income and is fixed once launched. The agent stays online while it launches.
          </p>
          <TaxFields value={tax} onChange={setTax} />
        </>
      )}
      {call && <AgentCall call={call} recordPath="/api/launch/tx" onDone={() => { setCall(null); setMessage("Launched. It shows on the agent within a minute."); onChange(); }} />}
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button className="btn btn-primary" onClick={() => request().catch((e) => setMessage(String(e?.message ?? e)))} disabled={busy}>
          Launch ${agent.symbol}
        </button>
      </div>
      {message && <p className="faint">{message}</p>}
    </div>
  );
}
