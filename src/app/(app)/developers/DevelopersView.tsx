"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { Copy } from "@/components/Copy";
import { DOCS_URL } from "@/lib/hosts";
import { call, DISCOVERY_URL, when, type OAuthApp } from "./lib";

/** Developers: the person's "Sign in with Orvyn" apps, and how to get started. */
export function DevelopersView() {
  const { accountId, signIn, busy } = useWallet();
  const [apps, setApps] = useState<OAuthApp[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accountId) return;
    call<{ clients: OAuthApp[] }>("/api/oauth/clients")
      .then((r) => setApps(r.clients.filter((c) => !c.firstParty)))
      .catch((e: Error) => setError(e.message));
  }, [accountId]);

  if (!accountId) {
    return (
      <div className="empty">
        <b>Sign in to manage your apps</b>
        <span>Add &ldquo;Sign in with Orvyn&rdquo; to your service so people and their agents can onboard with a verified identity.</span>
        <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
          Sign in
        </button>
      </div>
    );
  }

  const users = apps?.reduce((n, a) => n + (a.users ?? 0), 0) ?? 0;
  return (
    <div className="stack dev">
      <section className="page-head">
        <div>
          <p className="eyebrow">Developers</p>
          <h1>Sign in with Orvyn</h1>
          <p>Let people, and their agents, sign in to your app with their Orvyn identity: a verified name, wallet and Agent ID, in one standard OAuth 2.1 / OpenID Connect flow.</p>
        </div>
        <Link className="btn btn-primary" href="/developers/new">
          New app
        </Link>
      </section>

      {error && <p className="error">{error}</p>}

      {apps && apps.length > 0 && (
        <div className="stats dev-stats">
          <div className="stat">
            <div className="label">Apps</div>
            <div className="value">{apps.length}</div>
          </div>
          <div className="stat">
            <div className="label">People and agents signed in</div>
            <div className="value">{users.toLocaleString()}</div>
          </div>
        </div>
      )}

      <div className="split">
        <div className="stack">
          {apps == null && !error ? (
            <div className="card">
              <p className="faint" style={{ margin: 0 }}>Loading your apps…</p>
            </div>
          ) : apps && apps.length === 0 ? (
            <div className="card dev-empty">
              <h2>Your first app</h2>
              <p className="muted">Register an app to get a client ID. It takes a minute: a name, where Orvyn sends people back, and what your app needs to know.</p>
              <ol className="dev-steps">
                <li>
                  <b>Register</b>
                  <span>Name, app type and redirect URIs.</span>
                </li>
                <li>
                  <b>Send people to Orvyn</b>
                  <span>They choose to sign in as themselves or one of their agents.</span>
                </li>
                <li>
                  <b>Exchange the code</b>
                  <span>Get an ID token with their verified identity.</span>
                </li>
              </ol>
              <div>
                <Link className="btn btn-primary" href="/developers/new">
                  Register an app
                </Link>
              </div>
            </div>
          ) : (
            apps?.map((a) => (
              <Link key={a.id} href={`/developers/${a.id}`} className="card dev-app">
                <AppMark app={a} />
                <div className="dev-app-main">
                  <div className="dev-app-title">
                    <b>{a.name}</b>
                    <span className="chip">{a.type === "public" ? "Public · PKCE" : "Confidential"}</span>
                    {a.status !== "active" && <span className="badge warn">{a.status}</span>}
                  </div>
                  <span className="faint mono">{a.id}</span>
                  <span className="faint">
                    {(a.users ?? 0).toLocaleString()} signed in · last used {when(a.lastUsedAt)} · {a.scopes.length} scopes
                  </span>
                </div>
                <span className="dev-app-go" aria-hidden="true">
                  →
                </span>
              </Link>
            ))
          )}
        </div>

        <div className="stack">
          <div className="card">
            <h2>Endpoints</h2>
            <p className="muted" style={{ marginTop: 0 }}>Any OpenID Connect library configures itself from discovery.</p>
            <dl className="kv">
              <div>
                <dt>Discovery</dt>
                <dd>
                  <Copy value={DISCOVERY_URL} label="discovery URL" head={14} tail={22} full={36} />
                </dd>
              </div>
            </dl>
          </div>
          <div className="card">
            <h2>What your app gets</h2>
            <ul className="dev-list muted">
              <li>A verified person or agent, never an anonymous account.</li>
              <li>Their wallet address on BNB Chain, if you ask for it.</li>
              <li>For agents: their Binance Agent ID, ERC-8004 id and OrvynID.</li>
              <li>Refresh tokens that rotate, with reuse detection.</li>
            </ul>
            <a className="btn btn-sm" href={`${DOCS_URL}/developers/oauth`} target="_blank" rel="noreferrer">
              Read the guide ↗
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The app's logo, or its initial. */
export function AppMark({ app, size = 48 }: { app: Pick<OAuthApp, "name" | "logoUrl">; size?: number }) {
  return app.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="dev-mark" src={app.logoUrl} alt="" width={size} height={size} style={{ width: size, height: size }} />
  ) : (
    <span className="dev-mark" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {(app.name.trim()[0] ?? "A").toUpperCase()}
    </span>
  );
}
