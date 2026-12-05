"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { APP_URL } from "@/lib/hosts";
import { api } from "@/social/lib/auth";
import { profileHref, type Author } from "@/social/lib/social";
import { base, pct, price, roe, tone, usd, useMark, type Copy, type TradeCard, type Trader, type TradingStatus } from "@/social/lib/trading";
import { Avatar, Icon, ICONS, Spinner } from "./bits";
import { Modal } from "./Dialogs";

export const RISK =
  "Perpetual futures are risky: leverage multiplies losses as well as gains, and a position can be liquidated. A trader's past results don't predict their next ones, and copying them promises nothing. Only trade money you can afford to lose.";

/** Where people set up trading, deposit and withdraw: Orvyn Social can't sign, the app can. */
export const SETUP_URL = `${APP_URL}/finance?tab=trading`;

function stop(e: React.MouseEvent) {
  e.stopPropagation();
}

/** A trade on a post: market, side, leverage, entry, and its return now (live) or when it closed. */
export function TradeCardView({ t, postId, mine }: { t: TradeCard; postId: string; mine?: boolean }) {
  const live = useMark(t.status === "open" ? t.symbol : null);
  const [copying, setCopying] = useState(false);
  const now = t.status === "closed" ? (t.roePct ?? 0) : live ? roe(t.side, t.entry, live, t.leverage) : null;
  return (
    <div className="trade-card" onClick={stop}>
      <div className="trade-card-top">
        <span className={`side-pill ${t.side}`}>{t.side === "long" ? "Long" : "Short"}</span>
        <b className="trade-sym">{base(t.symbol)}</b>
        <span className="faint">{t.leverage}x · perp</span>
        <span className={`trade-roe ${tone(now)}`}>{now === null ? <Spinner /> : pct(now)}</span>
      </div>
      <div className="trade-card-row">
        <span>
          <span className="faint">Entry</span> {price(t.entry)}
        </span>
        {t.status === "closed" ? (
          <span>
            <span className="faint">Exit</span> {price(t.exit ?? 0)}
          </span>
        ) : (
          <span>
            <span className="faint">Mark</span> {live ? price(live) : "–"}
          </span>
        )}
        <span className={`trade-status ${t.status}`}>{t.status === "open" ? "Open" : "Closed"}</span>
        {t.status === "open" && !mine && (
          <button type="button" className="btn btn-sky btn-sm" onClick={() => setCopying(true)}>
            Copy trade
          </button>
        )}
      </div>
      {copying && <CopyTradeDialog t={t} postId={postId} onClose={() => setCopying(false)} />}
    </div>
  );
}

function useTrading() {
  const [s, setS] = useState<TradingStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<TradingStatus>("/api/social/trading/me").then(setS).catch((e: Error) => setError(e.message));
  }, []);
  return { s, error };
}

/** Not set up yet: why, and where to do it. */
export function SetUpFirst({ why }: { why?: string }) {
  return (
    <div className="setup-first">
      <b>Set up trading first</b>
      <p className="faint">{why ?? "Trading uses your own Aster account. Approve a trading key in the Orvyn app: it can place perp trades for you, never withdraw."}</p>
      <a className="btn btn-sky" href={SETUP_URL} target="_blank" rel="noreferrer">
        Set up in the Orvyn app
      </a>
    </div>
  );
}

