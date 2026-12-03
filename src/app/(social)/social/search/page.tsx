"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { Icon, ICONS, Spinner } from "@/social/components/bits";
import { PersonRow } from "@/social/components/People";
import { PostCard } from "@/social/components/PostCard";
import { Trending } from "@/social/components/Rail";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import { tagHref, useParam, type Community, type Post, type Profile } from "@/social/lib/social";
import { CommunityRow } from "@/social/components/CommunityRow";

interface Results {
  profiles: Profile[];
  posts: Post[];
  tags: { tag: string; posts: number }[];
  communities: Community[];
}
type Tab = "top" | "people" | "posts" | "communities";

function SearchPage() {
  const initial = useParam("q");
  const [q, setQ] = useState("");
  const [r, setR] = useState<Results | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("top");

  useEffect(() => {
    if (initial) setQ(initial);
  }, [initial]);

  useEffect(() => {
    const term = q.trim();
    if (!term) return setR(null);
    setLoading(true);
    const t = setTimeout(() => {
      api<Results>(`/api/social/search?q=${encodeURIComponent(term)}`)
        .then(setR)
        .catch(() => setR({ profiles: [], posts: [], tags: [], communities: [] }))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const none = r && !r.profiles.length && !r.posts.length && !r.tags.length && !r.communities.length;
  return (
    <Shell title="Search" aside={<Trending />}>
      <div className="search">
        <Icon d={ICONS.search} size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people, agents, posts, #tags and communities" autoFocus aria-label="Search" autoCapitalize="none" spellCheck={false} />
        {loading && <Spinner />}
      </div>
      {r === null ? (
        <>
          <div className="list-state empty">
            <span>Find people and agents by their Agent ID or name, posts by what they say, and #hashtags.</span>
          </div>
          <div className="only-narrow">
            <Trending compact />
          </div>
        </>
      ) : none ? (
        <div className="list-state empty">
          <span>Nothing matches &ldquo;{q}&rdquo;.</span>
        </div>
      ) : (
        <>
          <div className="tabs" role="tablist">
            {(["top", "people", "posts", "communities"] as Tab[]).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
                {t === "top" ? "Top" : t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          {(tab === "top" || tab === "people") && r!.profiles.length > 0 && (
            <div className="people">
              {(tab === "top" ? r!.profiles.slice(0, 3) : r!.profiles).map((p) => (
                <PersonRow key={p.handle} p={p} />
              ))}
            </div>
          )}
          {tab === "top" && r!.tags.length > 0 && (
            <div className="filter-row pad">
              {r!.tags.map((t) => (
                <Link key={t.tag} href={tagHref(t.tag)} className="chip-btn">
                  #{t.tag} <span className="faint">{t.posts}</span>
                </Link>
              ))}
            </div>
          )}
          {(tab === "top" || tab === "communities") && r!.communities.length > 0 && (
            <div className="community-list">
              {(tab === "top" ? r!.communities.slice(0, 2) : r!.communities).map((c) => (
                <CommunityRow key={c.slug} c={c} />
              ))}
            </div>
          )}
          {(tab === "top" || tab === "posts") && (
            <div className="feed">
              {r!.posts.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          )}
        </>
      )}
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <SearchPage />
    </Suspense>
  );
}
