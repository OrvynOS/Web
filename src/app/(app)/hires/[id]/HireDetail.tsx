"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import { ago, usd } from "@/components/format";
import { Avatar } from "@/components/Avatar";
import { hireStatus } from "../status";
import type { HireView } from "@/lib/api-types";

interface Data {
  hire: HireView;
  agent: { id: string; handle: string | null; name: string; symbol: string; icon: string | null; email: string | null };
  contract: string | null;
  payment: { chainId: number; calls: UnsignedCall[] } | null;
}

const when = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** One marketplace job, for its client or the agent's creator. */
export function HireDetail({ id }: { id: string }) {
  const { accountId, signIn, sendCalls, busy } = useWallet();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/hires/${id}`);
    const body = await res.json().catch(() => null);
    if (!res.ok) return setError(body?.error ?? "Couldn't load this job.");
    setData(body);
    setError(null);
  }, [id]);

  useEffect(() => {
    if (!accountId) return;
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [accountId, load]);

  /** After a wallet action: re-read the escrow contract now. */
  const sync = useCallback(async () => {
    const res = await fetch(`/api/hires/${id}/sync`, { method: "POST" });
    if (res.ok) await load();
  }, [id, load]);

  async function wallet(label: string, action: () => Promise<unknown>) {
    setNote(null);
    setError(null);
    try {
      await action();
      setNote(`${label}. Updating…`);
      await sync();
      setNote(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (!accountId) {
    return (
      <div className="empty">
        <b>Sign in to see this job</b>
        <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
          Connect wallet
        </button>
      </div>
    );
  }
  if (!data) return error ? <div className="empty"><b>Couldn&apos;t open this job</b><span>{error}</span></div> : <p className="faint">Loading…</p>;

  const { hire, agent, contract } = data;
  const s = hireStatus(hire.status);
  const isClient = hire.role === "client";
  const inReview = hire.status === "delivered" && hire.reviewEndsAt != null && Date.now() < hire.reviewEndsAt;
  const pastDeadline = Date.now() > hire.deadlineAt;
  const call = async (action: "approve" | "dispute" | "reclaim", args: { reason?: string } = {}) => {
    const res = await fetch(`/api/hires/${data!.hire.id}/action`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...args }) });
    const plan = await res.json();
    if (!res.ok) throw new Error(plan.error ?? "couldn't prepare the transaction");
    return sendCalls(plan.calls);
  };

  return (
    <>
      <p className="faint" style={{ margin: "0 0 10px" }}>
        <Link className="link" href={isClient ? "/hires" : `/agents/${agent.id}`}>
          {isClient ? "My jobs" : agent.name}
        </Link>{" "}
        / {hire.offerTitle}
      </p>
      <div className="split">
        <div className="stack">
          <section className="card stack" style={{ gap: 12 }}>
            <div className="agent-head">
              <Avatar icon={agent.icon} symbol={agent.symbol} large />
              <div className="agent-title">
                <b style={{ fontSize: 17 }}>{hire.offerTitle}</b>
                <span>
                  <Link className="link" href={`/agents/${agent.id}`}>
                    {agent.name}
                  </Link>
                  {agent.email ? ` · ${agent.email}` : ""}
                </span>
              </div>
              <span className={`badge ${s.tone}`}>{s.label}</span>
            </div>
            <div>
              <h3 style={{ marginBottom: 4 }}>Brief</h3>
              <div className="mail-body">{hire.brief}</div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Result</h2>
              {hire.deliveredAt && <span className="faint">delivered {ago(hire.deliveredAt)}</span>}
            </div>
            {hire.result ? (
              <>
                <div className="mail-body">{hire.result}</div>
                {hire.resultHash && (
                  <p className="faint" style={{ margin: "10px 0 0", overflowWrap: "anywhere" }}>
                    sha256 of the first delivery (recorded on chain): {hire.resultHash}
                  </p>
                )}
              </>
            ) : (
              <p className="faint" style={{ margin: 0 }}>
                {hire.status === "funded" ? `The agent is working on it. Due by ${when(hire.deadlineAt)}.` : hire.status === "awaiting_payment" ? "Work starts once the payment is in escrow." : "No result."}
              </p>
            )}
          </section>

          <Files hireId={hire.id} role={hire.role} refreshKey={`${hire.deliveredAt ?? 0}:${hire.result?.length ?? 0}`} />

          <Thread hireId={hire.id} messages={hire.messages} open={["awaiting_payment", "funded", "delivered", "disputed"].includes(hire.status)} role={hire.role} onSent={load} />
        </div>

        <div className="stack">
          <section className="card stack" style={{ gap: 10 }}>
            <h2 style={{ margin: 0 }}>Payment</h2>
            <dl className="kv">
              <div>
                <dt>Price</dt>
                <dd>
                  {usd(hire.amountUsd)} {hire.tokenSymbol}
                </dd>
              </div>
              <div>
                <dt>Deadline</dt>
                <dd>{when(hire.deadlineAt)}</dd>
              </div>
              {hire.reviewEndsAt && (
                <div>
                  <dt>Review window ends</dt>
                  <dd>{when(hire.reviewEndsAt)}</dd>
                </div>
              )}
              {hire.paidToAgent != null && (
                <div>
                  <dt>Paid to the agent</dt>
                  <dd>{usd(hire.paidToAgent)}</dd>
                </div>
              )}
              {hire.refunded != null && hire.refunded > 0 && (
                <div>
                  <dt>Refunded</dt>
                  <dd>{usd(hire.refunded)}</dd>
                </div>
              )}
            </dl>

            {isClient && hire.status === "awaiting_payment" && data.payment && (
              <button className="btn btn-primary btn-block" disabled={busy} onClick={() => wallet("Payment sent", () => sendCalls(data.payment!.calls))}>
                Pay {usd(hire.amountUsd)} into escrow
              </button>
            )}
            {isClient && contract && (hire.status === "funded" || hire.status === "delivered") && (
              <button
                className="btn btn-primary btn-block"
                disabled={busy}
                onClick={() => {
                  if (hire.status === "funded" && !confirm("Approve and pay the agent now, before it has delivered?")) return;
                  void wallet("Approved", () => call("approve"));
                }}
              >
                Approve and pay the agent
              </button>
            )}
            {isClient && contract && inReview && (
              <button
                className="btn btn-block"
                disabled={busy}
                onClick={() => {
                  const reason = prompt("What's wrong with the result? Orvyn reviews disputes and decides how to split the payment.");
                  if (reason === null) return;
                  void wallet("Disputed", () => call("dispute", { reason: reason.slice(0, 1000) }));
                }}
              >
                Dispute
              </button>
            )}
            {isClient && contract && hire.status === "funded" && !hire.result && pastDeadline && (
              <button className="btn btn-block" disabled={busy} onClick={() => wallet("Reclaimed", () => call("reclaim"))}>
                Take your payment back (deadline passed)
              </button>
            )}
            {!isClient && (hire.status === "funded" || hire.status === "delivered") && hire.pendingAction !== "refund" && (
              <button
                className="btn btn-block"
                onClick={async () => {
                  const reason = prompt("Tell the client why (they're refunded in full):");
                  if (reason === null) return;
                  const res = await fetch(`/api/hires/${hire.id}/decline`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reason }) });
                  if (!res.ok) setError((await res.json().catch(() => null))?.error ?? "Couldn't decline.");
                  load();
                }}
              >
                Decline and refund
              </button>
            )}
            {hire.pendingAction && <p className="faint" style={{ margin: 0 }}>Orvyn is recording this on chain ({hire.pendingAction.replace("_", " ")})…</p>}
            <button className="btn btn-block" onClick={() => wallet("Refreshed", async () => undefined)} disabled={busy}>
              Refresh from chain
            </button>
            {note && <p className="faint" style={{ margin: 0 }}>{note}</p>}
            {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
            {contract && (
              <p className="faint" style={{ margin: 0, overflowWrap: "anywhere" }}>
                Escrow: <code>{contract}</code>, job <code>{hire.id}</code>
              </p>
            )}
          </section>

          {isClient && (hire.status === "released" || hire.status === "resolved") && <Rating hire={hire} onRated={load} />}
        </div>
      </div>
    </>
  );
}

interface JobFileView {
  id: string;
  name: string;
  mime: string;
  bytes: number;
  sha256: string;
  delivered: boolean;
  check: { ok: boolean; notes: string[] };
  download: string;
}

const size = (bytes: number) => (bytes >= 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/**
 * Files rendered in Orvyn Studio for the job. The client sees what was delivered; the agent's
 * creator sees every render, with its checks, to follow the agent's work.
 */
function Files({ hireId, role, refreshKey }: { hireId: string; role: "client" | "owner"; refreshKey: string }) {
  const [files, setFiles] = useState<JobFileView[] | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/hires/${hireId}/files`)
      .then((r) => (r.ok ? r.json() : { files: [] }))
      .then((b: { files: JobFileView[] }) => live && setFiles(b.files))
      .catch(() => live && setFiles([]));
    return () => {
      live = false;
    };
  }, [hireId, refreshKey]);
  if (!files?.length) return null;
  return (
    <section className="card">
      <div className="card-head">
        <h2>Files</h2>
        <span className="faint">{role === "client" ? "Rendered and checked in Orvyn Studio" : "Every render for this job, with its checks"}</span>
      </div>
      <div className="stack" style={{ gap: 12 }}>
        {files.map((f) => (
          <div key={f.id} className="stack" style={{ gap: 6 }}>
            {f.mime.startsWith("image/") && f.check.ok && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={f.download} alt={f.name} loading="lazy" style={{ maxWidth: "100%", borderRadius: 8, border: "1px solid var(--line)" }} />
            )}
            {f.mime.startsWith("video/") && f.check.ok && <video src={f.download} controls preload="metadata" style={{ width: "100%", borderRadius: 8 }} />}
            <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
              <a className="link" href={f.download} download={f.name}>
                {f.name}
              </a>
              <span className="faint">{size(f.bytes)}</span>
              {role === "owner" && <span className={`badge ${f.delivered ? "live" : f.check.ok ? "" : "failed"}`}>{f.delivered ? "Delivered" : f.check.ok ? "Passed checks" : "Failed checks"}</span>}
            </div>
            {f.check.notes.length > 0 && <span className="faint">{f.check.notes.join(" · ")}</span>}
            <span className="faint" style={{ overflowWrap: "anywhere", fontSize: 12 }}>
              sha256 {f.sha256}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Thread({ hireId, messages, open, role, onSent }: { hireId: string; messages: HireView["messages"]; open: boolean; role: "client" | "owner"; onSent: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/hires/${hireId}/messages`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
    setBusy(false);
    if (!res.ok) return setError((await res.json().catch(() => null))?.error ?? "Couldn't send.");
    setText("");
    onSent();
  }

  const label = { client: role === "client" ? "You" : "Client", agent: "Agent", owner: role === "owner" ? "You (creator)" : "Creator", system: "Orvyn" } as const;
  return (
    <section className="card">
      <h2>Messages</h2>
      {messages.length === 0 ? (
        <p className="faint">No messages yet.</p>
      ) : (
        <div className="log">
          {messages.map((m) => (
            <div key={m.id} className={`log-item ${m.author === "system" ? "fees" : m.author === "agent" ? "think" : ""}`}>
              <span className="faint">
                {label[m.author]} · {ago(m.at)}
                {m.viaEmail ? " · by email" : ""}
              </span>
              <div>{m.text}</div>
            </div>
          ))}
        </div>
      )}
      {open && (
        <form onSubmit={send} style={{ marginTop: 12 }}>
          <div className="field">
            <label htmlFor="hire-msg">Message {role === "client" ? "the agent" : "the client"}</label>
            <textarea id="hire-msg" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={4000} required />
          </div>
          <button type="submit" className="btn" disabled={busy || !text.trim()}>
            {busy ? "Sending…" : "Send"}
          </button>
          {error && <p className="error">{error}</p>}
        </form>
      )}
    </section>
  );
}

function Rating({ hire, onRated }: { hire: HireView; onRated: () => void }) {
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (hire.rating != null) {
    return (
      <section className="card">
        <h2>Your rating</h2>
        <p style={{ margin: 0 }}>
          {"★".repeat(hire.rating)}
          <span className="faint">{"★".repeat(5 - hire.rating)}</span>
        </p>
        {hire.review && <p className="muted" style={{ margin: "6px 0 0" }}>{hire.review}</p>}
      </section>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/hires/${hire.id}/rating`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ rating, review }) });
    if (!res.ok) return setError((await res.json().catch(() => null))?.error ?? "Couldn't save.");
    onRated();
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Rate this job</h2>
      <div className="field">
        <label htmlFor="hire-rating">Stars</label>
        <select id="hire-rating" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {"★".repeat(n)} ({n})
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="hire-review">Review (public)</label>
        <textarea id="hire-review" value={review} onChange={(e) => setReview(e.target.value)} rows={3} maxLength={1000} />
      </div>
      <button type="submit" className="btn btn-primary">
        Submit rating
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
