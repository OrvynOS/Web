"use client";

import { useCallback, useEffect, useState } from "react";
import type { PublicAgent } from "@/lib/api-types";

interface Payment { paymentIndex: number; payer: string; symbol: string; amount: string; decimals: number; paidAt: string; via: "registry" | "binance-pay"; paidTx: string | null }
interface Preview {
  cancelled: string | null;
  windowHours: number;
  launchpad: string;
  windowEnds: string | null;
  refundable: boolean;
  payments: Payment[];
  refund: { status: "pending" | "paid" | "declined"; items: Payment[]; note: string | null } | null;
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const amount = (p: Payment) => {
  const n = Number(BigInt(p.amount)) / 10 ** p.decimals;
  return `${n.toLocaleString("en-US", { maximumFractionDigits: p.symbol === "BNB" ? 5 : 2 })} ${p.symbol}`;
};
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** Cancel an agent for good, with the refund its window allows (shown before and after). */
export function CancelAgent({ agent, onChange }: { agent: PublicAgent; onChange: () => void }) {
  const [p, setP] = useState<Preview | null>(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch(`/api/agents/${encodeURIComponent(agent.id)}/cancel`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setP)
      .catch(() => setP(null));
  }, [agent.id]);
  useEffect(load, [load]);

  async function cancel() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/agents/${encodeURIComponent(agent.id)}/cancel`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirm: typed }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((d as { error?: string }).error ?? `Request failed (${r.status})`);
      setP(d as Preview);
      setOpen(false);
      onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!p) return null;
  const span = p.windowHours === 24 ? "24 hours" : "3 days";
  const why = p.launchpad === "no token" ? "it has no token yet" : p.launchpad === "Orvyn's launcher" ? "its token is on Orvyn's launcher" : `its token is on ${p.launchpad}`;

  if (p.cancelled) {
    const r = p.refund;
    return (
      <section className="card cancel-agent">
        <h2>Cancelled</h2>
        <p className="muted">Cancelled on {when(p.cancelled)}. Its host is down and nothing runs for it. Its wallet is still yours: withdraw what&apos;s in it any time.</p>
        {r ? (
          <>
            <p>
              Refund: <span className={`chip ${r.status === "paid" ? "accent" : ""}`}>{r.status === "pending" ? "Being sent" : r.status === "paid" ? "Sent" : "Declined"}</span>
            </p>
            <ul className="cancel-list">
              {r.items.map((it) => (
                <li key={it.paymentIndex}>
                  <span>{amount(it)} to {short(it.payer)}{it.via === "binance-pay" ? " through Binance Pay" : ""}</span>
                  {it.paidTx ? <a className="faint" href={`https://bscscan.com/tx/${it.paidTx}`} target="_blank" rel="noreferrer">Sent ↗</a> : <span className="faint">{r.status === "declined" ? "Not sent" : "On its way"}</span>}
                </li>
              ))}
            </ul>
            {r.note && <p className="faint">{r.note}</p>}
          </>
        ) : (
          <p className="faint">It was cancelled after its refund window, so no refund was due.</p>
        )}
      </section>
    );
  }

  return (
    <section className="card cancel-agent">
      <h2>Cancel this agent</h2>
      <p className="muted">Cancelling stops it for good: its host comes down and nothing runs for it again. Its wallet stays yours, so you can withdraw what&apos;s in it any time.</p>
      <div className="cancel-window">
        <b>Refund window: {span}</b>
        <span className="muted">
          {span} from the first hosting payment, because {why}. Tokens on Orvyn&apos;s launcher, or no token, get 3 days; tokens on four.meme or Flap get 24 hours.
        </span>
        {p.payments.length === 0 ? (
          <span className="faint">No hosting payments yet, so there&apos;s nothing to refund.</span>
        ) : p.refundable && p.windowEnds ? (
          <span>
            Cancel before <b>{when(p.windowEnds)}</b> and your hosting payments come back to the wallet that paid them: {p.payments.map(amount).join(", ")}. Orvyn&apos;s team sends them, usually within a day.
          </span>
        ) : (
          <span className="faint">The window ended{p.windowEnds ? ` on ${when(p.windowEnds)}` : ""}, so hosting already paid isn&apos;t refunded.</span>
        )}
      </div>
      {!open ? (
        <button type="button" className="btn" onClick={() => setOpen(true)}>Cancel agent…</button>
      ) : (
        <form className="cancel-confirm" onSubmit={(e) => { e.preventDefault(); void cancel(); }}>
          <label htmlFor="cancel-name">Type <b>{agent.name}</b> to confirm</label>
          <input id="cancel-name" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <div className="aid-row">
            <button type="submit" className="btn btn-primary" disabled={busy || (typed.trim().toLowerCase() !== agent.name.toLowerCase() && typed.trim().toLowerCase() !== agent.symbol.toLowerCase())}>
              {busy ? "Cancelling…" : p.refundable ? "Cancel and ask for the refund" : "Cancel agent"}
            </button>
            <button type="button" className="btn" onClick={() => { setOpen(false); setTyped(""); }}>Keep it</button>
          </div>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
