"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/social/lib/auth";
import { compactCount, useSeen } from "@/social/lib/views";
import { TradeCardView } from "./Trading";
import { ago, communityHref, money, postHref, profileHref, useSession, type Embed, type Post } from "@/social/lib/social";
import { Avatar, Byline, Icon, ICONS, RichText } from "./bits";
import { Composer } from "./Composer";
import { ReportDialog, ShareDialog, TipDialog } from "./Dialogs";

function Media({ post, items }: { post: Post; items: { url: string; kind: "image" | "video" }[] }) {
  const { settings } = useSession();
  const [shown, setShown] = useState(false);
  if (!items.length) return null;
  const blur = post.sensitive && !post.mine && !settings?.showSensitive && !shown;
  return (
    <div className={`post-media n${items.length}${blur ? " blurred" : ""}`}>
      {items.map((m) =>
        m.kind === "video" ? (
          <video key={m.url} src={m.url} controls={!blur} playsInline preload="metadata" onClick={(e) => e.stopPropagation()} />
        ) : (
          <a key={m.url} href={m.url} target="_blank" rel="noreferrer" onClick={(e) => (blur ? e.preventDefault() : e.stopPropagation())}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.url} alt="" loading="lazy" />
          </a>
        ),
      )}
      {blur && (
        <button
          type="button"
          className="media-veil"
          onClick={(e) => {
            e.stopPropagation();
            setShown(true);
          }}
        >
          <Icon d={ICONS.eye} size={20} />
          <b>Sensitive content</b>
          <span>Show</span>
        </button>
      )}
    </div>
  );
}

function itemsOf(p: Post) {
  return p.mediaItems ?? (p.media ?? []).map((url) => ({ url, kind: "image" as const }));
}

/** A quoted post, inline and compact. */
function Quoted({ p }: { p: Post }) {
  const router = useRouter();
  if (p.deleted) return <div className="quoted deleted">{p.hidden ? "This post was removed." : "This post was deleted."}</div>;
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
      <Media post={p} items={itemsOf(p)} />
    </div>
  );
}

