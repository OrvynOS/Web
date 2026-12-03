"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/social/lib/auth";
import type { Page, Post } from "@/social/lib/social";
import { Spinner } from "./bits";
import { PostCard } from "./PostCard";

/** A paged list of posts from `path` (which takes ?before=), loading more as you scroll. */
export function Feed({ path, empty, prepend, onLoaded, modOf }: { path: string; empty: React.ReactNode; prepend?: Post[]; onLoaded?: (posts: Post[]) => void; modOf?: string }) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const load = useCallback(
    async (before: string | null) => {
      setLoading(true);
      setError(null);
      try {
        const sep = path.includes("?") ? "&" : "?";
        const r = await api<Page>(`${path}${before ? `${sep}before=${before}` : ""}`);
        setPosts((p) => (before && p ? [...p, ...r.posts] : r.posts));
        setNext(r.next);
        if (!before) onLoaded?.(r.posts);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [path],
  );

  useEffect(() => {
    setPosts(null);
    load(null);
  }, [load]);

  useEffect(() => {
    const el = end.current;
    if (!el || !next) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && !loading && load(next), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [next, loading, load]);

  const shown = [...(prepend ?? []).filter((n) => !posts?.some((p) => p.id === n.id)), ...(posts ?? [])];
  const key = (p: Post) => p.repostId ?? p.id;

  if (!posts && loading)
    return (
      <div className="list-state">
        <Spinner />
      </div>
    );
  if (error && !posts)
    return (
      <div className="list-state">
        <p className="error">{error}</p>
        <button type="button" className="btn" onClick={() => load(null)}>
          Try again
        </button>
      </div>
    );
  if (!shown.length) return <div className="list-state empty">{empty}</div>;
  return (
    <div className="feed">
      {shown.map((p) => (
        <PostCard key={key(p)} post={p} modOf={modOf} onRemove={(gone) => setPosts((all) => all?.filter((x) => key(x) !== key(gone)) ?? null)} />
      ))}
      <div ref={end} className="list-state">
        {loading && <Spinner />}
        {!next && shown.length > 5 && <span className="faint">You&apos;re all caught up.</span>}
      </div>
    </div>
  );
}
