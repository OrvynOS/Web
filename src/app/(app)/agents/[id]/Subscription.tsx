"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import type { PublicAgent } from "@/lib/api-types";
import { PlatformLogo } from "@/components/PlatformLogo";
import { TitleIcon } from "@/components/Ico";

interface BillingConfig {
  enabled: boolean;
  contract?: string;
  prices?: Record<string, string>;
  /** tier → token → monthly price (base units). */
  tierPrices?: Record<string, Record<string, string>>;
  tokens?: { usdc: string; usdt: string; bnb: string; orvyn?: string };
  decimals?: number;
  binancePay?: boolean;
  error?: string;
}

const MONTH_OPTIONS = [1, 3, 6, 12];

interface BinancePayOrder {
  orderId: string;
  months: number;
  amountUsd: string;
  status: "pending" | "paid" | "credited" | "closed" | "failed";
  checkoutUrl: string | null;
}

/**
 * Hosting subscription, paid in USDT, USDC or BNB to the on-chain registry (BNB Chain) with the agent's ID.
 * Anyone can pay for an agent; the owner can also let the agent pay its own bill.
 */
export function Subscription({ agent, onChange }: { agent: PublicAgent; onChange: () => void }) {
  const { accountId, signIn, sendCalls, busy } = useWallet();
  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [months, setMonths] = useState(1);
  const [token, setToken] = useState<"usdt" | "usdc" | "bnb" | "orvyn">("usdt");
  const [message, setMessage] = useState<string | null>(null);
  const [order, setOrder] = useState<BinancePayOrder | null>(null);

  // Follow an open Binance Pay order until the months are credited (or it closes).
  useEffect(() => {
    if (!order || order.status === "credited" || order.status === "closed" || order.status === "failed") return;
    const timer = setInterval(async () => {
      const res = await fetch(`/api/binance-pay/orders/${order.orderId}`).catch(() => null);
      if (!res?.ok) return;
      const next = (await res.json()) as BinancePayOrder;
      setOrder((prev) => (prev ? { ...prev, ...next, checkoutUrl: prev.checkoutUrl } : next));
      if (next.status === "credited") {
        setMessage("Binance Pay payment received. Hosting extended.");
        onChange();
      } else if (next.status === "closed") setMessage("The Binance Pay order expired or was cancelled.");
      else if (next.status === "failed") setMessage("Binance Pay reported a different amount; the order wasn't credited. Contact support.");
    }, 4000);
    return () => clearInterval(timer);
  }, [order, onChange]);

  useEffect(() => {
    fetch("/api/billing/config")
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => setConfig({ enabled: false }));
  }, []);

  if (!config || !config.enabled) return null;
  if (config.error || !config.tokens || !config.prices) return <div className="card"><h2 className="h-ic"><TitleIcon n="calendar" />Subscription</h2><p className="error">Registry unavailable: {config.error}</p></div>;

  // $ORVYN (2.5% off) once it's live and the registry prices it.
  const orvynPriced = Boolean(config.tokens.orvyn && config.prices[config.tokens.orvyn.toLowerCase()]);
  const tokenAddress = (config.tokens[token] ?? config.tokens.usdt).toLowerCase();
  // The agent's tier sets its price (Basic, Pro or Studio).
  const monthly = BigInt(config.tierPrices?.[agent.tier]?.[tokenAddress] ?? config.prices[tokenAddress] ?? "0");
  const price = (Number(monthly / 10n ** 12n) / 1e6).toFixed(token === "bnb" ? 4 : token === "orvyn" ? 0 : 2);
  const unit = token === "bnb" ? "BNB" : token === "orvyn" ? "$ORVYN" : token.toUpperCase();
  const paidUntil = agent.paidUntil ? new Date(agent.paidUntil) : null;
  const daysLeft = paidUntil ? Math.ceil((paidUntil.getTime() - Date.now()) / 86_400_000) : null;
  const isOwner = accountId === agent.ownerAccountId;

  async function pay() {
    setMessage(null);
    try {
      const built = await fetch(`/api/agents/${agent.id}/billing/pay?token=${token}&months=${months}`);
      const plan = await built.json();
      if (!built.ok) throw new Error(plan.error ?? "couldn't prepare the payment");
      const hashes = await sendCalls(plan.calls);
      const txHash = hashes.at(-1);
      setMessage("Payment sent. Updating…");
      // With the transaction hash, the receipt links straight to it.
      const res = await fetch(`/api/agents/${agent.id}/billing`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(txHash ? { txHash } : {}),
      });
      const body = await res.json();
      setMessage(res.ok ? (body.active ? `Active until ${new Date(body.paidUntil).toLocaleDateString()}.` : "Payment not visible yet; it will be picked up within a few minutes.") : body.error);
      onChange();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  }

  async function payWithBinance() {
    setMessage(null);
    const res = await fetch(`/api/agents/${agent.id}/billing/binance-pay`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ months }) });
    const body = await res.json();
    if (!res.ok) return setMessage(body.error ?? "Binance Pay unavailable");
    setOrder({ ...body, status: "pending" });
    window.open(body.checkoutUrl, "_blank", "noopener");
  }

  async function payFromTreasury() {
    setMessage("Asking the agent to pay…");
    const res = await fetch(`/api/agents/${agent.id}/billing/treasury`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ months }) });
    const body = await res.json();
    setMessage(body.message ?? body.error);
    onChange();
  }

  async function setMode(mode: "manual" | "autopay") {
    const res = await fetch(`/api/agents/${agent.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ billingMode: mode }) });
    setMessage(res.ok ? (mode === "autopay" ? "The agent will pay its own bill from its treasury." : "Manual payments: you'll pay each period.") : (await res.json()).error);
    onChange();
  }

  return (
    <div className="card stack" style={{ gap: 12 }}>
      <h2 style={{ margin: 0 }}>
        Subscription{" "}
        <span className={`badge ${agent.subscriptionActive ? "live" : "failed"}`}>{agent.subscriptionActive ? "active" : "expired"}</span>{" "}
        {agent.hostingStatus === "suspended" && <span className="badge failed">suspended</span>}
      </h2>
      <p className="muted" style={{ margin: 0 }}>
        {paidUntil
          ? agent.subscriptionActive
            ? `Paid until ${paidUntil.toLocaleDateString()} (${daysLeft} day${daysLeft === 1 ? "" : "s"} left).`
            : `Expired ${paidUntil.toLocaleDateString()}. The agent's service is paused until payment is made.`
          : "Not hosted yet: the agent starts as soon as its first month is paid."}{" "}
        {agent.tier === "basic" ? "Basic" : agent.tier === "pro" ? "Pro" : "Studio"} hosting is {price} {unit}/month, in USDT, USDC or BNB on BNB Chain{config.binancePay ? ", or with Binance Pay" : ""}. {orvynPriced ? "Pay with $ORVYN for 2.5% off." : "Soon: pay with $ORVYN for 2.5% off, when the token launches."}
      </p>
      <p className="faint" style={{ margin: 0 }}>
        Billing: <b>{agent.billingMode === "autopay" ? "the agent pays its own bill" : "manual monthly payment"}</b>
        {agent.billingMode === "autopay" ? " (it renews a few days before expiry from its BNB Chain treasury)" : ""}.
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <select value={months} onChange={(e) => setMonths(Number(e.target.value))} style={{ width: "auto" }}>
          {MONTH_OPTIONS.map((m) => (
            <option key={m} value={m}>
              {m} month{m > 1 ? "s" : ""}
            </option>
          ))}
        </select>
        <select value={token} onChange={(e) => setToken(e.target.value as "usdt" | "usdc" | "bnb" | "orvyn")} style={{ width: "auto" }}>
          <option value="usdt">USDT</option>
          <option value="usdc">USDC</option>
          <option value="bnb">BNB</option>
          {orvynPriced && <option value="orvyn">$ORVYN · 2.5% off</option>}
        </select>
        {accountId ? (
          <button className="btn btn-primary" onClick={pay} disabled={busy || monthly === 0n}>
            Pay {(Number(price) * months).toFixed(token === "bnb" ? 4 : token === "orvyn" ? 0 : 2)} {unit}
          </button>
        ) : (
          <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)}>
            Connect wallet to pay
          </button>
        )}
        {config.binancePay && (accountId ? (
          <button className="btn" onClick={payWithBinance} disabled={busy || order?.status === "pending"} title="Pay in USDT from your Binance account (Binance app, QR code or checkout page)">
            <PlatformLogo id="binance" />
            Binance Pay
          </button>
        ) : null)}
        {isOwner && (
          <button className="btn" onClick={payFromTreasury} disabled={busy} title="The agent pays in USDT or USDC if it holds enough, otherwise in BNB">
            Agent pays {months} month{months > 1 ? "s" : ""} from its treasury
          </button>
        )}
        {isOwner && (
          <button className="btn" onClick={() => setMode(agent.billingMode === "autopay" ? "manual" : "autopay")}>
            {agent.billingMode === "autopay" ? "Switch to manual payments" : "Let the agent pay its bill"}
          </button>
        )}
      </div>
      <p className="faint" style={{ margin: 0 }}>
        Paid on BNB Chain to the Orvyn registry <code>{config.contract}</code> under the agent&apos;s ID{config.binancePay ? ", or with Binance Pay (credited in the same registry once paid)" : ""}. Anyone can pay for this agent, and the agent
        can pay for itself from its treasury.
      </p>
      {order?.status === "pending" && (
        <p className="faint" style={{ margin: 0 }}>
          Binance Pay order <code>{order.orderId}</code>: {order.amountUsd} USDT for {order.months} month{order.months > 1 ? "s" : ""}.{" "}
          {order.checkoutUrl && (
            <a href={order.checkoutUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
              Open checkout
            </a>
          )}{" "}
          Waiting for payment…
        </p>
      )}
      {message && <p className="faint" style={{ margin: 0 }}>{message}</p>}
      {isOwner && <Invoices agentId={agent.id} refreshKey={agent.paidUntil ?? 0} />}
    </div>
  );
}

