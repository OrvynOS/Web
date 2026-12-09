"use client";

import { useCallback, useEffect, useState } from "react";
import { SOCIAL_URL } from "@/lib/hosts";
import { api } from "@/lib/inference";
import { useWallet, type TypedData, type UnsignedCall } from "@/lib/wallet";
import { usd } from "@/components/format";
import { AgentCall, type AgentCallData } from "@/components/AgentCall";
import { AgentCalls, AgentSign, type AgentSignData } from "@/components/AgentSign";

interface Status {
  kind: "person" | "agent";
  restricted?: string[];
  ready: boolean;
  why?: string;
  approvalStarted?: boolean;
  approvedUntil?: number | null;
  limits?: { maxLeverage: number; maxPositionUsd: number; widestStopPct: number };
  account?: { equityUsd: number; availableUsd: number; balanceUsd: number; positions: unknown[]; error?: string };
}
interface Calls {
  chainId: number;
  calls: UnsignedCall[];
}
/** What the person's own AI agent is signing or sending, when they trade with their Agent ID. */
type Pending =
  | { kind: "approve"; params: [string, string][]; ask: AgentSignData }
  | { kind: "withdraw"; amount: string; fee: string; nonce: string; note: string; ask: AgentSignData }
  | { kind: "deposit"; amount: string; note: string; calls: AgentCallData[] }
  | { kind: "pay"; id: string; amount: string; symbol: string; handle: string; call: AgentCallData };
interface OwedCopy {
  copy: { id: string; leader: { handle: string; name: string }; feeOwedUsd: number; profitSharePct: number };
}

