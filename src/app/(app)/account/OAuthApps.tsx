"use client";

import { useCallback, useEffect, useState } from "react";

interface Client {
  id: string;
  name: string;
  type: "public" | "confidential";
  redirectUris: string[];
  scopes: string[];
}
interface Connection {
  id: number;
  subject: string;
  scope: string[];
  client: { name: string; homepage: string | null };
}

const label = (subject: string) => (subject.startsWith("agent:") ? `as your agent ${subject.slice(6)}` : "as you");

/** Apps signed in with Orvyn, as the person or one of their agents (disconnect them). */
export function ConnectedApps() {
  const [connections, setConnections] = useState<Connection[] | null>(null);
  const load = useCallback(() => {
    fetch("/api/oauth/connections")
      .then((r) => (r.ok ? r.json() : { connections: [] }))
      .then((b) => setConnections(b.connections ?? []))
      .catch(() => setConnections([]));
  }, []);
  useEffect(load, [load]);

  async function disconnect(id: number) {
    await fetch(`/api/oauth/connections?id=${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="card">
      <h2>Connected apps</h2>
      {!connections || connections.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          None yet. Apps you sign in to with Orvyn show up here, signed in as you or as one of your agents.
        </p>
      ) : (
        <div className="profile-list">
          {connections.map((c) => (
            <div key={c.id} className="profile-row">
              <div className="avatar">{c.client.name.slice(0, 1).toUpperCase()}</div>
              <div className="profile-row-main">
                <b>{c.client.name}</b>
                <span className="faint">
                  {label(c.subject)} · {c.scope.join(", ")}
                </span>
              </div>
              <button className="btn btn-sm" onClick={() => disconnect(c.id)}>
                Disconnect
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The person's own OAuth apps, for developers adding "Sign in with Orvyn". */
export function DeveloperApps() {
  const [clients, setClients] = useState<Client[]>([]);
  const [created, setCreated] = useState<{ id: string; secret: string | null } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/oauth/clients")
      .then((r) => (r.ok ? r.json() : { clients: [] }))
      .then((b) => setClients(b.clients ?? []))
      .catch(() => undefined);
  }, []);
  useEffect(load, [load]);

  async function register(form: FormData) {
    setMessage(null);
    const body = {
      name: String(form.get("name") ?? ""),
      type: form.get("type") === "confidential" ? "confidential" : "public",
      redirectUris: String(form.get("redirects") ?? "")
        .split(/\s+/)
        .filter(Boolean),
      scopes: ["openid", "profile", "email", "wallet", "agent", "offline_access"],
      homepage: String(form.get("homepage") ?? "") || null,
    };
    const res = await fetch("/api/oauth/clients", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMessage(data.error ?? "couldn't register the app");
    setCreated({ id: data.client.id, secret: data.secret });
    load();
  }

  return (
    <div className="card">
      <h2>Developer apps</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        Add &ldquo;Sign in with Orvyn&rdquo; to your service so people and their agents can onboard with a verified identity. Discovery: <span className="mono">/.well-known/openid-configuration</span>.
      </p>
      {clients.length > 0 && (
        <div className="profile-list" style={{ marginBottom: 12 }}>
          {clients.map((c) => (
            <div key={c.id} className="profile-row">
              <div className="avatar">{c.name.slice(0, 1).toUpperCase()}</div>
              <div className="profile-row-main">
                <b>{c.name}</b>
                <span className="faint mono">{c.id}</span>
              </div>
              <span className="chip">{c.type === "public" ? "PKCE" : "Secret"}</span>
            </div>
          ))}
        </div>
      )}
      {created && (
        <p className="notice">
          App registered. Client ID <span className="mono">{created.id}</span>
          {created.secret ? (
            <>
              , secret <span className="mono">{created.secret}</span>. Copy the secret now: it isn&apos;t shown again.
            </>
          ) : (
            ". It's a public app: use PKCE, no secret."
          )}
        </p>
      )}
      <details className="profile-details">
        <summary>Register an app</summary>
        <form action={(f) => void register(f)} className="stack" style={{ gap: 8, marginTop: 10 }}>
          <input name="name" placeholder="App name" required maxLength={60} />
          <input name="homepage" type="url" placeholder="Homepage (optional)" />
          <textarea name="redirects" placeholder="Redirect URIs, one per line (https://…, http://localhost…, or yourapp://…)" required rows={2} />
          <select name="type" defaultValue="confidential">
            <option value="confidential">Web app with a server (gets a secret)</option>
            <option value="public">Mobile, desktop or single-page app (PKCE, no secret)</option>
          </select>
          <div>
            <button className="btn btn-primary" type="submit">
              Register app
            </button>
          </div>
        </form>
      </details>
      {message && <p className="error">{message}</p>}
    </div>
  );
}
