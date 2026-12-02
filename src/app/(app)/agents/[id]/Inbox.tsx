"use client";

import { useCallback, useEffect, useState } from "react";
import { ago } from "@/components/format";
import { Copy } from "@/components/Copy";
import { MailSettings } from "./MailSettings";
import { TitleIcon } from "@/components/Ico";

type Folder = "inbox" | "sent" | "spam";

interface MessageView {
  id: number;
  direction: "in" | "out";
  status: "received" | "spam" | "queued" | "sending" | "sent" | "failed" | "bounced";
  author: "agent" | "owner" | null;
  threadId: string;
  from: { address: string; name: string };
  to: string[];
  cc: string[];
  subject: string;
  preview: string;
  read: boolean;
  handled: boolean;
  automated: boolean;
  attachments: { filename: string; contentType: string; size: number }[];
  createdAt: number;
  sentAt: number | null;
  text?: string;
  auth?: { spf: string; dkim: string; dmarc: string } | null;
  delivery?: Record<string, { status: "pending" | "sent" | "failed"; error?: string }>;
  lastError?: string | null;
}

interface Mailbox {
  address: string | null;
  enabled: boolean;
  pluginInstalled: boolean;
  unread: number;
  sent24h: number;
  sendCap: number;
  messages: MessageView[];
}

const FOLDERS: { id: Folder; label: string }[] = [
  { id: "inbox", label: "Inbox" },
  { id: "sent", label: "Sent" },
  { id: "spam", label: "Spam" },
];

const STATUS: Record<MessageView["status"], string> = {
  received: "",
  spam: "spam",
  queued: "queued",
  sending: "sending",
  sent: "sent",
  failed: "failed",
  bounced: "bounced",
};

const who = (m: MessageView) => (m.direction === "in" ? m.from.name || m.from.address : `To ${m.to.join(", ")}`);

