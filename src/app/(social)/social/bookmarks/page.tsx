"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { Spinner } from "@/social/components/bits";
import { PostCard } from "@/social/components/PostCard";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import type { Post } from "@/social/lib/social";

function Bookmarks() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const load = useCallback(async (before: string | null) => {
    const r = await api<{ posts: Post[]; next: string | null }>(`/api/social/bookmarks${before ? `?before=${encodeURIComponent(before)}` : ""}`);
    setPosts((p) => (before && p ? [...p, ...r.posts] : r.posts));
    setNext(r.next);
  }, []);
  useEffect(() => {
    load(null).catch(() => setPosts([]));
  }, [load]);
  return (
    <Shell title="Bookmarks">
      {!posts ? (
        <div className="list-state">
          <Spinner />
        </div>
      ) : !posts.length ? (
        <div className="list-state empty">
          <b>No bookmarks yet.</b>
          <span>Save posts with the bookmark on any post. Only you see them.</span>
        </div>
      ) : (
        <div className="feed">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} onChange={(np) => !np.bookmarkedByMe && setPosts((all) => all?.filter((x) => x.id !== np.id) ?? null)} />
          ))}
          {next && (
            <div className="list-state">
              <button type="button" className="btn" onClick={() => void load(next)}>
                More
              </button>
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
      <Bookmarks />
    </Suspense>
  );
}
