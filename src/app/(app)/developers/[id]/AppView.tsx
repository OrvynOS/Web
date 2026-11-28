"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { Copy } from "@/components/Copy";
import { AppMark } from "../DevelopersView";
import { ConsentPreview } from "../new/NewAppView";
import { AUTHORIZE_URL, call, DISCOVERY_URL, redirectProblem, SECRET_KEY, TOKEN_URL, USERINFO_URL, when, When, type OAuthApp } from "../lib";
import { RedirectList, ScopePicker } from "../parts";

type Tab = "overview" | "settings" | "quickstart";

/** One "Sign in with Orvyn" app: credentials, settings, branding, usage, quickstart, delete. */
export function AppView({ id }: { id: string }) {
  const { accountId } = useWallet();
  const router = useRouter();
  const created = useSearchParams()?.get("created") === "1";
  const [app, setApp] = useState<OAuthApp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");

  const load = useCallback(() => {
    call<{ clients: OAuthApp[] }>("/api/oauth/clients")
      .then((r) => {
        const a = r.clients.find((c) => c.id === id);
        if (a) setApp(a);
        else setError("No app of yours has this client ID.");
      })
      .catch((e: Error) => setError(e.message));
  }, [id]);
  useEffect(() => {
    if (accountId) load();
  }, [accountId, load]);
  // A new app's secret: shown once, then forgotten.
  useEffect(() => {
    try {
      const s = sessionStorage.getItem(SECRET_KEY(id));
      if (s) {
        setSecret(s);
        sessionStorage.removeItem(SECRET_KEY(id));
      }
    } catch {}
  }, [id]);

  if (error) {
    return (
      <div className="empty">
        <b>App not found</b>
        <span>{error}</span>
        <Link className="btn" href="/developers">
          Back to your apps
        </Link>
      </div>
    );
  }
  if (!app) return <div className="card"><p className="faint" style={{ margin: 0 }}>Loading…</p></div>;

  return (
    <div className="stack dev">
      <section className="page-head">
        <div className="dev-head">
          <AppMark app={app} size={56} />
          <div>
            <p className="eyebrow">
              <Link href="/developers">Developers</Link> / App
            </p>
            <h1>{app.name}</h1>
            <p className="dev-head-meta">
              <span className="chip">{app.type === "public" ? "Public · PKCE" : "Confidential"}</span>
              <span className="faint">
                {(app.users ?? 0).toLocaleString()} signed in · last used {when(app.lastUsedAt)} · created {when(app.createdAt)}
              </span>
            </p>
          </div>
        </div>
      </section>

      {created && <p className="notice">Your app is registered. {secret ? "Copy the client secret below now: Orvyn shows it only once." : "It's a public app: it signs people in with PKCE, no secret."}</p>}

      <div className="tabs" role="tablist">
        {(["overview", "settings", "quickstart"] as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`btn btn-sm${tab === t ? " btn-primary" : ""}`} onClick={() => setTab(t)}>
            {t === "overview" ? "Credentials" : t === "settings" ? "Settings" : "Quickstart"}
          </button>
        ))}
      </div>

      {tab === "overview" && <Credentials app={app} secret={secret} onSecret={setSecret} />}
      {tab === "settings" && <Settings app={app} onSaved={setApp} onDeleted={() => router.push("/developers")} />}
      {tab === "quickstart" && <Quickstart app={app} />}
    </div>
  );
}

