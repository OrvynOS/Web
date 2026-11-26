"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";

interface Tool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}
interface Manifest {
  name: string;
  summary: string;
  description: string;
  author: string;
  homepage: string | null;
  category: string;
  mcpUrl: string;
  auth: string;
  knowledge: string | null;
  tools: Tool[];
}
interface Listing {
  slug: string;
  submittedBy: string;
  live: (Manifest & { version: number }) | null;
  submission: Manifest | null;
  suspended: boolean;
  reviewNote: string | null;
  reviewedBy: string | null;
}

function ManifestView({ m }: { m: Manifest }) {
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div>
        <b>{m.name}</b> by {m.author} · {m.category} · auth: {m.auth}
      </div>
      <div className="muted">{m.summary}</div>
      <div className="faint" style={{ whiteSpace: "pre-wrap" }}>{m.description}</div>
      <div className="faint mono" style={{ wordBreak: "break-all" }}>{m.mcpUrl}</div>
      {m.knowledge && (
        <details>
          <summary className="faint" style={{ cursor: "pointer" }}>Knowledge text ({m.knowledge.length} chars)</summary>
          <pre className="l-code l-wrap">{m.knowledge}</pre>
        </details>
      )}
      <div className="stack" style={{ gap: 6 }}>
        {m.tools.map((t) => (
          <details key={t.name}>
            <summary style={{ cursor: "pointer" }}>
              <code>{t.name}</code> <span className="faint">{t.description}</span>
            </summary>
            <pre className="l-code l-wrap">{JSON.stringify(t.inputSchema, null, 2)}</pre>
          </details>
        ))}
      </div>
    </div>
  );
}

/** Orvyn reviewers: approve or reject third-party plugin submissions, suspend live ones. */
export function Review() {
  const { accountId, signIn } = useWallet();
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await fetch("/api/bliss/submissions?all=1");
    const body = await res.json();
    if (!res.ok) return setError(body.error);
    setListings(body.plugins);
  }, []);
  useEffect(() => {
    if (accountId) load().catch(() => undefined);
  }, [accountId, load]);

  async function act(slug: string, action: "approve" | "reject" | "suspend" | "unsuspend") {
    const res = await fetch(`/api/bliss/submissions/${slug}/review`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, note: notes[slug] || undefined }) });
    if (!res.ok) setError((await res.json()).error);
    await load();
  }

  if (!accountId) {
    return (
      <div className="card">
        <h1 style={{ fontSize: 22, marginTop: 0 }}>Plugin review</h1>
        <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)}>
          Connect a reviewer wallet
        </button>
      </div>
    );
  }
  if (error && !listings) return <div className="card error">{error}</div>;

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 900 }}>
      <h1 style={{ margin: 0 }}>Plugin review</h1>
      <p className="muted" style={{ margin: 0 }}>
        Check that each tool does what it says, carries no instructions aimed at the model, asks only for what it needs, and that the
        server is the developer&apos;s. Approving pins exactly these tools.
      </p>
      {error && <p className="error">{error}</p>}
      {listings?.length === 0 && <p className="faint">No submissions.</p>}
      {listings?.map((l) => (
        <div key={l.slug} className="card stack" style={{ gap: 12 }}>
          <div>
            <b>ext:{l.slug}</b> <span className="faint">from {l.submittedBy}</span>{" "}
            {l.suspended && <span className="badge failed">suspended</span>} {l.live && <span className="badge live">v{l.live.version} live</span>}{" "}
            {l.submission && <span className="badge awaiting_funds">awaiting review</span>}
          </div>
          {l.submission && (
            <>
              <ManifestView m={l.submission} />
              <input placeholder="Note to the developer (optional)" value={notes[l.slug] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [l.slug]: e.target.value }))} />
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn btn-primary" onClick={() => act(l.slug, "approve")}>
                  Approve {l.live ? `as v${l.live.version + 1}` : ""}
                </button>
                <button className="btn" onClick={() => act(l.slug, "reject")}>
                  Reject
                </button>
              </div>
            </>
          )}
          {l.live && (
            <details>
              <summary className="faint" style={{ cursor: "pointer" }}>Live version</summary>
              <div style={{ marginTop: 8 }}>
                <ManifestView m={l.live} />
              </div>
            </details>
          )}
          {l.live && (
            <div>
              <button className="btn" onClick={() => act(l.slug, l.suspended ? "unsuspend" : "suspend")}>
                {l.suspended ? "Unsuspend" : "Suspend for every agent"}
              </button>
            </div>
          )}
          {l.reviewNote && <div className="faint">Last note: {l.reviewNote} ({l.reviewedBy})</div>}
        </div>
      ))}
    </div>
  );
}
