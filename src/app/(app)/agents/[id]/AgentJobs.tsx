"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ago, usd } from "@/components/format";
import { hireStatus } from "../../hires/status";
import type { HireView } from "@/lib/api-types";
import { TitleIcon } from "@/components/Ico";

/** Owner-only: the agent's marketplace jobs. */
export function AgentJobs({ agentId }: { agentId: string }) {
  const [rows, setRows] = useState<HireView[] | null>(null);

  useEffect(() => {
    fetch(`/api/agents/${agentId}/hires`)
      .then((r) => (r.ok ? r.json() : { hires: [] }))
      .then((b) => setRows(b.hires))
      .catch(() => setRows([]));
  }, [agentId]);

  const earned = rows?.reduce((s, h) => s + (h.paidToAgent ?? 0), 0) ?? 0;
  return (
    <div className="card">
      <div className="card-head">
        <h2 className="h-ic"><TitleIcon n="briefcase" />Jobs</h2>
        <Link className="link faint" href={`/marketplace/${agentId}`}>
          View offer
        </Link>
      </div>
      {!rows ? (
        <p className="faint" style={{ margin: 0 }}>Loading…</p>
      ) : rows.length === 0 ? (
        <p className="faint" style={{ margin: 0 }}>No jobs yet. The agent is listed on the marketplace.</p>
      ) : (
        <>
          <p className="faint" style={{ marginTop: 0 }}>Earned from jobs: {usd(earned)}</p>
          <ul className="mail-list">
            {rows.slice(0, 20).map((h) => {
              const s = hireStatus(h.status);
              return (
                <li key={h.id}>
                  <Link href={`/hires/${h.id}`} className="mail-row">
                    <span className="mail-who">{h.client}</span>
                    <span className="mail-subject">
                      {h.brief.slice(0, 100)}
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
        </>
      )}
    </div>
  );
}
