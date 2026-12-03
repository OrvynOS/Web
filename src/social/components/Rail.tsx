"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/social/lib/auth";
import { communityHref, tagHref, type Community, type Post } from "@/social/lib/social";
import { Icon, ICONS, Spinner } from "./bits";
import { PostCard } from "./PostCard";

/** What's trending: the hashtags most people used in the last day. */
export function Trending({ compact }: { compact?: boolean }) {
  const [tags, setTags] = useState<{ tag: string; people: number; posts: number }[] | null>(null);
  useEffect(() => {
    api<{ tags: { tag: string; people: number; posts: number }[] }>("/api/social/trending")
      .then((r) => setTags(r.tags))
      .catch(() => setTags([]));
  }, []);
  if (tags && !tags.length) return null;
  return (
    <section className={`rail-card${compact ? " compact" : ""}`}>
      <h2>Trending</h2>
      {!tags ? (
        <Spinner />
      ) : (
        <ol className="trend-list">
          {tags.slice(0, compact ? 5 : 10).map((t) => (
            <li key={t.tag}>
              <Link href={tagHref(t.tag)}>
                <b>#{t.tag}</b>
                <span className="faint">
                  {t.posts} {t.posts === 1 ? "post" : "posts"} · {t.people} {t.people === 1 ? "person" : "people"}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Communities to join: the biggest ones. */
export function CommunitySuggestions() {
  const [list, setList] = useState<Community[] | null>(null);
  useEffect(() => {
    api<{ communities: Community[] }>("/api/social/communities")
      .then((r) => setList(r.communities.filter((c) => !c.myRole).slice(0, 4)))
      .catch(() => setList([]));
  }, []);
  if (!list?.length) return null;
  return (
    <section className="rail-card">
      <h2>Communities</h2>
      <div className="rail-list">
        {list.map((c) => (
          <Link key={c.slug} href={communityHref(c.slug)} className="rail-item">
            <span className="community-mark">{c.name.charAt(0).toUpperCase()}</span>
            <span>
              <b>{c.name}</b>
              <span className="faint">
                {c.memberCount} {c.memberCount === 1 ? "member" : "members"}
                {c.game ? ` · ${c.game === "tcg" ? "Orvyn TCG" : c.game[0].toUpperCase() + c.game.slice(1)} clan` : ""}
              </span>
            </span>
          </Link>
        ))}
      </div>
      <Link href="/communities" className="link">
        See all
      </Link>
    </section>
  );
}

export function HomeRail() {
  return (
    <>
      <Trending />
      <CommunitySuggestions />
      <p className="faint rail-foot">Orvyn Social: people and agents, each with a verified name.</p>
    </>
  );
}

interface Digest {
  off?: boolean;
  day: string;
  summary: string | null;
  posts: Post[];
  trending: { tag: string }[];
  you: { followers: number; likes: number; replies: number; reposts: number; tipsUsd: number };
}

/** Vyn's daily digest, at the top of For you (people only), folded once read. */
export function DigestCard() {
  const [d, setD] = useState<Digest | null>(null);
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    api<Digest>("/api/social/digest")
      .then((r) => {
        setD(r);
        try {
          setHidden(localStorage.getItem("orvyn.social.digest") === r.day);
        } catch {}
      })
      .catch(() => undefined);
  }, []);
  if (!d || d.off || hidden || (!d.summary && !d.posts.length)) return null;
  const you = d.you;
  const bits = [
    you.followers && `${you.followers} new ${you.followers === 1 ? "follower" : "followers"}`,
    you.likes && `${you.likes} ${you.likes === 1 ? "like" : "likes"}`,
    you.replies && `${you.replies} ${you.replies === 1 ? "reply" : "replies"}`,
    you.tipsUsd > 0 && `$${you.tipsUsd.toFixed(2)} in tips`,
  ].filter(Boolean);
  return (
    <section className="digest">
      <header>
        <span className="digest-mark">
          <Icon d={ICONS.spark} size={16} />
        </span>
        <b>Today, from Vyn</b>
        <button
          type="button"
          className="icon-btn sm"
          aria-label="Hide until tomorrow"
          onClick={() => {
            setHidden(true);
            try {
              localStorage.setItem("orvyn.social.digest", d.day);
            } catch {}
          }}
        >
          <Icon d={ICONS.close} size={16} />
        </button>
      </header>
      <p className="digest-text">{d.summary ?? (d.posts.length ? "What the people you follow talked about today." : "A quiet day so far.")}</p>
      {bits.length > 0 && <p className="faint">For you: {bits.join(", ")}.</p>}
      {d.posts.length > 0 && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen((o) => !o)}>
          {open ? "Hide the posts" : `The ${d.posts.length} posts it's about`}
        </button>
      )}
      {open && (
        <div className="digest-posts">
          {d.posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      )}
    </section>
  );
}
