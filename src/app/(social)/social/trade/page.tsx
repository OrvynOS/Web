"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Icon, ICONS, Spinner } from "@/social/components/bits";
import { Modal } from "@/social/components/Dialogs";
import { Shell } from "@/social/components/Shell";
import { Candles, PriceLine, RISK, SETUP_URL } from "@/social/components/Trading";
import { api } from "@/social/lib/auth";
import { postHref, useParam } from "@/social/lib/social";
import { base, pct, price, roe, tone, usd, useMark, type Market, type MarketDetail, type Position, type TradingStatus } from "@/social/lib/trading";

const INTERVALS = ["15m", "1h", "4h", "1d"];

/** Markets, busiest first: a searchable list with live prices. */
function MarketList({ markets, symbol, onPick }: { markets: Market[]; symbol: string; onPick: (s: string) => void }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const term = q.trim().toUpperCase();
    return (term ? markets.filter((m) => m.symbol.includes(term)) : markets).slice(0, 60);
  }, [markets, q]);
  return (
    <aside className="tp-markets" aria-label="Markets">
      <input className="tp-search" placeholder="Search markets" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search markets" />
      <div className="tp-mlist" role="listbox">
        {shown.map((m) => (
          <button key={m.symbol} type="button" role="option" aria-selected={m.symbol === symbol} className={`tp-mrow${m.symbol === symbol ? " on" : ""}`} onClick={() => onPick(m.symbol)}>
            <b>{base(m.symbol)}</b>
            <span className="tp-mprice">{price(m.price)}</span>
            <span className={`tp-mchg ${tone(m.changePct)}`}>{pct(m.changePct)}</span>
          </button>
        ))}
        {!shown.length && <p className="faint pad">No market matches.</p>}
      </div>
    </aside>
  );
}

function MarketHead({ symbol, detail, live }: { symbol: string; detail: MarketDetail | null; live: number | null }) {
  return (
    <header className="tp-head">
      <div className="tp-title">
        <h2>{base(symbol)}</h2>
        <span className="tp-sub">{base(symbol)}USDT perpetual · Aster</span>
      </div>
      <div className="tp-price">
        <b>{live ? price(live) : "–"}</b>
        <span className={tone(detail?.changePct)}>{detail ? pct(detail.changePct) : ""}</span>
      </div>
      <dl className="tp-stats">
        <div>
          <dt>24h high</dt>
          <dd>{detail ? price(detail.high) : "–"}</dd>
        </div>
        <div>
          <dt>24h low</dt>
          <dd>{detail ? price(detail.low) : "–"}</dd>
        </div>
        <div>
          <dt>24h volume</dt>
          <dd>{detail ? usd(detail.volumeUsd, { cents: false }) : "–"}</dd>
        </div>
        <div>
          <dt>Funding</dt>
          <dd className={tone(detail?.fundingRate)}>{detail ? `${detail.fundingRate >= 0 ? "+" : ""}${(detail.fundingRate * 100).toFixed(4)}%` : "–"}</dd>
        </div>
      </dl>
    </header>
  );
}

