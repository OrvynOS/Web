"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";

interface Post { id: number; tweetId: string; url: string; label: string; active: boolean; createdAt: string; done: number }

/** Orvyn's admins (the orvyn.ai holder): the X posts people repost or like for points. */
export function XPostsView() {
  const { accountId, signIn, busy } = useWallet();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [denied, setDenied] = useState(false);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  const call = useCallback(async (path: string, init?: RequestInit) => {
    setError(null);
    const r = await fetch(path, { ...init, headers: { "content-type": "application/json" } });
    if (r.status === 401 || r.status === 403) return setDenied(true);
    const d = (await r.json().catch(() => ({}))) as { posts?: Post[]; error?: string };
    if (!r.ok) return setError(d.error ?? `Request failed (${r.status})`);
    setPosts(d.posts ?? []);
    return true;
  }, []);
  useEffect(() => {
    if (accountId) void call("/api/admin/x-posts");
  }, [accountId, call]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (await call("/api/admin/x-posts", { method: "POST", body: JSON.stringify({ url, label }) })) {
      setUrl("");
      setLabel("");
    }
  }

  if (!accountId)
    return (
      <div className="container">
        <div className="chat-gate card">
          <h1>X quests</h1>
          <p className="muted">For Orvyn&apos;s admins. Sign in with orvyn.ai.</p>
          <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>Sign in</button>
        </div>
      </div>
    );
  if (denied) return <div className="container"><p className="muted">Only Orvyn&apos;s admins can manage X quests.</p></div>;

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>X quests</h1>
          <p>Posts people repost or like on X for 25 points each. Turned-off posts leave the Points page; points already earned stay.</p>
        </div>
      </div>
      <section className="card">
        <form className="aid-row" onSubmit={add}>
          <input aria-label="Post link" placeholder="https://x.com/OrvynOS/status/…" value={url} onChange={(e) => setUrl(e.target.value.trim())} />
          <input aria-label="Label" placeholder="Label (optional): Repost or like our post on X" maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} />
          <button type="submit" className="btn btn-primary" disabled={!url}>Add</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        {!posts ? (
          <p className="faint">Loading…</p>
        ) : posts.length === 0 ? (
          <p className="faint">No posts yet.</p>
        ) : (
          <ul className="x-steps">
            {posts.map((p) => (
              <li key={p.id} style={p.active ? undefined : { opacity: 0.55 }}>
                <span>
                  {p.label} <a className="faint" href={p.url} target="_blank" rel="noreferrer">{p.tweetId}</a>
                  <span className="faint"> · {p.done} done{p.active ? "" : " · off"}</span>
                </span>
                <button type="button" className="btn btn-sm" onClick={() => void call(`/api/admin/x-posts/${p.id}`, { method: "POST", body: JSON.stringify({ active: !p.active }) })}>
                  {p.active ? "Turn off" : "Turn on"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
