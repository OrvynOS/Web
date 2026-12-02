"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { num, usd } from "@/components/format";
import { api } from "@/lib/inference";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import { TitleIcon } from "@/components/Ico";
import { PlatformLogo } from "@/components/PlatformLogo";

interface Vault {
  id: string;
  name: string;
  curator: string;
  address: string;
  open: boolean;
  rate30d: number | null;
  rate7d: number | null;
  total: number | null;
  cash: number | null;
  performanceFee: number | null;
  managementFee: number | null;
  backing: { symbol: string; share: number }[] | null;
  /** Null when they're signed out, or it couldn't be read. */
  position: { value: number; withdrawable: number | null; earned: number | null } | null;
  chainId: number;
  chain: string;
  chainKey: "base" | "ethereum";
  explorer: string;
}
interface Overview {
  chainId: number;
  explorer: string;
  limitUsd: number;
  terms: number;
  accepted: boolean;
  wallet: { usdc: number | null; eth: number | null; chains?: Record<string, { usdc: number | null; eth: number | null }> } | null;
  /** Null when they're signed out, or any of it couldn't be read. */
  total: number | null;
  vaults: Vault[];
}
interface Prepared {
  chainId: number;
  calls: UnsignedCall[];
  amount: number;
  performanceFee?: number;
  managementFee?: number;
}

const pct = (n: number | null, digits = 2) => (n == null ? "—" : `${(n * 100).toFixed(digits)}%`);
const millions = (n: number | null) => (n == null ? "—" : `$${num(n / 1e6, 1)} million`);
/** Amounts are rounded down, so they never look like more than there is. */
const money = (n: number | null | undefined) => (n == null ? "—" : usd(Math.floor(n * 100 + 1e-6) / 100));
const fees = (performance: number, management: number) => (performance === 0 && management === 0 ? "None" : [performance > 0 && `${pct(performance, 0)} of interest`, management > 0 && `${pct(management)} of your deposit a year`].filter(Boolean).join(", "));

const RISKS = [
  "I could lose some or all of my money: through bad loans, code bugs, wrong price data, the curator's decisions, or USDC losing its $1 value.",
  "The rate changes and isn't guaranteed.",
  "If too much of the vault's money is lent out, I may have to wait to withdraw.",
  "This isn't a bank deposit, and there's no deposit insurance.",
];

/** The person's USDC and ETH on a vault's chain. */
const walletOn = (data: Overview, v: Vault) => data.wallet?.chains?.[v.chainKey] ?? (v.chainKey === "base" ? data.wallet : null);
const SCAN: Record<string, string> = { base: "BaseScan", ethereum: "Etherscan" };

