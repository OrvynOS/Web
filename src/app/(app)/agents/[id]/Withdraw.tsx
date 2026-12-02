"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import type { PublicAgent } from "@/lib/api-types";
import { TitleIcon } from "@/components/Ico";

interface Asset {
  key: string;
  network: string;
  symbol: string;
  decimals: number;
  balance: string;
  max: string;
  note?: string;
}

interface Past {
  id: number;
  symbol: string;
  amount: string;
  to: string;
  tx: string | null;
  status: "sent" | "failed";
  error: string | null;
  asset: string;
  at: number;
}

const trim = (v: string) => (v.includes(".") ? v.replace(/\.?0+$/, "") : v);
const shorten = (v: string) => (Number(v) >= 1000 ? Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 }) : Number(v).toPrecision(6).replace(/\.?0+$/, ""));

const EXPLORERS: Record<string, string> = { bsc: "https://bscscan.com", ethereum: "https://etherscan.io", base: "https://basescan.org" };
const explorer = (asset: string, tx: string) => `${EXPLORERS[asset.split(":")[0]] ?? EXPLORERS.bsc}/tx/${tx}`;

/** Owner-only: move funds out of the agent's wallets. Each withdrawal is signed by the creator's wallet. */
export function Withdraw({ agent }: { agent: PublicAgent }) {
  const { accountId, signMessage, busy } = useWallet();
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [history, setHistory] = useState<Past[]>([]);
  const [key, setKey] = useState("");
  const [amount, setAmount] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/agents/${agent.id}/withdraw`);
    if (!res.ok) return;
    const body = (await res.json()) as { assets: Asset[]; history: Past[] };
    setAssets(body.assets);
    setHistory(body.history);
    setKey((k) => (body.assets.some((a) => a.key === k) ? k : (body.assets[0]?.key ?? "")));
  }, [agent.id]);

  useEffect(() => {
    load().catch(() => setAssets([]));
  }, [load]);

  const asset = assets?.find((a) => a.key === key);
  useEffect(() => {
    // Sensible default destination: the creator's own wallet.
    setTo(accountId ?? "");
    setAmount("");
  }, [asset?.key, accountId]);

  async function submit() {
    if (!asset) return;
    setWorking(true);
    setStatus(null);
    const post = (payload: object) =>
      fetch(`/api/agents/${agent.id}/withdraw`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) }).then(async (r) => ({ ok: r.ok, body: await r.json() }));
    try {
      const prep = await post({ step: "prepare", asset: asset.key, amount: amount.trim() || "max", to: to.trim() });
      if (!prep.ok) throw new Error(prep.body.error);
      setStatus({ text: "Approve the withdrawal in your wallet…" });
      const signed = await signMessage(prep.body.message);
      setStatus({ text: "Sending…" });
      const done = await post({ step: "execute", ...prep.body.input, signed });
      if (!done.ok) throw new Error(done.body.error);
      setStatus({ text: `Sent ${trim(done.body.withdrawal.amount)} ${done.body.withdrawal.symbol} to ${done.body.withdrawal.to}.` });
      await load();
    } catch (e) {
      setStatus({ text: e instanceof Error ? e.message : String(e), error: true });
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="card stack" style={{ gap: 12 }}>
      <h2 className="h-ic" style={{ margin: 0 }}><TitleIcon n="out" />Withdraw</h2>
      <p className="muted" style={{ margin: 0 }}>
        Move funds out of {agent.name}&apos;s wallet, on BNB Chain, Ethereum or Base. Your wallet signs each withdrawal, and it&apos;s shown in the agent&apos;s public activity.
      </p>
      {assets === null ? (
        <p className="faint" style={{ margin: 0 }}>Checking balances…</p>
      ) : assets.length === 0 ? (
        <p className="faint" style={{ margin: 0 }}>Nothing to withdraw right now.</p>
      ) : (
        <>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="w-asset">Asset</label>
            <select id="w-asset" value={key} onChange={(e) => setKey(e.target.value)}>
              {assets.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.symbol} on {a.network}: {shorten(a.balance)} (up to {shorten(a.max)} withdrawable)
                </option>
              ))}
            </select>
          </div>
          {asset && (
            <>
              <div className="row">
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="w-amount">Amount ({asset.symbol})</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input id="w-amount" inputMode="decimal" placeholder={trim(asset.max)} value={amount} onChange={(e) => setAmount(e.target.value)} />
                    <button type="button" className="btn" onClick={() => setAmount(trim(asset.max))}>
                      Max
                    </button>
                  </div>
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="w-to">To</label>
                  <input id="w-to" placeholder="0x…" value={to} onChange={(e) => setTo(e.target.value)} spellCheck={false} />
                </div>
              </div>
              {asset.note && <p className="faint" style={{ margin: 0 }}>{asset.note}</p>}
              <div>
                <button className="btn btn-primary" onClick={submit} disabled={working || busy || !to.trim() || asset.max === "0"}>
                  {working ? "Withdrawing…" : `Withdraw ${amount.trim() || "max"} ${asset.symbol}`}
                </button>
              </div>
            </>
          )}
        </>
      )}
      {status && <p className={status.error ? "error" : "faint"} style={{ margin: 0 }} role="status">{status.text}</p>}
      {history.length > 0 && (
        <details>
          <summary className="faint" style={{ cursor: "pointer" }}>Past withdrawals ({history.length})</summary>
          <table style={{ marginTop: 8 }}>
            <tbody>
              {history.map((w) => {
                const link = w.tx ? explorer(w.asset, w.tx) : null;
                return (
                  <tr key={w.id}>
                    <td className="faint">{new Date(w.at).toLocaleDateString()}</td>
                    <td>
                      {trim(w.amount)} {w.symbol}
                    </td>
                    <td className="faint" style={{ wordBreak: "break-all" }}>{w.to}</td>
                    <td>
                      {w.status === "failed" ? (
                        <span className="badge failed" title={w.error ?? ""}>failed</span>
                      ) : link ? (
                        <a href={link} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>tx</a>
                      ) : (
                        <span className="badge live">sent</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}
