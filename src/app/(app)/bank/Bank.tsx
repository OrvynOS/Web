"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import { api } from "@/lib/inference";
import { Copy } from "@/components/Copy";
import { LogoMark } from "@/components/Logo";
import { num, usd } from "@/components/format";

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
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** Orvyn Neobank: money on every network in one place, with the card and virtual account to come. */
export function Bank() {
  const { accountId, signIn, busy } = useWallet();
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  const [panel, setPanel] = useState<"receive" | "send" | null>(null);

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
    setPanel(null);
    if (accountId) void load();
  }, [accountId, load]);

  const b = accountId ? me?.balances : undefined;
  const toggle = (p: "receive" | "send") => setPanel((now) => (now === p ? null : p));
  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Orvyn</p>
          <h1>Neobank</h1>
        </div>
      </section>
      <section className="nb-hero">
        <div className="nb-balance">
          <span>Dollar balance</span>
          {/* a balance that couldn't be read is never shown as zero */}
          <b>{!accountId ? "$0.00" : b?.dollars == null ? "—" : usd(b.dollars)}</b>
          {b && b.unread.length > 0 && <span>{b.dollars == null ? "Couldn't read your balance." : `Not counting ${list(b.unread)}, which couldn't be read.`}</span>}
          {accountId && (failed || (b && b.unread.length > 0)) && <button type="button" className="nb-retry" onClick={() => void load()}>{failed ? "Couldn't read your balance. Try again" : "Try again"}</button>}
        </div>
        <div className="nb-actions">
          {accountId ? (
            <>
              <button type="button" className="btn btn-sky" aria-expanded={panel === "receive"} onClick={() => toggle("receive")}>Receive</button>
              <button type="button" className="btn nb-ghost" aria-expanded={panel === "send"} disabled={!b} onClick={() => toggle("send")}>Send</button>
              <Link className="btn nb-ghost" href="/marketplace">Spend in the marketplace</Link>
            </>
          ) : <button type="button" className="btn btn-sky" disabled={busy} onClick={() => signIn().catch(() => undefined)}>Sign in</button>}
        </div>
      </section>

      {panel === "receive" && accountId && (
        <section className="card nb-panel">
          <h2>Receive</h2>
          <p className="mono nb-address"><Copy value={accountId} label="wallet address" head={14} tail={12} /></p>
          <p className="muted">It&apos;s the same address on all three networks. Send only these coins, on these networks:</p>
          <ul className="nb-networks">
            {(b?.chains ?? []).map((c) => <li key={c.key}><b>{c.label}</b><span>{list(c.coins.map((x) => x.symbol))}</span></li>)}
          </ul>
          <p className="faint">On BNB Chain, choose BNB Smart Chain (BEP-20). If you signed in with a smart contract wallet, only use networks where it&apos;s set up.</p>
        </section>
      )}
      {panel === "send" && accountId && b && <Send chains={b.chains} onSent={load} />}

      {b && (
        <section className="card nb-panel">
          <h2>Your money</h2>
          <div className="nb-chains">
            {b.chains.map((c) => (
              <div key={c.key}>
                <h3>{c.label}</h3>
                <dl>{c.coins.map((x) => <div key={x.symbol}><dt>{x.symbol}</dt><dd>{show(x)}</dd></div>)}</dl>
              </div>
            ))}
          </div>
          <p className="faint">The marketplace, hosting and game stakes use your money on BNB Chain. You can buy <Link href="/credits">credits</Link> from any of them.</p>
        </section>
      )}

      <div className="nb-grid">
        <section className="card nb-product" aria-label="Orvyn Card, coming soon">
          <div className="nb-card" aria-hidden="true"><LogoMark size={28} /><span>orvyn</span><i>•••• •••• •••• ••••</i></div>
          <div className="mk-top"><h2>Orvyn Card</h2><span className="chip">Coming soon</span></div>
          <p className="muted">Spend your dollar balance anywhere cards are accepted, with limits you set for yourself and your agents.</p>
          <button type="button" className="btn" disabled>Get a card</button>
        </section>
        <section className="card nb-product" aria-label="Virtual account, coming soon">
          <dl className="nb-account" aria-hidden="true"><div><dt>Account holder</dt><dd>You</dd></div><div><dt>Account number</dt><dd>••••••••••</dd></div><div><dt>Bank code</dt><dd>•••••••••</dd></div></dl>
          <div className="mk-top"><h2>Virtual account</h2><span className="chip">Coming soon</span></div>
          <p className="muted">Account details of your own, so people and companies can pay you by bank transfer.</p>
          <button type="button" className="btn" disabled>Open an account</button>
        </section>
      </div>
      <p className="faint">Orvyn isn&apos;t a bank. Your balance is digital dollars in a wallet you control, and isn&apos;t covered by deposit insurance. The card and virtual account will be provided by licensed partners, where they&apos;re available.</p>
    </>
  );
}

/** Send a coin from the person's own wallet: fill it in, check it, then approve it in the wallet. */
function Send({ chains, onSent }: { chains: Chain[]; onSent: () => Promise<void> }) {
  const { sendCalls } = useWallet();
  const [key, setKey] = useState((chains.find((c) => c.coins.some((x) => STABLE.has(x.symbol) && (x.amount ?? 0) > 0)) ?? chains[0]).key);
  const chain = chains.find((c) => c.key === key) ?? chains[0];
  const [symbol, setSymbol] = useState("USDC");
  const coin = chain.coins.find((c) => c.symbol === symbol) ?? chain.coins[0];
  const [amount, setAmount] = useState("");
  const [to, setTo] = useState("");
  const [review, setReview] = useState<{ calls: UnsignedCall[]; chainId: number } | null>(null);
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
    setReview(await api("/api/money/send", { method: "POST", body: JSON.stringify({ chain: chain.key, symbol: coin.symbol, amount: amount.trim(), to: to.trim() }) }));
  });
  const send = () => run(async () => {
    const [hash] = await sendCalls(review!.calls, review!.chainId);
    setSent({ url: `${chain.explorer}/tx/${hash}`, text: `Sent ${amount.trim()} ${coin.symbol} on ${chain.label}.` });
    setReview(null);
    setAmount("");
    await onSent();
  });

  return (
    <section className="card nb-panel">
      <h2>Send</h2>
      {review ? (
        <>
          <dl className="nb-review">
            <div><dt>Amount</dt><dd>{amount.trim()} {coin.symbol}</dd></div>
            <div><dt>Network</dt><dd>{chain.label}</dd></div>
            <div><dt>To</dt><dd className="mono">{to.trim()}</dd></div>
          </dl>
          <p className="muted">Check the address and that the recipient can receive on {chain.label}. This can&apos;t be undone.</p>
          <div className="nb-actions">
            <button type="button" className="btn btn-primary" disabled={working} onClick={() => void send()}>{working ? "Approve it in your wallet…" : "Send"}</button>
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
            <input id="nb-to" className="mono" placeholder="0x…" spellCheck={false} autoComplete="off" value={to} onChange={(e) => setTo(e.target.value)} />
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
