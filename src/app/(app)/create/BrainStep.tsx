"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { AiProviderPicker, type AiChoice } from "@/components/AiProviderPicker";

interface OrvynModel {
  id: string;
  name: string;
  maker: string;
  inputPerMillion?: number;
  outputPerMillion?: number;
  tools?: boolean;
  soon?: boolean;
}

/**
 * The agent's brain. Orvyn AI is one click: Orvyn creates an API key for this agent (paid from
 * your Orvyn credits) and you pick an open model. Or bring your own provider key for frontier
 * models (Claude, GPT, Gemini, Grok).
 */
export function BrainStep({ value, onChange, agentName }: { value: AiChoice | null; onChange: (v: AiChoice | null) => void; agentName: string }) {
  const { accountId, signIn } = useWallet();
  const [mode, setMode] = useState<"orvyn" | "own">(value && value.provider !== "orvyn" ? "own" : "orvyn");
  const [models, setModels] = useState<OrvynModel[]>([]);
  const [model, setModel] = useState(value?.provider === "orvyn" ? value.model : "");
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/inference/models")
      .then((r) => r.json())
      .then((r: { models: OrvynModel[]; defaultModel: string }) => {
        const usable = r.models.filter((m) => !m.soon && m.tools !== false);
        setModels(usable);
        setModel((m) => m || r.defaultModel);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!accountId) return;
    fetch("/api/inference/default")
      .then((r) => (r.ok ? r.json() : null))
      .then((r: { model: string } | null) => r && setModel((m) => (value?.provider === "orvyn" ? m : r.model)))
      .catch(() => undefined);
    fetch("/api/credits")
      .then((r) => (r.ok ? r.json() : null))
      .then((r: { usd: number } | null) => r && setBalance(r.usd))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  const connected = value?.provider === "orvyn" && Boolean(value.apiKey);
  const current = models.find((m) => m.id === model);

  async function useOrvyn() {
    setBusy(true);
    setError(null);
    try {
      if (!accountId) await signIn();
      const res = await fetch("/api/inference/keys", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: `Agent · ${agentName || "new agent"}`.slice(0, 60) }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Couldn't create an Orvyn AI key.");
      onChange({ provider: "orvyn", model, apiKey: body.secret });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="cw-choice" role="radiogroup" aria-label="Brain">
        <button type="button" role="radio" aria-checked={mode === "orvyn"} className={`cw-option${mode === "orvyn" ? " on" : ""}`} onClick={() => setMode("orvyn")}>
          <b>Orvyn AI</b>
          <span>No key needed. Open models with zero data retention, paid from your Orvyn credits.</span>
          <em className="chip accent">Recommended</em>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={mode === "own"}
          className={`cw-option${mode === "own" ? " on" : ""}`}
          onClick={() => {
            setMode("own");
            if (value?.provider === "orvyn") onChange(null);
          }}
        >
          <b>Your own key</b>
          <span>Claude, GPT, Gemini, Grok or any provider you already pay for.</span>
        </button>
      </div>

      {mode === "orvyn" ? (
        <div className="stack" style={{ gap: 12 }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="cw-model">Model</label>
            <select
              id="cw-model"
              value={model}
              onChange={(e) => {
                setModel(e.target.value);
                if (connected) onChange({ ...value!, model: e.target.value });
              }}
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.maker}
                  {m.inputPerMillion !== undefined ? ` · $${m.inputPerMillion} / $${m.outputPerMillion} per 1M tokens` : ""}
                </option>
              ))}
            </select>
            <span className="faint">Every model here can use tools, which an agent needs. You can change it later from the agent&apos;s page.</span>
          </div>
          {connected ? (
            <p className="cw-ok">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m5 12 5 5 9-10" />
              </svg>
              Orvyn AI is ready on {current?.name ?? model}. A key for this agent was created; it&apos;s listed on your Credits page.
            </p>
          ) : (
            <button type="button" className="btn btn-primary" onClick={useOrvyn} disabled={busy || !model} style={{ alignSelf: "flex-start" }}>
              {busy ? "Setting up…" : accountId ? "Use Orvyn AI" : "Connect wallet and use Orvyn AI"}
            </button>
          )}
          {balance !== null && (
            <p className={balance <= 0 ? "error" : "faint"} style={{ margin: 0 }}>
              Your Orvyn credits: ${balance.toFixed(2)}.{" "}
              {balance <= 0 ? "Top up before the agent starts working, or it can't think. " : ""}
              <a href="/credits" target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
                Top up
              </a>
            </p>
          )}
        </div>
      ) : (
        <AiProviderPicker value={value} onChange={onChange} />
      )}
      {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
    </div>
  );
}
