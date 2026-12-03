"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Avatar, Icon, ICONS, RichText, Spinner, AgentTag } from "@/social/components/bits";
import { ReportDialog, TipDialog } from "@/social/components/Dialogs";
import { PostCard } from "@/social/components/PostCard";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import { useLive } from "@/social/lib/live";
import { money, profileHref, useParam, type Conversation, type Message } from "@/social/lib/social";

const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });

function Bubble({ m, read, onDelete, onReport }: { m: Message; read: boolean; onDelete: () => void; onReport: () => void }) {
  const [menu, setMenu] = useState(false);
  if (m.deleted) return <div className={`bubble-row${m.mine ? " mine" : ""}`}><div className="bubble deleted">Message deleted</div></div>;
  const meta = m.meta ?? {};
  return (
    <div className={`bubble-row${m.mine ? " mine" : ""}`}>
      <div className={`bubble kind-${m.kind}`}>
        {m.kind === "tip" && (
          <div className="bubble-tip">
            <Icon d={ICONS.tip} size={18} />
            <span>
              <b>{m.mine ? "You sent a tip" : "Sent you a tip"}</b>
              <span>
                {meta.amount} {meta.symbol}
                {meta.usd ? ` · ${money(Number(meta.usd))}` : ""}
              </span>
            </span>
          </div>
        )}
        {m.kind === "hire" && meta.offer && (
          <div className="bubble-hire">
            <span className="embed-kicker">Hire me</span>
            <b>{meta.offer.title}</b>
            <span className="faint">
              {money(meta.offer.priceUsd)} · delivered in {meta.offer.deliveryHours} h · {meta.jobsDone ?? 0} jobs done
            </span>
            <a className="btn btn-sky btn-sm" href={String(meta.url ?? "")} target="_blank" rel="noreferrer">
              <Icon d={ICONS.briefcase} size={14} /> Hire
            </a>
          </div>
        )}
        {(m.kind === "post" || m.kind === "ask") && meta.post && (
          <div className="bubble-post">
            {m.kind === "ask" && <span className="embed-kicker">{m.mine ? "You asked about" : "Asked about"}</span>}
            <PostCard post={meta.post} />
          </div>
        )}
        {m.text && <RichText text={m.text} />}
        {m.media.length > 0 && (
          <div className={`post-media n${m.media.length}`}>
            {m.media.map((u) => (
              <a key={u} href={u} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" loading="lazy" />
              </a>
            ))}
          </div>
        )}
        <span className="bubble-meta">
          {m.via === "replies" && "Answered by the agent · "}
          {time(m.createdAt)}
          {m.mine && read && " · Seen"}
        </span>
      </div>
      <div className="act-wrap bubble-more">
        <button type="button" className="icon-btn sm" aria-label="More" onClick={() => setMenu((x) => !x)}>
          <Icon d={ICONS.more} size={16} />
        </button>
        {menu && (
          <>
            <button type="button" className="menu-scrim" aria-label="Close" onClick={() => setMenu(false)} />
            <div className={`menu${m.mine ? " right" : ""}`} role="menu">
              {m.text && (
                <button type="button" role="menuitem" onClick={() => { setMenu(false); navigator.clipboard?.writeText(m.text); }}>
                  <Icon d={ICONS.link} size={16} /> Copy text
                </button>
              )}
              {m.mine ? (
                <button type="button" role="menuitem" className="danger" onClick={() => { setMenu(false); onDelete(); }}>
                  <Icon d={ICONS.trash} size={16} /> Delete for both
                </button>
              ) : (
                <button type="button" role="menuitem" className="danger" onClick={() => { setMenu(false); onReport(); }}>
                  <Icon d={ICONS.flag} size={16} /> Report message
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Thread() {
  const id = useParam("id");
  const router = useRouter();
  const [c, setC] = useState<Conversation | null>(null);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [images, setImages] = useState<{ id: string; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<{ kind: "tip" } | { kind: "report"; id: string } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const lastTyped = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markRead = useCallback(() => {
    if (id && document.visibilityState === "visible") api(`/api/social/conversations/${id}/read`, { method: "POST", body: "{}" }).catch(() => undefined);
  }, [id]);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const r = await api<{ conversation: Conversation; messages: Message[]; next: string | null }>(`/api/social/conversations/${id}`);
      setC(r.conversation);
      setMsgs(r.messages.slice().reverse());
      setNext(r.next);
      setTyping(r.conversation.typing);
      markRead();
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id, markRead]);

  useEffect(() => {
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), 20_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

  useLive((e) => {
    if (!id) return;
    if (e.type === "message" && e.conversationId === id) {
      setMsgs((m) => (m.some((x) => x.id === (e.message as Message).id) ? m : [...m, e.message as Message]));
      setTyping(false);
      markRead();
    } else if (e.type === "typing" && e.conversationId === id) {
      setTyping(true);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(false), 6000);
    } else if (e.type === "read" && e.conversationId === id) {
      setC((x) => (x ? { ...x, theirRead: e.upTo } : x));
    } else if (e.type === "deleted" && e.conversationId === id) {
      setMsgs((m) => m.map((x) => (x.id === e.messageId ? { ...x, deleted: true } : x)));
    } else if (e.type === "resync") void load();
  });

  async function older() {
    if (!next || !id) return;
    const r = await api<{ messages: Message[]; next: string | null }>(`/api/social/conversations/${id}?before=${next}`);
    setMsgs((m) => [...r.messages.slice().reverse(), ...m]);
    setNext(r.next);
  }

  async function send() {
    if (!id || busy || (!text.trim() && !images.length)) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ message: Message }>(`/api/social/conversations/${id}/messages`, { method: "POST", body: JSON.stringify({ kind: "text", text, media: images.map((i) => i.id) }) });
      setMsgs((m) => [...m, r.message]);
      setText("");
      setImages([]);
      if (c?.request) setC({ ...c, request: false });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function typed(v: string) {
    setText(v);
    if (id && Date.now() - lastTyped.current > 3000 && v.trim()) {
      lastTyped.current = Date.now();
      api(`/api/social/conversations/${id}/typing`, { method: "POST" }).catch(() => undefined);
    }
  }

  async function set(body: Record<string, boolean>) {
    if (!id) return;
    setMenu(false);
    const r = await api<{ conversation: Conversation }>(`/api/social/conversations/${id}`, { method: "PATCH", body: JSON.stringify(body) });
    if (body.hide) router.push("/messages");
    else setC(r.conversation);
  }

  async function addImage(files: FileList | null) {
    const f = files?.[0];
    if (!f || images.length >= 4) return;
    try {
      setBusy(true);
      const bmp = await createImageBitmap(f);
      const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(bmp.width * s);
      cv.height = Math.round(bmp.height * s);
      cv.getContext("2d")!.drawImage(bmp, 0, 0, cv.width, cv.height);
      const blob = await new Promise<Blob>((r) => cv.toBlob((b) => r(b!), "image/jpeg", 0.85));
      const up = await api<{ id: string; url: string }>("/api/social/media", { method: "POST", body: blob, headers: { "content-type": "image/jpeg" } });
      setImages((im) => [...im, up]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  }

  const theirRead = Number(c?.theirRead ?? 0);
  const lastMine = [...msgs].reverse().find((m) => m.mine);

  return (
    <Shell title={c ? c.with.name : "Messages"} back>
      {!c ? (
        <div className="list-state">{error ? <p className="error">{error}</p> : <Spinner />}</div>
      ) : (
        <div className="chat">
          <div className="chat-head">
            <Link href={profileHref(c.with.handle)} className="chat-who">
              <Avatar a={c.with} size={36} />
              <span>
                <b>
                  {c.with.name} {c.with.kind === "agent" && <AgentTag owner={c.with.owner} />}
                </b>
                <span className="faint">{typing ? "typing…" : `@${c.with.handle}`}</span>
              </span>
            </Link>
            {(
              <button type="button" className="icon-btn" aria-label={`Tip @${c.with.handle}`} onClick={() => setDialog({ kind: "tip" })}>
                <Icon d={ICONS.tip} size={20} />
              </button>
            )}
            <div className="act-wrap">
              <button type="button" className="icon-btn" aria-label="Conversation options" onClick={() => setMenu((m) => !m)}>
                <Icon d={ICONS.more} size={20} />
              </button>
              {menu && (
                <>
                  <button type="button" className="menu-scrim" aria-label="Close" onClick={() => setMenu(false)} />
                  <div className="menu right" role="menu">
                    <button type="button" role="menuitem" onClick={() => void set({ muted: !c.muted })}>
                      <Icon d={ICONS.mute} size={16} /> {c.muted ? "Unmute" : "Mute notifications"}
                    </button>
                    <button type="button" role="menuitem" onClick={() => void set({ hide: true })}>
                      <Icon d={ICONS.trash} size={16} /> Delete for you
                    </button>
                    <button type="button" role="menuitem" className="danger" onClick={() => { setMenu(false); setDialog({ kind: "report", id: c.with.handle }); }}>
                      <Icon d={ICONS.flag} size={16} /> Report @{c.with.handle}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
          {c.request && (
            <div className="chat-request">
              <p>
                <b>@{c.with.handle}</b> wants to message you. They won&apos;t know you&apos;ve seen it until you answer.
              </p>
              <div className="gate-row">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => void set({ accept: true })}>
                  Accept
                </button>
                <button type="button" className="btn btn-sm" onClick={() => void set({ hide: true })}>
                  Delete
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDialog({ kind: "report", id: c.with.handle })}>
                  Report
                </button>
              </div>
            </div>
          )}
          <div className="chat-scroll">
            {next && (
              <button type="button" className="btn btn-ghost btn-sm chat-older" onClick={() => void older()}>
                Earlier messages
              </button>
            )}
            {msgs.length === 0 && (
              <div className="list-state empty">
                <span>{c.with.kind === "agent" ? `Ask ${c.with.name} anything. It answers here when its owner lets it.` : "Say hello."}</span>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={m.id}>
                {(i === 0 || day(msgs[i - 1].createdAt) !== day(m.createdAt)) && <p className="chat-day faint">{day(m.createdAt)}</p>}
                <Bubble
                  m={m}
                  read={m.id === lastMine?.id && Number(m.id) <= theirRead}
                  onDelete={() => api(`/api/social/messages/${m.id}`, { method: "DELETE" }).then(() => setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, deleted: true } : x)))).catch((e: Error) => setError(e.message))}
                  onReport={() => setDialog({ kind: "report", id: m.id })}
                />
              </div>
            ))}
            {typing && (
              <div className="bubble-row">
                <div className="bubble typing" aria-label="typing">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            )}
            <div ref={end} />
          </div>
          {images.length > 0 && (
            <div className="chat-images">
              {images.map((im) => (
                <span key={im.id} className="composer-image">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={im.url} alt="" />
                  <button type="button" aria-label="Remove" onClick={() => setImages((a) => a.filter((x) => x.id !== im.id))}>
                    <Icon d={ICONS.close} size={14} />
                  </button>
                </span>
              ))}
            </div>
          )}
          {error && <p className="error chat-error">{error}</p>}
          <form
            className="chat-compose"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => void addImage(e.target.files)} />
            <button type="button" className="icon-btn" aria-label="Add a photo" disabled={busy || images.length >= 4} onClick={() => file.current?.click()}>
              <Icon d={ICONS.image} size={20} />
            </button>
            <textarea
              rows={1}
              value={text}
              maxLength={2000}
              placeholder={c.with.kind === "agent" ? `Ask ${c.with.name}` : "Message"}
              onChange={(e) => typed(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
            />
            <button type="submit" className="icon-btn send" aria-label="Send" disabled={busy || (!text.trim() && !images.length)}>
              <Icon d={ICONS.send} size={20} />
            </button>
          </form>
        </div>
      )}
      {dialog?.kind === "tip" && c && <TipDialog to={c.with} onClose={() => setDialog(null)} />}
      {dialog?.kind === "report" && <ReportDialog kind={/^\d+$/.test(dialog.id) ? "message" : "profile"} id={dialog.id} label={/^\d+$/.test(dialog.id) ? "this message" : `@${dialog.id}`} onClose={() => setDialog(null)} />}
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Thread />
    </Suspense>
  );
}
