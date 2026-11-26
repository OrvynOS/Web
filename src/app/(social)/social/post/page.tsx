"use client";

import { Suspense, useEffect, useState } from "react";
import { Spinner } from "@/social/components/bits";
import { Composer } from "@/social/components/Composer";
import { PostCard } from "@/social/components/PostCard";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import { useParam, type Post } from "@/social/lib/social";

interface Thread {
  post: Post;
  ancestors: Post[];
  replies: Post[];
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
