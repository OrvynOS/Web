"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { TitleIcon } from "@/components/Ico";

interface TelegramView {
  connected: boolean;
  username?: string;
  link?: string;
  mode?: "owner" | "everyone";
  ownerLinked?: boolean;
}

/** The owner connects their own Telegram bot, and the agent answers there as in holder chat. */
export function TelegramPanel({ agentId, agentName }: { agentId: string; agentName: string }) {
  const url = `/api/agents/${agentId}/telegram`;
  const [view, setView] = useState<TelegramView | null>(null);
  const [token, setToken] = useState("");
  const [mode, setMode] = useState<"owner" | "everyone">("owner");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const [ownerLink, setOwnerLink] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((v: TelegramView | null) => v && setView(v))
      .catch(() => undefined);
  }, [url]);
  useEffect(load, [load]);

  async function send(method: string, path: string, body?: unknown) {
    setBusy(true);
    setNote(null);
    const res = await fetch(path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    const out = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) {
      setNote({ text: out?.error ?? "Something went wrong. Try again.", ok: false });
      return null;
    }
    return out;
  }

  async function connect(e: FormEvent) {
    e.preventDefault();
    const out = await send("POST", url, { token, mode });
    if (out) {
      setToken("");
      setView(out);
      setNote({ text: `Connected @${out.username}.${mode === "owner" ? " Now link your own chat below." : ""}`, ok: true });
    }
  }

  async function linkMine() {
    const out = await send("POST", `${url}/link`, {});
    if (out) {
      setOwnerLink(out.url);
      window.open(out.url, "_blank", "noopener");
    }
  }

  if (!view) return null;
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <div>
        <h2 className="h-ic" style={{ margin: 0 }}><TitleIcon n="send" />Telegram</h2>
        <p className="muted" style={{ margin: "4px 0 0" }}>
          Talk to {agentName} on Telegram through your own bot. It answers like holder chat: it looks things up, and it can&apos;t trade or move funds from Telegram.
        </p>
      </div>
      {note && (
        <p className={note.ok ? "faint" : "error"} style={{ margin: 0 }} role="status">
          {note.text}
        </p>
      )}
      {view.connected ? (
        <>
          <dl className="kv">
            <div>
              <dt>Bot</dt>
              <dd>
                <a className="link" href={view.link} target="_blank" rel="noreferrer">
                  @{view.username}
                </a>
              </dd>
            </div>
            <div>
              <dt>Talks to</dt>
              <dd>{view.mode === "everyone" ? "Anyone who messages it" : view.ownerLinked ? "Only you" : "Only you (link your chat)"}</dd>
            </div>
          </dl>
          {view.mode === "owner" && (
            <div className="stack" style={{ gap: 6 }}>
              <div>
                <button type="button" className={view.ownerLinked ? "btn" : "btn btn-primary"} onClick={linkMine} disabled={busy}>
                  {view.ownerLinked ? "Link another chat of yours" : "Link my Telegram chat"}
                </button>
              </div>
              <span className="faint">Opens the bot in Telegram with a one-time link (good for 15 minutes). Press Start there.</span>
              {ownerLink && (
                <span className="faint">
                  Didn&apos;t open?{" "}
                  <a className="link" href={ownerLink} target="_blank" rel="noreferrer">
                    Open it here
                  </a>
                  .
                </span>
              )}
            </div>
          )}
          <div className="field">
            <label htmlFor="tg-mode">Who it talks to</label>
            <select
              id="tg-mode"
              value={view.mode}
              disabled={busy}
              onChange={async (e) => {
                const out = await send("PATCH", url, { mode: e.target.value });
                if (out) setView(out);
              }}
            >
              <option value="owner">Only me</option>
              <option value="everyone">Anyone who messages it</option>
            </select>
            <span className="faint">With anyone, each chat gets your chat limit per hour, and it runs on your AI key.</span>
          </div>
          <div>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={async () => {
                if (!confirm(`Disconnect @${view.username}? The bot stops answering. You can connect it again with its token.`)) return;
                if (await send("DELETE", url)) {
                  setView({ connected: false });
                  setOwnerLink(null);
                }
              }}
            >
              Disconnect
            </button>
          </div>
        </>
      ) : (
        <form className="stack" style={{ gap: 10 }} onSubmit={connect}>
          <ol className="faint" style={{ margin: 0, paddingLeft: 18 }}>
            <li>
              In Telegram, open{" "}
              <a className="link" href="https://t.me/BotFather" target="_blank" rel="noreferrer">
                @BotFather
              </a>{" "}
              and send <code>/newbot</code>.
            </li>
            <li>Choose its name and username. BotFather replies with a token.</li>
            <li>Paste the token here. Orvyn keeps it encrypted and never shows it again.</li>
          </ol>
          <div className="field">
            <label htmlFor="tg-token">Bot token</label>
            <input id="tg-token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="123456789:AA…" />
          </div>
          <div className="field">
            <label htmlFor="tg-start-mode">Who it talks to</label>
            <select id="tg-start-mode" value={mode} onChange={(e) => setMode(e.target.value as "owner" | "everyone")}>
              <option value="owner">Only me</option>
              <option value="everyone">Anyone who messages it</option>
            </select>
          </div>
          <div>
            <button className="btn btn-primary" disabled={busy || token.trim().length < 20}>
              {busy ? "Connecting…" : "Connect bot"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
