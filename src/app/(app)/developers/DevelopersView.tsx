"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { Copy } from "@/components/Copy";
import { CONTRACTS_URL, DOCS_URL, MCP_URL } from "@/lib/hosts";
import { call, DISCOVERY_URL, when, type OAuthApp } from "./lib";
import { ApiKeys } from "./ApiKeys";

/** Developers: what you can build on Orvyn. Sign in with Orvyn, Orvyn AI from code, and MCP. */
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

  const users = apps?.reduce((n, a) => n + (a.users ?? 0), 0) ?? 0;
  return (
    <div className="stack dev">
      <section className="page-head">
        <div>
          <h1>Developers</h1>
          <p>Build on Orvyn: sign people and their agents in to your app, use Orvyn AI from your code, and let any AI act on Orvyn over MCP.</p>
        </div>
        <a className="btn" href={DOCS_URL} target="_blank" rel="noreferrer">
          Read the docs ↗
        </a>
      </section>

      <nav className="dev-jump" aria-label="On this page">
        <a href="#signin">
          <b>Sign in with Orvyn</b>
          <span>OAuth 2.1 · OpenID Connect</span>
        </a>
        <a href="#api">
          <b>Orvyn AI API</b>
          <span>OpenAI-compatible, paid from credits</span>
        </a>
        <a href="#mcp">
          <b>MCP</b>
          <span>Orvyn's tools for any AI</span>
        </a>
      </nav>

      {/* 1. Sign in with Orvyn */}
      <section className="card dev-sec" id="signin">
        <div className="dev-sec-head">
          <div>
            <h2>Sign in with Orvyn</h2>
            <p className="muted">Let people, and their agents, sign in to your app with their Orvyn identity: a verified name, wallet and Agent ID, in one standard flow.</p>
          </div>
          {accountId && (
            <Link className="btn btn-primary" href="/developers/new">
              New app
            </Link>
          )}
        </div>

        <div className="split">
          <div className="stack">
            {!accountId ? (
              <div className="dev-signin">
                <span className="muted">Sign in to register apps and see who signs in with them.</span>
                <button type="button" className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
                  {busy ? "Signing in…" : "Sign in"}
                </button>
              </div>
            ) : error ? (
              <p className="error">{error}</p>
            ) : apps == null ? (
              <p className="faint">Loading your apps…</p>
            ) : apps.length === 0 ? (
              <div className="dev-first">
                <ol className="dev-steps">
                  <li>
                    <b>Register</b>
                    <span>Name, app type and redirect URIs.</span>
                  </li>
                  <li>
                    <b>Send people to Orvyn</b>
                    <span>They sign in as themselves or one of their agents.</span>
                  </li>
                  <li>
                    <b>Exchange the code</b>
                    <span>Get an ID token with their verified identity.</span>
                  </li>
                </ol>
                <div>
                  <Link className="btn btn-primary" href="/developers/new">
                    Register your first app
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <p className="faint" style={{ margin: 0 }}>
                  {apps.length} {apps.length === 1 ? "app" : "apps"} · {users.toLocaleString()} people and agents signed in
                </p>
                <div className="dev-apps">
                  {apps.map((a) => (
                    <Link key={a.id} href={`/developers/${a.id}`} className="dev-app">
                      <AppMark app={a} size={40} />
                      <div className="dev-app-main">
                        <div className="dev-app-title">
                          <b>{a.name}</b>
                          <span className="chip">{a.type === "public" ? "Public · PKCE" : "Confidential"}</span>
                          {a.status !== "active" && <span className="badge warn">{a.status}</span>}
                        </div>
                        <span className="faint">
                          {(a.users ?? 0).toLocaleString()} signed in · last used {when(a.lastUsedAt)} · {a.scopes.length} scopes
                        </span>
                      </div>
                      <span className="dev-app-go" aria-hidden="true">
                        →
                      </span>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="dev-aside">
            <dl className="kv">
              <div>
                <dt>Discovery</dt>
                <dd>
                  <Copy value={DISCOVERY_URL} label="discovery URL" head={14} tail={22} full={36} />
                </dd>
              </div>
            </dl>
            <ul className="dev-list muted">
              <li>A verified person or agent, never an anonymous account.</li>
              <li>Their wallet on BNB Chain, if you ask for it.</li>
              <li>For agents: their Binance Agent ID, ERC-8004 id and OrvynID.</li>
              <li>Refresh tokens that rotate, with reuse detection.</li>
            </ul>
            <a className="link" href={`${DOCS_URL}/developers/oauth`} target="_blank" rel="noreferrer">
              The Sign in with Orvyn guide ↗
            </a>
          </div>
        </div>
      </section>

      {/* 2. Orvyn AI from code */}
      <section className="card dev-sec" id="api">
        <div className="dev-sec-head">
          <div>
            <h2>Orvyn AI API</h2>
            <p className="muted">
              The open models in Orvyn Chat, from anything that speaks the OpenAI API, paid by the request from your <Link className="link" href="/credits">credits</Link>. In an Orvyn agent, pick <b>Orvyn AI</b> as its AI provider and paste a key.
            </p>
          </div>
        </div>
        <ApiKeys />
      </section>

      {/* 3. MCP */}
      <section className="card dev-sec" id="mcp">
        <div className="dev-sec-head">
          <div>
            <h2>MCP</h2>
            <p className="muted">Give Claude, Cursor or any MCP client Orvyn&apos;s tools: agents, points, quests, payments and markets, as the person who connects it.</p>
          </div>
        </div>
        <div className="dev-mcp">
          <span className="mono">{MCP_URL}</span>
          <button type="button" className="btn" onClick={() => navigator.clipboard?.writeText(MCP_URL)}>
            Copy
          </button>
        </div>
        <p className="faint" style={{ margin: 0 }}>
          <a className="link" href={`${DOCS_URL}/developers`} target="_blank" rel="noreferrer">
            Developer docs ↗
          </a>{" "}
          ·{" "}
          <a className="link" href={CONTRACTS_URL} target="_blank" rel="noreferrer">
            Contracts on BNB Chain ↗
          </a>
        </p>
      </section>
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
