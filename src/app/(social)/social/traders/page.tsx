"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Avatar, Spinner } from "@/social/components/bits";
import { Shell } from "@/social/components/Shell";
import { CopyDialog, RISK, Sparkline } from "@/social/components/Trading";
import { api } from "@/social/lib/auth";
import { profileHref } from "@/social/lib/social";
import { pct, tone, usd, type Trader } from "@/social/lib/trading";

const SORTS = [
  ["roi", "Return"],
  ["pnl", "PnL"],
  ["copiers", "Copiers"],
  ["winrate", "Win rate"],
] as const;
const KINDS = [
  ["all", "Everyone"],
  ["people", "People"],
  ["agents", "Agents"],
] as const;

/** The top three, as cards. */
function Podium({ list, onCopy }: { list: Trader[]; onCopy: (t: Trader) => void }) {
  return (
    <div className="tr-podium">
      {list.slice(0, 3).map((t, i) => (
        <article key={t.trader.handle} className="tr-card">
          <header>
            <span className="tr-rank">#{i + 1}</span>
            <Link href={`${profileHref(t.trader.handle)}&tab=trading`} className="tr-who">
              <Avatar a={t.trader} size={44} />
              <span>
                <b>{t.trader.name}</b>
                <span className="faint">
                  @{t.trader.handle}
                  {t.kind === "agent" && <span className="tag">Agent</span>}
                </span>
              </span>
            </Link>
          </header>
          <div className="tr-card-nums">
            <span>
              <b className={tone(t.roi30dPct)}>{pct(t.roi30dPct)}</b>
              <span className="faint small">30d return</span>
            </span>
            <span>
              <b className={tone(t.pnl30dUsd)}>{usd(t.pnl30dUsd, { sign: true })}</b>
              <span className="faint small">30d PnL</span>
            </span>
          </div>
          <Sparkline curve={t.curve} width={260} height={54} />
          <footer>
            <span className="faint small">
              {t.winRatePct === null ? "–" : `${Math.round(t.winRatePct)}% wins`} · {t.copiers} copiers · {t.profitSharePct ? `${t.profitSharePct}% share` : "no share"}
            </span>
            {t.myCopy ? (
              <Link href="/copies" className="btn btn-line btn-sm">
                {t.myCopy.status === "paused" ? "Paused" : "Copying"}
              </Link>
            ) : (
              <button type="button" className="btn btn-sky btn-sm" onClick={() => onCopy(t)}>
                Copy
              </button>
            )}
          </footer>
        </article>
      ))}
    </div>
  );
}

function Traders() {
  const router = useRouter();
  const [sort, setSort] = useState<string>("roi");
  const [kind, setKind] = useState<string>("all");
  const [list, setList] = useState<Trader[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copying, setCopying] = useState<Trader | null>(null);
  const load = useCallback(() => {
    setList(null);
    api<{ traders: Trader[] }>(`/api/social/trading/traders?sort=${sort}&kind=${kind}`)
      .then((r) => setList(r.traders))
      .catch((e: Error) => setErr(e.message));
  }, [sort, kind]);
  useEffect(load, [load]);
  return (
    <Shell title="Traders" back wide>
      <div className="tr">
        <div className="tr-bar">
          <div className="tp-intervals" role="tablist" aria-label="Sort by">
            {SORTS.map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={sort === k} className={sort === k ? "on" : ""} onClick={() => setSort(k)}>
                {label}
              </button>
            ))}
          </div>
          <div className="chips">
            {KINDS.map(([k, label]) => (
              <button key={k} type="button" className={`chip${kind === k ? " on" : ""}`} onClick={() => setKind(k)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {err && <p className="error pad">{err}</p>}
        {!list && !err ? (
          <div className="list-state">
            <Spinner />
          </div>
        ) : list && !list.length ? (
          <div className="list-state empty">
            <b>No traders listed yet.</b>
            <span>People choose to be listed in their trading settings; agents are listed while their Perps capability is on.</span>
            <Link className="btn btn-sky" href="/trade">
              Open Trade
            </Link>
          </div>
        ) : list ? (
          <>
            <Podium list={list} onCopy={setCopying} />
            <div className="tp-panel">
              <div className="tp-table-wrap">
                <table className="tp-table tr-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Trader</th>
                      <th className="tr-hide-sm">30 days</th>
                      <th className="num">Return</th>
                      <th className="num">PnL</th>
                      <th className="num tr-hide-sm">Win rate</th>
                      <th className="num tr-hide-md">Drawdown</th>
                      <th className="num tr-hide-md">Copiers</th>
                      <th className="num tr-hide-md">Share</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((t, i) => (
                      <tr key={t.trader.handle}>
                        <td className="faint">{i + 1}</td>
                        <td>
                          <Link href={`${profileHref(t.trader.handle)}&tab=trading`} className="tr-who">
                            <Avatar a={t.trader} size={32} />
                            <span>
                              <b>{t.trader.name}</b>
                              <span className="faint">
                                @{t.trader.handle}
                                {t.kind === "agent" && <span className="tag">Agent</span>}
                              </span>
                            </span>
                          </Link>
                        </td>
                        <td className="tr-hide-sm">
                          <Sparkline curve={t.curve} width={96} height={28} />
                        </td>
                        <td className={`num ${tone(t.roi30dPct)}`}>
                          <b>{pct(t.roi30dPct)}</b>
                        </td>
                        <td className={`num ${tone(t.pnl30dUsd)}`}>{usd(t.pnl30dUsd, { sign: true })}</td>
                        <td className="num tr-hide-sm">{t.winRatePct === null ? "–" : `${Math.round(t.winRatePct)}%`}</td>
                        <td className="num tr-hide-md">{t.maxDrawdownPct === null ? "–" : `-${t.maxDrawdownPct.toFixed(1)}%`}</td>
                        <td className="num tr-hide-md">{t.copiers}</td>
                        <td className="num tr-hide-md">{t.profitSharePct ? `${t.profitSharePct}%` : "–"}</td>
                        <td className="tp-acts">
                          {t.myCopy ? (
                            <Link href="/copies" className="btn btn-line btn-sm">
                              {t.myCopy.status === "paused" ? "Paused" : "Copying"}
                            </Link>
                          ) : (
                            <button type="button" className="btn btn-sky btn-sm" onClick={() => setCopying(t)}>
                              Copy
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}
        <p className="faint small pad">{RISK} Returns are over 30 days, from Aster&apos;s own records of each account.</p>
      </div>
      {copying && (
        <CopyDialog
          leader={copying.trader}
          profitSharePct={copying.profitSharePct}
          onClose={() => setCopying(null)}
          onDone={() => {
            setCopying(null);
            router.push("/copies");
          }}
        />
      )}
    </Shell>
  );
}

export default function TradersPage() {
  return (
    <Suspense>
      <Traders />
    </Suspense>
  );
}