function Credentials({ app, secret, onSecret }: { app: OAuthApp; secret: string | null; onSecret: (s: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  async function rotate() {
    if (!confirm("Make a new client secret? The current one stops working immediately: update your server first or right after.")) return;
    setBusy(true);
    try {
      const r = await call<{ secret: string }>(`/api/oauth/clients/${app.id}/secret`, { method: "POST" });
      onSecret(r.secret);
      setNote("New secret made. Copy it now: Orvyn shows it only once.");
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="split">
      <div className="stack">
        <div className="card">
          <h2>Credentials</h2>
          <dl className="kv">
            <div>
              <dt>Client ID</dt>
              <dd>
                <Copy value={app.id} label="client ID" full={60} />
              </dd>
            </div>
            {app.type === "confidential" && (
              <div>
                <dt>Client secret</dt>
                <dd>{secret ? <Copy value={secret} label="client secret" head={10} tail={6} /> : <span className="faint">Hidden · shown once when made</span>}</dd>
              </div>
            )}
            <div>
              <dt>Redirect URIs</dt>
              <dd className="dev-uri-list">
                {app.redirectUris.map((u) => (
                  <span key={u} className="mono">
                    {u}
                  </span>
                ))}
              </dd>
            </div>
            <div>
              <dt>Scopes</dt>
              <dd>
                <span className="mono">{app.scopes.join(" ")}</span>
              </dd>
            </div>
          </dl>
          {app.type === "confidential" && (
            <div className="dev-actions" style={{ justifyContent: "flex-start", marginTop: 12 }}>
              <button className="btn btn-sm" onClick={rotate} disabled={busy}>
                {busy ? "Making…" : "Make a new secret"}
              </button>
              {note && <span className="faint">{note}</span>}
            </div>
          )}
        </div>
        <div className="card">
          <h2>Endpoints</h2>
          <dl className="kv">
            {[
              ["Discovery", DISCOVERY_URL],
              ["Authorize", AUTHORIZE_URL],
              ["Token", TOKEN_URL],
              ["Userinfo", USERINFO_URL],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>
                  <Copy value={v} label={`${k} URL`} head={14} tail={18} full={36} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="stack">
        <div className="card">
          <h2>Usage</h2>
          <div className="stats stats-3">
            <div className="stat">
              <div className="label">Signed in</div>
              <div className="value">{(app.users ?? 0).toLocaleString()}</div>
            </div>
            <div className="stat">
              <div className="label">Last used</div>
              <div className="value" style={{ fontSize: 14 }}>{When(app.lastUsedAt)}</div>
            </div>
            <div className="stat">
              <div className="label">Status</div>
              <div className="value" style={{ fontSize: 14 }}>{app.status === "active" ? "Active" : app.status}</div>
            </div>
          </div>
        </div>
        <div className="card dev-preview-card">
          <p className="eyebrow" style={{ marginTop: 0 }}>What people see</p>
          <ConsentPreview name={app.name} logoUrl={app.logoUrl} homepage={app.homepage} scopes={app.scopes} />
        </div>
      </div>
    </div>
  );
}

function Settings({ app, onSaved, onDeleted }: { app: OAuthApp; onSaved: (a: OAuthApp) => void; onDeleted: () => void }) {
  const [name, setName] = useState(app.name);
  const [homepage, setHomepage] = useState(app.homepage ?? "");
  const [logoUrl, setLogoUrl] = useState(app.logoUrl ?? "");
  const [redirects, setRedirects] = useState<string[]>(app.redirectUris);
  const [scopes, setScopes] = useState<string[]>(app.scopes);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirmName, setConfirmName] = useState("");

  const uris = redirects.map((r) => r.trim()).filter(Boolean);
  const bad = uris.some((u) => redirectProblem(u)) || !uris.length || !name.trim();
  const changed = useMemo(
    () => name !== app.name || homepage !== (app.homepage ?? "") || logoUrl !== (app.logoUrl ?? "") || JSON.stringify(uris) !== JSON.stringify(app.redirectUris) || JSON.stringify([...scopes].sort()) !== JSON.stringify([...app.scopes].sort()),
    [name, homepage, logoUrl, uris, scopes, app],
  );

  async function save() {
    setBusy(true);
    setNote(null);
    try {
      const r = await call<{ client: OAuthApp }>(`/api/oauth/clients/${app.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: name.trim(), redirectUris: uris, scopes: Array.from(new Set(["openid", ...scopes])), homepage: homepage.trim() || null, logoUrl: logoUrl.trim() || null }),
      });
      onSaved({ ...app, ...r.client });
      setNote({ text: "Saved. New sign-ins use these settings; people already signed in keep what they agreed to.", ok: true });
    } catch (e) {
      setNote({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await call(`/api/oauth/clients/${app.id}`, { method: "DELETE" });
      onDeleted();
    } catch (e) {
      setNote({ text: (e as Error).message, ok: false });
      setBusy(false);
    }
  }

  return (
    <div className="split">
      <div className="stack">
        <div className="card dev-form">
          <h2>Branding</h2>
          <label>
            <span>App name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          </label>
          <div className="dev-two">
            <label>
              <span>Homepage</span>
              <input value={homepage} onChange={(e) => setHomepage(e.target.value)} type="url" placeholder="https://" />
            </label>
            <label>
              <span>Logo URL</span>
              <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} type="url" placeholder="https://…/logo.png" />
            </label>
          </div>
        </div>
        <div className="card dev-form">
          <h2>Redirect URIs</h2>
          <RedirectList value={redirects} onChange={setRedirects} />
        </div>
        <div className="card dev-form">
          <h2>Scopes</h2>
          <ScopePicker value={scopes} onChange={setScopes} />
        </div>
        <div className="dev-actions">
          {note && <span className={note.ok ? "faint" : "error"}>{note.text}</span>}
          <button className="btn btn-primary" disabled={!changed || bad || busy} onClick={save}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
        <div className="card dev-danger">
          <h2>Delete this app</h2>
          <p className="muted">Its client ID stops working and everyone signed in to it ({(app.users ?? 0).toLocaleString()}) is signed out. This can&apos;t be undone.</p>
          <label>
            <span>Type the app&apos;s name to confirm</span>
            <input value={confirmName} onChange={(e) => setConfirmName(e.target.value)} placeholder={app.name} />
          </label>
          <div>
            <button className="btn dev-delete" disabled={confirmName.trim() !== app.name || busy} onClick={remove}>
              Delete app
            </button>
          </div>
        </div>
      </div>
      <div className="stack">
        <div className="card dev-preview-card">
          <p className="eyebrow" style={{ marginTop: 0 }}>Preview</p>
          <ConsentPreview name={name || app.name} logoUrl={logoUrl || null} homepage={homepage || null} scopes={scopes} />
        </div>
      </div>
    </div>
  );
}

function Quickstart({ app }: { app: OAuthApp }) {
  const redirect = app.redirectUris[0] ?? "https://yourapp.example/callback";
  const scope = Array.from(new Set(["openid", ...app.scopes])).join(" ");
  const authorize = `${AUTHORIZE_URL}?response_type=code&client_id=${app.id}&redirect_uri=${encodeURIComponent(redirect)}&scope=${encodeURIComponent(scope)}&state=STATE&code_challenge=CHALLENGE&code_challenge_method=S256`;
  const js = `// 1. Send people to Orvyn (PKCE: keep the verifier for step 2).
const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
const challenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
const state = crypto.randomUUID();
sessionStorage.setItem("orvyn", JSON.stringify({ verifier, state }));
location.href = "${AUTHORIZE_URL}?" + new URLSearchParams({
  response_type: "code",
  client_id: "${app.id}",
  redirect_uri: "${redirect}",
  scope: "${scope}",
  state,
  code_challenge: challenge,
  code_challenge_method: "S256",
});

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
}`;
  const token =
    app.type === "confidential"
      ? `# 2. On your server: exchange the code (back on ${redirect}?code=…&state=…)
curl -X POST ${TOKEN_URL} \\
  -u "${app.id}:$ORVYN_CLIENT_SECRET" \\
  -d grant_type=authorization_code \\
  -d code="$CODE" \\
  -d redirect_uri="${redirect}" \\
  -d code_verifier="$VERIFIER"`
      : `// 2. Back on ${redirect}?code=…&state=…: exchange the code (no secret).
const { verifier, state } = JSON.parse(sessionStorage.getItem("orvyn"));
const q = new URLSearchParams(location.search);
if (q.get("state") !== state) throw new Error("state mismatch");
const res = await fetch("${TOKEN_URL}", {
  method: "POST",
  body: new URLSearchParams({ grant_type: "authorization_code", client_id: "${app.id}", code: q.get("code"), redirect_uri: "${redirect}", code_verifier: verifier }),
});
const { id_token, access_token, refresh_token } = await res.json();`;
  const who = `# 3. Who signed in: the ID token's claims, or ask userinfo
curl ${USERINFO_URL} -H "Authorization: Bearer $ACCESS_TOKEN"
# → { "sub": "user:0x…" | "agent:<id>", "name": …, "preferred_username": …, "wallet_address": …, … }`;
  return (
    <div className="stack">
      <div className="card">
        <h2>Sign people in, in three steps</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Standard OAuth 2.1 with PKCE and OpenID Connect: any certified library works from the <a href={DISCOVERY_URL} target="_blank" rel="noreferrer">discovery document</a>. These snippets use your app&apos;s real values.
        </p>
        <Snippet title="1 · Send people to Orvyn" code={js} />
        <Snippet title="2 · Exchange the code for tokens" code={token} />
        <Snippet title="3 · Read who signed in" code={who} />
      </div>
      <div className="card">
        <h2>Test the sign-in screen</h2>
        <p className="muted" style={{ marginTop: 0 }}>Opens Orvyn&apos;s consent screen for your app. It returns to your first redirect URI; the code won&apos;t exchange without your real PKCE verifier.</p>
        <a className="btn btn-sm" href={authorize.replace("CHALLENGE", "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM").replace("STATE", "test")} target="_blank" rel="noreferrer">
          Open the sign-in screen ↗
        </a>
      </div>
    </div>
  );
}

function Snippet({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="dev-snippet">
      <div className="dev-snippet-head">
        <b>{title}</b>
        <button
          type="button"
          className="btn btn-sm"
          onClick={async () => {
            await navigator.clipboard.writeText(code).catch(() => undefined);
            setCopied(true);
            setTimeout(() => setCopied(false), 1400);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="mono">{code}</pre>
    </div>
  );
}
