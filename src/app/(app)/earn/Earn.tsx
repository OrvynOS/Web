"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { num, usd } from "@/components/format";
import { api } from "@/lib/inference";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import { TitleIcon } from "@/components/Ico";
import { PlatformLogo } from "@/components/PlatformLogo";

type Asset = "USDT" | "USDC" | "BNB";
type ProtocolKey = "aave" | "venus" | "lista";

interface Market {
  id: string;
  protocol: ProtocolKey;
  protocolName: string;
  site: string;
  asset: Asset;
  name: string;
  by: string;
  address: string;
  open: boolean;
  /** a year, after the market's own fees; null when it couldn't be read */
  rate: number | null;
  total: number | null;
  cash: number | null;
  fee: number | null;
  position: { amount: number; value: number | null } | null;
}
interface Wallet {
  usdt: number | null;
  usdc: number | null;
  bnb: number | null;
  wbnb: number | null;
  feeReserve: number;
}
interface Overview {
  chainId: number;
  explorer: string;
  limitUsd: number;
  terms: number;
  accepted: boolean;
  wallet: Wallet | null;
  total: number | null;
  markets: Market[];
}
interface Prepared {
  chainId: number;
  calls: UnsignedCall[];
  amount: number;
  asset: Asset;
  wrap?: number;
  amountUsd?: number | null;
}

const pct = (n: number | null, digits = 2) => (n == null ? "—" : `${(n * 100).toFixed(digits)}%`);
const money = (n: number | null | undefined) => (n == null ? "—" : usd(Math.floor(n * 100 + 1e-6) / 100));
const bnbAmount = (n: number | null | undefined, digits = 5) => (n == null ? "—" : `${num(Math.floor(n * 10 ** digits + 1e-9) / 10 ** digits, digits)} BNB`);
const amountOf = (asset: Asset, n: number | null | undefined) => (asset === "BNB" ? bnbAmount(n) : n == null ? "—" : `${num(Math.floor(n * 100 + 1e-6) / 100, 2)} ${asset}`);
const size = (asset: Asset, n: number | null) => (n == null ? "—" : asset === "BNB" ? `${num(n, 0)} BNB` : n >= 1e6 ? `$${num(n / 1e6, 1)}m` : `$${num(n / 1e3, 0)}k`);
const coin = (a: Asset) => (a === "BNB" ? "bnb" : a === "USDT" ? "usdt" : "usdc");

const PROTOCOLS: { key: ProtocolKey; name: string }[] = [
  { key: "aave", name: "Aave" },
  { key: "venus", name: "Venus" },
  { key: "lista", name: "Lista" },
];