/** Orvyn Earn: lend USDC on Base and Ethereum through Morpho vaults, from the person's own wallet. */
export function Earn() {
  const { accountId, signIn, busy } = useWallet();
  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const [action, setAction] = useState<{ vault: string; kind: "deposit" | "withdraw" } | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<Overview>("/api/earn"));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    setData(null);
    setAction(null);
    void load();
  }, [accountId, load]);

  const anyOpen = data?.vaults.some((v) => v.open);
  // The same collateral leads every vault, so a second one hardly spreads the risk.
  const tops = data?.vaults.map((v) => v.backing?.[0]) ?? [];
  const shared = tops.length > 1 && tops.every((t) => t && t.share > 0.5 && t.symbol === tops[0]?.symbol) ? tops[0]!.symbol : null;

  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Orvyn</p>
          <h1>Earn</h1>
        </div>
      </section>
      <section className="nb-hero">
        <div className="nb-balance">
          <span>In Earn</span>
          {/* a balance that couldn't be read is never shown as zero */}
          <b>{!accountId ? "$0.00" : money(data?.total)}</b>
          {accountId && data && data.total == null && <span>Couldn&apos;t read all of your balance. Your money is still in the vaults.</span>}
          {(failed || (accountId && data && data.total == null)) && <button type="button" className="nb-retry" onClick={() => void load()}>{failed ? "Couldn't load Earn. Try again" : "Try again"}</button>}
          <span className="en-via"><span className="en-logo"><PlatformLogo id="usdc" size={18} label /></span><span className="en-logo"><PlatformLogo id="base" size={18} label /></span><span className="en-logo"><PlatformLogo id="ethereum" size={18} label /></span><span className="en-logo"><PlatformLogo id="morpho" size={18} label /></span></span>
          <span>Lend USDC on Base or Ethereum through Morpho vaults. Your money goes straight from your wallet to the vault. Orvyn never holds it, and takes no fee.</span>
        </div>
        {!accountId && <div className="nb-actions"><button type="button" className="btn btn-sky" disabled={busy} onClick={() => signIn().catch(() => undefined)}>Sign in</button></div>}
      </section>

      {data && !anyOpen && <p className="notice">Deposits aren&apos;t open yet. You can look at the vaults now, and withdrawals are always open.</p>}
      {!data && !failed && <div className="empty"><span>Loading Earn…</span></div>}

      {data?.vaults.map((v) => {
        const open = action?.vault === v.id ? action.kind : null;
        const toggle = (kind: "deposit" | "withdraw") => setAction(open === kind ? null : { vault: v.id, kind });
        const unread = accountId && !v.position;
        return (
          <section key={v.id} className="card en-vault" aria-label={v.name}>
            <div className="en-top">
              <div>
                <h2 className="en-name">
                  <span className="logo-pair">
                    <PlatformLogo id="usdc" size={28} />
                    <PlatformLogo id={v.chainKey} size={28} />
                  </span>
                  {v.name}
                </h2>
                <p className="muted en-by">
                  <PlatformLogo id="morpho" size={14} label /> vault on <PlatformLogo id={v.chainKey} size={14} label /> · run by {v.curator} · {v.open ? "open for deposits" : "closed for deposits"}
                </p>
              </div>
              <div className="en-rate">
                <b>{pct(v.rate30d)}</b>
                <span>a year, on average over the past 30 days, after the vault&apos;s fees</span>
              </div>
            </div>
            <dl className="en-facts">
              <div><dt>Past 7 days</dt><dd>{pct(v.rate7d)} a year</dd></div>
              <div><dt>In the vault</dt><dd>{millions(v.total)}</dd></div>
              <div><dt>Can be withdrawn now</dt><dd>{millions(v.cash)}</dd></div>
              <div><dt>Vault fees</dt><dd>{v.performanceFee == null || v.managementFee == null ? "—" : fees(v.performanceFee, v.managementFee)}</dd></div>
            </dl>
            <p className="muted">
              {v.backing ? <>Lends against: {v.backing.map((b) => `${b.symbol} ${pct(b.share, b.share < 0.01 ? 1 : 0)}`).join(", ")}.</> : "Couldn't load what it lends against."}{" "}
              <a href={`${v.explorer}/address/${v.address}`} target="_blank" rel="noreferrer">See the vault on {SCAN[v.chainKey] ?? "the explorer"}</a>
            </p>
            {accountId && (
              <div className="en-mine">
                <div>
                  <span>You have</span>
                  <b>{money(v.position?.value)}</b>
                  {unread && <span>Couldn&apos;t read your balance. Your money is still in the vault.</span>}
                  {v.position && v.position.value > 0 && v.position.earned != null && <span>{v.position.earned < 0 ? `Lost so far: ${money(-v.position.earned)}` : `Earned so far: ${money(v.position.earned)}`}</span>}
                  {v.position && v.position.value > 0 && (v.position.withdrawable == null ? <span>Couldn&apos;t check how much you can withdraw now.</span> : v.position.withdrawable < v.position.value && <span>You can withdraw {money(v.position.withdrawable)} now. The rest is lent out.</span>)}
                </div>
                <div className="nb-actions">
                  {v.open && <button type="button" className="btn btn-primary" aria-expanded={open === "deposit"} onClick={() => toggle("deposit")}>Deposit</button>}
                  {/* also when the balance couldn't be read: withdrawing never waits on that */}
                  {(unread || (v.position?.value ?? 0) > 0) && <button type="button" className="btn" aria-expanded={open === "withdraw"} onClick={() => toggle("withdraw")}>Withdraw</button>}
                </div>
              </div>
            )}
            {open && <Move key={open} kind={open} vault={v} data={data} onAccepted={load} onDone={load} />}
          </section>
        );
      })}

      {data && (
        <section className="card en-risks">
          <h2 className="h-ic"><TitleIcon n="alert" />What could go wrong</h2>
          <ul>
            <li><b>You could lose money.</b> Bad loans, code bugs, wrong price data, a curator&apos;s poor decisions or USDC losing its $1 value could cost you some or all of it.</li>
            <li><b>You may have to wait.</b> The vaults lend most of their money out. If too many people withdraw at once, you may have to wait for borrowers to repay.</li>
            <li><b>Rates change.</b> They depend on what borrowers pay. Past rates don&apos;t tell you what you&apos;ll earn.</li>
            {shared && <li><b>Using more than one vault barely spreads the risk.</b> They all lend mostly against {shared}, so a problem there would affect them all.</li>}
          </ul>
          <p className="faint">Orvyn isn&apos;t a bank, and Earn isn&apos;t a savings account. There&apos;s no deposit insurance. The vaults are run by their curators on Morpho, not by Orvyn. This isn&apos;t financial advice. <a href="https://docs.orvyn.cash/earn" target="_blank" rel="noreferrer">How Earn works</a></p>
        </section>
      )}
    </>
  );
}

