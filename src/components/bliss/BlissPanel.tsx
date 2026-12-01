"use client";

import { QrCode } from "@/components/QrCode";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { PluginCard } from "./PluginCard";
import { SettingsForm } from "./SettingsForm";
import { CATEGORY_LABELS, type CatalogEntry, type SettingsValues } from "./types";

export interface InstalledView {
  id: string;
  name: string;
  category: string;
  enabled?: boolean;
  config: SettingsValues;
  budgetBnb: number;
  feeSharePct: number;
  apiKeySet?: boolean;
  apiKeyHint?: string | null;
}

/** Owner view: manage installed plugins, add more from the Bliss library, edit the knowledge base. */
export function BlissPanel({ agentId, installed, onChange }: { agentId: string; installed: InstalledView[]; onChange: () => void }) {
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [drafts, setDrafts] = useState<Record<string, SettingsValues>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/bliss")
      .then((r) => r.json())
      .then(setCatalog)
      .catch(() => undefined);
  }, []);

  async function call(id: string, url: string, init: RequestInit, ok: string) {
    setBusy(id);
    setMessage(null);
    const res = await fetch(url, { ...init, headers: { "content-type": "application/json" } });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    setMessage(res.ok ? ok : body.error ?? "Something went wrong.");
    if (res.ok) onChange();
    return res.ok;
  }

  const install = (p: CatalogEntry) =>
    call(p.id, `/api/agents/${agentId}/plugins`, { method: "POST", body: JSON.stringify({ pluginId: p.id, config: drafts[p.id] ?? p.defaults }) }, `Installed ${p.name}.`);
  const save = (p: InstalledView) =>
    call(p.id, `/api/agents/${agentId}/plugins/${p.id}`, { method: "PATCH", body: JSON.stringify({ config: drafts[p.id] ?? p.config }) }, `Saved ${p.name}.`);
  const remove = (p: InstalledView) => {
    if (!confirm(`Remove ${p.name}? Its BNB budget returns to the free balance.`)) return;
    return call(p.id, `/api/agents/${agentId}/plugins/${p.id}`, { method: "DELETE" }, `Removed ${p.name}.`);
  };

  const available = catalog.filter((c) => !installed.some((i) => i.id === c.id));
  const byId = new Map(catalog.map((c) => [c.id, c]));

  return (
    <div className="card stack">
      <h2 style={{ margin: 0 }}>Bliss plugins</h2>
      {message && <p className="faint" style={{ margin: 0 }}>{message}</p>}

      {installed.length === 0 && <p className="muted" style={{ margin: 0 }}>No plugins yet. Without plugins the agent can chat and answer about its wallet, but can't trade or fetch market data.</p>}
      {installed.map((p) => {
        const entry = byId.get(p.id);
        if (!entry) return null;
        return (
          <PluginCard
            key={p.id}
            plugin={entry}
            action={
              <button className="btn" onClick={() => remove(p)} disabled={busy === p.id}>
                Remove
              </button>
            }
          >
            {entry.hasFeeShare && (
              <div className="faint">
                Gets {p.feeSharePct}% of fee income · budget {p.budgetBnb} BNB
              </div>
            )}
            {entry.settings.length > 0 && (
              <details>
                <summary className="faint" style={{ cursor: "pointer" }}>
                  Settings
                </summary>
                <div className="stack" style={{ marginTop: 10, gap: 10 }}>
                  <SettingsForm fields={entry.settings} values={drafts[p.id] ?? p.config} onChange={(c) => setDrafts((d) => ({ ...d, [p.id]: c }))} idPrefix={`inst-${p.id}`} />
                  <div>
                    <button className="btn btn-primary" onClick={() => save(p)} disabled={busy === p.id}>
                      Save
                    </button>
                  </div>
                </div>
              </details>
            )}
            {p.id === "knowledge-base" && <KnowledgeEditor agentId={agentId} />}
            {entry.thirdParty?.auth === "api_key" && <ApiKeyForm agentId={agentId} plugin={p} name={entry.name} onSaved={onChange} />}
            {p.id === "binance" && <BinanceConnect agentId={agentId} onChange={onChange} />}
            {p.id === "binance-wallet" && <AgenticWalletConnect agentId={agentId} onChange={onChange} />}
            {p.id === "hire-agents" && <HiringPanel agentId={agentId} />}
          </PluginCard>
        );
      })}

      {available.length > 0 && (
        <details>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Add from the Bliss library ({available.length})</summary>
          <div className="stack" style={{ marginTop: 12 }}>
            {(["capability", "data", "knowledge"] as const).map((cat) =>
              available
                .filter((p) => p.category === cat)
                .map((p) => (
                  <PluginCard
                    key={p.id}
                    plugin={p}
                    action={
                      <button className="btn btn-primary" onClick={() => install(p)} disabled={busy === p.id}>
                        Install
                      </button>
                    }
                  >
                    <div className="faint">{CATEGORY_LABELS[cat]}</div>
                    {p.settings.length > 0 && (
                      <details>
                        <summary className="faint" style={{ cursor: "pointer" }}>
                          Settings before installing
                        </summary>
                        <div style={{ marginTop: 10 }}>
                          <SettingsForm fields={p.settings} values={drafts[p.id] ?? p.defaults} onChange={(c) => setDrafts((d) => ({ ...d, [p.id]: c }))} idPrefix={`add-${p.id}`} />
                        </div>
                      </details>
                    )}
                  </PluginCard>
                )),
            )}
          </div>
        </details>
      )}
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

/** A third-party plugin's API key for its service: stored encrypted, never shown again. */
function ApiKeyForm({ agentId, plugin, name, onSaved }: { agentId: string; plugin: InstalledView; name: string; onSaved: () => void }) {
  const [key, setKey] = useState("");
  const [note, setNote] = useState<string | null>(null);
  async function save(value: string | null) {
    const res = await fetch(`/api/agents/${agentId}/plugins/${encodeURIComponent(plugin.id)}/key`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ apiKey: value }),
    });
    const body = await res.json().catch(() => ({}));
    setNote(res.ok ? (value ? "Saved." : "Removed.") : body.error);
    if (res.ok) {
      setKey("");
      onSaved();
    }
  }
  return (
    <div className="stack" style={{ gap: 6 }}>
      <label className="faint" htmlFor={`key-${plugin.id}`}>
        {name} API key {plugin.apiKeySet ? `(set${plugin.apiKeyHint ? `: ${plugin.apiKeyHint}` : ""})` : "(needed)"}
      </label>
      <div style={{ display: "flex", gap: 8 }}>
        <input id={`key-${plugin.id}`} type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste the key from the plugin's site" />
        <button className="btn" disabled={!key.trim()} onClick={() => save(key)}>
          Save
        </button>
        {plugin.apiKeySet && (
          <button className="btn" onClick={() => save(null)}>
            Remove
          </button>
        )}
      </div>
      <span className="faint">Encrypted at rest. It&apos;s sent only to {name}&apos;s server, on this agent&apos;s calls.</span>
      {note && <span className="faint">{note}</span>}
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
function BinanceConnect({ agentId, onChange }: { agentId: string; onChange: () => void }) {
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

  if (!view) return null;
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
        <button className="btn btn-primary" onClick={connect}>
          {view.connected && !view.expired ? "Reconnect" : "Connect Binance"}
        </button>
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
function AgenticWalletConnect({ agentId, onChange }: { agentId: string; onChange: () => void }) {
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

  if (!view) return null;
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
        <div className="stack" style={{ gap: 8 }}>
          {pending.url && (
            <>
              <span className="faint">Scan this with your phone&apos;s camera. It opens the Binance App, where you confirm. Don&apos;t share the code: it signs the agent in to a wallet.</span>
              <div><QrCode value={pending.url} label="Binance sign-in QR code" /></div>
            </>
          )}
          <span className="faint">Before you confirm, check that the Binance App shows this pairing code:</span>
          <code style={{ fontSize: 16, letterSpacing: "0.3em", fontWeight: 600 }}>{pending.pairingCode ?? "······"}</code>
          {pending.url && (
            <div>
              <a className="btn" href={pending.url} target="_blank" rel="noreferrer">
                On your phone? Open the Binance App
              </a>
            </div>
          )}
          <span className="faint" style={{ fontSize: 12 }}>
            Waiting for your confirmation{pending.expiresAt ? ` · the code expires at ${new Date(pending.expiresAt).toLocaleTimeString()}` : ""}.
          </span>
        </div>
      ) : view.status === "creating" ? (
        <span className="faint">Signed in. Binance is setting up the wallet…</span>
      ) : (
        <span className="faint">
          Sign the agent in to your Binance Agentic Wallet. You need the Binance App with an MPC wallet. You confirm in the app, set its daily limit and tokens there, and can sign it out at any time. The agent never holds the keys.
        </span>
      )}
      {view.error && !pending && <span className="faint">{view.error}</span>}
      <div style={{ display: "flex", gap: 8 }}>
        {!view.connected && (
          <button className={pending ? "btn" : "btn btn-primary"} onClick={connect} disabled={busy}>
            {pending ? "New code" : "Sign in with Binance"}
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