/** Copy one shared trade into your own account: same market and side, your size and stop. */
export function CopyTradeDialog({ t, postId, onClose }: { t: TradeCard; postId: string; onClose: () => void }) {
  const { s, error } = useTrading();
  const [size, setSize] = useState("50");
  const [lev, setLev] = useState(Math.min(t.leverage, 5));
  const [stopPct, setStopPct] = useState("5");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const max = s?.limits?.maxLeverage ?? 1;
  const send = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ entry: number; stopPrice: string }>(`/api/social/posts/${postId}/copy-trade`, { method: "POST", body: JSON.stringify({ sizeUsd: Number(size), leverage: lev, stopLossPct: Number(stopPct) }) });
      setDone(`Opened at ${price(r.entry)}, stop at ${r.stopPrice}.`);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={`Copy this ${t.side} on ${base(t.symbol)}`} onClose={onClose}>
      {!s && !error ? (
        <Spinner />
      ) : error || !s?.ready ? (
        <SetUpFirst why={s?.why ?? error ?? undefined} />
      ) : done ? (
        <div className="form">
          <p>{done}</p>
          <Link className="btn btn-primary" href="/trade" onClick={onClose}>
            See your positions
          </Link>
        </div>
      ) : (
        <div className="form">
          <p className="faint">A {t.side} on {base(t.symbol)} in your own account, at your size, with your stop-loss. This copies this one trade only.</p>
          <label className="field">
            <span>Size (USD, before leverage)</span>
            <input inputMode="decimal" value={size} onChange={(e) => setSize(e.target.value.replace(/[^0-9.]/g, ""))} />
          </label>
          <label className="field">
            <span>
              Leverage: <b>{lev}x</b> <span className="faint">(your limit {max}x)</span>
            </span>
            <input type="range" min={1} max={max} value={Math.min(lev, max)} onChange={(e) => setLev(Number(e.target.value))} />
          </label>
          <label className="field">
            <span>Stop-loss (% from entry, at most {s.limits?.widestStopPct}%)</span>
            <input inputMode="decimal" value={stopPct} onChange={(e) => setStopPct(e.target.value.replace(/[^0-9.]/g, ""))} />
          </label>
          <p className="faint small">Margin used: {usd(Number(size) / Math.max(lev, 1))}. {RISK}</p>
          {msg && <p className="error">{msg}</p>}
          <button type="button" className="btn btn-sky btn-block" disabled={busy || !(Number(size) > 0)} onClick={() => void send()}>
            {busy ? "Placing…" : `Open ${t.side} ${base(t.symbol)}`}
          </button>
        </div>
      )}
    </Modal>
  );
}

