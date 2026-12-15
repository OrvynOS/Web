"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { api } from "@/lib/inference";

interface Key {
  id: string;
  name: string;
  hint: string;
  createdAt: string;
  lastUsedAt: string | null;
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** Orvyn AI from code: OpenAI-compatible keys, paid from the person's Orvyn credits. */
export function ApiKeys() {
  const { accountId, signIn, busy } = useWallet();
  const [keys, setKeys] = useState<Key[]>([]);
  const [baseUrl, setBaseUrl] = useState("https://api.orvyn.cash/v1");
  const [keyName, setKeyName] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const k = await api<{ keys: Key[]; baseUrl: string }>("/api/inference/keys");
    setKeys(k.keys);
    setBaseUrl(k.baseUrl);
  }, []);
  useEffect(() => {
    if (accountId) load().catch((e) => setError((e as Error).message));
  }, [accountId, load]);

  async function createKey() {
    setError(null);
    try {
      const r = await api<{ key: Key; secret: string }>("/api/inference/keys", { method: "POST", body: JSON.stringify({ name: keyName || "My agent" }) });
      setSecret(r.secret);
      setKeyName("");
      setKeys((k) => [r.key, ...k]);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function revoke(k: Key) {
    if (!window.confirm(`Revoke "${k.name}"? Anything using it stops working.`)) return;
    await api(`/api/inference/keys/${k.id}`, { method: "DELETE" }).catch(() => undefined);
    setKeys((all) => all.filter((x) => x.id !== k.id));
  }

  return (
    <>
      <pre className="credits-snippet">
        <code>{`curl ${baseUrl}/chat/completions \\
  -H "Authorization: Bearer orv_sk_…" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"deepseek/deepseek-v4.1-flash","messages":[{"role":"user","content":"Hello"}]}'`}</code>
      </pre>
      {!accountId ? (
        <div className="dev-signin">
          <span className="muted">Sign in to create keys. Usage is paid from your Orvyn credits.</span>
          <button type="button" className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </div>
      ) : (
        <>
          {secret && (
            <div className="notice warn credits-secret">
              <b>Copy your key now. It won&apos;t be shown again.</b>
              <div className="credits-manual-row">
                <input readOnly value={secret} onFocus={(e) => e.target.select()} aria-label="New API key" className="mono" />
                <button type="button" className="btn" onClick={() => navigator.clipboard?.writeText(secret)}>
                  Copy
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setSecret(null)}>
                  Done
                </button>
              </div>
            </div>
          )}
          <div className="credits-manual-row">
            <input placeholder="Key name, e.g. Trading agent" value={keyName} onChange={(e) => setKeyName(e.target.value)} maxLength={60} aria-label="Key name" />
            <button type="button" className="btn btn-primary" onClick={createKey}>
              Create key
            </button>
          </div>
          {error && <p className="error">{error}</p>}
          {keys.length === 0 ? (
            <p className="faint" style={{ margin: 0 }}>No keys yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="ctable">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Key</th>
                    <th>Last used</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {keys.map((k) => (
                    <tr key={k.id}>
                      <td className="lead" data-label="Name">{k.name}</td>
                      <td data-label="Key" className="mono">{k.hint}</td>
                      <td data-label="Last used">{k.lastUsedAt ? when(k.lastUsedAt) : "Never"}</td>
                      <td data-label="">
                        <button type="button" className="btn btn-sm btn-ghost" onClick={() => revoke(k)}>
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
