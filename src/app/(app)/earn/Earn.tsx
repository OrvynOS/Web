"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { num, usd } from "@/components/format";
import { api } from "@/lib/inference";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import { TitleIcon } from "@/components/Ico";
import { PlatformLogo } from "@/components/PlatformLogo";

type Asset = "USDC" | "ETH";
interface Vault {
  id: string;
  name: string;
  curator: string;
  address: string;
  open: boolean;
  /** What it lends. ETH vaults hold WETH; deposits wrap ETH and withdrawals unwrap it. */
  asset: Asset;
  rate30d: number | null;
  rate7d: number | null;
  /** In the vault's asset. */
  total: number | null;
  cash: number | null;
  performanceFee: number | null;
  managementFee: number | null;
  backing: { symbol: string; share: number }[] | null;
  /** Null when they're signed out, or it couldn't be read. amount, withdrawable and earned: in the
   * vault's asset; value: in dollars (null if ETH's price couldn't be read). */
  position: { amount: number; value: number | null; withdrawable: number | null; earned: number | null } | null;
  chainId: number;
  chain: string;
  chainKey: "base" | "ethereum";
  explorer: string;
}
interface Wallet {
  usdc: number | null;
  eth: number | null;
  weth?: number | null;
  feeReserve?: number;
}
interface Overview {
  chainId: number;
  explorer: string;
  limitUsd: number;
  terms: number;
  accepted: boolean;
  wallet: (Wallet & { chains?: Record<string, Wallet> }) | null;
  /** In dollars. Null when they're signed out, or any of it couldn't be read. */
  total: number | null;
  vaults: Vault[];
}
interface Prepared {
  chainId: number;
  calls: UnsignedCall[];
  amount: number;
  asset?: Asset;
  wrap?: number;
  amountUsd?: number | null;
  performanceFee?: number;
  managementFee?: number;
}

const pct = (n: number | null, digits = 2) => (n == null ? "—" : `${(n * 100).toFixed(digits)}%`);
/** Amounts are rounded down, so they never look like more than there is. */
const money = (n: number | null | undefined) => (n == null ? "—" : usd(Math.floor(n * 100 + 1e-6) / 100));
const ethAmount = (n: number | null | undefined, digits = 5) => (n == null ? "—" : `${num(Math.floor(n * 10 ** digits + 1e-9) / 10 ** digits, digits)} ETH`);
/** An amount of a vault's asset. */
const amountOf = (asset: Asset, n: number | null | undefined) => (asset === "ETH" ? ethAmount(n) : money(n));
/** How much is in a vault: "$290.8m" or "812 ETH". */
const size = (asset: Asset, n: number | null) => (n == null ? "—" : asset === "ETH" ? `${num(n, 0)} ETH` : n >= 1e6 ? `$${num(n / 1e6, 1)}m` : `$${num(n / 1e3, 0)}k`);
const fees = (performance: number, management: number) => (performance === 0 && management === 0 ? "None" : [performance > 0 && `${pct(performance, 0)} of interest`, management > 0 && `${pct(management)} of your deposit a year`].filter(Boolean).join(", "));

const RISKS = [
  "I could lose some or all of my money: through bad loans, code bugs, wrong price data, the curator's decisions, or USDC losing its $1 value.",
  "In ETH vaults, ETH's price can fall, so what I have can be worth fewer dollars even when the vault earns.",
  "The rate changes and isn't guaranteed.",
  "If too much of the vault's money is lent out, I may have to wait to withdraw.",
  "This isn't a bank deposit, and there's no deposit insurance.",
];

/** The person's USDC, ETH and WETH on a vault's chain. */
const walletOn = (data: Overview, v: Vault): Wallet | null => data.wallet?.chains?.[v.chainKey] ?? (v.chainKey === "base" ? data.wallet : null);
const SCAN: Record<string, string> = { base: "BaseScan", ethereum: "Etherscan" };

/** Orvyn Earn: lend USDC or ETH on Base and Ethereum through Morpho vaults, from the person's own wallet.
 * A tab of Finance (embedded), or a page of its own. */