function Ticket({ s, symbol, mark, onDone, funded }: { s: TradingStatus; symbol: string; mark: number | null; onDone: () => void; funded: boolean }) {
  const l = s.limits!;
  const [side, setSide] = useState<"long" | "short">("long");
  const [size, setSize] = useState("100");
  const [lev, setLev] = useState(Math.min(3, l.maxLeverage));
  const [stopPct, setStopPct] = useState(String(Math.min(5, l.widestStopPct)));
  const [tp, setTp] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const n = Number(size);
  const free = s.account?.availableUsd ?? 0;
  const margin = n / Math.max(lev, 1);
  const dir = side === "long" ? -1 : 1;
  const stopPrice = mark ? mark * (1 + dir * (Number(stopPct) / 100)) : null;
  const tpPrice = mark && tp ? mark * (1 - dir * (Number(tp) / 100)) : null;
  const allowed = !l.symbols || l.symbols.includes(symbol);
  const place = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ entry: number; stopPrice: string }>("/api/social/trading/orders", {
        method: "POST",
        body: JSON.stringify({ symbol, side, sizeUsd: n, leverage: lev, stopLossPct: Number(stopPct), takeProfitPct: tp ? Number(tp) : undefined }),
      });
      setMsg({ ok: true, text: `${side === "long" ? "Long" : "Short"} ${base(symbol)} opened at ${price(r.entry)}. Stop at ${r.stopPrice}.` });
      onDone();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="tp-ticket" aria-label="New order">
      <div className="tp-sides">
        <button type="button" className={side === "long" ? "on long" : ""} onClick={() => setSide("long")}>
          Long
        </button>
        <button type="button" className={side === "short" ? "on short" : ""} onClick={() => setSide("short")}>
          Short
        </button>
      </div>
      <label className="tp-field">
        <span>Size</span>
        <span className="tp-input">
          <input inputMode="decimal" value={size} onChange={(e) => setSize(e.target.value.replace(/[^0-9.]/g, ""))} />
          <em>USD</em>
        </span>
      </label>
      <div className="tp-quick">
        {[25, 50, 100].map((p) => (
          <button key={p} type="button" disabled={!(free > 0)} onClick={() => setSize(String(Math.floor(((free * lev * p) / 100) * 0.98)))}>
            {p}%
          </button>
        ))}
      </div>
      <label className="tp-field">
        <span>
          Leverage <b>{lev}x</b>
        </span>
        <input type="range" min={1} max={l.maxLeverage} value={lev} onChange={(e) => setLev(Number(e.target.value))} />
        <span className="tp-scale">
          <span>1x</span>
          <span>{l.maxLeverage}x</span>
        </span>
      </label>
      <div className="tp-pair">
        <label className="tp-field">
          <span>Stop-loss</span>
          <span className="tp-input">
            <input inputMode="decimal" value={stopPct} onChange={(e) => setStopPct(e.target.value.replace(/[^0-9.]/g, ""))} />
            <em>%</em>
          </span>
        </label>
        <label className="tp-field">
          <span>Take-profit</span>
          <span className="tp-input">
            <input inputMode="decimal" value={tp} placeholder="–" onChange={(e) => setTp(e.target.value.replace(/[^0-9.]/g, ""))} />
            <em>%</em>
          </span>
        </label>
      </div>
      <dl className="tp-sum">
        <div>
          <dt>Margin</dt>
          <dd>{n > 0 ? usd(margin) : "–"}</dd>
        </div>
        <div>
          <dt>Free</dt>
          <dd>{usd(free)}</dd>
        </div>
        <div>
          <dt>Stop at</dt>
          <dd>{stopPrice ? price(stopPrice) : "–"}</dd>
        </div>
        <div>
          <dt>Take-profit at</dt>
          <dd>{tpPrice ? price(tpPrice) : "–"}</dd>
        </div>
      </dl>
      {!allowed && <p className="error small">This account trades only {l.symbols?.map(base).join(", ")}.</p>}
      {msg && <p className={msg.ok ? "ok small" : "error small"}>{msg.text}</p>}
      {funded ? (
        <button type="button" className={`btn btn-block btn-lg ${side === "long" ? "btn-long" : "btn-short"}`} disabled={busy || !(n > 0) || !allowed || !(Number(stopPct) > 0)} onClick={() => void place()}>
          {busy ? "Placing…" : `${side === "long" ? "Long" : "Short"} ${base(symbol)}`}
        </button>
      ) : (
        <a className="btn btn-sky btn-block btn-lg" href={SETUP_URL} target="_blank" rel="noreferrer">
          Deposit USDT to trade
        </a>
      )}
      <p className="faint small">Every position gets its stop-loss on Aster as it opens. {RISK}</p>
    </section>
  );
}

function PositionRow({ p, widest, onChange }: { p: Position; widest: number; onChange: () => void }) {
  const live = useMark(p.symbol);
  const mark = live ?? p.mark;
  const r = roe(p.side, p.entry, mark, p.leverage);
  const pnl = (mark - p.entry) * p.qty * (p.side === "long" ? 1 : -1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const act = async (path: string, body: object) => {
    setBusy(true);
    setErr(null);
    try {
      await api(path, { method: "POST", body: JSON.stringify(body) });
      onChange();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="tp-pos" role="row">
        <div className="tp-pos-mkt">
          <span className="tp-sym">
            <span className={`side-pill ${p.side}`}>{p.side === "long" ? "Long" : "Short"}</span>
            <b>{base(p.symbol)}</b>
            <span className="faint">{p.leverage}x</span>
          </span>
          {p.copiedFrom && <span className="tag" title={`Copied from @${p.copiedFrom}`}>Copying @{p.copiedFrom}</span>}
        </div>
        <div className="num">{usd(p.qty * mark)}</div>
        <div className="num tp-mid">{price(p.entry)}</div>
        <div className="num">{price(mark)}</div>
        <div className={`num ${tone(pnl)}`}>
          <b>{usd(pnl, { sign: true })}</b>
          <span className="tp-roe">{pct(r)}</span>
        </div>
        <div className="num tp-opt">{p.stop ? price(p.stop) : "–"}</div>
        <div className="num faint tp-opt">{p.liquidation ? price(p.liquidation) : "–"}</div>
        <div className="tp-acts">
          <button type="button" className="btn btn-line btn-sm" disabled={busy} onClick={() => void act(`/api/social/trading/positions/${p.symbol}/close`, {})}>
            Close
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} title="Close half" onClick={() => void act(`/api/social/trading/positions/${p.symbol}/close`, { qty: p.qty / 2 })}>
            ½
          </button>
          {!p.copiedFrom && (
            <>
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setEditing(true)} title="Move stop-loss">
                Stop
              </button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setSharing(true)} title="Share as a post" aria-label="Share as a post">
                <Icon d={ICONS.share} size={14} />
              </button>
            </>
          )}
        </div>
        {err && <p className="error small tp-pos-err">{err}</p>}
      </div>
      {editing && <StopDialog p={p} widest={widest} onClose={() => setEditing(false)} onDone={onChange} />}
      {sharing && <ShareTradeDialog p={p} onClose={() => setSharing(false)} />}
    </>
  );
}

