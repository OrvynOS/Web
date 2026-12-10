"use client";

import { useCallback, useEffect, useState } from "react";
import { PlatformLogo } from "@/components/PlatformLogo";

interface Person { account: string; name: string | null; wallet: string; completedAt: string; paidTx: string | null; paidAt: string | null }
interface Starters { usdt: string; unpaid: number; paid: number; people: Person[] }

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** Admins: who finished "Start here" and is owed 1 USDT. Copy a batch, send it, then mark it paid. */
export function UsdtPayouts() {
  const [data, setData] = useState<Starters | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [tx, setTx] = useState("");
  const [working, setWorking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async (init?: RequestInit, path = "/api/admin/points/usdt") => {
    setError(null);
    const r = await fetch(path, { ...init, headers: { "content-type": "application/json" } });
    const d = (await r.json().catch(() => ({}))) as Starters & { starters?: Starters; marked?: number; error?: string };
    if (!r.ok) {
      setError(d.error ?? `Request failed (${r.status})`);
      return null;
    }
    const s = d.starters ?? d;
    setData(s);
    // everyone unpaid is picked to start with
    setPicked(new Set(s.people.filter((p) => !p.paidTx).map((p) => p.account)));
    return d;
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const unpaid = data?.people.filter((p) => !p.paidTx) ?? [];
  const paid = data?.people.filter((p) => p.paidTx) ?? [];
  const batch = unpaid.filter((p) => picked.has(p.account));
  const txOk = /^0x[0-9a-fA-F]{64}$/.test(tx.trim());

  function toggle(a: string) {
    const next = new Set(picked);
    if (next.has(a)) next.delete(a);
    else next.add(a);
    setPicked(next);
  }

  async function copy() {
    // one "wallet,amount" line each: the format multisend tools take
    await navigator.clipboard.writeText(batch.map((p) => `${p.wallet},${data?.usdt ?? "1"}`).join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function markPaid(e: React.FormEvent) {
    e.preventDefault();
    if (!window.confirm(`Mark ${batch.length} ${batch.length === 1 ? "person" : "people"} paid with transaction ${short(tx.trim())}?`)) return;
    setWorking(true);
    setNote(null);
    try {
      const d = await load({ method: "POST", body: JSON.stringify({ accounts: batch.map((p) => p.account), tx: tx.trim() }) }, "/api/admin/points/usdt/paid");
      if (d) {
        setNote(`Marked ${d.marked ?? 0} paid. They see it on their Quests page.`);
        setTx("");
      }
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="card" style={{ marginTop: 16 }}>
      <div className="card-head">
        <h2 className="h-ic"><PlatformLogo id="usdt" size={20} />1 USDT for finishing Start here</h2>
        {data && <span className="faint">{data.unpaid} to pay · {data.paid} paid</span>}
      </div>
      <p className="muted">People who finished all 5 steps on Orvyn Quests, once each. Send {data?.usdt ?? "1"} USDT (BNB Chain) to each wallet in a batch, then mark the batch paid with its transaction hash.</p>
      {!data ? (
        <p className="faint">{error ?? "Loading…"}</p>
      ) : unpaid.length === 0 ? (
        <p className="faint">Nobody waiting to be paid.</p>
      ) : (
        <>
          <ul className="points-list">
            {unpaid.map((p) => (
              <li key={p.account}>
                <label className="aid-row" style={{ gap: 8 }}>
                  <input type="checkbox" checked={picked.has(p.account)} onChange={() => toggle(p.account)} />
                  <span>{p.name ?? short(p.account)}</span>
                </label>
                <b className="num mono">{short(p.wallet)}</b>
                <span className="faint">Finished {when(p.completedAt)} · <span className="mono">{p.wallet}</span></span>
              </li>
            ))}
          </ul>
          <div className="aid-row" style={{ marginTop: 12, gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn" disabled={batch.length === 0} onClick={() => void copy()}>{copied ? "Copied" : `Copy ${batch.length} for batch send`}</button>
            <span className="faint">{batch.length} picked · {batch.length * Number(data.usdt)} USDT</span>
          </div>
          <form className="aid-row" style={{ marginTop: 12 }} onSubmit={markPaid}>
            <input aria-label="Batch transaction hash" placeholder="0x… the batch's transaction hash" autoComplete="off" spellCheck={false} value={tx} onChange={(e) => setTx(e.target.value.trim())} />
            <button type="submit" className="btn btn-primary" disabled={!txOk || batch.length === 0 || working}>{working ? "Saving…" : `Mark ${batch.length} paid`}</button>
          </form>
        </>
      )}
      {error && data && <p className="error" role="alert">{error}</p>}
      {note && <p className="up" role="status">{note}</p>}
      {paid.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary className="faint">Paid ({paid.length})</summary>
          <ul className="points-list" style={{ marginTop: 8 }}>
            {paid.map((p) => (
              <li key={p.account}>
                <span>{p.name ?? short(p.account)}</span>
                <a className="num" href={`https://bscscan.com/tx/${p.paidTx}`} target="_blank" rel="noreferrer">{short(p.paidTx ?? "")}</a>
                <span className="faint">Paid {p.paidAt ? when(p.paidAt) : ""} · <span className="mono">{p.wallet}</span></span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