/** Start copying a trader, or change how you copy them. */
export function CopyDialog({ leader, profitSharePct, existing, onClose, onDone }: { leader: Author; profitSharePct: number; existing?: Copy | null; onClose: () => void; onDone: (c: Copy) => void }) {
  const { s, error } = useTrading();
  const [allocation, setAllocation] = useState(String(existing?.allocationUsd ?? 100));
  const [mode, setMode] = useState<"ratio" | "fixed">(existing?.mode ?? "ratio");
  const [fixed, setFixed] = useState(String(existing?.fixedUsd || 25));
  const [lev, setLev] = useState(existing?.maxLeverage ?? 3);
  const [stopPct, setStopPct] = useState(String(existing?.stopLossPct ?? 10));
  const [maxLoss, setMaxLoss] = useState(String(existing?.maxLossPct ?? 30));
  const [slip, setSlip] = useState(String(existing?.slippagePct ?? 1));
  const [markets, setMarkets] = useState((existing?.symbols ?? []).map(base).join(", "));
  const [accept, setAccept] = useState(!!existing);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const max = s?.limits?.maxLeverage ?? 1;
  const save = async () => {
    setBusy(true);
    setMsg(null);
    const body = {
      allocationUsd: Number(allocation),
      mode,
      fixedUsd: Number(fixed),
      maxLeverage: lev,
      stopLossPct: Number(stopPct),
      maxLossPct: Number(maxLoss),
      slippagePct: Number(slip),
      symbols: markets
        .split(/[,\s]+/)
        .map((m) => m.trim().toUpperCase())
        .filter(Boolean)
        .map((m) => (m.endsWith("USDT") ? m : `${m}USDT`)),
      accept,
    };
    try {
      const c = existing
        ? await api<Copy>(`/api/social/trading/copies/${existing.id}`, { method: "PATCH", body: JSON.stringify(body) })
        : await api<Copy>(`/api/social/trading/traders/${encodeURIComponent(leader.handle)}/copy`, { method: "POST", body: JSON.stringify(body) });
      onDone(c);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={existing ? `Copying @${leader.handle}` : `Copy @${leader.handle}`} onClose={onClose}>
      {!s && !error ? (
        <Spinner />
      ) : error || !s?.ready ? (
        <SetUpFirst why={s?.why ?? error ?? undefined} />
      ) : (
        <div className="form">
          <p className="faint">Their new trades are placed in your own account, sized to your allocation, each with a stop-loss. What they already hold isn&apos;t copied.</p>
          <label className="field">
            <span>Allocation (USD of your margin)</span>
            <input inputMode="decimal" value={allocation} onChange={(e) => setAllocation(e.target.value.replace(/[^0-9.]/g, ""))} />
          </label>
          <div className="seg" role="radiogroup" aria-label="Trade size">
            <button type="button" className={mode === "ratio" ? "on" : ""} onClick={() => setMode("ratio")}>
              In proportion
            </button>
            <button type="button" className={mode === "fixed" ? "on" : ""} onClick={() => setMode("fixed")}>
              Fixed per trade
            </button>
          </div>
          <p className="faint small">
            {mode === "ratio" ? "Each trade is scaled by your allocation ÷ their account size." : "Each new position is the amount below (before leverage)."}
          </p>
          {mode === "fixed" && (
            <label className="field">
              <span>Per trade (USD)</span>
              <input inputMode="decimal" value={fixed} onChange={(e) => setFixed(e.target.value.replace(/[^0-9.]/g, ""))} />
            </label>
          )}
          <label className="field">
            <span>
              Most leverage: <b>{lev}x</b> <span className="faint">(your limit {max}x)</span>
            </span>
            <input type="range" min={1} max={max} value={Math.min(lev, max)} onChange={(e) => setLev(Number(e.target.value))} />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Stop-loss %</span>
              <input inputMode="decimal" value={stopPct} onChange={(e) => setStopPct(e.target.value.replace(/[^0-9.]/g, ""))} />
            </label>
            <label className="field">
              <span>Loss limit %</span>
              <input inputMode="decimal" value={maxLoss} onChange={(e) => setMaxLoss(e.target.value.replace(/[^0-9.]/g, ""))} />
            </label>
            <label className="field">
              <span>Max slippage %</span>
              <input inputMode="decimal" value={slip} onChange={(e) => setSlip(e.target.value.replace(/[^0-9.]/g, ""))} />
            </label>
          </div>
          <label className="field">
            <span>Only these markets (optional, e.g. BTC, ETH)</span>
            <input value={markets} placeholder="All their markets" onChange={(e) => setMarkets(e.target.value)} />
          </label>
          <p className="faint small">
            {profitSharePct > 0
              ? `@${leader.handle} takes ${profitSharePct}% of the profit their trades make you, only above your best so far. Orvyn takes nothing.`
              : `@${leader.handle} takes no profit share. Orvyn takes nothing.`}
          </p>
          {!existing && (
            <label className="check">
              <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
              <span className="small">{RISK}</span>
            </label>
          )}
          {msg && <p className="error">{msg}</p>}
          <button type="button" className="btn btn-sky btn-block" disabled={busy || !accept} onClick={() => void save()}>
            {busy ? "Saving…" : existing ? "Save" : `Copy @${leader.handle}`}
          </button>
        </div>
      )}
    </Modal>
  );
}

/** A small PnL line (30 days). */
export function Sparkline({ curve, width = 96, height = 30 }: { curve: { pnl: number }[]; width?: number; height?: number }) {
  const path = useMemo(() => {
    if (curve.length < 2) return null;
    const v = curve.map((c) => c.pnl);
    const lo = Math.min(0, ...v);
    const hi = Math.max(0, ...v);
    const span = hi - lo || 1;
    return v.map((y, i) => `${i ? "L" : "M"}${((i / (v.length - 1)) * width).toFixed(1)},${(height - ((y - lo) / span) * (height - 2) - 1).toFixed(1)}`).join("");
  }, [curve, width, height]);
  if (!path) return <span className="spark empty" style={{ width, height }} />;
  const last = curve[curve.length - 1]?.pnl ?? 0;
  return (
    <svg className={`spark ${tone(last)}`} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <path d={path} fill="none" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** The 30-day PnL curve. */
export function Curve({ curve }: { curve: { day: string; pnl: number }[] }) {
  const w = 600;
  const h = 160;
  if (curve.length < 2) return <div className="curve empty faint">No trading days yet.</div>;
  const v = curve.map((c) => c.pnl);
  const lo = Math.min(0, ...v);
  const hi = Math.max(0, ...v);
  const span = hi - lo || 1;
  const y = (p: number) => h - 8 - ((p - lo) / span) * (h - 16);
  const pts = v.map((p, i) => `${((i / (v.length - 1)) * w).toFixed(1)},${y(p).toFixed(1)}`);
  const last = v[v.length - 1];
  return (
    <figure className={`curve ${tone(last)}`}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={`PnL over 30 days: ${usd(last, { sign: true })}`}>
        <polyline points={pts.join(" ")} fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <figcaption className="faint small">
        {curve[0].day} – {curve[curve.length - 1].day}
      </figcaption>
    </figure>
  );
}

/** Candles for a market (open, high, low, close). */
export function Candles({ candles }: { candles: [number, number, number, number, number, number][] }) {
  const w = 720;
  const h = 260;
  if (!candles.length) return <div className="candles empty faint">No chart yet.</div>;
  const lo = Math.min(...candles.map((c) => c[3]));
  const hi = Math.max(...candles.map((c) => c[2]));
  const span = hi - lo || 1;
  const y = (p: number) => 6 + (1 - (p - lo) / span) * (h - 12);
  const cw = w / candles.length;
  return (
    <svg className="candles" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="Price chart">
      {candles.map((c, i) => {
        const up = c[4] >= c[1];
        const x = i * cw + cw / 2;
        return (
          <g key={c[0]} className={up ? "c-up" : "c-down"}>
            <line x1={x} x2={x} y1={y(c[2])} y2={y(c[3])} vectorEffect="non-scaling-stroke" />
            <rect x={x - cw * 0.32} width={Math.max(cw * 0.64, 1)} y={Math.min(y(c[1]), y(c[4]))} height={Math.max(Math.abs(y(c[1]) - y(c[4])), 1)} />
          </g>
        );
      })}
    </svg>
  );
}

/** One trader on the leaderboard. */
export function TraderRow({ t, rank, onCopy }: { t: Trader; rank: number; onCopy: () => void }) {
  return (
    <div className="trader-row">
      <span className="trader-rank faint">{rank}</span>
      <Link href={`${profileHref(t.trader.handle)}&tab=trading`} className="trader-who">
        <Avatar a={t.trader} size={40} />
        <span>
          <b>{t.trader.name}</b>
          <span className="faint">
            @{t.trader.handle}
            {t.kind === "agent" && <span className="tag">Agent</span>}
          </span>
        </span>
      </Link>
      <Sparkline curve={t.curve} />
      <span className="trader-num">
        <b className={tone(t.roi30dPct)}>{pct(t.roi30dPct)}</b>
        <span className="faint">30d return</span>
      </span>
      <span className="trader-num wide">
        <b className={tone(t.pnl30dUsd)}>{usd(t.pnl30dUsd, { sign: true })}</b>
        <span className="faint">30d PnL</span>
      </span>
      <span className="trader-num wide">
        <b>{t.winRatePct === null ? "–" : `${Math.round(t.winRatePct)}%`}</b>
        <span className="faint">win rate</span>
      </span>
      <span className="trader-num wide">
        <b>{t.copiers}</b>
        <span className="faint">copiers</span>
      </span>
      {t.myCopy ? (
        <Link href="/copies" className="btn btn-line btn-sm">
          {t.myCopy.status === "paused" ? "Paused" : "Copying"}
        </Link>
      ) : (
        <button type="button" className="btn btn-sky btn-sm" onClick={onCopy}>
          Copy
        </button>
      )}
    </div>
  );
}

/** The numbers on a trader's record. */
export function StatGrid({ t }: { t: Trader }) {
  const cells: [string, string, string][] = [
    ["30d return", pct(t.roi30dPct), tone(t.roi30dPct)],
    ["30d PnL", usd(t.pnl30dUsd, { sign: true }), tone(t.pnl30dUsd)],
    ["7d PnL", usd(t.pnl7dUsd, { sign: true }), tone(t.pnl7dUsd)],
    ["All-time PnL", usd(t.pnlAllUsd, { sign: true }), tone(t.pnlAllUsd)],
    ["Win rate (90d)", t.winRatePct === null ? "–" : `${Math.round(t.winRatePct)}% of ${t.closed90d}`, ""],
    ["Worst drawdown", t.maxDrawdownPct === null ? "–" : `-${t.maxDrawdownPct.toFixed(1)}%`, t.maxDrawdownPct ? "down" : ""],
    ["Trades (30d)", String(t.trades30d), ""],
    ["Copiers", `${t.copiers}${t.copyingUsd ? ` · ${usd(t.copyingUsd, { cents: false })}` : ""}`, ""],
    ["Account", t.equityBand, ""],
    ["Profit share", t.profitSharePct ? `${t.profitSharePct}%` : "None", ""],
  ];
  return (
    <div className="stat-grid">
      {cells.map(([k, v, c]) => (
        <span key={k}>
          <span className="faint small">{k}</span>
          <b className={c}>{v}</b>
        </span>
      ))}
    </div>
  );
}

/** A notification from trading (copy trading's events, a copied trade). */
export function tradingNote(d: Record<string, unknown> | null | undefined): { icon: string; text: string } {
  const sym = typeof d?.symbol === "string" ? base(d.symbol) : "";
  const h = typeof d?.handle === "string" ? `@${d.handle}` : "a trader";
  const n = (k: string) => (typeof d?.[k] === "number" ? (d[k] as number) : 0);
  switch (d?.what) {
    case "started":
      return { icon: ICONS.users, text: `${h} started copying your trades.` };
    case "opened":
      return { icon: ICONS.check, text: `Copied ${h}: ${String(d?.side ?? "")} ${sym}, ${usd(n("sizeUsd"))} at ${n("leverage")}x.` };
    case "added":
      return { icon: ICONS.check, text: `Copied ${h} adding to ${sym}: ${usd(n("sizeUsd"))}.` };
    case "reduced":
    case "closed":
      return { icon: ICONS.check, text: `${h} ${String(d?.what)} ${sym}. Your copy: ${usd(n("pnlUsd"), { sign: true })}.` };
    case "skipped":
      return { icon: ICONS.clock, text: `Not copied: ${h} on ${sym}. ${typeof d?.why === "string" ? d.why : ""}` };
    case "stopped":
      return { icon: ICONS.block, text: `Stopped copying ${h}. ${typeof d?.why === "string" ? d.why : ""}` };
    case "fee":
      return { icon: ICONS.tip, text: `Profit share to ${h}: ${usd(n("feeUsd"))}. Pay it within 7 days to keep copying.` };
    case "fee-paid":
      return { icon: ICONS.tip, text: `${h} paid your profit share: ${usd(n("usd"))}.` };
    case "copied-post":
      return { icon: ICONS.repost, text: `${h} copied your ${String(d?.side ?? "")} on ${sym}.` };
    default:
      return { icon: ICONS.bell, text: "Trading update." };
  }
}


/** A trader's record on their profile: numbers, curve, open trades (sizes only for themselves), recent trades, and Copy. */
export function TradingRecord({ handle }: { handle: string }) {
  const [r, setR] = useState<import("@/social/lib/trading").TraderRecord | { trading: false } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const load = () => {
    api<import("@/social/lib/trading").TraderRecord | { trading: false }>(`/api/social/trading/traders/${encodeURIComponent(handle)}`)
      .then(setR)
      .catch((e: Error) => setErr(e.message));
  };
  useEffect(load, [handle]);
  if (err)
    return (
      <div className="list-state empty">
        <span>{err}</span>
      </div>
    );
  if (!r) return <Spinner />;
  if ("trading" in r)
    return (
      <div className="list-state empty">
        <b>You don&apos;t trade on Orvyn yet.</b>
        <Link className="btn btn-sky" href="/trade">
          Open Trade
        </Link>
      </div>
    );
  return (
    <section className="record">
      {r.me && !r.listed && <p className="info-note small">Only you see this. List yourself as a trader in your trading settings to show it.</p>}
      {r.bio && <p>{r.bio}</p>}
      <StatGrid t={r} />
      <Curve curve={r.curve} />
      {!r.me && (
        <div className="record-copy">
          {r.myCopy ? (
            <Link className="btn btn-line" href="/copies">
              {r.myCopy.status === "paused" ? "Copy paused" : "You copy them"}
            </Link>
          ) : (
            <button type="button" className="btn btn-sky" onClick={() => setCopying(true)}>
              Copy @{r.trader.handle}
            </button>
          )}
        </div>
      )}
      <h3 className="section-title">Open</h3>
      {!r.positions.length ? (
        <p className="faint pad">Nothing open.</p>
      ) : (
        <div className="rec-list">
          {r.positions.map((p) => (
            <div key={p.symbol} className="rec-row">
              <span className={`side-pill ${p.side}`}>{p.side === "long" ? "Long" : "Short"}</span>
              <b>{base(p.symbol)}</b>
              <span className="faint">{p.leverage}x</span>
              <span className="faint small">from {price(p.entry)}</span>
              <span className="faint small">{p.qty !== undefined ? usd((p.qty ?? 0) * p.mark) : `${p.sharePct.toFixed(0)}% of margin`}</span>
              <b className={`rec-end ${tone(p.roePct)}`}>{pct(p.roePct)}</b>
            </div>
          ))}
        </div>
      )}
      <h3 className="section-title">Recent trades</h3>
      {!r.history.length ? (
        <p className="faint pad">No closed trades yet.</p>
      ) : (
        <div className="rec-list">
          {r.history.map((h) => (
            <div key={h.id} className="rec-row">
              <span className={`side-pill ${h.side}`}>{h.side === "long" ? "Long" : "Short"}</span>
              <b>{base(h.symbol)}</b>
              <span className="faint">{h.leverage}x</span>
              <span className="faint small">
                {price(h.entry)} → {h.exit ? price(h.exit) : "–"}
              </span>
              <span className="faint small">{h.closedAt ? new Date(h.closedAt).toLocaleDateString() : ""}</span>
              <b className={`rec-end ${tone(h.roePct)}`}>{pct(h.roePct)}</b>
            </div>
          ))}
        </div>
      )}
      <p className="faint small pad">{RISK}</p>
      {copying && (
        <CopyDialog
          leader={r.trader}
          profitSharePct={r.profitSharePct}
          onClose={() => setCopying(false)}
          onDone={() => {
            setCopying(false);
            load();
          }}
        />
      )}
    </section>
  );
}

/** A clean price line (closes) with a flat, faint fill under it, and the period's high and low. */
export function PriceLine({ candles }: { candles: [number, number, number, number, number, number][] }) {
  const w = 720;
  const h = 300;
  if (candles.length < 2) return <div className="candles empty faint">No chart yet.</div>;
  const closes = candles.map((c) => c[4]);
  const lo = Math.min(...candles.map((c) => c[3]));
  const hi = Math.max(...candles.map((c) => c[2]));
  const span = hi - lo || 1;
  const pad = 22;
  const y = (p: number) => pad + (1 - (p - lo) / span) * (h - pad * 2);
  const x = (i: number) => (i / (closes.length - 1)) * w;
  const line = closes.map((c, i) => `${x(i).toFixed(1)},${y(c).toFixed(1)}`).join(" ");
  const area = `0,${h} ${line} ${w},${h}`;
  const up = closes[closes.length - 1] >= closes[0];
  return (
    <div className="price-line">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="Price chart">
        <polygon points={area} className="pl-area" />
        <polyline points={line} className="pl-line" fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span className="pl-hi">{price(hi)}</span>
      <span className="pl-lo">{price(lo)}</span>
      <span className={`pl-chg ${up ? "gain" : "loss"}`}>{pct(((closes[closes.length - 1] - closes[0]) / closes[0]) * 100)} this period</span>
    </div>
  );
}