/** A protocol's own mark. */
function ProtocolLogo({ id, size = 26 }: { id: ProtocolKey; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="en-proto" src={`/protocols/${id}.webp`} alt="" width={size} height={size} />;
}

const RISKS = [
  "I could lose some or all of my money: through bad loans, code bugs, wrong price data, a vault curator's decisions, or a stablecoin losing its $1 value.",
  "In BNB markets, BNB's price can fall, so what I have can be worth fewer dollars even when it earns.",
  "The rate changes and isn't guaranteed.",
  "If too much of a market's money is lent out, I may have to wait to withdraw.",
  "Aave, Venus and Lista run these markets, not Orvyn. This isn't a bank deposit, and there's no deposit insurance.",
];

/** Orvyn Earn: lend USDT, USDC or BNB on BNB Chain through Aave, Venus or Lista, from the person's
 * own wallet. A tab of Finance (embedded), or a page of its own. */
export function Earn({ embedded = false }: { embedded?: boolean }) {
  const { accountId, signIn, busy } = useWallet();
  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [action, setAction] = useState<{ market: string; kind: "deposit" | "withdraw" } | null>(null);
  const [asset, setAsset] = useState<"all" | Asset>("all");
  const [protocol, setProtocol] = useState<"all" | ProtocolKey>("all");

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

  const markets = data?.markets ?? [];
  const anyOpen = markets.some((m) => m.open);
  const has = (m: Market) => (m.position?.amount ?? 0) > 0;
  // yours first, then open ones, then higher rates
  const shown = markets
    .filter((m) => (asset === "all" || m.asset === asset) && (protocol === "all" || m.protocol === protocol))
    .sort((a, b) => Number(has(b)) - Number(has(a)) || Number(b.open) - Number(a.open) || (b.rate ?? 0) - (a.rate ?? 0));
  const best = (a: Asset) => Math.max(0, ...markets.filter((m) => m.asset === a && m.open).map((m) => m.rate ?? 0));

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
          <span className="nb-label">In Earn <span className="nb-coins"><PlatformLogo id="usdt" size={16} /><PlatformLogo id="usdc" size={16} /><PlatformLogo id="bnb" size={16} /></span></span>
          {/* a balance that couldn't be read is never shown as zero */}
          <b>{!accountId ? "$0.00" : money(data?.total)}</b>
          {accountId && data && data.total == null && <span>Couldn&apos;t read all of your balance. Your money is still in the markets.</span>}
          {(failed || (accountId && data && data.total == null)) && <button type="button" className="nb-retry" onClick={() => void load()}>{failed ? "Couldn't load Earn. Try again" : "Try again"}</button>}
        </div>
        <div className="en-hero-side">
          {data && anyOpen && (
            <div className="en-best">
              {(["USDT", "USDC", "BNB"] as const).map((a) => <span key={a}><PlatformLogo id={coin(a)} size={16} /> {a} up to <b>{pct(best(a))}</b></span>)}
            </div>
          )}
          <span className="en-via">{PROTOCOLS.map((p) => <span key={p.key} className="en-via-p"><ProtocolLogo id={p.key} size={16} />{p.name}</span>)}<span>on</span><PlatformLogo id="bnb" size={16} label /></span>
          {!accountId && <button type="button" className="btn btn-sky" disabled={busy} onClick={() => signIn().catch(() => undefined)}>Sign in</button>}
        </div>
        <p className="en-lede">Lend USDT, USDC or BNB on BNB Chain through Aave, Venus or Lista, straight from your wallet. Orvyn never holds your money and takes no fee. Rates are yearly, after each market&apos;s own fees, and change all the time.</p>
      </section>

      {data && !anyOpen && <p className="notice">Deposits aren&apos;t open right now. Withdrawals are always open.</p>}
      {!data && !failed && <div className="empty"><span>Loading Earn…</span></div>}

      {data && (
        <section className="card en-list" aria-label="Markets">
          <div className="en-filters">
            <div className="segmented" role="radiogroup" aria-label="Coin">
              {(["all", "USDT", "USDC", "BNB"] as const).map((a) => <button key={a} type="button" role="radio" aria-checked={asset === a} onClick={() => setAsset(a)}>{a === "all" ? "All" : <><PlatformLogo id={coin(a)} size={14} /> {a}</>}</button>)}
            </div>
            <div className="segmented" role="radiogroup" aria-label="Protocol">
              <button type="button" role="radio" aria-checked={protocol === "all"} onClick={() => setProtocol("all")}>All</button>
              {PROTOCOLS.map((p) => <button key={p.key} type="button" role="radio" aria-checked={protocol === p.key} onClick={() => setProtocol(p.key)}><ProtocolLogo id={p.key} size={14} /> {p.name}</button>)}
            </div>
          </div>
          <div className="en-head" aria-hidden="true">
            <span>Market</span>
            <span>Rate</span>
            <span>Size</span>
            <span>{accountId ? "You have" : "Fee"}</span>
            <span />
          </div>
          {shown.map((m) => {
            const isOpen = expanded === m.id;
            const doing = action?.market === m.id ? action.kind : null;
            const toggle = (kind: "deposit" | "withdraw") => setAction(doing === kind ? null : { market: m.id, kind });
            const unread = accountId && !m.position;
            return (
              <div key={m.id} className={`en-row${isOpen ? " on" : ""}`}>
                <button type="button" className="en-sum" aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : m.id)}>
                  <span className="en-who">
                    <span className="logo-pair"><ProtocolLogo id={m.protocol} size={26} /><PlatformLogo id={coin(m.asset)} size={26} /></span>
                    <span className="en-who-text">
                      <b>{m.name}</b>
                      <span>{m.by}{m.open ? "" : " · closed"}</span>
                    </span>
                  </span>
                  <span className="en-r"><b>{pct(m.rate)}</b></span>
                  <span className="en-c">{size(m.asset, m.total)}</span>
                  <span className="en-c">
                    {accountId ? (unread ? "—" : has(m) ? <b>{amountOf(m.asset, m.position!.amount)}</b> : <span className="faint">None</span>) : m.fee == null ? "—" : m.fee === 0 ? "None" : `${pct(m.fee, 0)} of interest`}
                  </span>
                  <span className="en-chev" aria-hidden="true">›</span>
                </button>
                {isOpen && (
                  <div className="en-more">
                    <dl className="en-facts">
                      <div><dt>Rate now</dt><dd>{pct(m.rate)} a year</dd></div>
                      <div><dt>Can be withdrawn now</dt><dd>{m.cash == null ? "—" : size(m.asset, m.cash)}</dd></div>
                      <div><dt>Its fee</dt><dd>{m.fee == null ? "—" : m.fee === 0 ? "None for lenders" : `${pct(m.fee, 0)} of interest`}</dd></div>
                      <div><dt>Run by</dt><dd>{m.by}</dd></div>
                    </dl>
                    {accountId && m.position && has(m) && (
                      <p className="muted en-mine-line">
                        You have <b>{amountOf(m.asset, m.position.amount)}</b>
                        {m.asset === "BNB" && m.position.value != null ? ` (about ${money(m.position.value)})` : ""}.
                      </p>
                    )}
                    {unread && <p className="muted">Couldn&apos;t read your balance. Your money is still there.</p>}
                    <div className="en-actions">
                      {accountId && m.open && <button type="button" className="btn btn-primary btn-sm" aria-expanded={doing === "deposit"} onClick={() => toggle("deposit")}>Deposit</button>}
                      {/* also when the balance couldn't be read: withdrawing never waits on that */}
                      {accountId && (unread || has(m)) && <button type="button" className="btn btn-sm" aria-expanded={doing === "withdraw"} onClick={() => toggle("withdraw")}>Withdraw</button>}
                      <a className="en-link" href={`${data.explorer}/address/${m.address}`} target="_blank" rel="noreferrer">See it on BscScan ↗</a>
                      <a className="en-link" href={m.site} target="_blank" rel="noreferrer">{m.protocolName} ↗</a>
                    </div>
                    {doing && <Move key={doing} kind={doing} market={m} data={data} onAccepted={load} onDone={load} />}
                  </div>
                )}
              </div>
            );
          })}
          {shown.length === 0 && <p className="faint en-none">No markets match.</p>}
        </section>
      )}

      {data && (
        <section className="card en-risks">
          <h2 className="h-ic"><TitleIcon n="alert" />What could go wrong</h2>
          <ul className="en-risk-list">
            <li><b>You could lose money.</b> Bad loans, code bugs, wrong price data, a vault curator&apos;s poor decisions or a stablecoin losing its $1 value could cost you some or all of it.</li>
            <li><b>BNB&apos;s price moves.</b> BNB markets earn in BNB. If BNB&apos;s price falls, what you have is worth fewer dollars, even when it earns.</li>
            <li><b>You may have to wait.</b> The markets lend most of their money out. If too many people withdraw at once, you may have to wait for borrowers to repay. A full Lista vault can turn new deposits away.</li>
            <li><b>Rates change.</b> They depend on what borrowers pay, minute to minute. Today&apos;s rate doesn&apos;t tell you what you&apos;ll earn.</li>
          </ul>
          <p className="faint">
            Orvyn isn&apos;t a bank, and Earn isn&apos;t a savings account. There&apos;s no deposit insurance. Aave, Venus and Lista (with its vault curators) run these markets, not Orvyn. This isn&apos;t financial advice.{" "}
            <a href="https://docs.orvyn.cash/earn" target="_blank" rel="noreferrer">How Earn works</a>
          </p>
          <p className="faint">Had money in Earn on Base or Ethereum? It&apos;s still yours: withdraw it with the same wallet at <a href="https://app.morpho.org" target="_blank" rel="noreferrer">app.morpho.org</a>.</p>
        </section>
      )}
    </>
  );
}

