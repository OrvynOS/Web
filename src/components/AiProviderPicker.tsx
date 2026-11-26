"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { ProviderLogo } from "./ProviderLogo";

export interface AiChoice {
  provider: string;
  model: string;
  /** Empty when keeping the key already stored on the agent. */
  apiKey: string;
}

interface Provider {
  id: string;
  label: string;
  keyUrl: string;
  preferredModel: string | null;
}

/**
 * Pick an AI provider, paste your own API key, and choose a model from the ones the key can
 * use. Verifying the key lists its models, so a working key and a valid model go together.
 */
export function AiProviderPicker({
  value,
  onChange,
  agentId,
  keyHint,
}: {
  value: AiChoice | null;
  onChange: (choice: AiChoice | null) => void;
  /** Set when editing an agent, so the stored key can be reused for the same provider. */
  agentId?: string;
  keyHint?: string;
}) {
  const { accountId, signIn } = useWallet();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [provider, setProvider] = useState(value?.provider ?? "anthropic");
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<string[] | null>(null);
  const [model, setModel] = useState(value?.model ?? "");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const storedProvider = agentId ? value?.provider : undefined;
  const canReuseKey = Boolean(agentId && provider === storedProvider && !apiKey);

  useEffect(() => {
    fetch("/api/ai/providers")
      .then((r) => (r.ok ? r.json() : []))
      // An error body isn't a list: keep the picker empty rather than crash the page.
      .then((list: unknown) => setProviders(Array.isArray(list) ? (list as Provider[]) : []))
      .catch(() => undefined);
  }, []);

  const current = providers.find((p) => p.id === provider);

  function reset(nextProvider: string) {
    setProvider(nextProvider);
    setModels(null);
    setModel("");
    setError(null);
    onChange(null);
  }

  async function verify() {
    setChecking(true);
    setError(null);
    try {
      // Checking a key is only done for signed-in wallets.
      if (!accountId) await signIn();
      const res = await fetch("/api/ai/models", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(canReuseKey ? { provider, agentId } : { provider, apiKey }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "could not verify key");
      const list: string[] = body.models;
      setModels(list);
      const pick =
        (value?.provider === provider && value.model && list.includes(value.model) && value.model) ||
        (current?.preferredModel && list.includes(current.preferredModel) && current.preferredModel) ||
        list[0];
      setModel(pick);
      onChange({ provider, model: pick, apiKey: canReuseKey ? "" : apiKey.trim() });
    } catch (e) {
      setModels(null);
      onChange(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 12 }}>
      <fieldset className="provider-grid">
        <legend>AI provider</legend>
        {providers.map((p) => (
          <label key={p.id} className={`provider-tile${p.id === provider ? " selected" : ""}`}>
            <input type="radio" name="ai-provider" value={p.id} checked={p.id === provider} onChange={() => reset(p.id)} />
            <ProviderLogo id={p.id} size={20} />
            <span>{p.label}</span>
          </label>
        ))}
      </fieldset>
      <div className="row">
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="ai-key">
            API key{" "}
            {current && (
              current.id === "orvyn" ? (
                <a href="/credits" target="_blank" rel="noreferrer" className="faint" style={{ textDecoration: "underline" }}>
                  create one on Credits
                </a>
              ) : (
                <a href={current.keyUrl} target="_blank" rel="noreferrer" className="faint" style={{ textDecoration: "underline" }}>
                  get one
                </a>
              )
            )}
          </label>
          <input
            id="ai-key"
            type="password"
            autoComplete="off"
            value={apiKey}
            placeholder={agentId && provider === storedProvider && keyHint ? `Stored: ${keyHint} (leave blank to keep)` : provider === "orvyn" ? "orv_sk_…" : "Paste your key"}
            onChange={(e) => {
              setApiKey(e.target.value);
              setModels(null);
              onChange(null);
            }}
          />
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" className="btn" onClick={verify} disabled={checking || (!apiKey.trim() && !canReuseKey)}>
          {checking ? "Checking…" : models ? "Re-check key" : canReuseKey ? "Load models" : accountId ? "Verify key" : "Connect wallet to verify"}
        </button>
        {models && <span className="faint up">Key works · {models.length} models</span>}
      </div>

      {models && (
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="ai-model">Model (must support tool calling)</label>
          <select
            id="ai-model"
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              onChange({ provider, model: e.target.value, apiKey: canReuseKey ? "" : apiKey.trim() });
            }}
          >
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      )}
      {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
      <p className="faint" style={{ margin: 0 }}>
        Your key runs this agent&apos;s trading sessions and holder chat, and you pay the provider for that usage. It is encrypted
        at rest and never shown again.
      </p>
    </div>
  );
}