/** Deposit or withdraw: choose an amount, check it, then approve it in the wallet. */
function Move({ kind, vault, data, onAccepted, onDone }: { kind: "deposit" | "withdraw"; vault: Vault; data: Overview; onAccepted: () => Promise<void>; onDone: () => Promise<void> }) {
  const { sendCalls } = useWallet();
  const deposit = kind === "deposit";
  const [agreed, setAgreed] = useState(false);
  const [amount, setAmount] = useState("");
  const [all, setAll] = useState(false);
  const [review, setReview] = useState<Prepared | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ text: string; url: string } | null>(null);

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
  const accept = () =>
    run(async () => {
      await api("/api/earn/terms", { method: "POST", body: JSON.stringify({ version: data.terms }) });
      await onAccepted();
    });
  const check = () =>
    run(async () => {
      setDone(null);
      setReview(await api<Prepared>(`/api/earn/${kind}`, { method: "POST", body: JSON.stringify({ vault: vault.id, ...(all ? { all: true } : { amount: amount.trim() }) }) }));
    });
  const send = () =>
    run(async () => {
      const hashes = await sendCalls(review!.calls, review!.chainId);
      const what = all ? "everything" : `${amount.trim()} USDC`;
      setDone({ text: deposit ? `Deposited ${what} into ${vault.name}.` : `Withdrew ${what} from ${vault.name} to your wallet.`, url: `${vault.explorer}/tx/${hashes.at(-1)}` });
      setReview(null);
      setAmount("");
      setAll(false);
      await onDone();
    });

  if (deposit && !data.accepted)
    return (
      <div className="en-panel">
        <h3>Before you deposit</h3>
        <ul>{RISKS.map((r) => <li key={r}>{r}</li>)}</ul>
        <label className="en-agree"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> I understand and accept these risks.</label>
        <div className="nb-actions"><button type="button" className="btn btn-primary" disabled={!agreed || working} onClick={() => void accept()}>{working ? "Saving…" : "Continue"}</button></div>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    );

  const mine = walletOn(data, vault);
  const eth = mine?.eth;
  return (
    <div className="en-panel">
      <h3>{deposit ? "Deposit" : "Withdraw"}</h3>
      {review ? (
        <>
          <dl className="nb-review">
            <div><dt>{deposit ? "You deposit" : all ? "You withdraw everything, about" : "You withdraw"}</dt><dd>{num(review.amount, 6)} USDC</dd></div>
            <div><dt>{deposit ? "Into" : "From"}</dt><dd>{vault.name}</dd></div>
            <div><dt>{deposit ? "Shares go to" : "Money goes to"}</dt><dd>Your own wallet, on {vault.chain}</dd></div>
            {deposit && <div><dt>Vault fees now</dt><dd>{fees(review.performanceFee ?? 0, review.managementFee ?? 0)}</dd></div>}
            <div><dt>Orvyn fee</dt><dd>None</dd></div>
          </dl>
          <p className="muted">{deposit ? "Your wallet asks you to approve two things: first, letting the vault take exactly this much USDC, then the deposit." : "Your wallet asks you to approve the withdrawal."} The network fee is paid in ETH on Base.</p>
          <div className="nb-actions">
            <button type="button" className="btn btn-primary" disabled={working} onClick={() => void send()}>{working ? "Approve it in your wallet…" : deposit ? `Deposit ${amount.trim()} USDC` : all ? "Withdraw everything" : `Withdraw ${amount.trim()} USDC`}</button>
            <button type="button" className="btn" disabled={working} onClick={() => setReview(null)}>Back</button>
          </div>
        </>
      ) : (
        <form className="en-form" onSubmit={(e) => { e.preventDefault(); void check(); }}>
          {!deposit && (
            <div className="pv-choice">
              <span>How much</span>
              <div role="group" aria-label="How much">
                <button type="button" aria-pressed={!all} onClick={() => setAll(false)}>An amount</button>
                <button type="button" aria-pressed={all} onClick={() => setAll(true)}>Everything</button>
              </div>
            </div>
          )}
          {!all && (
            <div className="field">
              <label htmlFor="en-amount">Amount in USDC</label>
              <input id="en-amount" inputMode="decimal" autoComplete="off" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />
            </div>
          )}
          <p className="faint">
            {deposit
              ? `You have ${money(mine?.usdc)} in USDC on ${vault.chain}. For now, you can have up to ${usd(data.limitUsd)} in Earn in total, including what it has earned.`
              : vault.position?.withdrawable != null
                ? `You can withdraw ${money(vault.position.withdrawable)} now.`
                : "Couldn't check how much you can withdraw. You can still try."}
          </p>
          {eth === 0 && <p className="notice warn">You need a little ETH on {vault.chain} to pay the network fee. <Link href="/finance">Add some in Finance</Link></p>}
          {vault.chainKey === "ethereum" && <p className="faint">Network fees on Ethereum are paid in ETH and can be several dollars for each step, so small amounts may cost more in fees than they earn.</p>}
          <button type="submit" className="btn btn-primary" disabled={working || (!all && !(Number(amount) > 0))}>{working ? "Checking…" : "Review"}</button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {done && <p className="up" role="status">{done.text} <a href={done.url} target="_blank" rel="noreferrer">See the transaction</a></p>}
    </div>
  );
}