/** Deposit or withdraw: choose an amount, check it, then approve it in the wallet. */
function Move({ kind, market, data, onAccepted, onDone }: { kind: "deposit" | "withdraw"; market: Market; data: Overview; onAccepted: () => Promise<void>; onDone: () => Promise<void> }) {
  const { sendCalls } = useWallet();
  const deposit = kind === "deposit";
  const sym = market.asset;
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
      setReview(await api<Prepared>(`/api/earn/${kind}`, { method: "POST", body: JSON.stringify({ vault: market.id, ...(all ? { all: true } : { amount: amount.trim() }) }) }));
    });
  const send = () =>
    run(async () => {
      const hashes = await sendCalls(review!.calls, review!.chainId);
      const what = all ? "everything" : `${amount.trim()} ${sym}`;
      setDone({ text: deposit ? `Deposited ${what} into ${market.name}.` : `Withdrew ${what} from ${market.name} to your wallet.`, url: `${data.explorer}/tx/${hashes.at(-1)}` });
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

  const w = data.wallet;
  const wraps = market.protocol !== "venus" && sym === "BNB";
  const steps = review
    ? deposit
      ? [(review.wrap ?? 0) > 0 && `turning ${num(review.wrap!, 6)} BNB into WBNB, which ${market.protocolName} takes`, !(market.protocol === "venus" && sym === "BNB") && `letting ${market.protocolName} take exactly this much ${wraps ? "WBNB" : sym}`, "the deposit"].filter(Boolean)
      : wraps
        ? ["the withdrawal", "turning the WBNB back into BNB"]
        : ["the withdrawal"]
    : [];
  const have = sym === "BNB" ? `${bnbAmount(w?.bnb)}${(w?.wbnb ?? 0) > 0 ? ` and ${bnbAmount(w?.wbnb)} as WBNB` : ""}` : money(sym === "USDT" ? w?.usdt : w?.usdc);
  return (
    <div className="en-panel">
      <h3>{deposit ? "Deposit" : "Withdraw"}</h3>
      {review ? (
        <>
          <dl className="nb-review">
            <div><dt>{deposit ? "You deposit" : all ? "You withdraw everything, about" : "You withdraw"}</dt><dd>{num(review.amount, 6)} {sym}{sym === "BNB" && review.amountUsd != null ? ` (about ${money(review.amountUsd)})` : ""}</dd></div>
            <div><dt>{deposit ? "Into" : "From"}</dt><dd>{market.name}</dd></div>
            <div><dt>{deposit ? "Your position stays in" : "Money goes to"}</dt><dd>Your own wallet, on BNB Chain</dd></div>
            <div><dt>Orvyn fee</dt><dd>None</dd></div>
          </dl>
          <p className="muted">
            {steps.length > 1 ? `Your wallet asks you to approve ${steps.length === 2 ? "two" : "three"} things: ${steps.join(", then ")}.` : deposit ? "Your wallet asks you to approve the deposit." : "Your wallet asks you to approve the withdrawal."} The network fee is paid in BNB.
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
              <input id="en-amount" inputMode="decimal" autoComplete="off" placeholder={sym === "BNB" ? "0.0" : "0.00"} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />
            </div>
          )}
          <p className="faint">
            {deposit
              ? `You have ${have} on BNB Chain.${sym === "BNB" ? ` About ${num(w?.feeReserve ?? 0, 4)} BNB stays in your wallet for network fees.` : ""} For now, you can have up to ${usd(data.limitUsd)} in Earn in total, including what it has earned.`
              : market.position ? `You have ${amountOf(sym, market.position.amount)} in it.` : "Couldn't read your balance. You can still try."}
          </p>
          {w?.bnb === 0 && <p className="notice warn">You need a little BNB on BNB Chain to pay the network fee. <Link href="/finance">Add some in Finance</Link></p>}
          <button type="submit" className="btn btn-primary" disabled={working || (!all && !(Number(amount) > 0))}>{working ? "Checking…" : "Review"}</button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {done && <p className="up" role="status">{done.text} <a href={done.url} target="_blank" rel="noreferrer">See the transaction</a></p>}
    </div>
  );
}
