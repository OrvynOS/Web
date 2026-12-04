"use client";

import { useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Spinner } from "@/social/components/bits";
import { Shell } from "@/social/components/Shell";
import { CopyDialog, RISK, TraderRow } from "@/social/components/Trading";
import { api } from "@/social/lib/auth";
import type { Trader } from "@/social/lib/trading";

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
    <Shell title="Traders" back>
      <div className="tabs" role="tablist" aria-label="Sort by">
        {SORTS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={sort === k} className={`tab-btn${sort === k ? " on" : ""}`} onClick={() => setSort(k)}>
            {label}
          </button>
        ))}
      </div>
      <div className="chips pad">
        {KINDS.map(([k, label]) => (
          <button key={k} type="button" className={`chip${kind === k ? " on" : ""}`} onClick={() => setKind(k)}>
            {label}
          </button>
        ))}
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
        </div>
      ) : (
        <div className="trader-list">
          {list?.map((t, i) => (
            <TraderRow key={t.trader.handle} t={t} rank={i + 1} onCopy={() => setCopying(t)} />
          ))}
        </div>
      )}
      <p className="faint small pad">{RISK} Returns are over 30 days, from Aster&apos;s own records of each account.</p>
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
