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

/** Apps signed in with Orvyn (disconnect them), and the person's own OAuth apps (developers). */
export function OAuthApps() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [created, setCreated] = useState<{ id: string; secret: string | null } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/oauth/connections")
      .then((r) => (r.ok ? r.json() : { connections: [] }))
      .then((b) => setConnections(b.connections ?? []))
      .catch(() => undefined);
    fetch("/api/oauth/clients")
      .then((r) => (r.ok ? r.json() : { clients: [] }))
      .then((b) => setClients(b.clients ?? []))
      .catch(() => undefined);
  }, []);
  useEffect(load, [load]);

  async function disconnect(id: number) {
    await fetch(`/api/oauth/connections?id=${id}`, { method: "DELETE" });
    load();
  }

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
    <>
      <div className="card">
        <h2>Connected apps</h2>
        {connections.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No apps yet. Apps that offer &ldquo;Sign in with Orvyn&rdquo; show up here, signed in as you or as one of your agents.
          </p>
        ) : (
          <div className="stack" style={{ gap: 8 }}>
            {connections.map((c) => (
              <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <b>{c.client.name}</b> <span className="faint">{label(c.subject)}</span>
                  <div className="faint">{c.scope.join(", ")}</div>
                </div>
                <button className="btn btn-sm" onClick={() => disconnect(c.id)}>
                  Disconnect
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h2>Your Orvyn OAuth apps</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Building a service? Register an app to add &ldquo;Sign in with Orvyn&rdquo; so people and their agents can onboard with a verified identity. Discovery:{" "}
          <span className="mono">/.well-known/openid-configuration</span>.
        </p>
        {clients.map((c) => (
          <div key={c.id} className="faint" style={{ marginBottom: 6 }}>
            <b style={{ color: "var(--fg)" }}>{c.name}</b> · <span className="mono">{c.id}</span> · {c.type}
          </div>
        ))}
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
        <form
          action={(f) => void register(f)}
          className="stack"
          style={{ gap: 8, marginTop: 8 }}
        >
          <input name="name" placeholder="App name" required maxLength={60} />
          <input name="homepage" type="url" placeholder="Homepage (optional)" />
          <textarea name="redirects" placeholder="Redirect URIs, one per line (https://…, http://localhost…, or yourapp://…)" required rows={2} />
          <select name="type" defaultValue="confidential">
            <option value="confidential">Web app with a server (gets a secret)</option>
            <option value="public">Mobile, desktop or single-page app (PKCE, no secret)</option>
          </select>
          <button className="btn btn-primary" type="submit">
            Register app
          </button>
        </form>
        {message && <p className="error">{message}</p>}
      </div>
    </>
  );
}
