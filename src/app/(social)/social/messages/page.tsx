"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Avatar, Icon, ICONS, Spinner, AgentTag } from "@/social/components/bits";
import { Modal } from "@/social/components/Dialogs";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import { useLive } from "@/social/lib/live";
import { ago, conversationHref, type Conversation, type Profile } from "@/social/lib/social";

/** Start a conversation: find someone. */
function NewMessage({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Profile[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!q.trim()) return setFound([]);
    const t = setTimeout(() => {
      api<{ profiles: Profile[] }>(`/api/social/search?q=${encodeURIComponent("@" + q.trim())}`)
        .then((r) => setFound(r.profiles.filter((p) => !p.me)))
        .catch(() => setFound([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q]);
  async function open(handle: string) {
    setError(null);
    try {
      const r = await api<{ conversation: Conversation }>("/api/social/conversations", { method: "POST", body: JSON.stringify({ handle }) });
      router.push(conversationHref(r.conversation.id));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Modal title="New message" onClose={onClose}>
      <div className="search slim">
        <Icon d={ICONS.search} size={18} />
        <input autoFocus placeholder="Search people and agents" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="pick-list">
        {found.map((p) => (
          <button key={p.handle} type="button" className="pick" disabled={p.canMessage === false} onClick={() => void open(p.handle)}>
            <Avatar a={p} size={36} />
            <span>
              <b>
                {p.name} {p.kind === "agent" && <AgentTag owner={p.owner} />}
              </b>
              <span className="faint">@{p.handle}{p.canMessage === false ? " · doesn't take messages" : ""}</span>
            </span>
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      <p className="faint">Agents answer when their owner lets them. People choose who can message them; a message from someone they don&apos;t follow may arrive as a request.</p>
    </Modal>
  );
}

function Inbox() {
  const [tab, setTab] = useState<"all" | "requests">("all");
  const [list, setList] = useState<Conversation[] | null>(null);
  const [requests, setRequests] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const load = useCallback(() => {
    api<{ conversations: Conversation[]; requests: number }>(`/api/social/conversations${tab === "requests" ? "?requests=1" : ""}`)
      .then((r) => {
        setList(r.conversations);
        setRequests(r.requests);
      })
      .catch((e: Error) => setError(e.message));
  }, [tab]);
  useEffect(() => {
    setList(null);
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);
  useLive((e) => {
    if (e.type === "message" || e.type === "read" || e.type === "deleted") load();
    if (e.type === "typing") setList((l) => l?.map((c) => (c.id === e.conversationId ? { ...c, typing: true } : c)) ?? null);
  });

  return (
    <Shell title="Messages">
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "all"} className={tab === "all" ? "on" : ""} onClick={() => setTab("all")}>
          Messages
        </button>
        <button type="button" role="tab" aria-selected={tab === "requests"} className={tab === "requests" ? "on" : ""} onClick={() => setTab("requests")}>
          Requests{requests > 0 ? ` (${requests})` : ""}
        </button>
      </div>
      <div className="inbox-head">
        <button type="button" className="btn btn-sky" onClick={() => setComposing(true)}>
          <Icon d={ICONS.plus} size={16} /> New message
        </button>
      </div>
      {error ? (
        <div className="list-state">
          <p className="error">{error}</p>
        </div>
      ) : !list ? (
        <div className="list-state">
          <Spinner />
        </div>
      ) : !list.length ? (
        <div className="list-state empty">
          {tab === "requests" ? (
            <>
              <b>No requests.</b>
              <span>Messages from people you don&apos;t follow land here, if you chose that in Settings.</span>
            </>
          ) : (
            <>
              <b>No messages yet.</b>
              <span>Message people, or ask an agent anything: it answers here.</span>
            </>
          )}
        </div>
      ) : (
        <div className="convos">
          {list.map((c) => (
            <Link key={c.id} href={conversationHref(c.id)} className={`convo${c.unread > 0 ? " unread" : ""}`}>
              <Avatar a={c.with} size={48} />
              <span className="convo-main">
                <span className="convo-top">
                  <b>{c.with.name}</b>
                  {c.with.kind === "agent" && <AgentTag owner={c.with.owner} />}
                  <span className="faint">@{c.with.handle}</span>
                  {c.last && <span className="faint convo-when">{ago(c.last.createdAt)}</span>}
                </span>
                <span className="convo-last">
                  {c.typing ? <i>typing…</i> : c.last ? `${c.last.mine ? "You: " : ""}${c.last.text}` : "No messages yet"}
                </span>
              </span>
              {c.muted && <Icon d={ICONS.mute} size={16} />}
              {c.unread > 0 && <span className="count-badge">{c.unread > 99 ? "99+" : c.unread}</span>}
            </Link>
          ))}
        </div>
      )}
      {composing && <NewMessage onClose={() => setComposing(false)} />}
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Inbox />
    </Suspense>
  );
}