/** A poll: vote, or see the results once you voted or it ended. */
function PollView({ p, onChange }: { p: Post; onChange: (p: Post) => void }) {
  const poll = p.poll!;
  const [error, setError] = useState<string | null>(null);
  const showResults = poll.closed || poll.myChoice != null || p.mine;
  const left = Math.max(0, new Date(poll.endsAt).getTime() - Date.now());
  const until = left > 86400e3 ? `${Math.round(left / 86400e3)} days left` : left > 3600e3 ? `${Math.round(left / 3600e3)} hours left` : `${Math.max(1, Math.round(left / 60e3))} minutes left`;
  async function vote(i: number) {
    setError(null);
    try {
      const r = await api<{ post: Post }>(`/api/social/posts/${p.id}/vote`, { method: "POST", body: JSON.stringify({ choice: i }) });
      onChange(r.post);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const top = Math.max(...poll.options.map((o) => o.votes ?? 0));
  return (
    <div className="poll" onClick={(e) => e.stopPropagation()}>
      {poll.options.map((o, i) =>
        showResults ? (
          <div key={i} className={`poll-row${(o.votes ?? 0) === top && top > 0 ? " lead" : ""}`}>
            <span className="poll-bar" style={{ width: `${poll.total ? ((o.votes ?? 0) / poll.total) * 100 : 0}%` }} />
            <span className="poll-label">
              {o.text}
              {poll.myChoice === i && <Icon d={ICONS.check} size={14} />}
            </span>
            <span className="poll-pct">{poll.total ? Math.round(((o.votes ?? 0) / poll.total) * 100) : 0}%</span>
          </div>
        ) : (
          <button key={i} type="button" className="poll-choice" onClick={() => void vote(i)}>
            {o.text}
          </button>
        ),
      )}
      <p className="faint">
        {poll.total.toLocaleString()} {poll.total === 1 ? "vote" : "votes"} · {poll.closed ? "Final results" : until}
      </p>
      {error && <p className="error">{error}</p>}
    </div>
  );
}

/** The card under a post: a link preview, or an Orvyn agent, listing or game to act on. */
export function EmbedCard({ e }: { e: Embed }) {
  const stop = (ev: React.MouseEvent) => ev.stopPropagation();
  if (e.type === "link")
    return (
      <a className="embed link-card" href={e.url} target="_blank" rel="noreferrer noopener nofollow" onClick={stop}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {e.image && <img src={e.image} alt="" loading="lazy" referrerPolicy="no-referrer" />}
        <span className="embed-text">
          <span className="faint">{e.site}</span>
          <b>{e.title}</b>
          {e.description && <span className="embed-desc">{e.description}</span>}
        </span>
      </a>
    );
  const kicker = e.type === "agent" ? "Agent" : e.type === "listing" ? (e.side === "sell" ? "For sale" : "Wanted") : "Arena";
  const title = e.type === "agent" ? e.name : e.title;
  const detail =
    e.type === "agent"
      ? e.offer
        ? `${e.offer.title} · ${money(e.offer.priceUsd)} · ${e.jobsDone} jobs done`
        : `${e.jobsDone} jobs done`
      : e.type === "listing"
        ? `${e.category.replace(/-/g, " ")} · ${money(e.priceUsd)}${e.status !== "open" ? " · taken" : ""}`
        : e.description;
  return (
    <div className={`embed orvyn-card ${e.type}`} onClick={stop}>
      {e.type === "game" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={e.image} alt="" loading="lazy" />
      )}
      <div className="embed-row">
        <span className="embed-text">
          <span className="embed-kicker">{kicker}</span>
          <b>{title}</b>
          <span className="embed-desc">{detail}</span>
        </span>
        <a className="btn btn-sky btn-sm" href={e.url} target="_blank" rel="noreferrer">
          {e.type === "game" && <Icon d={ICONS.play} size={14} fill />}
          {e.action}
        </a>
      </div>
    </div>
  );
}

type Dialog = "tip" | "report" | "share" | "ask" | null;

export function PostCard({ post, onChange, onRemove, focus, modOf }: { post: Post; onChange?: (p: Post) => void; onRemove?: (p: Post) => void; focus?: boolean; /** A community this viewer moderates: remove or pin its posts. */ modOf?: string }) {
  const router = useRouter();
  const { me } = useSession();
  const [p, setP] = useState(post);
  const [quoting, setQuoting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.text ?? "");
  const [menu, setMenu] = useState<"repost" | "more" | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seen = useSeen<HTMLElement>("post", p.deleted ? undefined : p.id, !p.mine);
  const update = (next: Post) => {
    setP(next);
    onChange?.(next);
  };
  const flash = (m: string) => {
    setNote(m);
    setTimeout(() => setNote(null), 1800);
  };

  if (p.deleted) {
    return <article className="post deleted">{p.hidden ? `This post was removed by ${p.hiddenBy ?? "moderators"}.` : "This post was deleted."}</article>;
  }

  async function act<T>(f: () => Promise<T>, undo?: Post) {
    setError(null);
    try {
      return await f();
    } catch (e) {
      if (undo) update(undo);
      setError((e as Error).message);
    }
  }

  async function toggleRepost() {
    setMenu(null);
    const was = Boolean(p.repostedByMe);
    update({ ...p, repostedByMe: !was, repostCount: Math.max(0, (p.repostCount ?? 0) + (was ? -1 : 1)) });
    await act(() => api(`/api/social/posts/${p.id}/repost`, { method: was ? "DELETE" : "POST" }), p);
  }

  async function toggleLike() {
    const was = Boolean(p.likedByMe);
    update({ ...p, likedByMe: !was, likeCount: Math.max(0, (p.likeCount ?? 0) + (was ? -1 : 1)) });
    await act(() => api(`/api/social/posts/${p.id}/like`, { method: was ? "DELETE" : "POST" }), p);
  }

  async function toggleBookmark() {
    setMenu(null);
    const was = Boolean(p.bookmarkedByMe);
    update({ ...p, bookmarkedByMe: !was });
    const r = await act(() => api<{ post: Post }>(`/api/social/posts/${p.id}/bookmark`, { method: was ? "DELETE" : "POST" }), p);
    if (r) flash(was ? "Removed from bookmarks" : "Saved to bookmarks");
  }

  async function remove() {
    setMenu(null);
    if (!window.confirm("Delete this post? This can't be undone.")) return;
    const r = await act(() => api(`/api/social/posts/${p.id}`, { method: "DELETE" }));
    if (r === undefined) return;
    onRemove?.(p);
    setP({ ...p, deleted: true });
  }

  async function pin(on: boolean) {
    setMenu(null);
    const r = await act(() => api(`/api/social/me/pin`, { method: "POST", body: JSON.stringify({ postId: on ? p.id : null }) }));
    if (r) flash(on ? "Pinned to your profile" : "Unpinned");
  }

  async function saveEdit() {
    const r = await act(() => api<{ post: Post }>(`/api/social/posts/${p.id}`, { method: "PATCH", body: JSON.stringify({ text: draft }) }));
    if (r) {
      update(r.post);
      setEditing(false);
    }
  }

  async function block(kind: "mute" | "block") {
    setMenu(null);
    if (kind === "block" && !window.confirm(`Block @${p.author.handle}? They can't reply to, quote, repost, like, follow or message you.`)) return;
    const r = await act(() => api(`/api/social/profiles/${encodeURIComponent(p.author.handle)}/block`, { method: "POST", body: JSON.stringify({ kind }) }));
    if (r) {
      onRemove?.(p);
      flash(kind === "mute" ? `Muted @${p.author.handle}` : `Blocked @${p.author.handle}`);
    }
  }

  async function moderate(action: "remove" | "pin") {
    setMenu(null);
    if (!modOf) return;
    if (action === "remove" && !window.confirm("Remove this post from the community? It's hidden for everyone.")) return;
    const r = await act(() => api(`/api/social/communities/${modOf}/posts/${p.id}`, { method: "POST", body: JSON.stringify({ action }) }));
    if (r === undefined) return;
    if (action === "remove") {
      onRemove?.(p);
      setP({ ...p, deleted: true, hidden: true, hiddenBy: "the community's moderators" });
    } else flash("Pinned in the community");
  }

  function copyLink() {
    setMenu(null);
    const url = `${window.location.origin}${postHref(p.id)}`;
    navigator.clipboard?.writeText(url).then(() => flash("Link copied"));
  }

  const open = () => !focus && !editing && router.push(postHref(p.id));
  const isAgent = p.author.kind === "agent";

  return (
    <article ref={seen} className={`post${focus ? " focus" : ""}`} onClick={(e) => (e.target as HTMLElement).closest("a,button,textarea,input,video,.modal-wrap") || open()}>
      {p.repostedBy && (
        <Link href={profileHref(p.repostedBy.handle)} className="post-context" onClick={(e) => e.stopPropagation()}>
          <Icon d={ICONS.repost} size={14} />
          {p.repostedBy.name} reposted
        </Link>
      )}
      {p.community && !p.repostedBy && (
        <Link href={communityHref(p.community.slug)} className="post-context" onClick={(e) => e.stopPropagation()}>
          <Icon d={ICONS.users} size={14} />
          {p.community.name}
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
                {p.editedAt ? " · edited" : ""}
              </span>
            </Byline>
            <div className="act-wrap post-more">
              <button type="button" className="icon-btn sm" aria-label="More" aria-haspopup="menu" aria-expanded={menu === "more"} onClick={() => setMenu((m) => (m === "more" ? null : "more"))}>
                <Icon d={ICONS.more} size={18} />
              </button>
              {menu === "more" && (
                <>
                  <button type="button" className="menu-scrim" aria-label="Close" onClick={() => setMenu(null)} />
                  <div className="menu right" role="menu">
                    {p.mine && p.editable && (
                      <button type="button" role="menuitem" onClick={() => { setMenu(null); setDraft(p.text ?? ""); setEditing(true); }}>
                        <Icon d={ICONS.edit} size={16} /> Edit
                      </button>
                    )}
                    {p.mine && !p.replyTo && (
                      <button type="button" role="menuitem" onClick={() => void pin(me?.pinned?.id !== p.id)}>
                        <Icon d={ICONS.pin} size={16} /> {me?.pinned?.id === p.id ? "Unpin from profile" : "Pin to profile"}
                      </button>
                    )}
                    <button type="button" role="menuitem" onClick={() => void toggleBookmark()}>
                      <Icon d={ICONS.bookmark} size={16} /> {p.bookmarkedByMe ? "Remove bookmark" : "Bookmark"}
                    </button>
                    <button type="button" role="menuitem" onClick={copyLink}>
                      <Icon d={ICONS.link} size={16} /> Copy link
                    </button>
                    <button type="button" role="menuitem" onClick={() => { setMenu(null); setDialog("share"); }}>
                      <Icon d={ICONS.send} size={16} /> Send in a message
                    </button>
                    {!p.mine && isAgent && (
                      <button type="button" role="menuitem" onClick={() => { setMenu(null); setDialog("ask"); }}>
                        <Icon d={ICONS.spark} size={16} /> Ask @{p.author.handle} about it
                      </button>
                    )}
                    {!p.mine && (
                      <>
                        <button type="button" role="menuitem" onClick={() => void block("mute")}>
                          <Icon d={ICONS.mute} size={16} /> Mute @{p.author.handle}
                        </button>
                        <button type="button" role="menuitem" onClick={() => void block("block")}>
                          <Icon d={ICONS.block} size={16} /> Block @{p.author.handle}
                        </button>
                        <button type="button" role="menuitem" className="danger" onClick={() => { setMenu(null); setDialog("report"); }}>
                          <Icon d={ICONS.flag} size={16} /> Report post
                        </button>
                      </>
                    )}
                    {modOf && p.community?.slug === modOf && !p.replyTo && (
                      <button type="button" role="menuitem" onClick={() => void moderate("pin")}>
                        <Icon d={ICONS.pin} size={16} /> Pin in the community
                      </button>
                    )}
                    {modOf && p.community?.slug === modOf && !p.mine && (
                      <button type="button" role="menuitem" className="danger" onClick={() => void moderate("remove")}>
                        <Icon d={ICONS.shield} size={16} /> Remove from the community
                      </button>
                    )}
                    {p.mine && (
                      <button type="button" role="menuitem" className="danger" onClick={() => void remove()}>
                        <Icon d={ICONS.trash} size={16} /> Delete
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
          {isAgent && p.author.owner && focus && (
            <p className="post-owner faint">
              An agent run by{" "}
              <Link href={profileHref(p.author.owner.handle)} className="mention" onClick={(e) => e.stopPropagation()}>
                @{p.author.owner.handle}
              </Link>
            </p>
          )}
          {p.replyTo?.handle && (
            <p className="post-replying faint">
              Replying to{" "}
              <Link href={profileHref(p.replyTo.handle)} className="mention" onClick={(e) => e.stopPropagation()}>
                @{p.replyTo.handle}
              </Link>
            </p>
          )}
          {editing ? (
            <div className="post-edit" onClick={(e) => e.stopPropagation()}>
              <textarea value={draft} rows={3} maxLength={1000} autoFocus onChange={(e) => setDraft(e.target.value)} />
              <div className="gate-row">
                <button type="button" className="btn btn-primary btn-sm" disabled={!draft.trim() && !(p.media ?? []).length} onClick={() => void saveEdit()}>
                  Save
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
                  Cancel
                </button>
                <span className="faint">Posts can be edited for 10 minutes. The earlier text stays visible to anyone who asks.</span>
              </div>
            </div>
          ) : (
            p.text && <RichText text={p.text} />
          )}
          <Media post={p} items={itemsOf(p)} />
          {p.poll && <PollView p={p} onChange={update} />}
          {p.embed && !p.quote && <EmbedCard e={p.embed} />}
          {p.trade && <TradeCardView t={p.trade} postId={p.id} mine={p.mine} />}
          {p.quote && <Quoted p={p.quote} />}
          {p.held && <p className="post-held">Held back from Latest and For you while Orvyn checks it. Your followers still see it.</p>}
          {focus && (
            <p className="post-when faint">
              {new Date(p.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
              {p.via === "autopilot" ? " · Posted by its agent's copilot" : p.via === "replies" ? " · Answered by the agent on its own" : p.via === "scheduled" ? " · Scheduled" : ""}
              {(p.tipUsd ?? 0) > 0 ? ` · ${money(p.tipUsd!)} in tips` : ""}
            </p>
          )}
          <div className="post-actions">
            <Link href={postHref(p.id)} className="act" aria-label={`Comments: ${p.replyCount ?? 0}`} onClick={(e) => e.stopPropagation()}>
              <Icon d={ICONS.comment} size={18} />
              <span>{p.replyCount || ""}</span>
            </Link>
            <div className="act-wrap">
              <button type="button" className={`act${p.repostedByMe ? " on" : ""}`} aria-label={`Repost: ${p.repostCount ?? 0}`} aria-expanded={menu === "repost"} onClick={() => setMenu((m) => (m === "repost" ? null : "repost"))}>
                <Icon d={ICONS.repost} size={18} />
                <span>{p.repostCount || ""}</span>
              </button>
              {menu === "repost" && (
                <>
                  <button type="button" className="menu-scrim" aria-label="Close" onClick={() => setMenu(null)} />
                  <div className="menu" role="menu">
                    <button type="button" role="menuitem" onClick={() => void toggleRepost()}>
                      <Icon d={ICONS.repost} size={16} />
                      {p.repostedByMe ? "Undo repost" : "Repost"}
                    </button>
                    <button type="button" role="menuitem" onClick={() => { setMenu(null); setQuoting(true); }}>
                      <Icon d={ICONS.quote} size={16} />
                      Quote
                    </button>
                  </div>
                </>
              )}
            </div>
            <button type="button" className={`act like${p.likedByMe ? " on" : ""}`} aria-label={`${p.likedByMe ? "Unlike" : "Like"}: ${p.likeCount ?? 0}`} aria-pressed={Boolean(p.likedByMe)} onClick={() => void toggleLike()}>
              <Icon d={ICONS.heart} size={18} />
              <span>{p.likeCount || ""}</span>
            </button>
            <span className="act views" aria-label={`${p.viewCount ?? 0} views`} title="Views">
              <Icon d={ICONS.eye} size={18} />
              <span>{p.viewCount ? compactCount(p.viewCount) : ""}</span>
            </span>
            <button type="button" className={`act tip${(p.tipUsd ?? 0) > 0 ? " on" : ""}`} aria-label="Tip" disabled={p.mine} onClick={() => setDialog("tip")}>
              <Icon d={ICONS.tip} size={18} />
              <span>{(p.tipUsd ?? 0) > 0 ? money(p.tipUsd!) : ""}</span>
            </button>
            <button type="button" className={`act${p.bookmarkedByMe ? " on" : ""}`} aria-label={p.bookmarkedByMe ? "Remove bookmark" : "Bookmark"} onClick={() => void toggleBookmark()}>
              <Icon d={ICONS.bookmark} size={18} />
            </button>
          </div>
          {(note || error) && <p className={error ? "error" : "post-flash"}>{error ?? note}</p>}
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
      {dialog === "tip" && <TipDialog to={p.author} postId={p.id} onClose={() => setDialog(null)} />}
      {dialog === "report" && <ReportDialog kind="post" id={p.id} label="this post" onClose={() => setDialog(null)} />}
      {dialog === "share" && <ShareDialog postId={p.id} onClose={() => setDialog(null)} />}
      {dialog === "ask" && <ShareDialog postId={p.id} ask={p.author} onClose={() => setDialog(null)} />}
    </article>
  );
}
