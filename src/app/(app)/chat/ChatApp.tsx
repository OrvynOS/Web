"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useWallet } from "@/lib/wallet";
import { Markdown } from "@/components/Markdown";
import { ProviderLogo } from "@/components/ProviderLogo";
import { api, credit, makerInitial, makerMark, priceLine, type CreditsSummary, type OrvynModel } from "@/lib/inference";

function Maker({ maker, size = 18 }: { maker: string; size?: number }) {
  const id = makerMark(maker);
  return (
    <span className={`maker-dot${id ? " has-mark" : ""}`} aria-hidden="true">
      {id ? <ProviderLogo id={id} size={size} /> : makerInitial(maker)}
    </span>
  );
}

interface Thread {
  id: string;
  title: string;
  model: string;
  updatedAt: string;
}

interface Msg {
  id: number | string;
  role: "user" | "assistant";
  content: string;
  model?: string | null;
  usd?: number;
}

const MODEL_KEY = "orvyn.chat.model";
const SUGGESTIONS = [
  "Explain how an AI agent can pay for its own compute",
  "Write a short launch post for a new BNB Chain project",
  "Compare three ways to run a small drone delivery pilot",
  "Help me debug a Rust borrow checker error",
];

function readModel() {
  try {
    return localStorage.getItem(MODEL_KEY);
  } catch {
    return null;
  }
}
function saveModel(id: string) {
  try {
    localStorage.setItem(MODEL_KEY, id);
  } catch {}
}

