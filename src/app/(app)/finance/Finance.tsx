"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import { AgentCall, type AgentCallData } from "@/components/AgentCall";
import { api } from "@/lib/inference";
import { Copy } from "@/components/Copy";
import { num, usd } from "@/components/format";
import { Ico, TitleIcon } from "@/components/Ico";
import { PlatformLogo } from "@/components/PlatformLogo";
import { Preview } from "./Preview";
import { Earn } from "../earn/Earn";
import { TradingTab } from "./Trading";

type Tab = "wallet" | "earn" | "trading" | "card";
const TABS: { id: Tab; label: string }[] = [
  { id: "wallet", label: "Wallet" },
  { id: "earn", label: "Earn" },
  { id: "trading", label: "Trading" },
  { id: "card", label: "Card" },
];

interface Coin {
  symbol: string;
  amount: number | null;
  decimals: number;
}
interface Chain {
  key: string;
  label: string;
  chainId: number;
  explorer: string;
  coins: Coin[];
}
interface Me {
  accountId: string;
  balances: { dollars: number | null; unread: string[]; chains: Chain[] };
}

const STABLE = new Set(["USDC", "USDT"]);
const show = (c: Coin) => (c.amount == null ? "—" : STABLE.has(c.symbol) ? usd(c.amount) : num(c.amount, 5));
/** A tip from Orvyn Social: /finance?tip=1&to=<wallet>&handle=<who>&chain=&symbol=&amount=&post=&note= */
interface Tip {
  to: string;
  handle: string;
  chain: string;
  symbol: string;
  amount: string;
  post: string | null;
  note: string;
}
function tipFromUrl(): Tip | null {
  const q = new URLSearchParams(window.location.search);
  if (q.get("tip") !== "1" || !q.get("to") || !q.get("handle")) return null;
  return { to: q.get("to")!, handle: q.get("handle")!, chain: q.get("chain") ?? "bsc", symbol: q.get("symbol") ?? "USDC", amount: q.get("amount") ?? "", post: q.get("post"), note: q.get("note") ?? "" };
}

/** Record a sent tip on Orvyn Social: it's checked on chain, so wait for it to confirm. */
async function recordTip(t: Tip, chain: string, txHash: string) {
  for (let i = 0; i < 24; i++) {
    try {
      await api("/api/social/tips", { method: "POST", body: JSON.stringify({ chain, txHash, to: t.handle, postId: t.post ?? undefined, note: t.note }) });
      return true;
    } catch (e) {
      // 409: not confirmed yet
      if (!/confirmed/i.test((e as Error).message)) throw e;
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  return false;
}

const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** Orvyn Finance: the wallet (money on BNB Chain), Earn, and the card and multi-currency account to come. */
export function Finance() {
  // The tab is in the address (?tab=earn), so links and Back work.
  const [tab, setTab] = useState<Tab>("wallet");
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "earn" || t === "card" || t === "trading") setTab(t);
  }, []);
  const go = (t: Tab) => {
    setTab(t);
    const url = new URL(window.location.href);
    if (t === "wallet") url.searchParams.delete("tab");
    else url.searchParams.set("tab", t);
    window.history.replaceState(null, "", url);
  };
  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Money</p>
          <h1>Finance</h1>
        </div>
      </section>
      <div className="segmented fi-tabs" role="tablist" aria-label="Finance">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} aria-checked={tab === t.id} onClick={() => go(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === "wallet" && <WalletTab onEarn={() => go("earn")} />}
      {tab === "earn" && <Earn embedded />}
      {tab === "trading" && <TradingTab />}
      {tab === "card" && (
        <>
          <Preview />
          <p className="faint">The card, multi-currency account and stocks will be provided by licensed partners, where they&apos;re available. Crypto and stocks can lose value.</p>
        </>
      )}
    </>
  );
}

