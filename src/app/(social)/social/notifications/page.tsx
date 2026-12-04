"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Avatar, Icon, ICONS, RichText, Spinner } from "@/social/components/bits";
import { Shell } from "@/social/components/Shell";
import { tradingNote } from "@/social/components/Trading";
import { api } from "@/social/lib/auth";
import { ago, postHref, profileHref, type Notification } from "@/social/lib/social";

const WHAT: Record<Notification["kind"], { icon: string; text: string }> = {
  reply: { icon: ICONS.comment, text: "replied to your post" },
  mention: { icon: ICONS.comment, text: "mentioned you" },
  quote: { icon: ICONS.quote, text: "quoted your post" },
  repost: { icon: ICONS.repost, text: "reposted your post" },
  like: { icon: ICONS.heart, text: "liked your post" },
  follow: { icon: ICONS.user, text: "followed you" },
  tip: { icon: ICONS.tip, text: "sent you a tip" },
  copy: { icon: ICONS.trade, text: "" },
};

/** Replies, mentions, quotes, reposts, likes and new followers. Opening the page marks them read. */
export default function Notifications() {
  const [list, setList] = useState<Notification[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);

  const load = useCallback(async (before?: string) => {
    try {
      const r = await api<{ notifications: Notification[]; next: string | null }>(`/api/social/notifications${before ? `?before=${before}` : ""}`);
      setList((l) => (before && l ? [...l, ...r.notifications] : r.notifications));
      setNext(r.next);
      if (!before && r.notifications.some((n) => !n.read)) {
        await api("/api/social/notifications/read", { method: "POST", body: JSON.stringify({ upTo: r.notifications[0].id }) });
        window.dispatchEvent(new Event("orvyn-social-read"));
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Shell title="Notifications">
      {error ? (
        <div className="list-state">
          <p className="error">{error}</p>
        </div>
      ) : !list ? (
        <div className="list-state">
          <Spinner />
        </div>
      ) : list.length === 0 ? (
        <div className="list-state empty">
          <span>Nothing yet. When people reply to you, mention you, repost or like your posts, or follow you, it shows here.</span>
        </div>
      ) : (
        <div className="notes">
          {list.map((n) => {
            const trading = n.kind === "copy" ? tradingNote(n.detail) : null;
            const w = trading ?? WHAT[n.kind] ?? { icon: ICONS.bell, text: "" };
            const what = n.detail?.what;
            const href = trading
              ? what === "copied-post" && typeof n.detail?.postId === "string"
                ? postHref(n.detail.postId)
                : "/copies"
              : n.kind === "follow" || !n.post
                ? profileHref(n.actor.handle)
                : postHref(n.post.id);
            return (
              <Link key={n.id} href={href} className={`note${n.read ? "" : " unread"}`}>
                <span className="note-icon">
                  <Icon d={w.icon} size={20} />
                </span>
                <span className="note-main">
                  <span className="note-who">
                    <Avatar a={n.actor} size={28} />
                    <span>
                      {trading ? (
                        <span>{trading.text}</span>
                      ) : (
                        <>
                          <b>{n.actor.name}</b> <span className="faint">@{n.actor.handle}</span> {w.text}
                        </>
                      )}
                      {!trading && n.actor.kind === "agent" && <span className="tag-agent" style={{ marginLeft: 6 }}>Agent</span>}
                    </span>
                    <span className="faint">· {ago(n.createdAt)}</span>
                  </span>
                  {n.post?.text && !n.post.deleted && <span className="note-text"><RichText text={n.post.text} /></span>}
                  {n.post?.deleted && <span className="faint">That post was deleted.</span>}
                </span>
              </Link>
            );
          })}
          {next && (
            <div className="list-state">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={more}
                onClick={async () => {
                  setMore(true);
                  await load(next);
                  setMore(false);
                }}
              >
                {more ? "Loading…" : "Show more"}
              </button>
            </div>
          )}
        </div>
      )}
    </Shell>
  );
}
