"use client";

import { useState, type FormEvent } from "react";
import { useWallet } from "@/lib/wallet";
import { AiProviderPicker, type AiChoice } from "@/components/AiProviderPicker";
import { everyLabel } from "@/components/format";
import type { PublicAgent } from "@/lib/api-types";
import { TitleIcon } from "@/components/Ico";

export function OwnerPanel({ agent, onSaved }: { agent: PublicAgent; onSaved: () => void }) {
  const { accountId } = useWallet();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [ai, setAi] = useState<AiChoice | null>(null);

  if (accountId !== agent.ownerAccountId) {
    return (
      <div className="card">
        <h2 className="h-ic"><TitleIcon n="bot" />Copilot</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          {agent.autopilotEnabled ? `On, ${everyLabel(agent.autopilotIntervalMin)}.` : "Off."} Limits come from the agent&apos;s capabilities
          and are enforced in code.
        </p>
        {agent.strategy && <p className="faint" style={{ whiteSpace: "pre-wrap" }}>{agent.strategy}</p>}
        <p className="faint" style={{ marginBottom: 0 }}>
          Model: {agent.aiModel} ({agent.aiProvider})
        </p>
      </div>
    );
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    setSaving(true);
    setMessage(null);
    const res = await fetch(`/api/agents/${agent.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        autopilotEnabled: f.get("autopilotEnabled") === "on",
        autopilotIntervalMin: Number(f.get("autopilotInterval")),
        persona: String(f.get("persona")),
        strategy: String(f.get("strategy")),
        minHoldingTokens: Number(f.get("minHolding")),
        gasReserveBnb: Number(f.get("gasReserveBnb")),
        chatMessagesPerHour: Number(f.get("chatPerHour")),
        rateLimitPerMinute: Number(f.get("rateLimit")),
        ...(ai ? { ai } : {}),
      }),
    });
    const body = await res.json();
    setSaving(false);
    setMessage(res.ok ? "Saved." : body.error);
    if (res.ok) {
      setAi(null);
      onSaved();
    }
  }

  return (
    <form className="card" onSubmit={save}>
      <h2 className="h-ic"><TitleIcon n="sliders" />Creator controls</h2>
      <div className="field" style={{ flexDirection: "row", alignItems: "center" }}>
        <input id="autopilotEnabled" name="autopilotEnabled" type="checkbox" defaultChecked={agent.autopilotEnabled} style={{ width: "auto" }} />
        <label htmlFor="autopilotEnabled">Copilot: let the agent act with its capabilities</label>
      </div>
      <div className="field">
        <label htmlFor="autopilotInterval">Copilot every (minutes)</label>
        <input id="autopilotInterval" name="autopilotInterval" type="number" min={1} max={180} defaultValue={agent.autopilotIntervalMin} />
      </div>
      <div className="field">
        <label>AI model</label>
        <p className="faint" style={{ margin: "0 0 8px" }}>
          Now: <b>{agent.aiModel}</b> on {agent.aiProvider}
          {agent.aiKeyHint ? ` · key ${agent.aiKeyHint}` : ""}. To change model, provider or key, verify below, then save.
        </p>
        <AiProviderPicker
          value={{ provider: agent.aiProvider, model: agent.aiModel, apiKey: "" }}
          onChange={setAi}
          agentId={agent.id}
          keyHint={agent.aiKeyHint}
        />
      </div>
      <div className="field">
        <label htmlFor="strategy">Strategy</label>
        <textarea id="strategy" name="strategy" defaultValue={agent.strategy} maxLength={4000} />
      </div>
      <div className="field">
        <label htmlFor="persona">Persona</label>
        <textarea id="persona" name="persona" defaultValue={agent.persona} maxLength={2000} />
      </div>
      <div className="row">
        <div className="field">
          <label htmlFor="minHolding">Tokens to chat</label>
          <input id="minHolding" name="minHolding" type="number" min={0} step="any" defaultValue={agent.minHoldingTokens} />
        </div>
        <div className="field">
          <label htmlFor="gasReserveBnb">BNB kept for gas</label>
          <input id="gasReserveBnb" name="gasReserveBnb" type="number" min={0.002} step="0.001" defaultValue={agent.gasReserveBnb} />
        </div>
        <div className="field">
          <label htmlFor="chatPerHour">Chats / holder / hour</label>
          <input id="chatPerHour" name="chatPerHour" type="number" min={1} max={500} defaultValue={agent.chatMessagesPerHour} />
        </div>
        <div className="field">
          <label htmlFor="rateLimit">Agent service limit (requests/min)</label>
          <input id="rateLimit" name="rateLimit" type="number" min={1} max={600} defaultValue={agent.rateLimitPerMinute ?? 60} />
        </div>
      </div>
      <p className="faint" style={{ marginTop: 0 }}>
        The service limit caps all requests to this agent&apos;s web instance per minute; the chat limit is per holder per hour. Both
        protect your AI key and hosting.
      </p>
      <button className="btn btn-primary" disabled={saving}>
        {saving ? "Saving…" : "Save"}
      </button>
      {message && <p className="faint">{message}</p>}
    </form>
  );
}