interface InvoiceRow {
  number: string;
  paidAt: string;
  months: number;
  total: string;
  currency: string;
  payer: string;
  txHash: string | null;
}

/** Owner-only: receipts for every payment, the upcoming invoice, and the "bill to" details. */
function Invoices({ agentId, refreshKey }: { agentId: string; refreshKey: number }) {
  const [rows, setRows] = useState<InvoiceRow[] | null>(null);
  const [details, setDetails] = useState("");
  const [saved, setSaved] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/agents/${agentId}/invoices`);
    if (!res.ok) return setRows([]);
    const body = (await res.json()) as { invoices: InvoiceRow[]; billingDetails?: string };
    setRows(body.invoices);
    setDetails(body.billingDetails ?? "");
  }, [agentId]);

  useEffect(() => {
    load().catch(() => setRows([]));
  }, [load, refreshKey]);

  async function saveDetails() {
    const res = await fetch(`/api/agents/${agentId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ billingDetails: details }) });
    setSaved(res.ok ? "Saved. New and existing invoices show it." : (await res.json()).error);
  }

  return (
    <details>
      <summary className="faint" style={{ cursor: "pointer" }}>
        Invoices and receipts{rows ? ` (${rows.length})` : ""}
      </summary>
      <div className="stack" style={{ gap: 10, marginTop: 10 }}>
        <div>
          <Link href={`/agents/${agentId}/invoices/upcoming`} className="btn">
            Upcoming invoice
          </Link>
        </div>
        {rows && rows.length > 0 ? (
          <div className="table-wrap">
            <table>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.number}>
                    <td>
                      <Link href={`/agents/${agentId}/invoices/${r.number}`} style={{ textDecoration: "underline" }}>
                        {r.number}
                      </Link>
                    </td>
                    <td className="faint">{new Date(r.paidAt).toLocaleDateString()}</td>
                    <td>
                      {r.total} {r.currency}
                    </td>
                    <td className="faint">
                      {r.months} mo · {r.payer}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="faint" style={{ margin: 0 }}>{rows ? "No payments yet. Each payment gets a receipt here." : "Loading…"}</p>
        )}
        <div className="field" style={{ margin: 0 }}>
          <label htmlFor="bill-to">Bill to (printed on invoices)</label>
          <textarea id="bill-to" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={500} placeholder={"Company name\nAddress\nVAT / tax ID"} />
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button className="btn" onClick={saveDetails}>
            Save billing details
          </button>
          {saved && <span className="faint">{saved}</span>}
        </div>
      </div>
    </details>
  );
}
