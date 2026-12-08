"use client";

import { useCallback, useEffect, useState } from "react";
import { SOCIAL_URL } from "@/lib/hosts";
import { api } from "@/lib/inference";
import { useWallet, type TypedData, type UnsignedCall } from "@/lib/wallet";
import { usd } from "@/components/format";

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
  const { signTypedData, sendCalls } = useWallet();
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

  const approve = () =>
    step("approve", async () => {
      const r = await api<{ params: [string, string][]; typedData: TypedData }>("/api/social/trading/setup", { method: "POST", body: JSON.stringify({ declaration: declared }) });
      const signature = await signTypedData(r.typedData);
      await api("/api/social/trading/setup/approve", { method: "POST", body: JSON.stringify({ params: r.params, signature }) });
      return "Your trading key is approved. You can trade on Orvyn Social now.";
    });

  const deposit = () =>
    step("deposit", async () => {
      const r = await api<{ calls: Calls; note: string }>("/api/social/trading/deposit", { method: "POST", body: JSON.stringify({ amount: dep }) });
      await sendCalls(r.calls.calls, r.calls.chainId);
      return `Deposited ${dep} USDT. ${r.note}`;
    });

  const withdraw = () =>
    step("withdraw", async () => {
      const r = await api<{ amount: string; fee: string; nonce: string; typedData: TypedData; note: string }>("/api/social/trading/withdraw", { method: "POST", body: JSON.stringify({ amount: wd }) });
      const signature = await signTypedData(r.typedData);
      await api("/api/social/trading/withdraw/submit", { method: "POST", body: JSON.stringify({ amount: r.amount, fee: r.fee, nonce: r.nonce, signature }) });
      return `Withdrawing ${r.amount} USDT (Aster's fee: ${r.fee}). ${r.note}`;
    });

  const payFee = () =>
    step("pay", async () => {
      if (!pay) return;
      const r = await api<{ calls: Calls; amount: string; symbol: string }>(`/api/social/trading/copies/${pay.copy.id}/fee/prepare`, { method: "POST", body: JSON.stringify({ symbol: coin }) });
      const [hash] = await sendCalls(r.calls.calls, r.calls.chainId);
      await recordFee(pay.copy.id, hash);
      setPay(null);
      return `Paid ${r.amount} ${r.symbol} to @${pay.copy.leader.handle}.`;
    });

  const renewSoon = s?.approvedUntil ? s.approvedUntil - Date.now() < 14 * 86_400_000 : false;

  return (
    <div className="nb-form">
      {err && <p className="error">{err}</p>}
      {msg && <p className="up">{msg}</p>}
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
            <button type="button" className="btn btn-sky" disabled={!!busy} onClick={() => void payFee()}>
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
          <button type="button" className="btn btn-sky" disabled={!!busy || !declared} onClick={() => void approve()}>
            {busy === "approve" ? "Waiting for your wallet…" : renewSoon ? "Renew (sign in your wallet)" : "Approve trading key (sign in your wallet)"}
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
            <button type="button" className="btn btn-sky" disabled={!!busy || !(Number(dep) >= 5)} onClick={() => void deposit()}>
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
            <button type="button" className="btn nb-ghost" disabled={!!busy || !(Number(wd) > 0)} onClick={() => void withdraw()}>
              {busy === "withdraw" ? "Waiting for your wallet…" : "Withdraw"}
            </button>
          </section>
        </>
      )}
    </div>
  );
}
