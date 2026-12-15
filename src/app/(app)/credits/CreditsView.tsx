"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import { TitleIcon } from "@/components/Ico";
import { api, credit, priceLine, type CreditEntry, type CreditsSummary, type OrvynModel } from "@/lib/inference";

type Token = "BNB" | "ETH" | "USDT" | "USDC" | "ORVYN";
const PRESETS: Record<Token, string[]> = { BNB: ["0.01", "0.05", "0.1"], ETH: ["0.002", "0.005", "0.02"], USDT: ["5", "20", "50"], USDC: ["5", "20", "50"], ORVYN: ["1000", "5000", "20000"] };

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function describe(e: CreditEntry, names: Record<string, string>) {
  if (e.kind === "deposit") return `Top-up · ${e.amount ? Number(e.amount).toLocaleString("en-US", { maximumFractionDigits: 6 }) : ""} ${e.token ?? ""}`;
  if (e.kind === "adjust") return e.usd >= 0 ? "Credit from Orvyn" : "Adjustment";
  const where = ({ chat: "Chat", agent: "Agent", vyn: "Vyn", vyness: "Vyness" } as Record<string, string>)[e.source ?? ""] ?? "API";
  return `${where} · ${names[e.model ?? ""] ?? e.model ?? ""}`;
}

export function CreditsView() {
  const { accountId, method, signIn, busy, sendCalls } = useWallet();
  const [data, setData] = useState<CreditsSummary | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [token, setToken] = useState<Token>("USDT");
  const [amount, setAmount] = useState("20");
  const [chainKey, setChainKey] = useState("bsc");
  const chain = data?.deposit.chains?.find((c) => c.key === chainKey) ?? data?.deposit.chains?.[0];
  const [hash, setHash] = useState("");
  const [status, setStatus] = useState<{ kind: "busy" | "ok" | "error"; text: string } | null>(null);
  const [models, setModels] = useState<OrvynModel[]>([]);

  const load = useCallback(async () => {
    setData(await api<CreditsSummary>("/api/credits"));
  }, []);

  useEffect(() => {
    if (accountId) load().catch((e) => setStatus({ kind: "error", text: e.message }));
  }, [accountId, load]);

  useEffect(() => {
    api<{ models: OrvynModel[] }>("/api/inference/models")
      .then((r) => {
        setNames(Object.fromEntries(r.models.map((m) => [m.id, m.name])));
        setModels(r.models.filter((m) => !m.soon));
      })
      .catch(() => undefined);
  }, []);

  /** Hand a sent transaction to the API; it may need a few seconds to land on chain. */
  async function claim(txHash: string) {
    const tries = chain?.key === "bsc" ? 12 : 60;
    for (let attempt = 0; attempt < tries; attempt++) {
      try {
        const r = await api<{ usd: number; entry: CreditEntry }>("/api/credits/deposits", { method: "POST", body: JSON.stringify({ txHash, chain: chain?.key }) });
        setStatus({ kind: "ok", text: `Added ${credit(r.entry.usd)}. Your balance is ${credit(r.usd)}.` });
        await load();
        return;
      } catch (e) {
        if ((e as { status?: number }).status !== 409 || attempt === tries - 1) throw e;
        setStatus({ kind: "busy", text: `Waiting for ${chain?.label ?? "the network"} to confirm…` });
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }

  async function topUp() {
    if (!data?.deposit.address || !chain) return;
    setStatus({ kind: "busy", text: "Confirm in your wallet…" });
    try {
      let tx: string;
      if (token === "ORVYN") {
        const { call } = await api<{ call: UnsignedCall }>("/api/credits/deposit-call", { method: "POST", body: JSON.stringify({ token, amount: Number(amount) }) });
        [tx] = await sendCalls([call]);
      } else {
        const r = await api<{ chainId: number; calls: UnsignedCall[] }>("/api/credits/deposit-call", { method: "POST", body: JSON.stringify({ chain: chain.key, token, amount }) });
        [tx] = await sendCalls(r.calls, r.chainId);
      }
      setStatus({ kind: "busy", text: "Sent. Adding your credits…" });
      await claim(tx);
    } catch (e) {
      const m = (e as Error).message;
      setStatus(/reject|denied|cancel/i.test(m) ? null : { kind: "error", text: m });
    }
  }

  async function claimManual() {
    setStatus({ kind: "busy", text: "Checking the transaction…" });
    try {
      await claim(hash.trim());
      setHash("");
    } catch (e) {
      setStatus({ kind: "error", text: (e as Error).message });
    }
  }

  if (!accountId) {
    return (
      <div className="container">
        <div className="page-head">
          <div>
            <h1>Credits</h1>
            <p>One balance for Orvyn Chat, Vyn and your agents&apos; AI. Pay by the message, only for what the model uses. No subscription.</p>
          </div>
        </div>
        <section className="card nb-intro">
          <div className="nb-intro-text">
            <h2>Top up once, use it everywhere.</h2>
            <p className="muted">Top up in BNB, USDT or USDC on BNB Chain. Every reply shows what it cost.</p>
            <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={() => signIn().catch(() => undefined)}>{busy ? "Signing in…" : "Sign in with your Agentic Wallet"}</button>
          </div>
          <ul className="credits-prices">
            {models.slice(0, 5).map((m) => (
              <li key={m.id}>
                <b>{m.name}</b>
                <span className="faint">{priceLine(m)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
  }

  const open = Boolean(data?.deposit.address);
  const orvyn = data?.orvyn;
  const usdNote =
    token === "BNB" || token === "ETH" ? `Credited at the ${token} price when it lands.` : token === "ORVYN" ? "Credited at the $ORVYN price when it lands, plus 2.5% (paying with $ORVYN costs 2.5% less)." : `${Number(amount || 0).toLocaleString("en-US", { style: "currency", currency: "USD" })} of credit.`;

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow">Money</p>
          <h1>Credits</h1>
          <p>One balance for Orvyn Chat, Vyn and your agents&apos; AI, topped up in BNB, USDT or USDC on BNB Chain.</p>
        </div>
        <Link href="/chat" className="btn btn-primary">
          Open chat
        </Link>
      </div>

      <div className="credits-grid">
        <section className="card card-sky credits-balance">
          <span className="label">Balance</span>
          <b className="credits-big num">{data ? credit(data.usd) : "…"}</b>
          <p>Each message costs what the model uses, shown next to every reply. No subscription.</p>
        </section>

        <section className="card credits-topup">
          <div className="card-head">
            <h2 className="h-ic"><TitleIcon n="up" />Top up</h2>
            <span className="faint">{chain?.label}</span>
          </div>
          {!data ? (
            <p className="faint">Loading…</p>
          ) : !open ? (
            <div className="notice">Top-ups open soon.</div>
          ) : (
            <>
              {(data.deposit.chains?.length ?? 0) > 1 && (
                <div className="segmented" role="tablist" aria-label="Network">
                  {data.deposit.chains!.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      role="tab"
                      aria-selected={chain?.key === c.key}
                      className={chain?.key === c.key ? "on" : ""}
                      disabled={status?.kind === "busy"}
                      onClick={() => {
                        setChainKey(c.key);
                        if (!c.tokens.some((t) => t.symbol === token)) {
                          setToken("USDC");
                          setAmount(PRESETS.USDC[1]);
                        }
                      }}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="segmented" role="tablist" aria-label="Pay with">
                {((chain?.tokens ?? []).map((t) => t.symbol) as Token[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={token === t}
                    className={token === t ? "on" : ""}
                    onClick={() => {
                      setToken(t);
                      setAmount(PRESETS[t][1]);
                    }}
                  >
                    {t === "ORVYN" ? "$ORVYN · 2.5% off" : t}
                  </button>
                ))}
              </div>
              {orvyn && !orvyn.live && <p className="faint" style={{ margin: 0 }}>Soon: pay with $ORVYN and get 2.5% off, when the token launches.</p>}
              <div className="field">
                <label htmlFor="amt">Amount ({token})</label>
                <input id="amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />
              </div>
              <div className="credits-presets">
                {PRESETS[token].map((p) => (
                  <button key={p} type="button" className={`btn btn-sm${amount === p ? " btn-active" : ""}`} onClick={() => setAmount(p)}>
                    {token === "BNB" || token === "ETH" ? `${p} ${token}` : token === "ORVYN" ? `${Number(p).toLocaleString("en-US")} $ORVYN` : `${p}`}
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-primary btn-block btn-lg" onClick={topUp} disabled={status?.kind === "busy" || !Number(amount)}>
                Top up {token === "ORVYN" ? `${Number(amount || 0).toLocaleString("en-US")} $ORVYN` : `${amount} ${token}`}
              </button>
              <p className="faint" style={{ margin: "10px 0 0" }}>
                {usdNote} Sent from your {method === "privy" ? "Orvyn wallet" : "connected wallet"} ({accountId.slice(0, 6)}…{accountId.slice(-4)}), which needs a little {chain?.key === "bsc" ? "BNB" : "ETH"} on {chain?.label} for the network fee. Minimum ${data.deposit.minUsd}.
              </p>
              <details className="credits-manual">
                <summary>Already sent from this wallet?</summary>
                <div className="credits-manual-row">
                  <input placeholder="Transaction hash (0x…)" value={hash} onChange={(e) => setHash(e.target.value)} aria-label="Transaction hash" />
                  <button type="button" className="btn" onClick={claimManual} disabled={!/^0x[0-9a-fA-F]{64}$/.test(hash.trim()) || status?.kind === "busy"}>
                    Add
                  </button>
                </div>
                <p className="faint">
                  Send to <span className="mono">{data.deposit.address}</span> on {chain?.label}, from {accountId.slice(0, 6)}…{accountId.slice(-4)} only.
                </p>
              </details>
            </>
          )}
          {status && (
            <p className={status.kind === "error" ? "error" : status.kind === "ok" ? "up" : "faint"} role="status" style={{ margin: "12px 0 0" }}>
              {status.text}
            </p>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <h2 className="h-ic"><TitleIcon n="clock" />History</h2>
        </div>
        {!data || data.entries.length === 0 ? (
          <p className="faint">Top-ups and usage show up here.</p>
        ) : (
          <div className="table-wrap">
            <table className="ctable">
              <thead>
                <tr>
                  <th>When</th>
                  <th>What</th>
                  <th>Tokens</th>
                  <th style={{ textAlign: "right" }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.entries.map((e) => (
                  <tr key={e.id}>
                    <td data-label="When">{when(e.createdAt)}</td>
                    <td data-label="What" className="wide">
                      {describe(e, names)}
                      {e.txHash && (
                        <>
                          {" "}
                          <a className="link" href={`${e.token?.endsWith(" on Ethereum") ? "https://etherscan.io" : e.token?.endsWith(" on Base") ? "https://basescan.org" : "https://bscscan.com"}/tx/${e.txHash}`} target="_blank" rel="noreferrer">
                            View
                          </a>
                        </>
                      )}
                    </td>
                    <td data-label="Tokens" className="num">{e.kind === "usage" ? `${(e.inputTokens ?? 0).toLocaleString()} in · ${(e.outputTokens ?? 0).toLocaleString()} out` : ""}</td>
                    <td data-label="Amount" className={`num ${e.usd >= 0 ? "up" : ""}`} style={{ textAlign: "right" }}>
                      {e.usd >= 0 ? "+" : ""}
                      {credit(e.usd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="faint credits-keys-note">
        Using Orvyn AI from code? Create API keys on <Link className="link" href="/developers#api">Developers</Link>; they spend from this balance.
      </p>
    </div>
  );
}
