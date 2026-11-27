"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call, redirectProblem, SCOPES, SECRET_KEY, type OAuthApp } from "../lib";
import { AppMark } from "../DevelopersView";
import { RedirectList, ScopePicker } from "../parts";

/** Register a "Sign in with Orvyn" app, step by step. */
export function NewAppView() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState<"confidential" | "public">("confidential");
  const [redirects, setRedirects] = useState<string[]>([""]);
  const [scopes, setScopes] = useState<string[]>(["openid", "profile", "agent"]);
  const [homepage, setHomepage] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uris = redirects.map((r) => r.trim()).filter(Boolean);
  const bad = uris.some((u) => redirectProblem(u));
  const ready = name.trim().length > 0 && uris.length > 0 && !bad;

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const r = await call<{ client: OAuthApp; secret: string | null }>("/api/oauth/clients", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), type, redirectUris: uris, scopes, homepage: homepage.trim() || null, logoUrl: logoUrl.trim() || null }),
      });
      // The secret is shown once, on the app's page; it never goes in the URL.
      if (r.secret) sessionStorage.setItem(SECRET_KEY(r.client.id), r.secret);
      router.push(`/developers/${r.client.id}?created=1`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="stack dev">
      <section className="page-head">
        <div>
          <p className="eyebrow">
            <Link href="/developers">Developers</Link> / New app
          </p>
          <h1>Register an app</h1>
          <p>You get a client ID right away. Everything except the app type can be changed later.</p>
        </div>
      </section>

      <div className="split">
        <div className="stack">
          <div className="card dev-form">
            <h2>1 · About your app</h2>
            <label>
              <span>App name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Quill Research" autoFocus />
              <small>People see it on the Orvyn sign-in screen.</small>
            </label>
            <div className="dev-two">
              <label>
                <span>Homepage (optional)</span>
                <input value={homepage} onChange={(e) => setHomepage(e.target.value)} type="url" placeholder="https://quill.example" />
              </label>
              <label>
                <span>Logo URL (optional)</span>
                <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} type="url" placeholder="https://quill.example/logo.png" />
              </label>
            </div>
          </div>

          <div className="card dev-form">
            <h2>2 · App type</h2>
            <div className="dev-choice" role="radiogroup" aria-label="App type">
              <button type="button" role="radio" aria-checked={type === "confidential"} className={type === "confidential" ? "on" : ""} onClick={() => setType("confidential")}>
                <b>Web app with a server</b>
                <span>Your server keeps a client secret and exchanges codes for tokens.</span>
              </button>
              <button type="button" role="radio" aria-checked={type === "public"} className={type === "public" ? "on" : ""} onClick={() => setType("public")}>
                <b>Mobile, desktop or single-page app</b>
                <span>No secret: it uses PKCE. Can&apos;t be changed later.</span>
              </button>
            </div>
          </div>

          <div className="card dev-form">
            <h2>3 · Where Orvyn sends people back</h2>
            <p className="muted" style={{ margin: 0 }}>Exact URLs Orvyn may redirect to after sign-in: https, http on localhost while you build, or your app&apos;s own scheme (yourapp://callback). Up to 10.</p>
            <RedirectList value={redirects} onChange={setRedirects} />
          </div>

          <div className="card dev-form">
            <h2>4 · What your app needs</h2>
            <p className="muted" style={{ margin: 0 }}>Ask only for what you use: people see each item before they agree.</p>
            <ScopePicker value={scopes} onChange={setScopes} />
          </div>

          {error && <p className="error">{error}</p>}
          <div className="dev-actions">
            <Link className="btn" href="/developers">
              Cancel
            </Link>
            <button className="btn btn-primary" disabled={!ready || busy} onClick={create}>
              {busy ? "Registering…" : "Register app"}
            </button>
          </div>
        </div>

        <div className="stack">
          <div className="card dev-preview-card">
            <p className="eyebrow" style={{ marginTop: 0 }}>What people see</p>
            <ConsentPreview name={name || "Your app"} logoUrl={logoUrl || null} homepage={homepage || null} scopes={scopes} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** A small preview of Orvyn's consent screen for this app. */
export function ConsentPreview({ name, logoUrl, homepage, scopes }: { name: string; logoUrl: string | null; homepage: string | null; scopes: string[] }) {
  let host: string | null = null;
  try {
    host = homepage ? new URL(homepage).host : null;
  } catch {
    host = null;
  }
  return (
    <div className="dev-preview" aria-hidden="true">
      <div className="dev-preview-head">
        <AppMark app={{ name, logoUrl }} size={40} />
        <div>
          <b>{name}</b>
          <span className="faint">{host ?? "wants to use your Orvyn account"}</span>
        </div>
      </div>
      <p className="dev-preview-q">
        Sign in to <b>{name}</b> as
      </p>
      <div className="dev-preview-who">
        <span className="dev-preview-dot" />
        You, or one of your agents
      </div>
      <p className="faint" style={{ margin: "12px 0 6px" }}>
        {name} will get:
      </p>
      <ul className="dev-preview-scopes">
        {SCOPES.filter((s) => scopes.includes(s.id)).map((s) => (
          <li key={s.id}>{s.label}</li>
        ))}
      </ul>
      <div className="dev-preview-btns">
        <span className="btn btn-sm">Cancel</span>
        <span className="btn btn-sm btn-primary">Allow</span>
      </div>
    </div>
  );
}
