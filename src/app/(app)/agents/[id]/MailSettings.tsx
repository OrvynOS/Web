"use client";

import { useCallback, useEffect, useState } from "react";

interface Settings {
  address: string | null;
  enabled: boolean;
  displayName: string | null;
  defaultDisplayName: string;
  blocked: string[];
  forwardToOwner: boolean;
  forwardTo: string | null;
}

/** Owner-only: the mailbox's own settings (on/off, sender name, blocked senders, forwarding). */
export function MailSettings({ agentId, autoReplyInstalled }: { agentId: string; autoReplyInstalled: boolean }) {
  const [s, setS] = useState<Settings | null>(null);
  const [name, setName] = useState("");
  const [blocked, setBlocked] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/agents/${agentId}/mail/settings`);
    if (!res.ok) return;
    const body = (await res.json()) as Settings;
    setS(body);
    setName(body.displayName ?? "");
    setBlocked(body.blocked.join("\n"));
  }, [agentId]);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  async function save(patch: Partial<Settings>, done: string) {
    setNote(null);
    setError(null);
    const res = await fetch(`/api/agents/${agentId}/mail/settings`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) });
    if (!res.ok) return setError((await res.json().catch(() => null))?.error ?? "Couldn't save.");
    setNote(done);
    await load();
  }

  if (!s) return null;
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <h2 style={{ margin: 0 }}>Email settings</h2>

      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input type="checkbox" checked={s.enabled} onChange={(e) => void save({ enabled: e.target.checked }, e.target.checked ? "Mailbox on." : "Mailbox off: new mail is refused.")} />
        Receive email{s.address ? ` at ${s.address}` : ""}
      </label>

      <div className="field" style={{ margin: 0 }}>
        <label htmlFor="mail-name">Sender name</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input id="mail-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={s.defaultDisplayName} maxLength={64} />
          <button type="button" className="btn" onClick={() => void save({ displayName: name || null }, "Sender name saved.")}>
            Save
          </button>
        </div>
      </div>

      <label style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <input
          type="checkbox"
          checked={s.forwardToOwner}
          disabled={!s.forwardTo && !s.forwardToOwner}
          onChange={(e) => void save({ forwardToOwner: e.target.checked }, e.target.checked ? `New mail is copied to ${s.forwardTo}.` : "Forwarding off.")}
        />
        <span>
          Forward new mail to {s.forwardTo ?? "your email"}
          {!s.forwardTo && <span className="faint"> (sign in with email to add one)</span>}
        </span>
      </label>

      <div className="field" style={{ margin: 0 }}>
        <label htmlFor="mail-blocked">Blocked senders</label>
        <textarea id="mail-blocked" value={blocked} onChange={(e) => setBlocked(e.target.value)} rows={3} placeholder={"spammer@example.com\nexample.net"} />
        <span className="faint">One address or domain per line. Their mail goes to Spam and the agent never sees it.</span>
        <button type="button" className="btn" style={{ alignSelf: "flex-start" }} onClick={() => void save({ blocked: blocked.split(/[\s,]+/).filter(Boolean) }, "Blocked senders saved.")}>
          Save blocked senders
        </button>
      </div>

      <p className="faint" style={{ margin: 0 }}>
        {autoReplyInstalled
          ? "The agent answers new mail itself (Orvyn Mail plugin): change how under Manage → Bliss plugins."
          : "The agent doesn't answer mail itself: install the Orvyn Mail plugin under Manage to let it."}
      </p>
      {note && <p className="faint" style={{ margin: 0 }}>{note}</p>}
      {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
    </div>
  );
}
