"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useWallet } from "@/lib/wallet";

interface Listing {
  slug: string;
  live: { name: string; version: number; tools: { name: string }[] } | null;
  submission: { name: string; tools: { name: string }[] } | null;
  suspended: boolean;
  reviewNote: string | null;
}

function status(p: Listing) {
  if (p.suspended) return { label: "suspended", cls: "failed" };
  if (p.submission) return { label: p.live ? `v${p.live.version} live · update in review` : "in review", cls: "awaiting_funds" };
  if (p.live) return { label: `v${p.live.version} live`, cls: "live" };
  return { label: "rejected", cls: "failed" };
}

/** Submission form and the signed-in developer's listings. */
export function Submit() {
  const { accountId, signIn, busy } = useWallet();
  const [mine, setMine] = useState<Listing[]>([]);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [sending, setSending] = useState(false);
  const [auth, setAuth] = useState<"none" | "api_key">("none");

  const load = useCallback(async () => {
    const res = await fetch("/api/bliss/submissions");
    if (res.ok) setMine((await res.json()).plugins);
  }, []);
  useEffect(() => {
    if (accountId) load().catch(() => undefined);
  }, [accountId, load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "").trim();
    setSending(true);
    setMessage({ text: "Connecting to your MCP server…" });
    const res = await fetch("/api/bliss/submissions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug: text("slug"),
        name: text("name"),
        summary: text("summary"),
        description: text("description"),
        author: text("author"),
        homepage: text("homepage") || null,
        category: text("category"),
        mcpUrl: text("mcpUrl"),
        auth,
        knowledge: text("knowledge") || null,
        ...(auth === "api_key" && text("testApiKey") ? { testApiKey: text("testApiKey") } : {}),
      }),
    });
    const body = await res.json().catch(() => ({}));
    setSending(false);
    setMessage(res.ok ? { text: `Submitted ${body.slug} with ${body.tools.length} tool(s): ${body.tools.join(", ")}. It's in the review queue.` } : { text: body.error ?? "Submission failed.", error: true });
    if (res.ok) load();
  }

  if (!accountId) {
    return (
      <section className="card stack" style={{ gap: 10 }}>
        <h2 style={{ margin: 0 }}>Submit a plugin</h2>
        <p className="muted" style={{ margin: 0 }}>Connect a wallet: the listing belongs to it, and only it can update the plugin.</p>
        <div>
          <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            Connect wallet
          </button>
        </div>
      </section>
    );
  }

  return (
    <>
      {mine.length > 0 && (
        <section className="card stack" style={{ gap: 10 }}>
          <h2 style={{ margin: 0 }}>Your plugins</h2>
          {mine.map((p) => {
            const s = status(p);
            const tools = (p.submission ?? p.live)?.tools.map((t) => t.name).join(", ");
            return (
              <div key={p.slug} className="stack" style={{ gap: 2 }}>
                <div>
                  <b>{(p.submission ?? p.live)?.name ?? p.slug}</b> <span className="faint">ext:{p.slug}</span> <span className={`badge ${s.cls}`}>{s.label}</span>
                </div>
                <div className="faint">Tools: {tools}</div>
                {p.reviewNote && <div className="faint">Reviewer: {p.reviewNote}</div>}
              </div>
            );
          })}
        </section>
      )}
      <form className="card stack" style={{ gap: 12 }} onSubmit={submit}>
        <h2 style={{ margin: 0 }}>Submit a plugin</h2>
        <p className="faint" style={{ margin: 0 }}>
          Signed in as {accountId}. To update one of your plugins, submit it again with the same slug.
        </p>
        <div className="row">
          <div className="field">
            <label htmlFor="slug">Slug</label>
            <input id="slug" name="slug" required pattern="[a-z][a-z0-9\-]{2,23}" placeholder="acme-signals" />
          </div>
          <div className="field">
            <label htmlFor="name">Name</label>
            <input id="name" name="name" required minLength={2} maxLength={40} placeholder="Acme Signals" />
          </div>
          <div className="field">
            <label htmlFor="author">Author</label>
            <input id="author" name="author" required minLength={2} maxLength={60} placeholder="Acme Labs" />
          </div>
        </div>
        <div className="field">
          <label htmlFor="summary">One-line summary</label>
          <input id="summary" name="summary" required minLength={10} maxLength={140} />
        </div>
        <div className="field">
          <label htmlFor="description">Description</label>
          <textarea id="description" name="description" required minLength={20} maxLength={1000} />
        </div>
        <div className="row">
          <div className="field">
            <label htmlFor="mcpUrl">MCP server URL (https)</label>
            <input id="mcpUrl" name="mcpUrl" type="url" required placeholder="https://mcp.acme.dev/mcp" />
          </div>
          <div className="field">
            <label htmlFor="homepage">Homepage (optional)</label>
            <input id="homepage" name="homepage" type="url" placeholder="https://acme.dev" />
          </div>
        </div>
        <div className="row">
          <div className="field">
            <label htmlFor="category">Category</label>
            <select id="category" name="category" defaultValue="data">
              <option value="data">Market data</option>
              <option value="knowledge">Knowledge</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="auth">Creators need an API key?</label>
            <select id="auth" value={auth} onChange={(e) => setAuth(e.target.value as "none" | "api_key")}>
              <option value="none">No</option>
              <option value="api_key">Yes: sent as a Bearer token</option>
            </select>
          </div>
          {auth === "api_key" && (
            <div className="field">
              <label htmlFor="testApiKey">A key Orvyn can list tools with (not stored)</label>
              <input id="testApiKey" name="testApiKey" type="password" autoComplete="off" />
            </div>
          )}
        </div>
        <div className="field">
          <label htmlFor="knowledge">Knowledge for the agent (optional)</label>
          <textarea id="knowledge" name="knowledge" maxLength={4000} placeholder="Reference text added to the agent's knowledge, e.g. how to read your signals." />
        </div>
        <div>
          <button className="btn btn-primary" disabled={sending}>
            {sending ? "Submitting…" : "Submit for review"}
          </button>
        </div>
        {message && <p className={message.error ? "error" : "faint"} style={{ margin: 0 }} role="status">{message.text}</p>}
      </form>
    </>
  );
}
