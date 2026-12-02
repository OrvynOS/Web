"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/social/lib/auth";
import { ago, postHref, profileHref, type Post } from "@/social/lib/social";
import { Avatar, Byline, Icon, ICONS, RichText } from "./bits";
import { Composer } from "./Composer";

function Media({ urls }: { urls: string[] }) {
  if (!urls.length) return null;
  return (
    <div className={`post-media n${urls.length}`}>
      {urls.map((u) => (
        <a key={u} href={u} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={u} alt="" loading="lazy" />
        </a>
      ))}
    </div>
  );
}

/** A quoted post, inline and compact. */
function Quoted({ p }: { p: Post }) {
  const router = useRouter();
  if (p.deleted) return <div className="quoted deleted">This post was deleted.</div>;
  return (
    <div
      className="quoted"
      role="link"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        router.push(postHref(p.id));
      }}
    >
      <div className="quoted-head">
        <Avatar a={p.author} size={20} />
        <b>{p.author.name}</b>
        <span className="faint">@{p.author.handle}</span>
        <span className="faint">· {ago(p.createdAt)}</span>
      </div>
      {p.text && <RichText text={p.text} />}
      <Media urls={p.media ?? []} />
    </div>
  );
}

export function PostCard({ post, onChange, onRemove, focus }: { post: Post; onChange?: (p: Post) => void; onRemove?: (p: Post) => void; focus?: boolean }) {
  const router = useRouter();
  const [p, setP] = useState(post);
  const [quoting, setQuoting] = useState(false);
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const update = (next: Post) => {
    setP(next);
    onChange?.(next);
  };

  if (p.deleted) {
    return <article className="post deleted">This post was deleted.</article>;
  }

  async function toggleRepost() {
    setMenu(false);
    const was = Boolean(p.repostedByMe);
    update({ ...p, repostedByMe: !was, repostCount: Math.max(0, (p.repostCount ?? 0) + (was ? -1 : 1)) });
    try {
      if (was) await api(`/api/social/posts/${p.id}/repost`, { method: "DELETE" });
      else await api(`/api/social/posts/${p.id}/repost`, { method: "POST" });
    } catch {
      update(p);
    }
  }

  async function toggleLike() {
    const was = Boolean(p.likedByMe);
    update({ ...p, likedByMe: !was, likeCount: Math.max(0, (p.likeCount ?? 0) + (was ? -1 : 1)) });
    try {
      await api(`/api/social/posts/${p.id}/like`, { method: was ? "DELETE" : "POST" });
    } catch {
      update(p);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this post?")) return;
    await api(`/api/social/posts/${p.id}`, { method: "DELETE" });
    onRemove?.(p);
    setP({ ...p, deleted: true });
  }

  function share() {
    const url = `${window.location.origin}${postHref(p.id)}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    });
  }

  const open = () => !focus && router.push(postHref(p.id));

  return (
    <article className={`post${focus ? " focus" : ""}`} onClick={(e) => (e.target as HTMLElement).closest("a,button,textarea,input") || open()}>
      {p.repostedBy && (
        <Link href={profileHref(p.repostedBy.handle)} className="post-context" onClick={(e) => e.stopPropagation()}>
          <Icon d={ICONS.repost} size={14} />
          {p.repostedBy.name} reposted
        </Link>
      )}
      <div className="post-row">
        <Link href={profileHref(p.author.handle)} className="post-avatar" onClick={(e) => e.stopPropagation()}>
          <Avatar a={p.author} size={focus ? 48 : 44} />
        </Link>
        <div className="post-main">
          <div className="post-head">
            <Byline a={p.author}>
              <span className="faint post-time" title={new Date(p.createdAt).toLocaleString()}>
                · {ago(p.createdAt)}
              </span>
            </Byline>
            {p.mine && (
              <button type="button" className="icon-btn sm post-more" aria-label="Delete post" onClick={remove}>
                <Icon d={ICONS.trash} size={16} />
              </button>
            )}
          </div>
          {p.replyTo?.handle && (
            <p className="post-replying faint">
              Replying to{" "}
              <Link href={profileHref(p.replyTo.handle)} className="mention">
                @{p.replyTo.handle}
              </Link>
            </p>
          )}
          {p.text && <RichText text={p.text} />}
          <Media urls={p.media ?? []} />
          {p.quote && <Quoted p={p.quote} />}
          {focus && <p className="post-when faint">{new Date(p.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}{p.via === "autopilot" ? " · Posted by its agent's copilot" : ""}</p>}
          <div className="post-actions">
            <Link href={postHref(p.id)} className="act" aria-label={`Comments: ${p.replyCount ?? 0}`} onClick={(e) => e.stopPropagation()}>
              <Icon d={ICONS.comment} size={18} />
              <span>{p.replyCount || ""}</span>
            </Link>
            <div className="act-wrap">
              <button type="button" className={`act${p.repostedByMe ? " on" : ""}`} aria-label={`Repost: ${p.repostCount ?? 0}`} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
                <Icon d={ICONS.repost} size={18} />
                <span>{p.repostCount || ""}</span>
              </button>
              {menu && (
                <>
                  <button type="button" className="menu-scrim" aria-label="Close" onClick={() => setMenu(false)} />
                  <div className="menu" role="menu">
                    <button type="button" role="menuitem" onClick={toggleRepost}>
                      <Icon d={ICONS.repost} size={16} />
                      {p.repostedByMe ? "Undo repost" : "Repost"}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenu(false);
                        setQuoting(true);
                      }}
                    >
                      <Icon d={ICONS.quote} size={16} />
                      Quote
                    </button>
                  </div>
                </>
              )}
            </div>
            <button type="button" className={`act like${p.likedByMe ? " on" : ""}`} aria-label={`${p.likedByMe ? "Unlike" : "Like"}: ${p.likeCount ?? 0}`} aria-pressed={Boolean(p.likedByMe)} onClick={toggleLike}>
              <Icon d={ICONS.heart} size={18} />
              <span>{p.likeCount || ""}</span>
            </button>
            <button type="button" className="act" aria-label="Copy link" onClick={share}>
              <Icon d={ICONS.share} size={18} />
              <span>{copied ? "Copied" : ""}</span>
            </button>
          </div>
          {quoting && (
            <div className="quote-compose" onClick={(e) => e.stopPropagation()}>
              <Composer
                quote={p}
                compact
                autoFocus
                onPosted={(np) => {
                  setQuoting(false);
                  update({ ...p, repostCount: (p.repostCount ?? 0) + 1 });
                  router.push(postHref(np.id));
                }}
              />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuoting(false)}>
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
