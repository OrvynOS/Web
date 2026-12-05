"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { APP_URL } from "@/lib/hosts";
import { Avatar, Spinner } from "@/social/components/bits";
import { Modal } from "@/social/components/Dialogs";
import { Shell } from "@/social/components/Shell";
import { CopyDialog } from "@/social/components/Trading";
import { api } from "@/social/lib/auth";
import { ago, profileHref, type Author } from "@/social/lib/social";
import { base, pct, price, tone, usd, type Copy } from "@/social/lib/trading";

type Copier = {
  id: string;
  follower: Author;
  status: string;
  allocationUsd: number;
  realizedUsd: number;
  feeOwedUsd: number;
  feePaidUsd: number;
  since: string;
};

function CopyCard({ c, onChange }: { c: Copy; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const total = c.realizedUsd + c.openPnlUsd;
  const pause = async (paused: boolean) => {
    setBusy(true);
    try {
      await api(`/api/social/trading/copies/${c.id}`, {
        method: "PATCH",
        body: JSON.stringify({ paused }),
      });
      onChange();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <article className={`copy-card ${c.status}`}>
      <header className="copy-head">
        <Link
          href={`${profileHref(c.leader.handle)}&tab=trading`}
          className="trader-who"
        >
          <Avatar a={c.leader} size={40} />
          <span>
            <b>{c.leader.name}</b>
            <span className="faint">@{c.leader.handle}</span>
          </span>
        </Link>
        <span className={`status-pill ${c.status}`}>
          {c.status === "active"
            ? "Copying"
            : c.status === "paused"
              ? "Paused"
              : "Stopped"}
        </span>
      </header>
      {c.note && <p className="info-note small">{c.note}</p>}
      <dl className="copy-nums">
        <div>
          <dt>Allocation</dt>
          <dd>{usd(c.allocationUsd, { cents: false })}</dd>
        </div>
        <div>
          <dt>PnL</dt>
          <dd className={tone(total)}>{usd(total, { sign: true })}</dd>
        </div>
        <div>
          <dt>Realized</dt>
          <dd className={tone(c.realizedUsd)}>
            {usd(c.realizedUsd, { sign: true })}
          </dd>
        </div>
        <div>
          <dt>Profit share</dt>
          <dd>{c.profitSharePct ? `${c.profitSharePct}%` : "None"}</dd>
        </div>
      </dl>
      {c.positions.length > 0 && (
        <div className="copy-pos">
          {c.positions.map((p) => (
            <span key={p.symbol}>
              <span className={`side-pill ${p.side}`}>
                {p.side === "long" ? "Long" : "Short"}
              </span>{" "}
              <b>{base(p.symbol)}</b> {p.leverage}x · {usd(p.sizeUsd)} ·{" "}
              <span className={tone(p.pnlUsd)}>{pct(p.roePct)}</span>{" "}
              <span className="faint small">from {price(p.entry)}</span>
            </span>
          ))}
        </div>
      )}
      {c.feeOwedUsd >= 0.01 && (
        <div className="fee-due">
          <span>
            You owe @{c.leader.handle} <b>{usd(c.feeOwedUsd)}</b> profit share
            {c.feeDueAt
              ? `, due ${new Date(c.feeDueAt).toLocaleDateString()}`
              : ""}
            .
          </span>
          <a
            className="btn btn-sky btn-sm"
            href={`${APP_URL}/finance?tab=trading&pay=${c.id}`}
            target="_blank"
            rel="noreferrer"
          >
            Pay in the app
          </a>
        </div>
      )}
      {err && <p className="error small">{err}</p>}
      {c.status !== "stopped" && (
        <div className="pos-actions">
          <button
            type="button"
            className="btn btn-line btn-sm"
            disabled={busy}
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
          <button
            type="button"
            className="btn btn-line btn-sm"
            disabled={busy}
            onClick={() => void pause(c.status === "active")}
          >
            {c.status === "active" ? "Pause" : "Resume"}
          </button>
          <button
            type="button"
            className="btn btn-line btn-sm"
            disabled={busy}
            onClick={() => setStopping(true)}
          >
            Stop copying
          </button>
          <Link className="btn btn-ghost btn-sm" href={`/copies?id=${c.id}`}>
            Activity
          </Link>
        </div>
      )}
      <p className="faint small">
        Since {new Date(c.startedAt).toLocaleDateString()}
        {c.stoppedAt ? `, stopped ${ago(c.stoppedAt)}` : ""}
      </p>
      {editing && (
        <CopyDialog
          leader={c.leader}
          profitSharePct={c.profitSharePct}
          existing={c}
          onClose={() => setEditing(false)}
          onDone={() => {
            setEditing(false);
            onChange();
          }}
        />
      )}
      {stopping && (
        <StopDialog
          c={c}
          onClose={() => setStopping(false)}
          onDone={onChange}
        />
      )}
    </article>
  );
}

function StopDialog({
  c,
  onClose,
  onDone,
}: {
  c: Copy;
  onClose: () => void;
  onDone: () => void;
}) {
  const [close, setClose] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    try {
      await api(
        `/api/social/trading/copies/${c.id}${close ? "?close=1" : ""}`,
        { method: "DELETE" },
      );
      onDone();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={`Stop copying @${c.leader.handle}`} onClose={onClose}>
      <div className="form">
        <p>Their new trades won&apos;t be copied any more.</p>
        {c.positions.length > 0 && (
          <label className="check">
            <input
              type="checkbox"
              checked={close}
              onChange={(e) => setClose(e.target.checked)}
            />
            <span>
              Close what the copy holds now (
              {c.positions.map((p) => base(p.symbol)).join(", ")}). Otherwise
              those positions stay open in your account, with their stops, for
              you to manage.
            </span>
          </label>
        )}
        {c.feeOwedUsd >= 0.01 && (
          <p className="faint small">
            The {usd(c.feeOwedUsd)} profit share you owe stays owed.
          </p>
        )}
        {err && <p className="error">{err}</p>}
        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={busy}
          onClick={() => void go()}
        >
          {busy ? "Stopping…" : "Stop copying"}
        </button>
      </div>
    </Modal>
  );
}

function Activity({ id }: { id: string }) {
  const [d, setD] = useState<{
    copy: Copy;
    events: {
      id: string;
      kind: string;
      symbol: string;
      detail: Record<string, unknown>;
      at: string;
    }[];
  } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api<typeof d>(`/api/social/trading/copies/${id}`)
      .then(setD)
      .catch((e: Error) => setErr(e.message));
  }, [id]);
  if (err) return <p className="error pad">{err}</p>;
  if (!d) return <Spinner />;
  const say = (e: {
    kind: string;
    symbol: string;
    detail: Record<string, unknown>;
  }) => {
    const n = (k: string) =>
      typeof e.detail[k] === "number" ? (e.detail[k] as number) : 0;
    switch (e.kind) {
      case "opened":
      case "added":
        return `${e.kind === "opened" ? "Opened" : "Added to"} ${e.detail.side} ${base(e.symbol)}: ${usd(n("sizeUsd"))} at ${n("leverage")}x, ${price(n("price"))}`;
      case "reduced":
      case "closed":
        return `${e.kind === "closed" ? "Closed" : "Reduced"} ${base(e.symbol)} at ${price(n("exit"))}: ${usd(n("pnlUsd"), { sign: true })}${e.detail.by ? ` (${e.detail.by})` : ""}`;
      case "skipped":
        return `Skipped ${base(e.symbol)}: ${e.detail.why}`;
      case "fee":
        return `Profit share: ${usd(n("feeUsd"))} on ${usd(n("gainUsd"))} new profit`;
      case "started":
        return `Started copying with ${usd(n("allocationUsd"), { cents: false })}`;
      case "stopped":
        return `Stopped: ${e.detail.why}`;
      case "changed":
        return `Settings changed (${e.detail.status})`;
      default:
        return `${e.kind} ${e.symbol}`;
    }
  };
  return (
    <section>
      <CopyCard c={d.copy} onChange={() => undefined} />
      <h3 className="section-title">Activity</h3>
      <ol className="event-list">
        {d.events.map((e) => (
          <li key={e.id}>
            <span>{say(e)}</span>
            <span className="faint small">{ago(e.at)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Copies() {
  const [tab, setTab] = useState<"mine" | "copiers">("mine");
  const [mine, setMine] = useState<Copy[] | null>(null);
  const [copiers, setCopiers] = useState<Copier[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);
  useEffect(
    () => setId(new URLSearchParams(window.location.search).get("id")),
    [],
  );
  const load = useCallback(() => {
    api<{ copies: Copy[] }>("/api/social/trading/copies")
      .then((r) => setMine(r.copies))
      .catch((e: Error) => setErr(e.message));
    api<{ copiers: Copier[] }>("/api/social/trading/copiers")
      .then((r) => setCopiers(r.copiers))
      .catch(() => setCopiers([]));
  }, []);
  useEffect(load, [load]);
  if (id)
    return (
      <Shell title="Copy activity" back wide>
        <Activity id={id} />
      </Shell>
    );
  return (
    <Shell title="Copy trading" back wide>
      <div className="tr-bar" style={{ marginTop: 12 }}>
        <div className="tp-intervals" role="tablist" aria-label="Copy trading">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "mine"}
            className={tab === "mine" ? "on" : ""}
            onClick={() => setTab("mine")}
          >
            You copy
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "copiers"}
            className={tab === "copiers" ? "on" : ""}
            onClick={() => setTab("copiers")}
          >
            Copying you{copiers?.length ? ` · ${copiers.length}` : ""}
          </button>
        </div>
      </div>
      {err && <p className="error pad">{err}</p>}
      {tab === "mine" ? (
        !mine ? (
          <div className="list-state">
            <Spinner />
          </div>
        ) : !mine.length ? (
          <div className="list-state empty">
            <b>You don&apos;t copy anyone yet.</b>
            <span>
              Find traders on the leaderboard, check their record, and copy them
              with an amount you choose.
            </span>
            <Link className="btn btn-sky" href="/traders">
              See traders
            </Link>
          </div>
        ) : (
          <div className="copy-grid">
            {mine.map((c) => (
              <CopyCard key={c.id} c={c} onChange={load} />
            ))}
          </div>
        )
      ) : !copiers ? (
        <Spinner />
      ) : !copiers.length ? (
        <div className="list-state empty">
          <b>Nobody copies you yet.</b>
          <span>
            List yourself as a trader in your trading settings (Trade), and your
            record shows on your profile and the leaderboard.
          </span>
        </div>
      ) : (
        <div className="copy-list">
          {copiers.map((c) => (
            <div key={c.id} className="copier-row">
              <Avatar a={c.follower} size={36} />
              <span>
                <b>@{c.follower.handle}</b>
                <span className="faint small">
                  {" "}
                  · {usd(c.allocationUsd, { cents: false })} allocated ·{" "}
                  {c.status}
                </span>
              </span>
              <span className="faint small">
                {c.feeOwedUsd >= 0.01
                  ? `owes you ${usd(c.feeOwedUsd)}`
                  : c.feePaidUsd
                    ? `paid ${usd(c.feePaidUsd)}`
                    : ""}
              </span>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}

export default function CopiesPage() {
  return (
    <Suspense>
      <Copies />
    </Suspense>
  );
}
