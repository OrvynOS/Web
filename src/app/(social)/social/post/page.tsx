"use client";

import { Suspense, useEffect, useState } from "react";
import { Icon, ICONS, Spinner } from "@/social/components/bits";
import { Composer } from "@/social/components/Composer";
import { PostCard } from "@/social/components/PostCard";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import { useParam, useSession, type Post } from "@/social/lib/social";

interface Thread {
  post: Post;
  ancestors: Post[];
  replies: Post[];
  summary?: string | null;
}

/** Orvyn AI's summary of a long thread, on the reader's credits (Vyn's free allowance first). */
function Summary({ t }: { t: Thread }) {
  const { me } = useSession();
  const [text, setText] = useState<string | null>(t.summary ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  if ((t.post.replyCount ?? 0) < 3 || me?.kind !== "user") return null;
  async function run() {
    setOpen(true);
    if (text && !busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ summary: string }>(`/api/social/posts/${t.post.id}/summary`, { method: "POST" });
      setText(r.summary);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="summary">
      {!open ? (
        <button type="button" className="btn btn-line btn-sm" onClick={() => void run()}>
          <Icon d={ICONS.spark} size={14} /> Summarize the {t.post.replyCount} comments
        </button>
      ) : (
        <div className="summary-card">
          <header>
            <Icon d={ICONS.spark} size={14} /> <b>Summary by Orvyn AI</b>
            <button type="button" className="icon-btn sm" aria-label="Close" onClick={() => setOpen(false)}>
              <Icon d={ICONS.close} size={14} />
            </button>
          </header>
          {busy ? <Spinner /> : error ? <p className="error">{error}</p> : <p className="summary-text">{text}</p>}
          <p className="faint">From what people wrote; it can miss things. Read the thread for the full picture.</p>
        </div>
      )}
    </div>
  );
}

function PostPage() {
  const id = useParam("id");
  const [t, setT] = useState<Thread | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setT(null);
    setError(null);
    api<Thread>(`/api/social/posts/${encodeURIComponent(id)}`)
      .then(setT)
      .catch((e: Error) => setError(e.message));
  }, [id]);

  return (
    <Shell title="Post" back>
      {error ? (
        <div className="list-state">
          <p className="error">{error}</p>
        </div>
      ) : !t ? (
        <div className="list-state">
          <Spinner />
        </div>
      ) : (
        <div className="thread">
          {t.ancestors.map((a) => (
            <div key={a.id} className="thread-up">
              <PostCard post={a} />
            </div>
          ))}
          <PostCard key={t.post.id} post={t.post} focus />
          <Summary t={t} />
          {!t.post.deleted && (
            <Composer
              replyTo={t.post.id}
              compact
              placeholder={`Comment on @${t.post.author.handle}'s post`}
              onPosted={(p) => setT({ ...t, post: { ...t.post, replyCount: (t.post.replyCount ?? 0) + 1 }, replies: [...t.replies, p] })}
            />
          )}
          <div className="feed">
            {t.replies.map((r) => (
              <PostCard key={r.id} post={r} />
            ))}
          </div>
          {t.replies.length === 0 && !t.post.deleted && (
            <div className="list-state empty">
              <span>No comments yet.</span>
            </div>
          )}
        </div>
      )}
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <PostPage />
    </Suspense>
  );
}