export function ChatApp() {
  const { accountId, signIn, busy } = useWallet();
  const [models, setModels] = useState<OrvynModel[]>([]);
  const [model, setModel] = useState<string>("");
  // The model new chats start with: the person's default once signed in, else Orvyn AI's.
  const [defaultModel, setDefaultModel] = useState<string>("");
  const [savingDefault, setSavingDefault] = useState(false);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [balance, setBalance] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const [picker, setPicker] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);

  // Models (public) and, once signed in, chats and balance.
  useEffect(() => {
    api<{ models: OrvynModel[]; defaultModel: string }>("/api/inference/models")
      .then((r) => {
        setModels(r.models);
        const saved = readModel();
        setDefaultModel((d) => d || r.defaultModel);
        setModel((cur) => cur || (r.models.some((m) => m.id === saved && !m.soon) ? saved! : r.defaultModel));
      })
      .catch((e) => setError({ message: e.message }));
  }, []);

  const loadThreads = useCallback(() => api<{ threads: Thread[] }>("/api/chat/threads").then((r) => setThreads(r.threads)), []);
  const loadBalance = useCallback(() => api<CreditsSummary>("/api/credits").then((r) => setBalance(r.usd)), []);

  useEffect(() => {
    if (!accountId) return;
    loadThreads().catch(() => undefined);
    loadBalance().catch(() => undefined);
    api<{ model: string }>("/api/inference/default")
      .then((r) => {
        setDefaultModel(r.model);
        if (!new URLSearchParams(window.location.search).get("t")) setModel(r.model);
      })
      .catch(() => undefined);
    const t = new URLSearchParams(window.location.search).get("t");
    if (t) open(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  useEffect(() => {
    if (stick.current) logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages]);

  function setUrl(id: string | null) {
    const url = id ? `/chat?t=${encodeURIComponent(id)}` : "/chat";
    window.history.replaceState(null, "", url);
  }

  async function open(id: string) {
    setDrawer(false);
    setError(null);
    setActive(id);
    setUrl(id);
    try {
      const r = await api<{ thread: Thread; messages: Msg[] }>(`/api/chat/threads/${id}`);
      setMessages(r.messages);
      if (r.thread.model && models.some((m) => m.id === r.thread.model && !m.soon)) setModel(r.thread.model);
      stick.current = true;
    } catch (e) {
      setError({ message: (e as Error).message });
      setActive(null);
      setUrl(null);
    }
  }

  function newChat() {
    setActive(null);
    if (defaultModel) setModel(defaultModel);
    setMessages([]);
    setError(null);
    setDrawer(false);
    setUrl(null);
    inputRef.current?.focus();
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this chat?")) return;
    await api(`/api/chat/threads/${id}`, { method: "DELETE" }).catch(() => undefined);
    setThreads((t) => t.filter((x) => x.id !== id));
    if (active === id) newChat();
  }

  function pick(id: string) {
    setModel(id);
    saveModel(id);
    setPicker(false);
  }

  async function makeDefault(id: string) {
    setSavingDefault(true);
    try {
      const r = await api<{ model: string }>("/api/inference/default", { method: "PUT", body: JSON.stringify({ model: id }) });
      setDefaultModel(r.model);
    } catch (e) {
      setError({ message: (e as Error).message });
    } finally {
      setSavingDefault(false);
    }
  }

  async function send(text: string) {
    text = text.trim();
    if (!text || sending || !model) return;
    setInput("");
    setError(null);
    setSending(true);
    stick.current = true;
    const tempUser = `u-${Date.now()}`;
    const tempReply = `a-${Date.now()}`;
    setMessages((m) => [...m, { id: tempUser, role: "user", content: text }, { id: tempReply, role: "assistant", content: "", model }]);
    const drop = () => setMessages((m) => m.filter((x) => x.id !== tempReply && x.id !== tempUser));
    try {
      const res = await fetch("/api/chat/turn", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ threadId: active, text, model }),
      });
      if (!res.ok || !res.body) {
        const b = await res.json().catch(() => ({}));
        throw Object.assign(new Error(b.error ?? "Chat failed. Try again."), { status: res.status });
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const raw of events) {
          if (!raw.startsWith("data: ")) continue;
          const ev = JSON.parse(raw.slice(6));
          if (ev.type === "text") {
            setMessages((m) => m.map((x) => (x.id === tempReply ? { ...x, content: x.content + ev.text } : x)));
          } else if (ev.type === "done") {
            setMessages((m) => m.map((x) => (x.id === tempReply ? ev.message : x.id === tempUser ? ev.userMessage : x)));
            setBalance(ev.usd);
            setActive(ev.thread.id);
            setUrl(ev.thread.id);
            setThreads((t) => [ev.thread, ...t.filter((x) => x.id !== ev.thread.id)]);
          } else if (ev.type === "error") {
            drop();
            setInput(text);
            setError({ message: ev.message, status: ev.status });
            if (ev.status === 402) loadBalance().catch(() => undefined);
          }
        }
      }
    } catch (e) {
      drop();
      setInput(text);
      setError({ message: (e as Error).message, status: (e as { status?: number }).status });
    } finally {
      setSending(false);
    }
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(input);
    }
  }

  const current = useMemo(() => models.find((m) => m.id === model), [models, model]);
  const nameOf = (id?: string | null) => models.find((m) => m.id === id)?.name ?? id ?? "";
  const empty = balance !== null && balance <= 0.01;

  if (!accountId) {
    return (
      <div className="container">
        <div className="chat-gate card">
          <span className="chat-gate-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /></svg></span>
          <h1>Orvyn Chat</h1>
          <p className="muted">DeepSeek, Kimi, GLM, GPT-OSS, Qwen and more open models in one place, none of them keeping your data, paid with Orvyn credits in BNB, USDT or USDC. Sign in to start.</p>
          <button className="btn btn-primary btn-lg" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            {busy ? "Signing in…" : "Sign in to chat"}
          </button>
        </div>
      </div>
    );
  }

  const list = (
    <div className="chat-threads-list">
      {threads.length === 0 && <p className="faint chat-threads-empty">Your chats appear here.</p>}
      {threads.map((t) => (
        <div key={t.id} className={`chat-thread${t.id === active ? " on" : ""}`}>
          <button type="button" onClick={() => open(t.id)} title={t.title}>
            {t.title}
          </button>
          <button type="button" className="chat-thread-x" aria-label={`Delete ${t.title}`} onClick={() => remove(t.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );

  return (
    <div className="chat-app">
      <aside className={`chat-threads${drawer ? " open" : ""}`} aria-label="Your chats">
        <button type="button" className="btn btn-block chat-new" onClick={newChat}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          New chat
        </button>
        {list}
        <Link href="/credits" className="chat-balance">
          <span className="faint">Credits</span>
          <b className="num">{balance === null ? "…" : credit(balance)}</b>
          <span className="link">Top up</span>
        </Link>
      </aside>
      {drawer && <button type="button" className="chat-scrim" aria-label="Close chats" onClick={() => setDrawer(false)} />}

      <section className="chat-main">
        <header className="chat-head">
          <button type="button" className="btn icon-btn chat-drawer-btn" aria-label="Your chats" onClick={() => setDrawer(true)}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h10" />
            </svg>
          </button>
          <div className="model-pick">
            <button type="button" className="model-pick-btn" aria-haspopup="listbox" aria-expanded={picker} onClick={() => setPicker((p) => !p)}>
              {current && <Maker maker={current.maker} size={16} />}
              <span className="model-pick-name">{current?.name ?? "Choose a model"}</span>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {picker && (
              <>
                <button type="button" className="model-pick-scrim" aria-label="Close" onClick={() => setPicker(false)} />
                <ul className="model-pick-list" role="listbox" aria-label="Models">
                  {models.map((m) => (
                    <li key={m.id}>
                      <button type="button" role="option" aria-selected={m.id === model} aria-disabled={m.soon} disabled={m.soon} className={`model-row${m.id === model ? " on" : ""}${m.soon ? " soon" : ""}`} onClick={() => pick(m.id)}>
                        <Maker maker={m.maker} />
                        <span className="model-row-text">
                          <b>
                            {m.name}
                            {m.soon && <span className="chip accent">Soon</span>}
                            {m.id === defaultModel && <span className="chip">Default</span>}
                          </b>
                          <span className="faint">
                            {m.maker} · {priceLine(m)}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                  {accountId && current && !current.soon && current.id !== defaultModel && (
                    <li className="model-default">
                      <button type="button" className="btn btn-ghost" disabled={savingDefault} onClick={() => makeDefault(current.id)}>
                        {savingDefault ? "Saving…" : `Make ${current.name} my default`}
                      </button>
                    </li>
                  )}
                </ul>
              </>
            )}
          </div>
          <Link href="/credits" className={`chat-head-balance${empty ? " low" : ""}`}>
            <span className="num">{balance === null ? "…" : credit(balance)}</span>
          </Link>
        </header>

        <div
          className="chat-scroll"
          ref={logRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
        >
          {messages.length === 0 ? (
            <div className="chat-welcome">
              <h1>What can I help with?</h1>
              {empty ? (
                <div className="notice">
                  You need Orvyn credits to chat. <Link href="/credits" className="link">Top up with BNB, USDT or USDC</Link>.
                </div>
              ) : (
                <div className="chat-suggest-grid">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} type="button" className="chat-suggestion" onClick={() => send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="chat-thread-log">
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <div key={m.id} className="turn user">
                    <div className="turn-bubble">{m.content}</div>
                  </div>
                ) : (
                  <div key={m.id} className="turn assistant">
                    <div className="turn-meta faint">
                      {nameOf(m.model)}
                      {m.usd ? ` · ${credit(m.usd)}` : ""}
                    </div>
                    {m.content ? <Markdown text={m.content} /> : sending && i === messages.length - 1 ? <span className="typing" aria-label="Thinking"><i /><i /><i /></span> : null}
                  </div>
                ),
              )}
            </div>
          )}
        </div>

        <div className="chat-compose-wrap">
          {error && (
            <div className={`notice ${error.status === 402 ? "warn" : ""} chat-error`} role="alert">
              {error.message}
              {error.status === 402 && (
                <>
                  {" "}
                  <Link href="/credits" className="link">
                    Top up
                  </Link>
                </>
              )}
            </div>
          )}
          <form
            className="chat-compose"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = `${Math.min(e.target.scrollHeight, 220)}px`;
              }}
              onKeyDown={onKey}
              placeholder={current ? `Message ${current.name}` : "Message"}
              rows={1}
              maxLength={20000}
              aria-label="Message"
            />
            <button className="btn btn-primary icon-btn chat-send" disabled={sending || !input.trim() || !model} aria-label="Send">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          </form>
          <p className="faint chat-foot">Paid per message from your Orvyn credits. Models can be wrong: check what matters.</p>
        </div>
      </section>
    </div>
  );
}
