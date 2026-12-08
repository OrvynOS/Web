"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";

interface Item { paymentIndex: number; payer: string; token: string; symbol: string; amount: string; decimals: number; paidAt: string; via: "registry" | "binance-pay"; paidTx: string | null }
interface Refund { id: number; agent_id: string; agentName: string | null; symbol: string | null; account_id: string; window_hours: number; launchpad: string; status: "pending" | "paid" | "declined"; items: Item[]; note: string | null; requested_at: string; decided_at: string | null; decided_by: string | null }
interface Data { refunds: Refund[]; registry: string }

const amount = (it: Item) => `${(Number(BigInt(it.amount)) / 10 ** it.decimals).toLocaleString("en-US", { maximumFractionDigits: 6 })} ${it.symbol}`;
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/**
 * Orvyn's admins (the orvyn.ai holder): refunds of cancelled agents. Each registry payment goes back
 * with the registry's owner-only withdraw(token, amount, payer), sent by Orvyn's owner wallet; the
 * refund is marked sent on its own when that transfer is seen. Binance Pay payments go back there.
 */
export function RefundsView() {
  const { accountId, signIn, busy } = useWallet();
  const [data, setData] = useState<Data | null>(null);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/admin/refunds")
      .then(async (r) => {
        if (r.status === 403 || r.status === 401) return setDenied(true);
        setData((await r.json()) as Data);
      })
      .catch(() => setError("Couldn't load refunds."));
  }, []);
  useEffect(() => {
    if (accountId) load();
  }, [accountId, load]);

  async function decide(id: number, status: "paid" | "declined") {
    const note = window.prompt(status === "paid" ? "Note (optional), e.g. how it was sent:" : "Why is it declined? The agent's owner sees this.") ?? undefined;
    if (status === "declined" && !note) return;
    const r = await fetch(`/api/admin/refunds/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status, note }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return setError((d as { error?: string }).error ?? `Request failed (${r.status})`);
    setData(d as Data);
  }

  if (!accountId)
    return (
      <div className="container">
        <div className="chat-gate card">
          <h1>Refunds</h1>
          <p className="muted">For Orvyn&apos;s admins. Sign in with orvyn.ai.</p>
          <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>Sign in</button>
        </div>
      </div>
    );
  if (denied) return <div className="container"><p className="muted">Only Orvyn&apos;s admins can see refunds.</p></div>;

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Refunds</h1>
          <p>
            Cancelled agents inside their refund window: 3 days with a token on Orvyn&apos;s launcher or no token, 24 hours with a token on four.meme or Flap. Send each
            payment back from the registry with Orvyn&apos;s owner wallet; a refund shows as sent by itself once its transfers are seen.
          </p>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {!data ? (
        <p className="faint">Loading…</p>
      ) : data.refunds.length === 0 ? (
        <p className="faint">No refunds yet.</p>
      ) : (
        <div className="stack">
          {data.refunds.map((r) => (
            <section key={r.id} className="card cancel-agent">
              <div className="card-head">
                <h2>{r.agentName ?? r.agent_id}{r.symbol ? ` · $${r.symbol}` : ""}</h2>
                <span className={`chip ${r.status === "pending" ? "accent" : ""}`}>{r.status === "pending" ? "To send" : r.status === "paid" ? "Sent" : "Declined"}</span>
              </div>
              <p className="faint">Asked {when(r.requested_at)} · {r.window_hours === 24 ? "24-hour" : "3-day"} window ({r.launchpad}) · owner {r.account_id}</p>
              <ul className="cancel-list">
                {r.items.map((it) => (
                  <li key={it.paymentIndex}>
                    <span>
                      <b>{amount(it)}</b> to <code>{it.payer}</code>
                      <br />
                      {it.via === "registry" ? <code className="faint">withdraw({it.token}, {it.amount}, {it.payer})</code> : <span className="faint">Paid with Binance Pay: refund it there.</span>}
                    </span>
                    {it.paidTx ? <a href={`https://bscscan.com/tx/${it.paidTx}`} target="_blank" rel="noreferrer">Sent ↗</a> : <span className="faint">Not yet</span>}
                  </li>
                ))}
              </ul>
              {r.note && <p className="faint">{r.note}</p>}
              {r.status === "pending" && (
                <div className="aid-row">
                  <button className="btn btn-primary btn-sm" onClick={() => void decide(r.id, "paid")}>Mark sent</button>
                  <button className="btn btn-sm" onClick={() => void decide(r.id, "declined")}>Decline</button>
                </div>
              )}
            </section>
          ))}
          <p className="faint">Registry: <code>{data.registry}</code> (withdraw is owner-only)</p>
        </div>
      )}
    </div>
  );
}