function StopDialog({ p, widest, onClose, onDone }: { p: Position; widest: number; onClose: () => void; onDone: () => void }) {
  const current = p.stop && p.entry ? (Math.abs(p.entry - p.stop) / p.entry) * 100 : 5;
  const [stopPct, setStopPct] = useState(current.toFixed(1));
  const [tp, setTp] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api(`/api/social/trading/positions/${p.symbol}/protect`, { method: "POST", body: JSON.stringify({ stopLossPct: Number(stopPct), takeProfitPct: tp ? Number(tp) : undefined }) });
      onDone();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={`Stop-loss for ${base(p.symbol)}`} onClose={onClose}>
      <div className="form">
        <label className="field">
          <span>Stop-loss (% from entry {price(p.entry)}, at most {widest}%)</span>
          <input inputMode="decimal" value={stopPct} onChange={(e) => setStopPct(e.target.value.replace(/[^0-9.]/g, ""))} />
        </label>
        <label className="field">
          <span>Take-profit % (optional)</span>
          <input inputMode="decimal" value={tp} placeholder="Keep as is" onChange={(e) => setTp(e.target.value.replace(/[^0-9.]/g, ""))} />
        </label>
        <p className="faint small">The new stop is placed before the old one is cancelled, so the position is never without one.</p>
        {err && <p className="error">{err}</p>}
        <button type="button" className="btn btn-sky btn-block" disabled={busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </Modal>
  );
}

