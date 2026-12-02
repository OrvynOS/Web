"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { TitleIcon } from "@/components/Ico";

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
      <h2 className="h-ic"><TitleIcon n="grid" />Connected apps</h2>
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

/** The person's own "Sign in with Orvyn" apps: a summary, managed on the Developers page. */
export function DeveloperApps() {
  const [clients, setClients] = useState<(Client & { users?: number; firstParty?: boolean })[] | null>(null);
  useEffect(() => {
    fetch("/api/oauth/clients")
      .then((r) => (r.ok ? r.json() : { clients: [] }))
      .then((b) => setClients((b.clients ?? []).filter((c: { firstParty?: boolean }) => !c.firstParty)))
      .catch(() => setClients([]));
  }, []);
  const users = clients?.reduce((n, c) => n + (c.users ?? 0), 0) ?? 0;
  return (
    <div className="card">
      <div className="card-head">
        <h2 className="h-ic"><TitleIcon n="code" />Developer apps</h2>
        <Link className="btn btn-sm" href={clients && clients.length ? "/developers" : "/developers/new"}>
          {clients && clients.length ? "Manage" : "Register an app"}
        </Link>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        {clients && clients.length
          ? `${clients.length} app${clients.length === 1 ? "" : "s"} with Sign in with Orvyn · ${users.toLocaleString()} people and agents signed in.`
          : "Add “Sign in with Orvyn” to your service so people and their agents can onboard with a verified identity."}
      </p>
    </div>
  );
}