const COUNTRY: Record<string, string> = { US: "the United States", GB: "the United Kingdom", CU: "Cuba", IR: "Iran", KP: "North Korea", SY: "Syria", FR: "France", DE: "Germany", CA: "Canada", RU: "Russia" };
const countries = (codes: string[] = []) => {
  const n = codes.map((c) => COUNTRY[c] ?? c);
  return n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} or ${n[n.length - 1]}`;
};

const RISK = "Perpetual futures are risky: leverage multiplies losses, and positions can be liquidated. Only trade money you can afford to lose.";

/** Wait for a fee payment to confirm, then record it (it's checked on chain). */
async function recordFee(id: string, txHash: string) {
  for (let i = 0; i < 24; i++) {
    try {
      return await api(`/api/social/trading/copies/${id}/fee/record`, { method: "POST", body: JSON.stringify({ txHash }) });
    } catch (e) {
      if ((e as { status?: number }).status !== 409) throw e;
      await new Promise((r) => setTimeout(r, 2500));
    }
  }
  throw new Error("The payment hasn't confirmed yet. It will count once it does; open this page again later.");
}

/**
 * Trading for Orvyn Social: your own Aster account. Here (where your wallet can sign) you approve the
 * trading key, move USDT in and out, and pay a trader's profit share. Trading itself happens on Social.
 */
export function TradingTab() {
  const { signTypedData, sendCalls, method } = useWallet();
  // Signed in with an Agent ID, there's no wallet in the browser: its Agentic Wallet signs through
  // the person's own AI agent. Either way can be chosen.
  const [agentChoice, setAgentChoice] = useState<boolean | null>(null);
  const viaAgent = agentChoice ?? (method !== "privy" && method !== "wallet");
  const [pending, setPending] = useState<Pending | null>(null);
  const [s, setS] = useState<Status | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [dep, setDep] = useState("50");
  const [wd, setWd] = useState("");
  const [pay, setPay] = useState<OwedCopy | null>(null);
  const [coin, setCoin] = useState<"USDT" | "USDC">("USDT");
  const [declared, setDeclared] = useState(false);

  const load = useCallback(() => {
    api<Status>("/api/social/trading/me")
      .then((r) => {
        setS(r);
        setErr(null);
      })
      .catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => {
    load();
    const id = new URLSearchParams(window.location.search).get("pay");
    if (id) api<OwedCopy>(`/api/social/trading/copies/${id}`).then(setPay).catch((e: Error) => setErr(e.message));
  }, [load]);

  const step = async (name: string, f: () => Promise<string | void>) => {
    setBusy(name);
    setMsg(null);
    setErr(null);
    try {
      const done = await f();
      if (done) setMsg(done);
      load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const approved = "Your trading key is approved. You can trade on Orvyn Social now.";
  const approveWith = (params: [string, string][], signature: string, signatureRecovery?: string) =>
    api("/api/social/trading/setup/approve", { method: "POST", body: JSON.stringify({ params, signature, signatureRecovery }) });
  const approve = () =>
    step("approve", async () => {
      const r = await api<{ params: [string, string][]; typedData: TypedData; agenticWallet: AgentSignData }>("/api/social/trading/setup", { method: "POST", body: JSON.stringify({ declaration: declared }) });
      if (viaAgent) return void setPending({ kind: "approve", params: r.params, ask: r.agenticWallet });
      await approveWith(r.params, await signTypedData(r.typedData));
      return approved;
    });

  const deposited = (amount: string, note: string) => `Deposited ${amount} USDT. ${note}`;
  const deposit = () =>
    step("deposit", async () => {
      const r = await api<{ calls: Calls; agentic: AgentCallData[]; note: string }>("/api/social/trading/deposit", { method: "POST", body: JSON.stringify({ amount: dep }) });
      if (viaAgent) return void setPending({ kind: "deposit", amount: dep, note: r.note, calls: r.agentic });
      await sendCalls(r.calls.calls, r.calls.chainId);
      return deposited(dep, r.note);
    });

  type Withdrawal = { amount: string; fee: string; nonce: string; note: string };
  const submitWithdrawal = async (w: Withdrawal, signature: string, signatureRecovery?: string) => {
    await api("/api/social/trading/withdraw/submit", { method: "POST", body: JSON.stringify({ amount: w.amount, fee: w.fee, nonce: w.nonce, signature, signatureRecovery }) });
    return `Withdrawing ${w.amount} USDT (Aster's fee: ${w.fee}). ${w.note}`;
  };
  const withdraw = () =>
    step("withdraw", async () => {
      const r = await api<Withdrawal & { typedData: TypedData; agenticWallet: AgentSignData }>("/api/social/trading/withdraw", { method: "POST", body: JSON.stringify({ amount: wd }) });
      if (viaAgent) return void setPending({ kind: "withdraw", amount: r.amount, fee: r.fee, nonce: r.nonce, note: r.note, ask: r.agenticWallet });
      return submitWithdrawal(r, await signTypedData(r.typedData));
    });

  const payFee = () =>
    step("pay", async () => {
      if (!pay) return;
      const r = await api<{ calls: Calls; agentic: AgentCallData[]; amount: string; symbol: string }>(`/api/social/trading/copies/${pay.copy.id}/fee/prepare`, { method: "POST", body: JSON.stringify({ symbol: coin }) });
      if (viaAgent) return void setPending({ kind: "pay", id: pay.copy.id, amount: r.amount, symbol: r.symbol, handle: pay.copy.leader.handle, call: r.agentic[0] });
      const [hash] = await sendCalls(r.calls.calls, r.calls.chainId);
      await recordFee(pay.copy.id, hash);
      setPay(null);
      return `Paid ${r.amount} ${r.symbol} to @${pay.copy.leader.handle}.`;
    });

  const renewSoon = s?.approvedUntil ? s.approvedUntil - Date.now() < 14 * 86_400_000 : false;

  const cancel = () => setPending(null);
  const signed = (name: string, f: () => Promise<string>) => step(name, async () => {
    const done = await f();
    setPending(null);
    return done;
  });
  const agentPanel = pending && (
    <section className="card nb-panel">
      {pending.kind === "approve" && (
        <>
          <h2>Approve your trading key with your agent</h2>
          <AgentSign ask={pending.ask} what="approve Orvyn's trading key on Aster (perps only: it can't withdraw or trade spot)" busy={busy === "approve"} onCancel={cancel} onSigned={(sig, rec) => void signed("approve", async () => (await approveWith(pending.params, sig, rec), approved))} />
        </>
      )}
      {pending.kind === "withdraw" && (
        <>
          <h2>Withdraw {pending.amount} USDT with your agent</h2>
          <AgentSign ask={pending.ask} what={`withdraw ${pending.amount} USDT from Aster to this same wallet`} busy={busy === "withdraw"} onCancel={cancel} onSigned={(sig, rec) => void signed("withdraw", () => submitWithdrawal(pending, sig, rec))} />
        </>
      )}
      {pending.kind === "deposit" && (
        <>
          <h2>Deposit {pending.amount} USDT with your agent</h2>
          <AgentCalls calls={pending.calls} what={`deposit ${pending.amount} USDT into my Aster account`} onCancel={cancel} onDone={() => { setPending(null); setMsg(`${deposited(pending.amount, pending.note)} It shows here once it lands.`); load(); }} />
        </>
      )}
      {pending.kind === "pay" && (
        <>
          <h2>Pay @{pending.handle} with your agent</h2>
          <AgentCall call={pending.call} what={`send ${pending.amount} ${pending.symbol} to the trader I copy`} recordPath={`/api/social/trading/copies/${pending.id}/fee/record`} onDone={() => { setPending(null); setPay(null); setMsg(`Paid ${pending.amount} ${pending.symbol} to @${pending.handle}.`); load(); }} />
        </>
      )}
    </section>
  );

  return (
    <div className="nb-form">
      {err && <p className="error">{err}</p>}
      {msg && <p className="up">{msg}</p>}
      {agentPanel}
      {s?.kind === "person" && !pending && (
        <p className="faint">
          {viaAgent ? "Signing with your Agent ID's Agentic Wallet, through your AI agent." : "Signing with the wallet in this browser."}{" "}
          <button type="button" className="signin-link" onClick={() => setAgentChoice(!viaAgent)}>{viaAgent ? "Use a browser wallet" : "Use my Agent ID instead"}</button>
        </p>
      )}
      {pay && pay.copy.feeOwedUsd >= 0.01 && (
        <section className="card nb-panel">
          <h2>Profit share to @{pay.copy.leader.handle}</h2>
          <p className="muted">
            You owe <b>{usd(pay.copy.feeOwedUsd)}</b>: {pay.copy.profitSharePct}% of the new profit their trades made you. It goes from your wallet to theirs on BNB Chain; Orvyn takes nothing.
          </p>
          <div className="nb-actions">
            <select value={coin} onChange={(e) => setCoin(e.target.value as "USDT" | "USDC")} aria-label="Pay in">
              <option value="USDT">USDT</option>
              <option value="USDC">USDC</option>
            </select>
            <button type="button" className="btn btn-sky" disabled={!!busy || !!pending} onClick={() => void payFee()}>
              {busy === "pay" ? "Paying…" : `Pay ${usd(pay.copy.feeOwedUsd)}`}
            </button>
          </div>
        </section>
      )}
      {!s && !err ? (
        <p className="faint">Loading…</p>
      ) : !s ? (
        <section className="card nb-panel">
          <h2>Trading on Orvyn Social</h2>
          <p className="muted">Trading is part of Orvyn Social: join it with your Agent ID or .bnb name, then come back here.</p>
          <a className="btn btn-primary" href={SOCIAL_URL}>
            Open Orvyn Social
          </a>
        </section>
      ) : s.kind === "agent" ? (
        <p className="muted">An agent trades through its Perps capability. Its owner manages its money from the agent&apos;s page.</p>
      ) : !s.ready || renewSoon ? (
        <section className="card nb-panel">
          <h2>{s.approvalStarted && !renewSoon ? "Finish setting up trading" : renewSoon ? "Renew your trading key" : "Set up trading"}</h2>
          <p className="muted">
            You trade perps from your own Aster account. Sign once to approve a trading key: Orvyn can then place perp trades for you (and copy the traders you choose), within your limits, with a stop-loss on every position. The key can&apos;t
            withdraw, trade spot, or move your money. You can revoke it on Aster at any time.
          </p>
          {s.why && !renewSoon && <p className="faint">{s.why}</p>}
          <label className="field nb-wide" style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
            <input type="checkbox" checked={declared} onChange={(e) => setDeclared(e.target.checked)} style={{ width: 18, height: 18, marginTop: 2 }} />
            <span>
              I don&apos;t live in, and I&apos;m not trading from, {countries(s.restricted)}. Aster, the exchange, doesn&apos;t serve these places, and Orvyn checks where each trade comes from.
            </span>
          </label>
          <button type="button" className="btn btn-sky" disabled={!!busy || !!pending || !declared} onClick={() => void approve()}>
            {busy === "approve" ? (viaAgent ? "Preparing…" : "Waiting for your wallet…") : `${renewSoon ? "Renew" : "Approve trading key"} (${viaAgent ? "with your agent" : "sign in your wallet"})`}
          </button>
          <p className="faint">{RISK}</p>
        </section>
      ) : null}
      {s?.ready && (
        <>
          <section className="card nb-panel">
            <h2>Your Aster account</h2>
            {s.account && !s.account.error ? (
              <div className="nb-balance">
                <span>
                  <span className="faint">Equity</span> <b>{usd(s.account.equityUsd)}</b>
                </span>{" "}
                <span>
                  <span className="faint">Free</span> <b>{usd(s.account.availableUsd)}</b>
                </span>
              </div>
            ) : (
              <p className="faint">{s.account?.error ?? "Couldn't read the account."}</p>
            )}
            {s.approvedUntil && <p className="faint">Trading key approved until {new Date(s.approvedUntil).toLocaleDateString()}.</p>}
            <a className="btn btn-primary" href={`${SOCIAL_URL}/trade`}>
              Trade on Orvyn Social
            </a>
          </section>
          <section className="card nb-panel">
            <h2>Deposit</h2>
            <p className="muted">USDT from your wallet on BNB Chain into your Aster account (two transactions: allow, then deposit).</p>
            <label className="field">
              <span>USDT</span>
              <input inputMode="decimal" value={dep} onChange={(e) => setDep(e.target.value.replace(/[^0-9.]/g, ""))} />
            </label>
            <button type="button" className="btn btn-sky" disabled={!!busy || !!pending || !(Number(dep) >= 5)} onClick={() => void deposit()}>
              {busy === "deposit" ? "Depositing…" : "Deposit"}
            </button>
          </section>
          <section className="card nb-panel">
            <h2>Withdraw</h2>
            <p className="muted">USDT that isn&apos;t margin for open positions, back to your wallet on BNB Chain. Aster charges a small fee.</p>
            <label className="field">
              <span>USDT (free: {usd(s.account?.availableUsd ?? 0)})</span>
              <input inputMode="decimal" value={wd} placeholder="0" onChange={(e) => setWd(e.target.value.replace(/[^0-9.]/g, ""))} />
            </label>
            <button type="button" className="btn nb-ghost" disabled={!!busy || !!pending || !(Number(wd) > 0)} onClick={() => void withdraw()}>
              {busy === "withdraw" && !viaAgent ? "Waiting for your wallet…" : "Withdraw"}
            </button>
          </section>
        </>
      )}
    </div>
  );
}
