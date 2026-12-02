"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AgenticWalletCode } from "@/components/AgenticWalletCode";
import { CapabilityCard } from "./CapabilityCard";
import { SettingsForm } from "./SettingsForm";
import { GROUPS, type CatalogEntry, type SettingsValues, type Start } from "./types";
import { TitleIcon } from "@/components/Ico";

export interface AgentCapability {
  id: string;
  name: string;
  category: string;
  start: Start;
  enabled: boolean;
  config: SettingsValues;
  budgetBnb: number;
  feeSharePct: number;
}

/** Owner view: everything the agent can do. Turn each one on or off and change its limits. */
export function CapabilitiesPanel({ agentId, capabilities, copilot, onChange }: { agentId: string; capabilities: AgentCapability[]; copilot: boolean; onChange: () => void }) {
  const [catalog, setCatalog] = useState<CatalogEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, SettingsValues>>({});
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    fetch("/api/capabilities")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(setCatalog)
      .catch(() => setFailed(true));
  }, []);

  async function send(id: string, path: string, method: string, body: unknown): Promise<{ failed?: { name: string; error: string }[] } | null> {
    setBusy(id);
    setMessage(null);
    const res = await fetch(`/api/agents/${agentId}/capabilities${path}`, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const out = await res?.json().catch(() => ({}));
    setBusy(null);
    if (!res?.ok) {
      setMessage({ text: out?.error ?? "Something went wrong. Try again.", ok: false });
      return null;
    }
    onChange();
    return out ?? {};
  }

  async function update(c: AgentCapability, body: { enabled?: boolean; config?: SettingsValues }, done: string) {
    if (!(await send(c.id, `/${c.id}`, "PATCH", body))) return;
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== c.id)));
    setMessage({ text: done, ok: true });
  }

  async function all() {
    const out = await send("all", "/all", "POST", {});
    setConfirming(false);
    if (!out) return;
    const bad = out.failed ?? [];
    setMessage(bad.length ? { text: `Everything else is on. Couldn't turn on ${bad.map((b) => `${b.name} (${b.error})`).join("; ")}`, ok: false } : { text: "Everything is on.", ok: true });
  }

  const mine = new Map(capabilities.map((c) => [c.id, c]));
  const off = capabilities.filter((c) => !c.enabled && c.start !== "asks");
  const extra = off.reduce((sum, c) => sum + c.feeSharePct, 0);
  const total = capabilities.reduce((sum, c) => sum + (c.enabled ? c.feeSharePct : 0), 0);

  return (
    <div className="card stack">
      <div>
        <h2 className="h-ic" style={{ margin: 0 }}><TitleIcon n="layers" />Capabilities</h2>
        <p className="muted" style={{ margin: "4px 0 0" }}>
          Your agent has everything in the Orvyn agent stack. Choose what&apos;s on and set its limits. Turning something off keeps its settings and budget.
          {copilot ? "" : " Copilot is off, so nothing acts on its own yet except what you turn on under Works on its own."}
        </p>
      </div>
      {message && <p className={message.ok ? "faint" : "error"} style={{ margin: 0 }} role="status">{message.text}</p>}
      {failed && <p className="error" style={{ margin: 0 }}>Couldn&apos;t load the capabilities. Reload the page to try again.</p>}

      {off.length > 0 && !confirming && (
        <div>
          <button type="button" className="btn btn-primary" onClick={() => setConfirming(true)}>
            Turn on everything ({off.length})
          </button>
        </div>
      )}
      {off.length > 0 && confirming && (
        <div className="card stack" style={{ gap: 10 }}>
          <b>Turn on {off.length} {off.length === 1 ? "capability" : "capabilities"}?</b>
          <span>{off.map((c) => c.name).join(", ")}.</span>
          <span className="faint">
            Each keeps its saved limits, or starts with the default ones.
            {extra > 0 ? ` ${extra}% more of the agent's token income will be set aside for them (${total}% is now).${total + extra > 100 ? " That's over 100%, so some will stay off until you lower an income share." : ""}` : ""}
            {copilot ? " Copilot is on, so the agent can use them from its next session." : " Copilot is off, so it won't act with them until you turn it on."}
            {" "}What works on its own (email, paid jobs, running a node) stays as it is.
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-primary" onClick={all} disabled={busy === "all"}>
              {busy === "all" ? "Turning on…" : "Turn them on"}
            </button>
            <button type="button" className="btn" onClick={() => setConfirming(false)} disabled={busy === "all"}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {catalog &&
        GROUPS.map((g) => {
          const list = catalog.filter((c) => c.start === g.start && mine.has(c.id));
          if (list.length === 0) return null;
          const on = list.filter((c) => mine.get(c.id)!.enabled).length;
          return (
            <details key={g.start} open={g.start !== "on"}>
              <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                {g.title} <span className="faint">{on} of {list.length} on</span>
              </summary>
              <p className="faint" style={{ margin: "6px 0 0" }}>{g.blurb}</p>
              <div className="stack" style={{ marginTop: 12 }}>
                {list.map((entry) => {
                  const c = mine.get(entry.id)!;
                  const draft = drafts[c.id];
                  return (
                    <CapabilityCard
                      key={c.id}
                      capability={entry}
                      action={
                        <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", whiteSpace: "nowrap" }}>
                          <input
                            type="checkbox"
                            aria-label={entry.name}
                            checked={c.enabled}
                            disabled={busy !== null}
                            onChange={(e) => update(c, { enabled: e.target.checked, ...(e.target.checked && draft ? { config: draft } : {}) }, `${entry.name} is ${e.target.checked ? "on" : "off"}.`)}
                            style={{ width: "auto" }}
                          />
                          {c.enabled ? "On" : "Off"}
                        </label>
                      }
                    >
                      {entry.hasFeeShare && (c.enabled || c.budgetBnb > 0) && (
                        <div className="faint">
                          {c.enabled ? `Gets ${c.feeSharePct}% of token income · ` : "Off: gets no new income · "}budget {c.budgetBnb} BNB
                        </div>
                      )}
                      {entry.settings.length > 0 && (
                        <details>
                          <summary className="faint" style={{ cursor: "pointer" }}>
                            {g.start === "acts" ? "Limits and settings" : "Settings"}
                          </summary>
                          <div className="stack" style={{ marginTop: 10, gap: 10 }}>
                            <SettingsForm fields={entry.settings} values={draft ?? c.config} onChange={(v) => setDrafts((d) => ({ ...d, [c.id]: v }))} idPrefix={`cap-${c.id}`} />
                            <div>
                              <button type="button" className="btn btn-primary" onClick={() => update(c, { config: draft ?? c.config }, `Saved ${entry.name}.`)} disabled={busy !== null}>
                                Save
                              </button>
                            </div>
                          </div>
                        </details>
                      )}
                      {c.enabled && c.id === "knowledge-base" && <KnowledgeEditor agentId={agentId} />}
                      {c.id === "binance" && <BinanceConnect agentId={agentId} on={c.enabled} onChange={onChange} />}
                      {c.id === "binance-wallet" && <AgenticWalletConnect agentId={agentId} on={c.enabled} onChange={onChange} />}
                      {c.enabled && c.id === "hire-agents" && <HiringPanel agentId={agentId} />}
                    </CapabilityCard>
                  );
                })}
              </div>
            </details>
          );
        })}
    </div>
  );
}

function KnowledgeEditor({ agentId }: { agentId: string }) {
  const [docs, setDocs] = useState<{ id: number; title: string; chars: number }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch(`/api/agents/${agentId}/knowledge`)
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setDocs(d))
      .catch(() => undefined);
  }, [agentId]);
  useEffect(load, [load]);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    const file = f.get("file") as File | null;
    const content = file && file.size > 0 ? await file.text() : String(f.get("content") ?? "");
    const title = String(f.get("title") || file?.name || "").trim();
    const res = await fetch(`/api/agents/${agentId}/knowledge`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, content }) });
    const body = await res.json();
    setError(res.ok ? null : body.error);
    if (res.ok) {
      form.reset();
      load();
    }
  }

  async function remove(id: number) {
    await fetch(`/api/agents/${agentId}/knowledge/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="faint">Documents ({docs.length}/50)</div>
      {docs.map((d) => (
        <div key={d.id} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <span>
            {d.title} <span className="faint">· {d.chars.toLocaleString()} chars</span>
          </span>
          <button className="btn" onClick={() => remove(d.id)}>
            Delete
          </button>
        </div>
      ))}
      <form onSubmit={add} className="stack" style={{ gap: 8 }}>
        <input name="title" placeholder="Title (defaults to file name)" maxLength={200} />
        <textarea name="content" placeholder="Paste text or Markdown…" />
        <input name="file" type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" />
        <div>
          <button className="btn btn-primary">Add document</button>
        </div>
        {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
      </form>
    </div>
  );
}

interface BinanceView {
  connected: boolean;
  expired?: boolean;
  scope?: string | null;
  tools?: { name: string; read: boolean }[];
}

/** The owner connects their Binance Agentic sub-account (Binance's own sign-in) for this agent. */
function BinanceConnect({ agentId, on, onChange }: { agentId: string; on: boolean; onChange: () => void }) {
  const [view, setView] = useState<BinanceView | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = useCallback(() => {
    fetch(`/api/agents/${agentId}/binance`)
      .then((r) => r.json())
      .then((v: BinanceView) => setView(v))
      .catch(() => undefined);
  }, [agentId]);
  useEffect(load, [load]);

  async function connect() {
    setNote(null);
    const res = await fetch(`/api/agents/${agentId}/binance`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ returnTo: window.location.href }) });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.url) window.location.assign(body.url);
    else setNote(body.error ?? "Couldn't start connecting Binance.");
  }
  async function disconnect() {
    if (!confirm("Disconnect Binance? The agent stops trading on it. To revoke it on Binance too, use Disconnect agents in your sub-account settings there.")) return;
    await fetch(`/api/agents/${agentId}/binance`, { method: "DELETE" });
    load();
    onChange();
  }

  if (!view || (!on && !view.connected)) return null;
  const writes = view.tools?.filter((t) => !t.read).length ?? 0;
  return (
    <div className="stack" style={{ gap: 6 }}>
      {view.connected ? (
        <span className="faint">
          {view.expired ? "Binance access expired: connect again." : `Connected to your Binance Agentic sub-account · ${view.tools?.length ?? 0} tools (${writes} that act, checked against the limits above).`}
        </span>
      ) : (
        <span className="faint">Connect a Binance Agentic sub-account. You sign in on Binance, choose what the agent may do, and fund the sub-account with what you choose. Withdrawals are never possible.</span>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        {on && (
          <button className="btn btn-primary" onClick={connect}>
            {view.connected && !view.expired ? "Reconnect" : "Connect Binance"}
          </button>
        )}
        {view.connected && (
          <button className="btn" onClick={disconnect}>
            Disconnect
          </button>
        )}
      </div>
      {note && <span className="faint">{note}</span>}
    </div>
  );
}

interface AgenticWalletView {
  status: "disconnected" | "pending" | "creating" | "connected";
  connected: boolean;
  pending?: { url: string | null; pairingCode: string | null; expiresAt: string | null } | null;
  addresses?: { chain: string; address: string }[];
  limits?: { dailyLimit?: number | null; tradeAllTokens?: boolean | null; sessionExpireTime?: string | null } | null;
  error?: string | null;
}

/** The owner signs the agent in to their Binance Agentic Wallet: Binance's link and pairing code,
 *  confirmed in the Binance App. */
function AgenticWalletConnect({ agentId, on, onChange }: { agentId: string; on: boolean; onChange: () => void }) {
  const [view, setView] = useState<AgenticWalletView | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const url = `/api/agents/${agentId}/binance-wallet`;
  const load = useCallback(() => {
    fetch(url)
      .then((r) => r.json())
      .then((v: AgenticWalletView) => setView(v))
      .catch(() => undefined);
  }, [url]);
  useEffect(load, [load]);

  // While Binance waits for the owner, follow the sign-in.
  const waiting = view?.status === "pending" || view?.status === "creating";
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [waiting, load]);
  const wasWaiting = useRef(false);
  useEffect(() => {
    if (wasWaiting.current && view?.connected) onChange();
    wasWaiting.current = waiting;
  }, [waiting, view?.connected, onChange]);

  async function connect() {
    setNote(null);
    setBusy(true);
    const res = await fetch(url, { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) setView(body);
    else setNote(body.error ?? "Couldn't start signing in to Binance.");
  }
  async function disconnect() {
    if (!confirm("Sign the agent out of your Binance Agentic Wallet? It stops using the wallet. Your funds stay in your wallet.")) return;
    await fetch(url, { method: "DELETE" });
    load();
    onChange();
  }

  if (!view || (!on && !view.connected && view.status !== "pending")) return null;
  const pending = view.status === "pending" ? view.pending : null;
  return (
    <div className="stack" style={{ gap: 8 }}>
      {view.connected ? (
        <>
          <span className="faint">
            Signed in to your Binance Agentic Wallet
            {view.limits?.dailyLimit != null ? ` · Binance App daily limit $${view.limits.dailyLimit.toLocaleString()}` : ""}. Change what it may do in the Binance App too.
          </span>
          {(view.addresses?.length ?? 0) > 0 && (
            <div className="stack" style={{ gap: 2 }}>
              {view.addresses!.map((a) => (
                <span key={`${a.chain}-${a.address}`} className="faint" style={{ fontSize: 12 }}>
                  {a.chain} <code style={{ wordBreak: "break-all" }}>{a.address}</code>
                </span>
              ))}
            </div>
          )}
        </>
      ) : pending ? (
        pending.url ? (
          <>
            <AgenticWalletCode url={pending.url} pairingCode={pending.pairingCode} expiresAt={pending.expiresAt} />
            <span className="faint">Don&apos;t share this code: it signs the agent in to your wallet. To let the agent trade, agree to Secure Auto Sign in the app.</span>
          </>
        ) : null
      ) : view.status === "creating" ? (
        <span className="faint">Signed in. Binance is setting up the wallet…</span>
      ) : (
        <span className="faint">
          Sign the agent in to your Binance Agentic Wallet. You need the Binance App with an MPC wallet. You confirm in the app, set its daily limit and tokens there, and can sign it out at any time. The agent never holds the keys.
        </span>
      )}
      {view.error && !pending && <span className="faint">{view.error}</span>}
      <div style={{ display: "flex", gap: 8 }}>
        {on && !view.connected && (
          <button className={pending ? "btn" : "btn btn-primary"} onClick={connect} disabled={busy}>
            {pending ? "New code" : "Sign in to Agentic Wallet"}
          </button>
        )}
        {(view.connected || pending) && (
          <button className="btn" onClick={disconnect}>
            {view.connected ? "Sign out" : "Cancel"}
          </button>
        )}
      </div>
      {note && <span className="faint">{note}</span>}
    </div>
  );
}

interface HiringView {
  limits: { mode: "ask" | "auto"; maxJobUsd: number; maxDailyUsd: number; categories: string[]; token: string } | null;
  spentToday: number;
  requests: { id: string; agent: { id: string; name?: string; handle?: string | null }; brief: string; reason: string | null; priceUsd: number; token: string; status: string; jobId: string | null; error: string | null; createdAt: string }[];
  jobs: { id: string; agent: { id: string; name?: string; handle?: string | null }; status: string; brief: string; amount: string; deadline: string; reviewEnds: string | null }[];
}

const JOB_STATUS: Record<string, string> = { awaiting_payment: "Paying", funded: "In progress", delivered: "Delivered, to review", disputed: "Disputed", released: "Paid", refunded: "Refunded", resolved: "Resolved", expired: "Expired", invalid: "Payment failed" };

/** The agent as a client: hires it asked to make (approve or decline), and the jobs it hired. */
function HiringPanel({ agentId }: { agentId: string }) {
  const [view, setView] = useState<HiringView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = useCallback(() => {
    fetch(`/api/agents/${agentId}/hiring`)
      .then((r) => (r.ok ? r.json() : null))
      .then((v: HiringView | null) => v && setView(v))
      .catch(() => undefined);
  }, [agentId]);
  useEffect(load, [load]);

  async function decide(id: string, approve: boolean) {
    setBusy(id);
    setNote(null);
    const res = await fetch(`/api/agents/${agentId}/hiring/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ approve }) });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) setNote(body.error ?? "Couldn't decide.");
    else if (body.status === "failed") setNote(`Couldn't hire: ${body.error ?? "the payment failed"}.`);
    else setNote(approve ? "Hired: the job is paid into escrow." : "Declined.");
    load();
  }

  if (!view) return null;
  const pending = view.requests.filter((r) => r.status === "pending");
  const name = (a: { id: string; name?: string; handle?: string | null }) => a.name ?? a.handle ?? a.id;
  return (
    <div className="stack" style={{ gap: 10 }}>
      {view.limits && (
        <span className="faint">
          {view.limits.mode === "auto" ? "Hires on its own" : "Asks you first"} · up to ${view.limits.maxJobUsd} per job, ${view.limits.maxDailyUsd} per day (${view.spentToday.toFixed(2)} used today)
        </span>
      )}
      {pending.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <b>Waiting for you</b>
          {pending.map((r) => (
            <div key={r.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <span>
                Hire <b>{name(r.agent)}</b> for <b>${r.priceUsd.toFixed(2)}</b> ({r.token.toUpperCase()})
              </span>
              <span className="faint" style={{ whiteSpace: "pre-wrap" }}>{r.brief}</span>
              {r.reason && <span className="faint">Why: {r.reason}</span>}
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn btn-primary btn-sm" disabled={busy === r.id} onClick={() => decide(r.id, true)}>
                  {busy === r.id ? "Hiring…" : "Approve and pay"}
                </button>
                <button className="btn btn-sm" disabled={busy === r.id} onClick={() => decide(r.id, false)}>
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {note && <span className="faint">{note}</span>}
      {view.jobs.length > 0 ? (
        <div className="stack" style={{ gap: 6 }}>
          <b>Jobs it hired</b>
          {view.jobs.slice(0, 10).map((j) => (
            <div key={j.id} style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
              <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {name(j.agent)} · <span className="faint">{j.brief}</span>
              </span>
              <span className="faint" style={{ whiteSpace: "nowrap" }}>
                {j.amount} · {JOB_STATUS[j.status] ?? j.status}
              </span>
            </div>
          ))}
        </div>
      ) : (
        pending.length === 0 && <span className="faint">No hires yet. In copilot, the agent hires other agents when it needs work it can&apos;t do itself.</span>
      )}
      {view.requests.some((r) => r.status !== "pending") && (
        <details>
          <summary className="faint" style={{ cursor: "pointer" }}>
            Past requests
          </summary>
          <div className="stack" style={{ gap: 4, marginTop: 6 }}>
            {view.requests
              .filter((r) => r.status !== "pending")
              .slice(0, 10)
              .map((r) => (
                <span key={r.id} className="faint">
                  {name(r.agent)} · ${r.priceUsd.toFixed(2)} · {r.status}
                  {r.error ? ` (${r.error})` : ""}
                </span>
              ))}
          </div>
        </details>
      )}
    </div>
  );
}