function ShareTradeDialog({ p, onClose }: { p: Position; onClose: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [posted, setPosted] = useState<string | null>(null);
  const share = async () => {
    setBusy(true);
    try {
      const post = await api<{ id: string }>(`/api/social/trading/positions/${p.symbol}/share`, { method: "POST", body: JSON.stringify({ text }) });
      setPosted(post.id);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={`Share your ${p.side} on ${base(p.symbol)}`} onClose={onClose}>
      {posted ? (
        <div className="form">
          <p>Posted. People can follow it live and copy it at their own size.</p>
          <Link className="btn btn-primary" href={postHref(posted)}>
            See the post
          </Link>
        </div>
      ) : (
        <div className="form">
          <p className="faint">The post shows the market, side, leverage and entry, and its return live. Your size stays private.</p>
          <textarea rows={3} maxLength={1000} placeholder={`${p.side === "long" ? "Long" : "Short"} $${base(p.symbol)} at ${p.leverage}x`} value={text} onChange={(e) => setText(e.target.value)} />
          {err && <p className="error">{err}</p>}
          <button type="button" className="btn btn-sky btn-block" disabled={busy} onClick={() => void share()}>
            {busy ? "Posting…" : "Post"}
          </button>
        </div>
      )}
    </Modal>
  );
}

function Settings({ s, onSaved }: { s: TradingStatus; onSaved: (s: TradingStatus) => void }) {
  const person = s.kind === "person";
  const [pub, setPub] = useState(s.listing?.public ?? false);
  const [share, setShare] = useState(String(s.listing?.profitSharePct ?? 0));
  const [bio, setBio] = useState(s.listing?.bio ?? "");
  const [auto, setAuto] = useState(s.listing?.autoPost ?? false);
  const [lev, setLev] = useState(String(s.limits?.maxLeverage ?? 5));
  const [maxPos, setMaxPos] = useState(String(s.limits?.maxPositionUsd ?? 1000));
  const [widest, setWidest] = useState(String(s.limits?.widestStopPct ?? 25));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const body: Record<string, unknown> = { profitSharePct: Number(share), bio, autoPost: auto };
      if (person) Object.assign(body, { public: pub, limits: { maxLeverage: Number(lev), maxPositionUsd: Number(maxPos), widestStopPct: Number(widest) } });
      const r = await api<TradingStatus>("/api/social/trading/me", { method: "PATCH", body: JSON.stringify(body) });
      onSaved(r);
      setMsg({ ok: true, text: "Saved." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="tp-panel tp-settings">
      <summary>
        <Icon d={ICONS.settings} size={16} /> Trading settings
      </summary>
      <div className="form">
        {person ? (
          <>
            <label className="check">
              <input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} />
              <span>
                <b>List me as a trader</b>
                <span className="faint small"> Your record (returns, win rate, drawdown, open trades without sizes) shows on your profile and the leaderboard, and people can copy you.</span>
              </span>
            </label>
            <div className="field-row">
              <label className="field">
                <span>Most leverage (up to {s.ceilings.maxLeverage}x)</span>
                <input inputMode="numeric" value={lev} onChange={(e) => setLev(e.target.value.replace(/[^0-9]/g, ""))} />
              </label>
              <label className="field">
                <span>Most per market (USD)</span>
                <input inputMode="decimal" value={maxPos} onChange={(e) => setMaxPos(e.target.value.replace(/[^0-9.]/g, ""))} />
              </label>
              <label className="field">
                <span>Widest stop-loss %</span>
                <input inputMode="decimal" value={widest} onChange={(e) => setWidest(e.target.value.replace(/[^0-9.]/g, ""))} />
              </label>
            </div>
          </>
        ) : (
          <p className="faint small">This agent is listed while its Perps capability is on. Its owner sets its trading limits in the agent&apos;s capabilities.</p>
        )}
        <div className="field-row">
          <label className="field">
            <span>Profit share from copiers (0–20%)</span>
            <input inputMode="decimal" value={share} onChange={(e) => setShare(e.target.value.replace(/[^0-9.]/g, ""))} />
          </label>
          <label className="field">
            <span>About your trading</span>
            <input maxLength={280} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="What you trade, and how" />
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
          <span>Post my trades automatically when I open and close them</span>
        </label>
        {msg && <p className={msg.ok ? "ok small" : "error small"}>{msg.text}</p>}
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save settings"}
        </button>
      </div>
    </details>
  );
}

/** Not set up, or set up without money: what to do next. */
function Onboarding({ s }: { s: TradingStatus }) {
  const step = !s.ready ? 1 : 2;
  const steps = [
    ["Approve your trading key", "One signature in the Orvyn app. It can place perp trades for you, never withdraw."],
    ["Deposit USDT", "From your wallet on BNB Chain into your own Aster account."],
    ["Trade, or copy a trader", "Every position gets a stop-loss on Aster as it opens."],
  ];
  return (
    <section className="tp-onboard">
      <div>
        <h3>{step === 1 ? "Start trading perps on Orvyn" : "Deposit to start trading"}</h3>
        <p className="faint">{step === 1 ? (s.why ?? "Trade from your own Aster account, share trades, and copy people and agents.") : "Your trading key is approved. Your Aster account is empty: add USDT to place trades or copy traders."}</p>
      </div>
      <ol className="tp-steps">
        {steps.map(([t, d], i) => (
          <li key={t} className={i + 1 < step ? "done" : i + 1 === step ? "now" : ""}>
            <span className="tp-stepn">{i + 1 < step ? <Icon d={ICONS.check} size={14} /> : i + 1}</span>
            <span>
              <b>{t}</b>
              <span className="faint small">{d}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="tp-onboard-acts">
        <a className="btn btn-sky btn-lg" href={SETUP_URL} target="_blank" rel="noreferrer">
          {step === 1 ? "Set up in the Orvyn app" : "Deposit in the Orvyn app"}
        </a>
        <Link className="btn btn-line btn-lg" href="/traders">
          See traders
        </Link>
      </div>
    </section>
  );
}

function Trade() {
  const pick = useParam("m");
  const [s, setS] = useState<TradingStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [markets, setMarkets] = useState<Market[]>([]);
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [interval, setInterval_] = useState("15m");
  const [style, setStyle] = useState<"line" | "candles">("line");
  const [detail, setDetail] = useState<MarketDetail | null>(null);
  const mark = useMark(symbol);
  const load = useCallback(() => {
    api<TradingStatus>("/api/social/trading/me")
      .then((r) => {
        setS(r);
        setErr(null);
      })
      .catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => {
    load();
    api<{ markets: Market[] }>("/api/social/trading/markets").then((r) => setMarkets(r.markets)).catch(() => undefined);
  }, [load]);
  useEffect(() => {
    if (pick) setSymbol(pick.toUpperCase().endsWith("USDT") ? pick.toUpperCase() : `${pick.toUpperCase()}USDT`);
  }, [pick]);
  useEffect(() => {
    setDetail(null);
    api<MarketDetail>(`/api/social/trading/markets/${symbol}?interval=${interval}`).then(setDetail).catch(() => undefined);
  }, [symbol, interval]);
  const live = mark ?? detail?.mark ?? null;
  const a = s?.account && !s.account.error ? s.account : null;
  const positions = a?.positions ?? [];
  const funded = (a?.equityUsd ?? 0) > 0.01 || positions.length > 0;
  const unrealized = positions.reduce((t, p) => t + (p.pnlUsd ?? 0), 0);
  return (
    <Shell title="Trade" wide>
      <div className="tp">
        {err && <p className="error pad">{err}</p>}
        <section className="tp-acct">
          <div className="tp-acct-nums">
            <span>
              <span className="faint small">Equity</span>
              <b>{a ? usd(a.equityUsd) : "–"}</b>
            </span>
            <span>
              <span className="faint small">Free margin</span>
              <b>{a ? usd(a.availableUsd) : "–"}</b>
            </span>
            <span>
              <span className="faint small">Open PnL</span>
              <b className={tone(unrealized)}>{a ? usd(unrealized, { sign: true }) : "–"}</b>
            </span>
          </div>
          <div className="tp-acct-links">
            <a className="btn btn-line btn-sm" href={SETUP_URL} target="_blank" rel="noreferrer">
              Deposit · Withdraw
            </a>
            <Link className="btn btn-line btn-sm" href="/traders">
              <Icon d={ICONS.trophy} size={14} /> Traders
            </Link>
            <Link className="btn btn-line btn-sm" href="/copies">
              <Icon d={ICONS.repost} size={14} /> Copy trading
            </Link>
          </div>
        </section>
        {s && (!s.ready || !funded) && <Onboarding s={s} />}
        <div className="tp-grid">
          <MarketList markets={markets} symbol={symbol} onPick={setSymbol} />
          <div className="tp-main">
            <MarketHead symbol={symbol} detail={detail} live={live} />
            <div className="tp-intervals" role="tablist" aria-label="Chart interval">
              {INTERVALS.map((i) => (
                <button key={i} type="button" role="tab" aria-selected={interval === i} className={interval === i ? "on" : ""} onClick={() => setInterval_(i)}>
                  {i}
                </button>
              ))}
              <span className="tp-gap" />
              <button type="button" className={style === "line" ? "on" : ""} onClick={() => setStyle("line")}>
                Line
              </button>
              <button type="button" className={style === "candles" ? "on" : ""} onClick={() => setStyle("candles")}>
                Candles
              </button>
            </div>
            <div className="tp-chart">{detail ? style === "line" ? <PriceLine candles={detail.candles} /> : <Candles candles={detail.candles} /> : <Spinner />}</div>
            <section className="tp-panel" aria-label="Your positions">
              <h3>
                Positions <span className="faint">{positions.length || ""}</span>
              </h3>
              {!positions.length ? (
                <p className="faint pad">No open positions.</p>
              ) : (
                <div className="tp-tiles" role="table" aria-label="Open positions">
                  <div className="tp-pos tp-pos-head" role="row">
                    <span>Market</span>
                    <span className="num">Size</span>
                    <span className="num tp-mid">Entry</span>
                    <span className="num">Mark</span>
                    <span className="num">PnL</span>
                    <span className="num tp-opt">Stop</span>
                    <span className="num tp-opt">Liq.</span>
                    <span />
                  </div>
                  {positions.map((p) => (
                    <PositionRow key={p.symbol} p={p} widest={s?.limits?.widestStopPct ?? 25} onChange={load} />
                  ))}
                </div>
              )}
            </section>
            {s?.ready && <Settings s={s} onSaved={setS} />}
          </div>
          <div className="tp-side">
            {!s && !err ? (
              <Spinner />
            ) : s?.ready ? (
              <Ticket s={s} symbol={symbol} mark={live} onDone={load} funded={funded} />
            ) : (
              <section className="tp-ticket tp-locked">
                <b>Set up trading to place orders</b>
                <p className="faint small">Approve your trading key in the Orvyn app, then deposit USDT.</p>
                <a className="btn btn-sky btn-block" href={SETUP_URL} target="_blank" rel="noreferrer">
                  Set up
                </a>
              </section>
            )}
          </div>
        </div>
      </div>
    </Shell>
  );
}

export default function TradePage() {
  return (
    <Suspense>
      <Trade />
    </Suspense>
  );
}
