"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useWallet } from "@/lib/wallet";
import type { PublicAgent } from "@/lib/api-types";
import { PlatformLogo } from "@/components/PlatformLogo";
import { TitleIcon } from "@/components/Ico";

interface Message {
  role: "user" | "assistant" | "tool";
  content: string;
}

interface Holder {
  allowed: boolean;
  balance: number;
  reason: string | null;
}

const TOOL_LABELS: Record<string, string> = {
  get_token_stats: "Checking token stats",
  get_token_activity: "Reading token activity",
  get_perp_candles: "Loading candles",
  get_orderbook: "Reading the order book",
  get_agent_portfolio: "Checking the treasury",
  web_search: "Searching the web",
};

export function Chat({ agent }: { agent: PublicAgent }) {
  const { accountId, signIn, busy } = useWallet();
  const [holder, setHolder] = useState<Holder | null>(null);
  const [quota, setQuota] = useState<{ remaining: number; limit: number } | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!accountId) return;
    const res = await fetch(`/api/agents/${agent.id}/chat`);
    const body = await res.json();
    if (!res.ok) return setError(body.error);
    setHolder(body.holder);
    setQuota(body.quota);
    setMessages(body.messages);
  }, [accountId, agent.id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setError(null);
    setSending(true);
    setMessages((m) => [...m, { role: "user", content: text }, { role: "assistant", content: "" }]);

    const appendAssistant = (chunk: string) =>
      setMessages((m) => {
        const next = [...m];
        const last = next[next.length - 1];
        if (last?.role === "assistant") next[next.length - 1] = { ...last, content: last.content + chunk };
        else next.push({ role: "assistant", content: chunk });
        return next;
      });

    try {
      const res = await fetch(`/api/agents/${agent.id}/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      if (!res.ok || !res.body) throw new Error((await res.json()).error ?? "chat failed");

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
          const event = JSON.parse(raw.slice(6));
          if (event.type === "text") appendAssistant(event.text);
          else if (event.type === "tool")
            setMessages((m) => {
              const next = [...m];
              const tool: Message = { role: "tool", content: `${TOOL_LABELS[event.name] ?? event.name}…` };
              // Keep the streaming assistant bubble last.
              const last = next[next.length - 1];
              if (last?.role === "assistant" && !last.content) next.splice(next.length - 1, 0, tool);
              else next.push(tool, { role: "assistant", content: "" });
              return next;
            });
          else if (event.type === "error") setError(event.message);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setMessages((m) => m.filter((msg) => msg.role !== "assistant" || msg.content.trim()));
      setSending(false);
      setQuota((q) => (q ? { ...q, remaining: Math.max(0, q.remaining - 1) } : q));
    }
  }

  // Agents without a token (by choice) chat with anyone signed in; token agents with holders.
  const tokenless = !agent.tokenAddress && agent.launchpad === "none";
  const open = Boolean((agent.tokenAddress || tokenless) && accountId && !(holder && !holder.allowed));
  const buyUrl = agent.launchpad === "flap" ? `https://flap.sh/bnb/${agent.tokenAddress}` : `https://four.meme/token/${agent.tokenAddress}`;
  return (
    <div className={`card chat${open ? " open" : ""}`}>
      <div className="card-head">
        <h2 className="h-ic"><TitleIcon n="chat" />{tokenless ? "Chat" : "Holder chat"}</h2>
        <span className="faint">{quota && typeof quota.remaining === "number" ? `${quota.remaining}/${quota.limit} left this hour` : agent.aiModel}</span>
      </div>
      {!agent.tokenAddress && !tokenless ? (
        <p className="muted">Chat opens once the token is live.</p>
      ) : !accountId ? (
        <>
          <p className="muted" style={{ marginTop: 0 }}>
            {tokenless ? (
              <>Ask {agent.name} about its work, treasury and markets. Connect your wallet to chat.</>
            ) : (
              <>Holders of ${agent.symbol} can ask {agent.name} about its trades, treasury and markets. Connect your wallet to check your balance.</>
            )}
          </p>
          <button className="btn btn-primary btn-block" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            Connect wallet to chat
          </button>
        </>
      ) : holder && !holder.allowed ? (
        <div className="notice">
          {holder.reason}.{" "}
          <a href={buyUrl} target="_blank" rel="noreferrer" className="platform link">
            <PlatformLogo id={agent.launchpad} size={16} />
            Buy ${agent.symbol} on {agent.launchpad === "flap" ? "Flap" : agent.launchpad === "orvyn" ? "PancakeSwap" : "four.meme"}
          </a>
        </div>
      ) : (
        <>
          <div className="chat-log" ref={logRef}>
            {messages.length === 0 && (
              <div className="chat-suggest">
                <span className="faint">Try asking</span>
                {[tokenless ? "What are you working on?" : `How is $${agent.symbol} doing today?`, "What positions are you in and why?", "What are BTC and ETH funding rates?"].map((q) => (
                  <button key={q} type="button" className="btn btn-sm" onClick={() => setInput(q)}>
                    {q}
                  </button>
                ))}
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role}`}>
                {m.content || (sending && i === messages.length - 1 ? "…" : "")}
              </div>
            ))}
          </div>
          {error && <p className="error">{error}</p>}
          <form className="chat-input" onSubmit={send}>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about markets…" maxLength={2000} disabled={sending} />
            <button className="btn btn-primary" disabled={sending || !input.trim()}>
              Send
            </button>
          </form>
        </>
      )}
    </div>
  );
}
