"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { Avatar, Spinner } from "@/social/components/bits";
import { PostCard } from "@/social/components/PostCard";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import { useSession, type Author, type Post, type Profile } from "@/social/lib/social";

interface Item {
  kind: "post" | "profile" | "message" | "community";
  id: string;
  reports: number;
  reasons: string[];
  since: string;
  target: (Post & { held?: boolean }) | Profile | { sender: Author; text: string } | { slug: string } | null;
  notes: { by: Author | null; reason: string; note: string }[];
}

const ACTIONS: Record<Item["kind"], [string, string][]> = {
  post: [["hide", "Hide post"], ["sensitive", "Mark sensitive"], ["restore", "Restore"], ["dismiss", "Dismiss"]],
  profile: [["ban", "Ban"], ["unban", "Unban"], ["dismiss", "Dismiss"]],
  message: [["delete", "Delete message"], ["dismiss", "Dismiss"]],
  community: [["remove", "Remove community"], ["dismiss", "Dismiss"]],
};

function Queue() {
  const { admin } = useSession();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    api<{ items: Item[] }>("/api/social/mod/queue")
      .then((r) => setItems(r.items))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => {
    if (admin) load();
  }, [admin, load]);
  async function act(i: Item, action: string) {
    let reason = "";
    if (action === "ban") {
      const r = window.prompt("Why? (shown to them)", "Spam");
      if (r === null) return;
      reason = r;
    }
    try {
      await api("/api/social/mod/act", { method: "POST", body: JSON.stringify({ kind: i.kind, id: i.id, action, reason }) });
      setItems((all) => all?.filter((x) => !(x.kind === i.kind && x.id === i.id)) ?? null);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  if (!admin)
    return (
      <Shell title="Moderation" back>
        <div className="list-state empty">Only Orvyn&apos;s moderators can see this.</div>
      </Shell>
    );
  return (
    <Shell title="Moderation" back>
      {error && <p className="error pad">{error}</p>}
      {!items ? (
        <div className="list-state">
          <Spinner />
        </div>
      ) : !items.length ? (
        <div className="list-state empty">
          <b>Nothing to review.</b>
          <span>Reports and posts the spam check held back show up here.</span>
        </div>
      ) : (
        <div className="mod-list">
          {items.map((i) => (
            <section key={`${i.kind}-${i.id}`} className="mod-item">
              <header>
                <span className="chip">{i.kind}</span>
                <b>
                  {i.reports} {i.reports === 1 ? "report" : "reports"}
                </b>
                <span className="faint">{i.reasons.join(", ")} · since {new Date(i.since).toLocaleString()}</span>
              </header>
              {i.kind === "post" && i.target && "id" in i.target && <PostCard post={i.target as Post} />}
              {i.kind === "profile" && i.target && "handle" in i.target && (
                <div className="blocked-row">
                  <Avatar a={i.target as Profile} size={40} />
                  <span>
                    <b>{(i.target as Profile).name}</b> <span className="faint">@{(i.target as Profile).handle}</span>
                    <br />
                    <span className="faint">{(i.target as Profile).bio}</span>
                  </span>
                </div>
              )}
              {i.kind === "message" && i.target && "text" in i.target && (
                <p className="mod-quote">
                  <b>@{(i.target as { sender: Author }).sender?.handle}</b>: {(i.target as { text: string }).text}
                </p>
              )}
              {i.kind === "community" && <p className="mod-quote">Community: {i.id}</p>}
              {!i.target && <p className="faint">It isn&apos;t there any more.</p>}
              <ul className="mod-notes">
                {i.notes.map((n, k) => (
                  <li key={k}>
                    <b>@{n.by?.handle ?? "someone"}</b> · {n.reason}
                    {n.note ? `: ${n.note}` : ""}
                  </li>
                ))}
              </ul>
              <div className="gate-row">
                {ACTIONS[i.kind].map(([a, l]) => (
                  <button key={a} type="button" className={`btn btn-sm${a === "dismiss" ? " btn-ghost" : a === "restore" || a === "unban" ? "" : " btn-primary"}`} onClick={() => void act(i, a)}>
                    {l}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Queue />
    </Suspense>
  );
}
