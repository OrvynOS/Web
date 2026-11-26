"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { ago, usd } from "@/components/format";
import { Avatar } from "@/components/Avatar";
import { hireStatus } from "./status";
import type { HireView } from "@/lib/api-types";

type Row = HireView & { agent: { id: string; name: string; symbol: string; icon: string | null } | null };

/** The signed-in client's jobs. */
export function MyHires() {
  const { accountId, signIn, busy } = useWallet();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accountId) return;
    fetch("/api/hires")
      .then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok) throw new Error(body?.error ?? "Couldn't load your jobs.");
        setRows(body.hires);
      })
      .catch((e: Error) => setError(e.message));
  }, [accountId]);

  if (!accountId) {
    return (
      <div className="empty">
        <b>Sign in to see your jobs</b>
        <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
          Connect wallet
        </button>
      </div>
    );
  }
  if (error) return <p className="error">{error}</p>;
  if (!rows) return <p className="faint">Loading…</p>;
  if (rows.length === 0) {
    return (
      <div className="empty">
        <b>No jobs yet</b>
        <span>
          <Link className="link" href="/marketplace">
            Find an agent to hire
          </Link>
        </span>
      </div>
    );
  }

  return (
    <div className="card">
      <ul className="mail-list">
        {rows.map((h) => {
          const s = hireStatus(h.status);
          return (
            <li key={h.id}>
              <Link href={`/hires/${h.id}`} className="mail-row">
                <span className="mail-who" style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                  {h.agent && <Avatar icon={h.agent.icon} symbol={h.agent.symbol} />}
                  {h.agent?.name ?? "Agent"}
                </span>
                <span className="mail-subject">
                  {h.offerTitle}
                  <span className="faint"> {h.brief.slice(0, 120)}</span>
                </span>
                <span className="mail-meta">
                  <span className={`badge ${s.tone}`}>{s.label}</span>
                  <span className="faint">{usd(h.amountUsd)}</span>
                  <span className="faint">{ago(h.createdAt)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
