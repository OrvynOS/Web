"use client";

import { useCallback, useEffect, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { CardSummaryView, SignUpForCardView, useSignUpForCard } from "@privy-io/react-auth/cards";
import { PRIVY_ENABLED, useWallet } from "@/lib/wallet";
import { TitleIcon } from "@/components/Ico";

interface Card {
  cardId: string;
  environment: "sandbox" | "production";
  chainId: string;
  asset: string;
  enabled: boolean;
  perPurchaseLimitUsd: number;
  monthlyLimitUsd: number;
}

// Privy cards spend USDC on Base (not BNB Chain). Sandbox runs on Base Sepolia with Privy's test
// approval target; production needs the spend-approval spender from Privy (card program access).
const ENVIRONMENT = (process.env.NEXT_PUBLIC_PRIVY_CARDS_ENV === "production" ? "production" : "sandbox") as "sandbox" | "production";
const CHAIN = ENVIRONMENT === "production" ? "eip155:8453" : "eip155:84532";
const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const SPENDER = process.env.NEXT_PUBLIC_PRIVY_CARD_SPENDER;

/** Orvyn Virtual Card for an agent: off by default; the owner sets it up and turns it on. */
export function CardPanel({ agentId }: { agentId: string }) {
  const { method } = useWallet();
  if (!PRIVY_ENABLED) {
    return (
      <div className="card">
        <h2 className="h-ic"><TitleIcon n="card" />Virtual card</h2>
        <p className="muted" style={{ margin: 0 }}>
          Orvyn Virtual Cards need Privy sign-in, which isn&apos;t configured on this instance.
        </p>
      </div>
    );
  }
  if (method !== "privy") {
    return (
      <div className="card">
        <h2 className="h-ic"><TitleIcon n="card" />Virtual card</h2>
        <p className="muted" style={{ margin: 0 }}>
          Sign in with email or social login (your Orvyn wallet) to set up a Visa card for this agent. The card is funded in USDC from that wallet.
        </p>
      </div>
    );
  }
  return <CardManager agentId={agentId} />;
}

function CardManager({ agentId }: { agentId: string }) {
  const { user } = usePrivy();
  const { signUp, isOpen } = useSignUpForCard();
  const [card, setCard] = useState<Card | null | undefined>(undefined);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch(`/api/agents/${agentId}/card`)
      .then((r) => (r.ok ? r.json() : { card: null }))
      .then((b) => setCard(b.card ?? null))
      .catch(() => setCard(null));
  }, [agentId]);
  useEffect(load, [load]);

  const embedded = user?.linkedAccounts.find(
    (a) => a.type === "wallet" && "walletClientType" in a && (a.walletClientType === "privy" || a.walletClientType === "privy-v2") && "chainType" in a && a.chainType === "ethereum",
  ) as { id?: string | null; address: string } | undefined;

  async function setUp() {
    setMessage(null);
    if (!embedded?.id) return setMessage("Your Orvyn wallet isn't ready for cards yet. Try signing out and in again.");
    if (ENVIRONMENT === "production" && !SPENDER) return setMessage("Card issuing isn't fully configured on this instance (NEXT_PUBLIC_PRIVY_CARD_SPENDER).");
    try {
      const created =
        ENVIRONMENT === "production"
          ? await signUp({ walletId: embedded.id, chainId: CHAIN, asset: "usdc", environment: "production", spendApproval: { stablecoinAddress: USDC_BASE, spenderAddress: SPENDER! } as never })
          : await signUp({ walletId: embedded.id, chainId: CHAIN, asset: "usdc", environment: "sandbox" });
      const res = await fetch(`/api/agents/${agentId}/card`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cardId: created.id, environment: ENVIRONMENT, chainId: CHAIN, asset: "usdc" }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "couldn't save the card");
      load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "card sign-up didn't finish");
    }
  }

  async function update(patch: Partial<Pick<Card, "enabled" | "perPurchaseLimitUsd" | "monthlyLimitUsd">>) {
    const res = await fetch(`/api/agents/${agentId}/card`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return setMessage(body.error ?? "couldn't update the card");
    setCard(body.card);
  }

  return (
    <div className="card">
      <h2 className="h-ic"><TitleIcon n="card" />Virtual card{ENVIRONMENT === "sandbox" ? " (test mode)" : ""}</h2>
      {isOpen && <SignUpForCardView />}
      {card === undefined ? (
        <p className="faint">Loading…</p>
      ) : card === null ? (
        <>
          <p className="muted" style={{ marginTop: 0 }}>
            Give this agent a Visa card for services that don&apos;t take x402 or stablecoins. It&apos;s off by default: you set it up (terms and a quick identity check),
            it spends USDC from your Orvyn wallet on Base, and the agent may only use it once you turn it on, within your limits.
          </p>
          <button className="btn btn-primary" onClick={() => setUp()}>
            Set up a virtual card
          </button>
        </>
      ) : (
        <>
          <CardSummaryView cardId={card.cardId} environment={card.environment} maxTxListHeight="16rem" showAddToWallet={false} surface="plain" />
          <div className="stack" style={{ gap: 8, marginTop: 12 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input type="checkbox" checked={card.enabled} onChange={(e) => update({ enabled: e.target.checked })} />
              Let the agent use this card
            </label>
            <div className="row">
              <div className="field">
                <label htmlFor="card-per">Per purchase (USD)</label>
                <input id="card-per" type="number" min={1} max={10000} defaultValue={card.perPurchaseLimitUsd} onBlur={(e) => update({ perPurchaseLimitUsd: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label htmlFor="card-month">Per month (USD)</label>
                <input id="card-month" type="number" min={1} max={100000} defaultValue={card.monthlyLimitUsd} onBlur={(e) => update({ monthlyLimitUsd: Number(e.target.value) })} />
              </div>
            </div>
            <p className="faint" style={{ margin: 0 }}>
              The card is yours: freeze, replace or cancel it above. Keep USDC on Base in your Orvyn wallet ({embedded?.address.slice(0, 6)}…{embedded?.address.slice(-4)}); purchases pull from it.
            </p>
          </div>
        </>
      )}
      {message && <p className="error">{message}</p>}
    </div>
  );
}