export function Earn({ embedded = false }: { embedded?: boolean }) {
  const { accountId, signIn, busy } = useWallet();
  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [action, setAction] = useState<{ vault: string; kind: "deposit" | "withdraw" } | null>(null);
  const [asset, setAsset] = useState<"all" | Asset>("all");
  const [chain, setChain] = useState<"all" | "base" | "ethereum">("all");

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
  const has = (v: Vault) => (v.position?.amount ?? 0) > 0;
  // Yours first, then open ones; then USDC before ETH, Base before Ethereum, higher rates first.
  const shown = (data?.vaults ?? [])
    .filter((v) => (asset === "all" || v.asset === asset) && (chain === "all" || v.chainKey === chain))
    .sort((a, b) => Number(has(b)) - Number(has(a)) || Number(b.open) - Number(a.open) || a.asset.localeCompare(b.asset) * -1 || a.chainKey.localeCompare(b.chainKey) || (b.rate30d ?? 0) - (a.rate30d ?? 0));
  const best = (a: Asset) => Math.max(0, ...(data?.vaults ?? []).filter((v) => v.asset === a && v.open).map((v) => v.rate30d ?? 0));

  return (
    <>
      {!embedded && (
        <section className="page-head">
          <div>
            <p className="eyebrow">Money</p>
            <h1>Earn</h1>
          </div>
        </section>
      )}
      <section className="nb-hero">
        <div className="nb-balance">
          <span className="nb-label">In Earn <span className="nb-coins"><PlatformLogo id="usdc" size={16} /><PlatformLogo id="eth" size={16} /></span></span>
          {/* a balance that couldn't be read is never shown as zero */}
          <b>{!accountId ? "$0.00" : money(data?.total)}</b>
          {accountId && data && data.total == null && <span>Couldn&apos;t read all of your balance. Your money is still in the vaults.</span>}
          {(failed || (accountId && data && data.total == null)) && <button type="button" className="nb-retry" onClick={() => void load()}>{failed ? "Couldn't load Earn. Try again" : "Try again"}</button>}
        </div>
        <div className="en-hero-side">
          {data && anyOpen && (
            <div className="en-best">
              <span><PlatformLogo id="usdc" size={16} /> USDC up to <b>{pct(best("USDC"))}</b></span>
              <span><PlatformLogo id="eth" size={16} /> ETH up to <b>{pct(best("ETH"))}</b></span>
            </div>
          )}
          <span className="en-via"><PlatformLogo id="morpho" size={16} label /><span>on</span><PlatformLogo id="base" size={16} label /><PlatformLogo id="ethereum" size={16} label /></span>
          {!accountId && <button type="button" className="btn btn-sky" disabled={busy} onClick={() => signIn().catch(() => undefined)}>Sign in</button>}
        </div>
        <p className="en-lede">Lend USDC or ETH through Morpho vaults, straight from your wallet. Orvyn never holds your money and takes no fee. Rates are the past 30 days, after the vault&apos;s fees.</p>
      </section>

      {data && !anyOpen && <p className="notice">Deposits aren&apos;t open yet. You can look at the vaults now, and withdrawals are always open.</p>}
      {!data && !failed && <div className="empty"><span>Loading Earn…</span></div>}

      {data && (
        <section className="card en-list" aria-label="Vaults">
          <div className="en-filters">
            <div className="segmented" role="radiogroup" aria-label="Asset">
              {(["all", "USDC", "ETH"] as const).map((a) => <button key={a} type="button" role="radio" aria-checked={asset === a} onClick={() => setAsset(a)}>{a === "all" ? "All" : <><PlatformLogo id={a === "ETH" ? "eth" : "usdc"} size={14} /> {a}</>}</button>)}
            </div>
            <div className="segmented" role="radiogroup" aria-label="Network">
              {(["all", "base", "ethereum"] as const).map((c) => <button key={c} type="button" role="radio" aria-checked={chain === c} onClick={() => setChain(c)}>{c === "all" ? "All networks" : <><PlatformLogo id={c} size={14} /> {c === "base" ? "Base" : "Ethereum"}</>}</button>)}
            </div>
          </div>
          <div className="en-head" aria-hidden="true">
            <span>Vault</span>
            <span>Rate</span>
            <span>Size</span>
            <span>{accountId ? "You have" : "Fees"}</span>
            <span />
          </div>
          {shown.map((v) => {
            const isOpen = expanded === v.id;
            const doing = action?.vault === v.id ? action.kind : null;
            const toggle = (kind: "deposit" | "withdraw") => setAction(doing === kind ? null : { vault: v.id, kind });
            const unread = accountId && !v.position;
            return (
              <div key={v.id} className={`en-row${isOpen ? " on" : ""}`}>
                <button type="button" className="en-sum" aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : v.id)}>
                  <span className="en-who">
                    <span className="logo-pair"><PlatformLogo id={v.asset === "ETH" ? "eth" : "usdc"} size={26} />{!(v.asset === "ETH" && v.chainKey === "ethereum") && <PlatformLogo id={v.chainKey} size={26} />}</span>
                    <span className="en-who-text">
                      <b>{v.name}</b>
                      <span>{v.curator} · {v.chain}{v.open ? "" : " · closed"}</span>
                    </span>
                  </span>
                  <span className="en-r"><b>{pct(v.rate30d)}</b></span>
                  <span className="en-c">{size(v.asset, v.total)}</span>
                  <span className="en-c">
                    {accountId ? (unread ? "—" : has(v) ? <b>{amountOf(v.asset, v.position!.amount)}</b> : <span className="faint">None</span>) : v.performanceFee == null || v.managementFee == null ? "—" : fees(v.performanceFee, v.managementFee)}
                  </span>
                  <span className="en-chev" aria-hidden="true">›</span>
                </button>
                {isOpen && (
                  <div className="en-more">
                    <dl className="en-facts">
                      <div><dt>Past 7 days</dt><dd>{pct(v.rate7d)} a year</dd></div>
                      <div><dt>Can be withdrawn now</dt><dd>{size(v.asset, v.cash)}</dd></div>
                      <div><dt>Vault fees</dt><dd>{v.performanceFee == null || v.managementFee == null ? "—" : fees(v.performanceFee, v.managementFee)}</dd></div>
                      <div><dt>Lends against</dt><dd>{v.backing ? v.backing.map((b) => `${b.symbol} ${pct(b.share, b.share < 0.01 ? 1 : 0)}`).join(", ") : "—"}</dd></div>
                    </dl>
                    {accountId && v.position && has(v) && (
                      <p className="muted en-mine-line">
                        You have <b>{amountOf(v.asset, v.position.amount)}</b>
                        {v.asset === "ETH" && v.position.value != null ? ` (about ${money(v.position.value)})` : ""}
                        {v.position.earned != null ? `. ${v.position.earned < 0 ? "Lost" : "Earned"} so far: ${amountOf(v.asset, Math.abs(v.position.earned))}` : ""}
                        {v.position.withdrawable != null && v.position.withdrawable < v.position.amount ? `. You can withdraw ${amountOf(v.asset, v.position.withdrawable)} now; the rest is lent out.` : "."}
                      </p>
                    )}
                    {unread && <p className="muted">Couldn&apos;t read your balance. Your money is still in the vault.</p>}
                    <div className="en-actions">
                      {accountId && v.open && <button type="button" className="btn btn-primary btn-sm" aria-expanded={doing === "deposit"} onClick={() => toggle("deposit")}>Deposit</button>}
                      {/* also when the balance couldn't be read: withdrawing never waits on that */}
                      {accountId && (unread || has(v)) && <button type="button" className="btn btn-sm" aria-expanded={doing === "withdraw"} onClick={() => toggle("withdraw")}>Withdraw</button>}
                      <a className="en-link" href={`${v.explorer}/address/${v.address}`} target="_blank" rel="noreferrer">See it on {SCAN[v.chainKey] ?? "the explorer"} ↗</a>
                    </div>
                    {doing && <Move key={doing} kind={doing} vault={v} data={data} onAccepted={load} onDone={load} />}
                  </div>
                )}
              </div>
            );
          })}
          {shown.length === 0 && <p className="faint en-none">No vaults match.</p>}
        </section>
      )}

      {data && (
        <section className="card en-risks">
          <h2 className="h-ic"><TitleIcon n="alert" />What could go wrong</h2>
          <ul className="en-risk-list">
            <li><b>You could lose money.</b> Bad loans, code bugs, wrong price data, a curator&apos;s poor decisions or USDC losing its $1 value could cost you some or all of it.</li>
            <li><b>ETH&apos;s price moves.</b> ETH vaults earn in ETH. If ETH&apos;s price falls, what you have is worth fewer dollars, even when the vault earns.</li>
            <li><b>You may have to wait.</b> The vaults lend most of their money out. If too many people withdraw at once, you may have to wait for borrowers to repay.</li>
            <li><b>Rates change.</b> They depend on what borrowers pay. Past rates don&apos;t tell you what you&apos;ll earn. &quot;High Yield&quot; and &quot;Frontier&quot; vaults lend against riskier collateral for more.</li>
            <li><b>More vaults don&apos;t always mean less risk.</b> Many lend against the same collateral, so one problem can affect several.</li>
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
  const sym = vault.asset;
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
      const what = all ? "everything" : `${amount.trim()} ${sym}`;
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
  const steps = review
    ? deposit
      ? [(review.wrap ?? 0) > 0 && `turning ${num(review.wrap!, 6)} ETH into WETH, which the vault takes`, `letting the vault take exactly this much ${sym === "ETH" ? "WETH" : "USDC"}`, "the deposit"].filter(Boolean)
      : sym === "ETH"
        ? ["the withdrawal", "turning the WETH back into ETH"]
        : ["the withdrawal"]
    : [];
  return (
    <div className="en-panel">
      <h3>{deposit ? "Deposit" : "Withdraw"}</h3>
      {review ? (
        <>
          <dl className="nb-review">
            <div><dt>{deposit ? "You deposit" : all ? "You withdraw everything, about" : "You withdraw"}</dt><dd>{num(review.amount, 6)} {sym}{sym === "ETH" && review.amountUsd != null ? ` (about ${money(review.amountUsd)})` : ""}</dd></div>
            <div><dt>{deposit ? "Into" : "From"}</dt><dd>{vault.name}</dd></div>
            <div><dt>{deposit ? "Shares go to" : "Money goes to"}</dt><dd>Your own wallet, on {vault.chain}</dd></div>
            {deposit && <div><dt>Vault fees now</dt><dd>{fees(review.performanceFee ?? 0, review.managementFee ?? 0)}</dd></div>}
            <div><dt>Orvyn fee</dt><dd>None</dd></div>
          </dl>
          <p className="muted">
            {steps.length > 1 ? `Your wallet asks you to approve ${steps.length === 2 ? "two" : "three"} things: ${steps.join(", then ")}.` : "Your wallet asks you to approve the withdrawal."} The network fee is paid in ETH on {vault.chain}.
          </p>
          <div className="nb-actions">
            <button type="button" className="btn btn-primary" disabled={working} onClick={() => void send()}>{working ? "Approve it in your wallet…" : deposit ? `Deposit ${amount.trim()} ${sym}` : all ? "Withdraw everything" : `Withdraw ${amount.trim()} ${sym}`}</button>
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
              <label htmlFor="en-amount">Amount in {sym}</label>
              <input id="en-amount" inputMode="decimal" autoComplete="off" placeholder={sym === "ETH" ? "0.0" : "0.00"} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />
            </div>
          )}
          <p className="faint">
            {deposit
              ? sym === "ETH"
                ? `You have ${ethAmount(mine?.eth)}${(mine?.weth ?? 0) > 0 ? ` and ${ethAmount(mine?.weth)} as WETH` : ""} on ${vault.chain}. About ${num(mine?.feeReserve ?? 0, 4)} ETH stays in your wallet for network fees. For now, you can have up to ${usd(data.limitUsd)} in Earn in total, counting ETH at today's price.`
                : `You have ${money(mine?.usdc)} in USDC on ${vault.chain}. For now, you can have up to ${usd(data.limitUsd)} in Earn in total, including what it has earned.`
              : vault.position?.withdrawable != null
                ? `You can withdraw ${amountOf(sym, vault.position.withdrawable)} now.`
                : "Couldn't check how much you can withdraw. You can still try."}
          </p>
          {eth === 0 && <p className="notice warn">You need a little ETH on {vault.chain} to pay the network fee. <Link href="/finance">Add some in Finance</Link></p>}
          {vault.chainKey === "ethereum" && <p className="faint">Network fees on Ethereum can be several dollars for each step, so small amounts may cost more in fees than they earn.</p>}
          <button type="submit" className="btn btn-primary" disabled={working || (!all && !(Number(amount) > 0))}>{working ? "Checking…" : "Review"}</button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {done && <p className="up" role="status">{done.text} <a href={done.url} target="_blank" rel="noreferrer">See the transaction</a></p>}
    </div>
  );
}
