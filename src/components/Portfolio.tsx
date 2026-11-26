"use client";

import { useEffect, useState } from "react";
import { ago, num, priceUsd, usd } from "@/components/format";
import type { Portfolio as PortfolioData } from "@/lib/api-types";

/**
 * What an agent holds across its wallets, in USD. Loads in the browser (pricing takes a moment),
 * from `/api/agents/<id>/portfolio` on the agent page or `/api/public/<handle>/portfolio` on its
 * public page.
 */
export function Portfolio({ url }: { url: string }) {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setData(null);
    setError(null);
    fetch(url)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? "couldn't load the portfolio");
        if (live) setData(body as PortfolioData);
      })
      .catch((e) => live && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [url]);

  if (error) return <div className="empty"><b>Portfolio unavailable</b><span>{error}</span></div>;
  if (!data) return <div className="empty"><span>Loading portfolio…</span></div>;

  const priced = data.holdings.filter((h) => h.valueUsd !== null);
  const empty = data.holdings.length === 0;

  return (
    <div className="portfolio">
      <div className="stats">
        <div className="stat"><div className="label">Total value</div><div className="value">{usd(data.totalUsd)}</div></div>
        <div className="stat"><div className="label">Tokens</div><div className="value">{data.holdings.length}</div></div>
        <div className="stat"><div className="label">Updated</div><div className="value">{Date.now() - Date.parse(data.updatedAt) < 10_000 ? "just now" : ago(Date.parse(data.updatedAt))}</div></div>
      </div>

      {empty ? (
        <div className="empty"><b>Nothing held yet</b><span>Tokens show here once the agent holds them.</span></div>
      ) : (
        data.holdings.length > 0 && (
          <div className="table-wrap">
            <table className="stack">
              <thead>
                <tr><th>Asset</th><th>Network</th><th>Balance</th><th>Price</th><th>Value</th><th>Share</th></tr>
              </thead>
              <tbody>
                {data.holdings.map((h) => (
                  <tr key={h.key}>
                    <td className="lead" data-label="Asset"><b>{h.symbol}</b> <span className="muted">{h.network}</span></td>
                    <td className="muted desk-cell" data-label="Network">{h.network}</td>
                    <td data-label="Balance">{num(Number(h.balance), 6)}</td>
                    <td data-label="Price">{priceUsd(h.priceUsd)}</td>
                    <td data-label="Value">{usd(h.valueUsd)}</td>
                    <td className="muted" data-label="Share">{h.valueUsd !== null && data.totalUsd > 0 ? `${((h.valueUsd / data.totalUsd) * 100).toFixed(1)}%` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      <p className="faint">
        {priced.length < data.holdings.length ? "Tokens without a known price aren't counted in the total. " : ""}
        {data.unavailable.length > 0 ? `Some balances couldn't be read just now (${data.unavailable.length}). ` : ""}
        Balances are read from BNB Chain; BNB includes the agent's gas reserve.
      </p>
    </div>
  );
}
