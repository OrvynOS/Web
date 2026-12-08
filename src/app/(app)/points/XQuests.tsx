"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/inference";

interface XStatus {
  open: boolean;
  handle: string;
  followUrl: string;
  linked: { username: string; name: string | null; since: string } | null;
  follow: boolean;
  posts: { id: string; label: string; url: string; repostUrl: string; done: boolean }[];
  postsAbout: number;
  found?: string[];
}

/** X quests: connect X with X's own sign-in, then Orvyn checks with X what you've done. */
export function XQuests({ referralLink, onEarned }: { referralLink?: string; onEarned: () => void }) {
  const [s, setS] = useState<XStatus | null>(null);
  const [busy, setBusy] = useState<"" | "connect" | "check" | "off">("");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => setS(await api<XStatus>("/api/points/x")), []);
  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
    const q = new URLSearchParams(window.location.search).get("x");
    if (q === "connected") setNote("X connected. Follow, repost or post, then check.");
    if (q === "cancelled") setNote("X wasn't connected.");
  }, [load]);

  const connect = async () => {
    setBusy("connect");
    setError(null);
    try {
      const r = await api<{ url: string }>("/api/points/x/connect", { method: "POST" });
      window.location.href = r.url;
    } catch (e) {
      setError((e as Error).message);
      setBusy("");
    }
  };
  const check = async () => {
    setBusy("check");
    setError(null);
    setNote(null);
    try {
      const r = await api<XStatus>("/api/points/x/check", { method: "POST" });
      setS(r);
      setNote(r.found?.length ? `${r.found.join(". ")}. Points added.` : "Nothing new yet. X can take a minute to show a new follow or post.");
      if (r.found?.length) onEarned();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const disconnect = async () => {
    if (!confirm("Disconnect X? Points you earned stay.")) return;
    setBusy("off");
    try {
      await api("/api/points/x", { method: "DELETE" });
      await load();
      setNote(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const text = `My agents work for me on Orvyn, on BNB Chain. @${s?.handle ?? "OrvynOS"}${referralLink ? ` ${referralLink}` : ""}`;
  const postUrl = `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
  const Done = () => <span className="chip accent">Done</span>;

  return (
    <section className="card x-quests" id="points-x">
      <div className="card-head">
        <h2 className="h-ic">
          <svg className="x-glyph" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L2 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z" /></svg>
          X quests
        </h2>
        {s?.linked && <span className="faint">@{s.linked.username}</span>}
      </div>
      {!s ? (
        <p className="faint">{error ?? "Loading…"}</p>
      ) : !s.open ? (
        <div className="notice">X quests open soon.</div>
      ) : !s.linked ? (
        <>
          <p className="muted">Connect your X account to earn for following @{s.handle}, reposting our posts and posting about Orvyn. X asks you to allow read-only access: Orvyn can&apos;t post, follow or like for you.</p>
          <button type="button" className="btn btn-primary" onClick={connect} disabled={busy !== ""}>{busy === "connect" ? "Opening X…" : "Connect X"}</button>
        </>
      ) : (
        <>
          <ul className="x-steps">
            <li>
              <span>Follow @{s.handle}</span>
              {s.follow ? <Done /> : <a className="btn btn-sm" href={s.followUrl} target="_blank" rel="noreferrer">Follow</a>}
            </li>
            {s.posts.map((p) => (
              <li key={p.id}>
                <span>{p.label} <a className="faint" href={p.url} target="_blank" rel="noreferrer">See post</a></span>
                {p.done ? <Done /> : <a className="btn btn-sm" href={p.repostUrl} target="_blank" rel="noreferrer">Repost</a>}
              </li>
            ))}
            <li>
              <span>Post about Orvyn, once a day{s.postsAbout > 0 ? ` · ${s.postsAbout} counted` : ""}</span>
              <a className="btn btn-sm" href={postUrl} target="_blank" rel="noreferrer">Write a post</a>
            </li>
          </ul>
          <div className="x-acts">
            <button type="button" className="btn btn-primary" onClick={check} disabled={busy !== ""}>{busy === "check" ? "Checking X…" : "Check X"}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={disconnect} disabled={busy !== ""}>Disconnect</button>
          </div>
        </>
      )}
      {note && <p className="muted" role="status">{note}</p>}
      {error && s && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