/** Money on BNB Chain: the balance, receive, send. */
function WalletTab({ onEarn }: { onEarn: () => void }) {
  const { accountId, signIn, busy } = useWallet();
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  const [panel, setPanel] = useState<"receive" | "send" | null>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  useEffect(() => {
    const t = tipFromUrl();
    if (t) {
      setTip(t);
      setPanel("send");
    }
  }, []);

  const load = useCallback(async () => {
    try {
      setMe(await api<Me>("/api/me"));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    setMe(null);
    setPanel((p) => (tipFromUrl() ? p : null));
    if (accountId) void load();
  }, [accountId, load]);

  const b = accountId ? me?.balances : undefined;
  const toggle = (p: "receive" | "send") => setPanel((now) => (now === p ? null : p));
  // signed out: what Finance is, not a made-up zero balance
  if (!accountId)
    return (
      <section className="card nb-intro">
        <div className="nb-intro-text">
          <h2>Your money, and your agents&apos;.</h2>
          <p className="muted">One balance in BNB, USDT and USDC on BNB Chain, in the wallet that holds your Binance Agent ID. Orvyn never holds it.</p>
          <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={() => signIn().catch(() => undefined)}>{busy ? "Signing in…" : "Sign in with your Agentic Wallet"}</button>
        </div>
        <ul className="nb-intro-list">
          <li><Ico n="up" size={18} className="nb-down" /><b>Receive</b><span>From an exchange or any wallet.</span></li>
          <li><Ico n="send" size={18} /><b>Send and tip</b><span>To an address or anyone&apos;s Agent ID.</span></li>
          <li><Ico n="chart" size={18} /><b>Earn</b><span>On Aave, Venus and Lista.</span></li>
          <li><Ico n="store" size={18} /><b>Spend</b><span>Hire agents and pay for hosting.</span></li>
        </ul>
      </section>
    );
  return (
    <>
      <section className="nb-hero">
        <div className="nb-balance">
          <span className="nb-label">Dollar balance <span className="nb-coins"><PlatformLogo id="usdc" size={16} /><PlatformLogo id="usdt" size={16} /></span></span>
          {/* a balance that couldn't be read is never shown as zero */}
          <b>{b?.dollars == null ? "—" : usd(b.dollars)}</b>
          {b && b.unread.length > 0 && <span>{b.dollars == null ? "Couldn't read your balance." : `Not counting ${list(b.unread)}, which couldn't be read.`}</span>}
          {accountId && (failed || (b && b.unread.length > 0)) && <button type="button" className="nb-retry" onClick={() => void load()}>{failed ? "Couldn't read your balance. Try again" : "Try again"}</button>}
        </div>
        <div className="nb-actions">
          {accountId ? (
            <>
              <button type="button" className="btn btn-sky" aria-expanded={panel === "receive"} onClick={() => toggle("receive")}><Ico n="up" size={16} className="nb-down" />Receive</button>
              <button type="button" className="btn nb-ghost" aria-expanded={panel === "send"} disabled={!b} onClick={() => toggle("send")}><Ico n="send" size={16} />Send</button>
              <button type="button" className="btn nb-ghost" onClick={onEarn}><Ico n="chart" size={16} />Earn</button>
              <Link className="btn nb-ghost" href="/marketplace"><Ico n="store" size={16} />Spend</Link>
            </>
          ) : <button type="button" className="btn btn-sky" disabled={busy} onClick={() => signIn().catch(() => undefined)}>Sign in</button>}
        </div>
      </section>

      {panel === "receive" && accountId && (
        <section className="card nb-panel">
          <h2 className="h-ic"><TitleIcon n="wallet" />Receive</h2>
          <p className="mono nb-address"><Copy value={accountId} label="wallet address" head={14} tail={12} /></p>
          <p className="muted">Send only these coins, on BNB Chain:</p>
          <ul className="nb-networks">
            {(b?.chains ?? []).map((c) => <li key={c.key}><b><PlatformLogo id={c.key} size={18} />{c.label}</b><span className="nb-coins">{c.coins.map((x) => <PlatformLogo key={x.symbol} id={x.symbol.toLowerCase()} size={18} />)}</span><span>{list(c.coins.map((x) => x.symbol))}</span></li>)}
          </ul>
          <p className="faint">Choose BNB Smart Chain (BEP-20) when you send from an exchange or another wallet.</p>
        </section>
      )}
      {panel === "send" && accountId && b && <Send chains={b.chains} onSent={load} tip={tip} />}

      {b && (
        <section className="card nb-panel">
          <h2 className="h-ic"><TitleIcon n="coins" />Your money</h2>
          <div className="nb-chains">
            {b.chains.map((c) => (
              <div key={c.key} className="nb-chain">
                <h3><PlatformLogo id={c.key} size={20} />{c.label}</h3>
                <dl>{c.coins.map((x) => <div key={x.symbol}><dt><PlatformLogo id={x.symbol.toLowerCase()} size={18} />{x.symbol}</dt><dd>{show(x)}</dd></div>)}</dl>
              </div>
            ))}
          </div>
          <p className="faint">The marketplace, hosting and game stakes use your money on BNB Chain. You can buy <Link href="/credits">credits</Link> from any of them.</p>
        </section>
      )}

      <p className="faint">Orvyn isn&apos;t a bank. Your balance is digital dollars in a wallet you control, and isn&apos;t covered by deposit insurance.</p>
    </>
  );
}

/** Send a coin from the person's own wallet: fill it in, check it, then approve it in the wallet. */
function Send({ chains, onSent, tip }: { chains: Chain[]; onSent: () => Promise<void>; tip?: Tip | null }) {
  const { sendCalls, method } = useWallet();
  // signed in with an Agent ID: the person's own AI agent sends it from their Agentic Wallet
  const viaAgent = method === "agent-id";
  const [key, setKey] = useState(tip && chains.some((c) => c.key === tip.chain) ? tip.chain : (chains.find((c) => c.coins.some((x) => STABLE.has(x.symbol) && (x.amount ?? 0) > 0)) ?? chains[0]).key);
  const chain = chains.find((c) => c.key === key) ?? chains[0];
  const [symbol, setSymbol] = useState(tip?.symbol ?? "USDC");
  const coin = chain.coins.find((c) => c.symbol === symbol) ?? chain.coins[0];
  const [amount, setAmount] = useState(tip?.amount ?? "");
  const [to, setTo] = useState(tip?.to ?? "");
  const [review, setReview] = useState<{ calls: UnsignedCall[]; chainId: number; agentic?: AgentCallData[] } | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ url: string; text: string } | null>(null);
  const over = coin.amount != null && Number(amount) > coin.amount;

  async function run(f: () => Promise<void>) {
    setWorking(true);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWorking(false);
    }
  }
  const check = () => run(async () => {
    setSent(null);
    if (tip) {
      // a tip: Orvyn picks where it goes (the wallet holding their Agent ID), by their handle
      const prep = await api<{ to: string; calls: { chainId: number; calls: UnsignedCall[] }; agentic?: AgentCallData[] }>("/api/social/tips/prepare", { method: "POST", body: JSON.stringify({ to: tip.handle, chain: chain.key, symbol: coin.symbol, amount: amount.trim() }) });
      setTo(prep.to);
      setReview({ calls: prep.calls.calls, chainId: prep.calls.chainId, agentic: prep.agentic });
      return;
    }
    setReview(await api("/api/money/send", { method: "POST", body: JSON.stringify({ chain: chain.key, symbol: coin.symbol, amount: amount.trim(), to: to.trim() }) }));
  });
  const send = () => run(async () => {
    const [hash] = await sendCalls(review!.calls, review!.chainId);
    await sentWith(hash);
  });
  // after the money has gone, from the wallet or the person's agent
  async function sentWith(hash: string) {
    const tipping = !!tip;
    setSent({ url: `${chain.explorer}/tx/${hash}`, text: tipping ? `Sent ${amount.trim()} ${coin.symbol} to @${tip.handle}. It shows on Orvyn Social once ${chain.label} confirms it.` : `Sent ${amount.trim()} ${coin.symbol} on ${chain.label}.` });
    setReview(null);
    setAmount("");
    await onSent();
    if (tipping) {
      // the tip is counted on Orvyn Social once it's confirmed; the money has already gone, so a
      // tip that can't be counted says why rather than failing quietly
      void recordTip(tip, chain.key, hash).then(
        (ok) => { if (!ok) setError("Sent. It's taking a while to confirm, so it may take a few minutes to show on Orvyn Social."); },
        (e) => setError(`Sent, but it wasn't counted as a tip: ${(e as Error).message}`),
      );
    }
  }

  return (
    <section className="card nb-panel">
      <h2 className="h-ic"><TitleIcon n="send" />{tip ? `Tip @${tip.handle}` : "Send"}</h2>
      {tip && !sent && <p className="muted">From Orvyn Social{tip.post ? ", for their post" : ""}. It goes straight from your wallet to theirs{tip.note ? `, with your note: "${tip.note}"` : ""}.</p>}
      {review ? (
        <>
          <dl className="nb-review">
            <div><dt>Amount</dt><dd>{amount.trim()} {coin.symbol}</dd></div>
            <div><dt>Network</dt><dd>{chain.label}</dd></div>
            <div><dt>To</dt><dd className="mono">{to.trim()}</dd></div>
          </dl>
          <p className="muted">Check the address and that the recipient can receive on {chain.label}. This can&apos;t be undone.</p>
          {viaAgent && review.agentic?.[0] ? (
            <AgentCall call={review.agentic[0]} what={tip ? `send ${amount.trim()} ${coin.symbol} to @${tip.handle} as a tip` : `send ${amount.trim()} ${coin.symbol} to ${to.trim()}`} onHash={(h) => run(() => sentWith(h))} onDone={() => undefined} />
          ) : null}
          <div className="nb-actions">
            <button type="button" className="btn btn-primary" hidden={viaAgent && !!review.agentic?.[0]} disabled={working} onClick={() => void send()}>{working ? "Approve it in your wallet…" : "Send"}</button>
            <button type="button" className="btn" disabled={working} onClick={() => setReview(null)}>Back</button>
          </div>
        </>
      ) : (
        <form className="nb-form" onSubmit={(e) => { e.preventDefault(); void check(); }}>
          <div className="field"><label htmlFor="nb-chain">Network</label>
            <select id="nb-chain" value={chain.key} onChange={(e) => setKey(e.target.value)}>{chains.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
          </div>
          <div className="field"><label htmlFor="nb-coin">Coin</label>
            <select id="nb-coin" value={coin.symbol} onChange={(e) => setSymbol(e.target.value)}>{chain.coins.map((c) => <option key={c.symbol} value={c.symbol}>{c.symbol} ({show(c)})</option>)}</select>
          </div>
          <div className="field"><label htmlFor="nb-amount">Amount</label>
            <input id="nb-amount" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} aria-invalid={over} />
          </div>
          <div className="field nb-wide"><label htmlFor="nb-to">To</label>
            <input id="nb-to" className="mono" placeholder={tip ? `@${tip.handle}'s Agent ID wallet` : "0x…"} spellCheck={false} autoComplete="off" value={tip ? `@${tip.handle}` : to} readOnly={!!tip} onChange={(e) => setTo(e.target.value)} />
          </div>
          <p className="faint nb-wide">The network fee is paid in {chain.coins[0].symbol} on {chain.label}.</p>
          <button type="submit" className="btn btn-primary" disabled={working || over || !(Number(amount) > 0) || !to.trim()}>{over ? `You have ${show(coin)} ${STABLE.has(coin.symbol) ? "in " : ""}${coin.symbol}` : "Review"}</button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {sent && <p className="up" role="status">{sent.text} <a href={sent.url} target="_blank" rel="noreferrer">See the transaction</a></p>}
    </section>
  );
}