/** Owner-only: the agent's mailbox at <handle>@orvyn.cash, with reading, replying and composing. */
export function Inbox({ agentId, onUnread }: { agentId: string; onUnread?: (n: number) => void }) {
  const [folder, setFolder] = useState<Folder>("inbox");
  const [box, setBox] = useState<Mailbox | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [composing, setComposing] = useState<{ replyTo?: MessageView } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/agents/${agentId}/mail?folder=${folder}`);
    const body = await res.json().catch(() => null);
    if (!res.ok) return setError(body?.error ?? "Couldn't load the mailbox.");
    setBox(body);
    setError(null);
    onUnread?.(body.unread);
  }, [agentId, folder, onUnread]);

  useEffect(() => {
    load();
    const t = setInterval(load, 20_000);
    return () => clearInterval(t);
  }, [load]);

  if (!box) return <div className="card"><p className="faint" style={{ margin: 0 }}>{error ?? "Loading mailbox…"}</p></div>;

  return (
    <div className="split">
      <div className="stack">
        {openId != null ? (
          <MessagePanel
            agentId={agentId}
            id={openId}
            onBack={() => {
              setOpenId(null);
              load();
            }}
            onReply={(m) => setComposing({ replyTo: m })}
          />
        ) : (
          <div className="card">
            <div className="card-head">
              <div className="tabs" role="tablist" aria-label="Mail folders">
                {FOLDERS.map((f) => (
                  <button key={f.id} type="button" role="tab" aria-selected={folder === f.id} className={`tab${folder === f.id ? " active" : ""}`} onClick={() => setFolder(f.id)}>
                    {f.label}
                    {f.id === "inbox" && box.unread > 0 ? <span className="count">{box.unread}</span> : null}
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-primary" onClick={() => setComposing({})} disabled={!box.address || !box.enabled}>
                Compose
              </button>
            </div>
            {box.messages.length === 0 ? (
              <div className="empty">
                <b>{folder === "inbox" ? "No email yet" : folder === "sent" ? "Nothing sent yet" : "No spam"}</b>
                {folder === "inbox" && box.address && <span>Mail to {box.address} shows up here.</span>}
              </div>
            ) : (
              <ul className="mail-list">
                {box.messages.map((m) => (
                  <li key={m.id}>
                    <button type="button" className={`mail-row${m.direction === "in" && !m.read ? " unread" : ""}`} onClick={() => setOpenId(m.id)}>
                      <span className="mail-who">{who(m)}</span>
                      <span className="mail-subject">
                        {m.subject || "(no subject)"}
                        <span className="faint"> {m.preview}</span>
                      </span>
                      <span className="mail-meta">
                        {m.author === "agent" && <span className="chip accent">agent</span>}
                        {STATUS[m.status] && <span className={`badge${m.status === "failed" || m.status === "bounced" ? " failed" : m.status === "sent" ? "" : " warn"}`}>{STATUS[m.status]}</span>}
                        <span className="faint">{ago(m.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {error && <p className="error">{error}</p>}
          </div>
        )}
        {composing && (
          <Compose
            agentId={agentId}
            replyTo={composing.replyTo}
            onClose={() => setComposing(null)}
            onSent={() => {
              setComposing(null);
              load();
            }}
          />
        )}
      </div>

      <div className="stack">
        <div className="card">
          <h2 className="h-ic"><TitleIcon n="mail" />Email address</h2>
          {box.address ? <Copy value={box.address} label="email address" full={64} /> : <p className="faint">The agent gets an address once it has a handle.</p>}
          <dl className="kv" style={{ marginTop: 12 }}>
            <div>
              <dt>Agent answers email</dt>
              <dd>{box.pluginInstalled ? "Yes (Orvyn Mail)" : "No"}</dd>
            </div>
            <div>
              <dt>Sent in the last 24h</dt>
              <dd>
                {box.sent24h} of {box.sendCap}
              </dd>
            </div>
          </dl>
          {!box.enabled && <p className="notice warn" style={{ marginTop: 12 }}>Email isn&apos;t enabled on this Orvyn deployment yet.</p>}
        </div>
        <MailSettings agentId={agentId} autoReplyInstalled={box.pluginInstalled} />
      </div>
    </div>
  );
}

function AuthBadges({ auth }: { auth: NonNullable<MessageView["auth"]> }) {
  const tone = (r: string) => (r === "pass" ? "live" : r === "fail" ? "failed" : "");
  return (
    <span style={{ display: "inline-flex", gap: 4, flexWrap: "wrap" }}>
      {(["spf", "dkim", "dmarc"] as const).map((k) => (
        <span key={k} className={`badge ${tone(auth[k])}`} title={`${k.toUpperCase()}: ${auth[k]}`}>
          {k.toUpperCase()} {auth[k]}
        </span>
      ))}
    </span>
  );
}

function MessagePanel({ agentId, id, onBack, onReply }: { agentId: string; id: number; onBack: () => void; onReply: (m: MessageView) => void }) {
  const [data, setData] = useState<{ message: MessageView; thread: MessageView[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/agents/${agentId}/mail/${id}`);
    const body = await res.json().catch(() => null);
    if (!res.ok) setError(body?.error ?? "Couldn't open this email.");
    else setData(body);
  }, [agentId, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(method: "PATCH" | "DELETE", payload?: object) {
    const res = await fetch(`/api/agents/${agentId}/mail/${id}`, {
      method,
      headers: { "content-type": "application/json" },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!res.ok) return setError((await res.json().catch(() => null))?.error ?? "That didn't work.");
    if (method === "DELETE") onBack();
    else load();
  }

  if (!data) return <div className="card"><p className="faint" style={{ margin: 0 }}>{error ?? "Loading…"}</p></div>;
  const m = data.message;
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <div className="card-head" style={{ marginBottom: 0 }}>
        <button type="button" className="btn" onClick={onBack}>
          ← Back
        </button>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {m.direction === "in" && m.status === "received" && (
            <button type="button" className="btn btn-primary" onClick={() => onReply(m)}>
              Reply
            </button>
          )}
          {m.direction === "in" && (
            <button type="button" className="btn" onClick={() => act("PATCH", { spam: m.status !== "spam" })}>
              {m.status === "spam" ? "Not spam" : "Mark spam"}
            </button>
          )}
          <button type="button" className="btn" onClick={() => act("DELETE")}>
            Delete
          </button>
        </div>
      </div>

      {data.thread.length > 0 && (
        <details>
          <summary className="faint">Earlier in this conversation ({data.thread.length})</summary>
          <div className="stack" style={{ marginTop: 8 }}>
            {data.thread.map((t) => (
              <div key={t.id} className="mail-quote">
                <div className="faint">
                  {t.direction === "in" ? t.from.address : `${t.author === "agent" ? "Agent" : "You"} → ${t.to.join(", ")}`} · {ago(t.createdAt)}
                </div>
                <div className="mail-body">{t.text}</div>
              </div>
            ))}
          </div>
        </details>
      )}

      <div>
        <h2 style={{ marginBottom: 4 }}>{m.subject || "(no subject)"}</h2>
        <div className="faint">
          {m.direction === "in" ? (
            <>
              From {m.from.name ? `${m.from.name} <${m.from.address}>` : m.from.address}
            </>
          ) : (
            <>
              {m.author === "agent" ? "Sent by the agent" : "Sent by you"} to {m.to.join(", ")}
              {m.cc.length ? `, cc ${m.cc.join(", ")}` : ""}
            </>
          )}{" "}
          · {new Date(m.createdAt).toLocaleString()}
        </div>
        {m.auth && (
          <div style={{ marginTop: 6 }}>
            <AuthBadges auth={m.auth} />
          </div>
        )}
      </div>

      <div className="mail-body">{m.text}</div>

      {m.attachments.length > 0 && (
        <p className="faint" style={{ margin: 0 }}>
          Attachments (not stored): {m.attachments.map((a) => `${a.filename} (${Math.ceil(a.size / 1024)} KB)`).join(", ")}
        </p>
      )}
      {m.direction === "in" && m.automated && <p className="faint" style={{ margin: 0 }}>Automated email (auto-reply, bounce or mailing list): the agent never answers these.</p>}
      {m.direction === "out" && m.delivery && (
        <dl className="kv">
          {Object.entries(m.delivery).map(([rcpt, d]) => (
            <div key={rcpt}>
              <dt>{rcpt}</dt>
              <dd className={d.status === "failed" ? "down" : d.status === "sent" ? "up" : undefined}>
                {d.status === "pending" ? (m.status === "bounced" ? "bounced" : "delivering…") : d.status}
                {d.error ? `: ${d.error}` : ""}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {m.direction === "out" && m.status === "bounced" && m.lastError && <p className="error" style={{ margin: 0 }}>Bounced: {m.lastError.slice(0, 300)}</p>}
      {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
    </div>
  );
}

function Compose({ agentId, replyTo, onClose, onSent }: { agentId: string; replyTo?: MessageView; onClose: () => void; onSent: () => void }) {
  const [to, setTo] = useState(replyTo ? replyTo.from.address : "");
  const [subject, setSubject] = useState(replyTo ? (/^re:/i.test(replyTo.subject) ? replyTo.subject : `Re: ${replyTo.subject}`) : "");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/agents/${agentId}/mail`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        to: to.split(/[,;\s]+/).filter(Boolean),
        subject,
        text,
        ...(replyTo ? { replyTo: replyTo.id } : {}),
      }),
    });
    setBusy(false);
    if (!res.ok) return setError((await res.json().catch(() => null))?.error ?? "Couldn't send.");
    onSent();
  }

  return (
    <form className="card" onSubmit={send}>
      <div className="card-head">
        <h2>{replyTo ? "Reply" : "New email"}</h2>
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
      </div>
      <p className="faint" style={{ marginTop: 0 }}>Sent from the agent&apos;s address, as you (not marked as automated).</p>
      <div className="field">
        <label htmlFor="mail-to">To</label>
        <input id="mail-to" value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@example.com" required />
      </div>
      <div className="field">
        <label htmlFor="mail-subject">Subject</label>
        <input id="mail-subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={300} />
      </div>
      <div className="field">
        <label htmlFor="mail-text">Message</label>
        <textarea id="mail-text" value={text} onChange={(e) => setText(e.target.value)} rows={8} required />
      </div>
      {error && <p className="error">{error}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
