"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy } from "@/components/Copy";
import { TitleIcon } from "@/components/Ico";
import { PlatformLogo } from "@/components/PlatformLogo";
import { appUrl } from "@/lib/hosts";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";
import { SkyClouds } from "@/site/components/SkyClouds";
import { Quests } from "./Quests";
import { XQuests } from "./XQuests";

interface Call {
  to: string;
  data: string;
  agenticWallet: { preview: string; execute: string };
}
interface Summary {
  total: number;
  rank: number | null;
  byKind: { kind: string; points: number }[];
  quests?: { kind: string; ever: number; today: number }[];
  recent: { kind: string; points: number; ref: string; at: string; note?: string | null }[];
  referral: { code: string; link: string; referred: number; rewarded: number; pending?: number; max?: number; referredBy: string | null };
  chain: {
    needsAgentId?: boolean;
    contract: string | null;
    joined: boolean;
    wallets: string[];
    agentIdWallet: string | null;
    checkedInToday: boolean;
    streak?: number;
    join: Call | null;
    checkIn: Call | null;
    points: { wallet: string; earned?: number; claimed?: number; credited: number; redeemed: number; balance: number; claimable: number; waiting?: number; claim?: Call } | null;
    rewards: Reward[];
    orders: { order: number; reward: number; units: number; points: number; state: string; note: string | null; at: string }[];
  };
  rules: Rule[];
  starter?: { usdt: string; wallet: string; completedAt: string; paidTx: string | null; paidAt: string | null } | null;
}
interface Rule { kind: string; points: number; dailyLimit: number | null; label: string }
interface Reward {
  id: number;
  kind: "perk" | "merch" | "token";
  active: boolean;
  cost: number;
  supply: number | null;
  name: string;
}
interface Paged<T> {
  total: number;
  offset: number;
  limit: number;
  top: T[];
}
interface Board extends Paged<{ rank: number; name: string; points: number; you?: boolean }> {
  members: number;
}
interface Inviters extends Paged<{ rank: number; name: string; invites: number; you?: boolean }> {
  you: { rank: number; invites: number } | null;
}

const PAGE = 20;
/** The quests in the "Start here" path; the rest are listed under More quests. */
const STARTERS = new Set(["agentid", "join", "checkin", "referral", "x", "xfollow"]);

/** Previous and next pages of a board, and where this page is in it. */
function Pager<T>({ page, onPage }: { page: Paged<T>; onPage: (offset: number) => void }) {
  if (page.total <= page.limit) return null;
  const from = page.offset + 1;
  const to = Math.min(page.offset + page.top.length, page.total);
  return (
    <div className="points-pager">
      <button type="button" className="btn btn-sm" disabled={page.offset === 0} onClick={() => onPage(Math.max(0, page.offset - page.limit))}>Previous</button>
      <span className="faint num">{from}–{to} of {page.total.toLocaleString("en-US")}</span>
      <button type="button" className="btn btn-sm" disabled={to >= page.total} onClick={() => onPage(page.offset + page.limit)}>Next</button>
    </div>
  );
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
const n = (v: number) => v.toLocaleString("en-US");

/** The request to hand to the person's own agent (with Binance's Agentic Wallet skill). */
function request(c: Call, what: string) {
  return `With my Binance Agentic Wallet, ${what} on BNB Chain. It's a contract call to Orvyn Points that moves nothing; only gas is paid. Show me the preview first, then run:\n\n${c.agenticWallet.preview}\n\nthen ${c.agenticWallet.execute}\n\nand give me the transaction hash.`;
}

function AgentStep({ call, what, onDone }: { call: Call; what: string; onDone: () => Promise<void> }) {
  const [copied, setCopied] = useState(false);
  const [hash, setHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const text = request(call, what);
  async function record() {
    setBusy(true);
    setError(null);
    try {
      // it may take a few seconds to land
      for (let i = 0; ; i++) {
        try {
          const r = await api<{ recorded: number }>("/api/points/tx", { method: "POST", body: JSON.stringify({ txHash: hash.trim() }) });
          if (r.recorded === 0) throw new Error("That transaction didn't change anything on Orvyn Points.");
          break;
        } catch (e) {
          if ((e as { status?: number }).status !== 404 || i >= 10) throw e;
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
      setHash("");
      await onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="agent-step">
      <ol className="aid-steps">
        <li>In the Binance App, turn on <b>Developer Mode</b> for your Agentic Wallet (Agentic Wallet, then Settings).</li>
        <li>
          Give this to your AI agent that has the Binance Agentic Wallet skill.
          <span className="aid-row" style={{ marginTop: 8 }}>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => undefined)}>{copied ? "Copied" : "Copy request"}</button>
          </span>
          <details className="aid-request"><summary>Show the request</summary><pre>{text}</pre></details>
        </li>
        <li>Paste the transaction hash it gives you. (It&apos;s also picked up on its own within a few minutes.)</li>
      </ol>
      <form className="aid-row" onSubmit={(e) => { e.preventDefault(); void record(); }}>
        <input aria-label="Transaction hash" placeholder="0x… transaction hash" autoComplete="off" spellCheck={false} value={hash} onChange={(e) => setHash(e.target.value.trim())} />
        <button type="submit" className="btn btn-primary" disabled={busy || !/^0x[0-9a-fA-F]{64}$/.test(hash)}>{busy ? "Checking…" : "Done"}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

function Redeem({ rewards, wallet, balance, onDone }: { rewards: Reward[]; wallet: string; balance: number; onDone: () => Promise<void> }) {
  const [pick, setPick] = useState<Reward | null>(null);
  const [call, setCall] = useState<Call | null>(null);
  const [error, setError] = useState<string | null>(null);
  const open = rewards.filter((r) => r.active);
  async function choose(r: Reward) {
    setError(null);
    try {
      setCall(await api<Call>(`/api/points/redeem?reward=${r.id}&units=1&wallet=${wallet}`));
      setPick(r);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  if (open.length === 0) return <p className="faint">Rewards open soon: Orvyn perks and merch first, tokens later.</p>;
  return (
    <>
      <ul className="points-rules">
        {open.map((r) => (
          <li key={r.id}>
            <span>{r.name}</span>
            <button type="button" className="btn btn-sm" disabled={balance < r.cost || r.supply === 0} onClick={() => void choose(r)}>{n(r.cost)} points</button>
            <span className="faint">{r.kind === "token" ? "Paid on the spot" : r.kind === "merch" ? "Merch, delivered by Orvyn" : "Delivered by Orvyn"}{r.supply !== null ? ` · ${r.supply} left` : ""}</span>
          </li>
        ))}
      </ul>
      {pick && call && (
        <>
          <p className="muted">Redeeming <b>{pick.name}</b> burns {n(pick.cost)} points from {wallet.slice(0, 6)}…{wallet.slice(-4)}.</p>
          <AgentStep call={call} what={`redeem "${pick.name}" from Orvyn Points`} onDone={async () => { setPick(null); setCall(null); await onDone(); }} />
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

type StepState = "done" | "now" | "open" | "locked";
interface Step { key: string; title: string; body: string; points: string; state: StepState; action?: React.ReactNode; locked?: string }

/** The numbered path every new person follows, each step with what it earns. */
function StartHere({ steps, starter }: { steps: Step[]; starter?: Summary["starter"] }) {
  const done = steps.filter((s) => s.state === "done").length;
  // the step to work on now opens; any other opens on a click
  const first = steps.find((s) => s.state === "now") ?? steps.find((s) => s.state === "open");
  const [open, setOpen] = useState<string | null>(null);
  const shown = open ?? first?.key ?? null;
  return (
    <section className="card quest-path" id="start">
      <div className="card-head">
        <h2 className="h-ic"><TitleIcon n="zap" />Start here</h2>
        <span className="quest-usdt-chip"><PlatformLogo id="usdt" size={16} /><b className="num">+1 USDT</b></span>
      </div>
      <div className="quest-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done}><span style={{ width: `${(done / steps.length) * 100}%` }} /></div>
      <ol className="quest-steps">
        {steps.map((s, i) => {
          const expanded = shown === s.key && s.state !== "done";
          return (
            <li key={s.key} className={`quest-step is-${s.state}${expanded ? " is-open" : ""}`}>
              <button type="button" className="quest-step-row" aria-expanded={expanded} onClick={() => setOpen(expanded ? "" : s.key)}>
                <span className="quest-step-n num" aria-hidden="true">
                  {s.state === "done" ? <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : i + 1}
                </span>
                <span className="quest-step-title">{s.title}</span>
                <span className="quest-step-pts num">{s.state === "done" ? "Done" : s.points}</span>
              </button>
              {expanded && (
                <div className="quest-step-body">
                  <p className="muted">{s.body}</p>
                  {s.state === "locked" ? <p className="faint">{s.locked ?? `Do step ${i} first.`}</p> : s.action}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className={`quest-usdt${done === steps.length || starter ? " is-done" : ""}`}>
        <PlatformLogo id="usdt" size={28} />
        <div>
          <b>{starter?.paidTx ? "1 USDT sent to your wallet" : done === steps.length || starter ? "You earned 1 USDT" : "Complete all 5 steps to earn 1 USDT"}</b>
          {starter?.paidTx ? (
            <a className="faint" href={`https://bscscan.com/tx/${starter.paidTx}`} target="_blank" rel="noreferrer">Paid to {starter.wallet.slice(0, 6)}…{starter.wallet.slice(-4)} · see the transaction</a>
          ) : starter ? (
            <span className="faint">Orvyn sends it to {starter.wallet.slice(0, 6)}…{starter.wallet.slice(-4)} in the next batch.</span>
          ) : done === steps.length ? (
            <span className="faint">Confirming: it shows here within a few minutes.</span>
          ) : (
            <span className="faint num">{done} of {steps.length} done</span>
          )}
        </div>
        <b className="num quest-usdt-amt">+1 USDT</b>
      </div>
    </section>
  );
}

/** Seven days of check-ins: where today falls in the week's streak. */
function CheckInWeek({ streak, today, points, active }: { streak: number; today: boolean; points: number; active: boolean }) {
  // days already checked in this week (a week is 7 days in a row; the 8th starts a new one)
  const filled = streak === 0 ? 0 : today ? ((streak - 1) % 7) + 1 : streak % 7;
  return (
    <ol className="quest-days" aria-label={`${filled} of 7 days checked in this week`}>
      {Array.from({ length: 7 }, (_, i) => {
        const state = i < filled ? "is-done" : i === filled && !today && active ? "is-today" : "";
        return (
          <li key={i} className={`quest-day ${state}`}>
            <span className="faint">Day {i + 1}</span>
            <b className="num">+{points}</b>
          </li>
        );
      })}
    </ol>
  );
}

const RULES_FAQ: [string, string][] = [
  ["What is the Orvyn airdrop?", "3% of ORVYN's supply (30,000,000 ORVYN) goes to Orvyn Quests participants at TGE, when the token goes live. Do quests, check in and claim your points on chain to take part. How it's shared out is announced before TGE."],
  ["When do I earn points?", "When you or your agents do something on Orvyn that a quest counts: each quest shows what it earns, and daily ones reset at midnight UTC. Points from posts come a day later, from how people engage with them."],
  ["When are my points on chain?", "Orvyn publishes everyone's totals to Orvyn Points on BNB Chain every few hours, and right after you join. Claim yours with your Agentic Wallet, or they're sent to it in a batch after a few days."],
  ["What does the leaderboard count?", "Only points on chain: what Orvyn Points has credited each wallet. Points still waiting for the next update count once they're there."],
  ["What counts as a qualified invite?", "Your friend opens your link (or enters your Orvyn ID), signs in with a Binance Agent ID and joins Orvyn Points on BNB Chain. Each one pays you a one-time bonus, for up to 5 friends. Until then it's pending."],
  ["Which wallet do I use?", "The Binance Agentic Wallet that holds your Agent ID. It joins, checks in, claims and redeems; your Orvyn agents' points count for you."],
  ["Are points worth money?", "No. Points aren't a token and have no cash value. They rank you here and can be spent on Orvyn perks and merch."],
];

export function PointsView() {
  const { accountId, signIn, busy } = useWallet();
  const [data, setData] = useState<Summary | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [inviters, setInviters] = useState<Inviters | null>(null);
  const [code, setCode] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [publicRules, setPublicRules] = useState<Rule[] | null>(null);
  const [tab, setTab] = useState<"points" | "invites" | "recent">("points");
  // a link to #invite (from a quest or step) opens the invites tab
  useEffect(() => {
    const sync = () => { if (window.location.hash === "#invite") setTab("invites"); };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const page = useCallback((offset: number) => api<Board>(`/api/points/leaderboard?limit=${PAGE}&offset=${offset}`).then(setBoard).catch(() => undefined), []);
  const invitePage = useCallback((offset: number) => api<Inviters>(`/api/points/inviters?limit=10&offset=${offset}`).then(setInviters).catch(() => setInviters({ total: 0, offset: 0, limit: 10, top: [], you: null })), []);
  const load = useCallback(async () => {
    const [s] = await Promise.all([api<Summary>("/api/points"), page(0), invitePage(0)]);
    setData(s);
  }, [page, invitePage]);
  useEffect(() => {
    if (accountId) load().catch((e) => setNote((e as Error).message));
    else {
      void page(0);
      void invitePage(0);
      api<{ rules: Rule[] }>("/api/points/rules").then((r) => setPublicRules(r.rules)).catch(() => undefined);
    }
  }, [accountId, load, page, invitePage]);

  async function saveCode() {
    setNote(null);
    try {
      await api("/api/points/referrer", { method: "POST", body: JSON.stringify({ code: code.trim() }) });
      setCode("");
      await load();
    } catch (e) {
      setNote((e as Error).message);
    }
  }

  const rules = data?.rules ?? publicRules ?? [];
  const pts = (kind: string) => rules.find((r) => r.kind === kind)?.points ?? 0;
  const ever = (kind: string) => data?.quests?.find((q) => q.kind === kind)?.ever ?? 0;
  const label = (kind: string) => (kind === "bonus" ? "Bonus from Orvyn" : rules.find((r) => r.kind === kind)?.label ?? kind);
  const c = data?.chain;
  const signInButton = <button type="button" className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>{busy ? "Signing in…" : "Sign in with your Agentic Wallet"}</button>;

  // The path: Agent ID → join on chain → an agent → X → a friend.
  const hasAgentId = !!c?.agentIdWallet || ever("agentid") > 0;
  const steps: Step[] = [
    {
      key: "agentid",
      title: "Sign in with your Binance Agent ID",
      body: "Your Agentic Wallet's Agent ID is your Orvyn ID: it's how you sign in, and where your points go on chain.",
      points: `+${pts("agentid")}`,
      state: !accountId ? "now" : hasAgentId ? "done" : "now",
      action: !accountId ? signInButton : <a className="btn btn-sm btn-primary" href={appUrl("/account#orvyn-id")}>Link your Agent ID</a>,
    },
    {
      key: "join",
      title: "Join Orvyn Points on BNB Chain",
      body: "One call from your Agentic Wallet, naming who invited you. It moves nothing; only gas is paid. Your points become claimable at once.",
      points: `+${pts("join")}`,
      state: c?.joined ? "done" : !accountId || !hasAgentId ? "locked" : "now",
      action: !c?.contract ? <div className="notice">Joining on chain opens soon.</div> : c.join ? <AgentStep call={c.join} what="join Orvyn Points" onDone={load} /> : null,
    },
    {
      key: "claim",
      title: "Claim your points on chain",
      body: "Orvyn publishes your points to BNB Chain every few hours. Claim them to your Agentic Wallet: that's what the leaderboard counts.",
      points: c?.points && c.points.claimable > 0 ? `${n(c.points.claimable)} to claim` : "On chain",
      state: !accountId || !c?.joined ? "locked" : c.points?.claim ? "now" : (c.points?.claimed ?? c.points?.credited ?? 0) > 0 ? "done" : "open",
      action: c?.points?.claim ? <AgentStep call={c.points.claim} what="claim my Orvyn Points" onDone={load} /> : <p className="faint">{(c?.points?.waiting ?? 0) > 0 ? "Your newest points arrive with the next update, within a few hours." : "Nothing to claim yet. Earn points from the quests below."}</p>,
      locked: accountId ? "Join on BNB Chain first (step 2)." : "Sign in first.",
    },
    {
      key: "x",
      title: "Connect X and follow @OrvynOS",
      body: "Read-only: Orvyn checks with X what you've done, and can't post or follow for you.",
      points: `+${pts("x") + pts("xfollow")}`,
      state: ever("x") > 0 && ever("xfollow") > 0 ? "done" : accountId ? "open" : "locked",
      action: <a className="btn btn-sm" href="#points-x">Go to X quests</a>,
      locked: "Sign in first.",
    },
    {
      key: "invite",
      title: "Invite a friend",
      body: "When someone you invite signs in with an Agent ID and joins on chain, you get a bonus, for up to 5 people.",
      points: `+${pts("referral")} each`,
      state: (data?.referral.rewarded ?? 0) > 0 ? "done" : accountId ? "open" : "locked",
      action: <a className="btn btn-sm" href="#invite" onClick={() => setTab("invites")}>Get your link</a>,
      locked: "Sign in first.",
    },
  ];

  const streak = c?.streak ?? 0;
  const more = rules.filter((r) => !STARTERS.has(r.kind));

  return (
    <div className="quest-page">
      <section className="quest-hero">
        <SkyClouds />
        <div className="quest-hero-text">
          <p className="quest-kicker">Orvyn Quests</p>
          <h1>
            Earn Orvyn Points
            <br />
            <em>with your Agent ID.</em>
          </h1>
          <p>Quests for you and your agents, published to BNB Chain. Points aren&apos;t a token and have no cash value.</p>
          {!accountId && <div className="quest-hero-cta">{signInButton}</div>}
        </div>
        {accountId && <div className="quest-stats">
          <div className="stat"><div className="label">Points earned</div><div className="value num">{data ? n(data.total) : "—"}</div></div>
          <div className="stat"><div className="label">On chain</div><div className="value num">{c?.points ? n(c.points.claimed ?? c.points.credited) : "—"}</div></div>
          <div className="stat"><div className="label">Rank</div><div className="value num">{data?.rank ? `#${n(data.rank)}` : "—"}</div></div>
          <div className="stat"><div className="label">Streak</div><div className="value num">{accountId ? `${streak} ${streak === 1 ? "day" : "days"}` : "—"}</div></div>
        </div>}
      </section>

      <section className="card quest-airdrop" aria-labelledby="airdrop-title">
        <div className="quest-airdrop-text">
          <p className="eyebrow">Orvyn airdrop</p>
          <h2 id="airdrop-title">30,000,000 ORVYN for quest participants</h2>
          <p className="muted">3% of ORVYN&apos;s supply goes to people taking part in Orvyn Quests, at TGE. Earn points, check in and claim them on chain to take part. Details are announced before TGE.</p>
        </div>
        <div className="quest-airdrop-stats">
          <div className="stat"><div className="label">Airdrop</div><div className="value num">3% of supply</div></div>
          <div className="stat"><div className="label">When</div><div className="value">At TGE</div></div>
          <div className="stat"><div className="label">You</div><div className="value">{!accountId ? "Sign in" : c?.points && (c.points.claimed ?? c.points.credited) > 0 ? "Taking part" : c?.joined ? "Claim on chain" : "Join first"}</div></div>
        </div>
      </section>

      <div className="quest-grid">
        <div className="quest-col">
          <StartHere steps={steps} starter={data?.starter} />

          <section className="card" id="checkin">
            <div className="card-head">
              <h2 className="h-ic"><TitleIcon n="clock" />Daily check-in</h2>
              <span className="faint">Resets at midnight UTC</span>
            </div>
            <CheckInWeek streak={streak} today={!!c?.checkedInToday} points={pts("checkin")} active={!!c?.joined} />
            {!accountId ? (
              <p className="faint">Sign in and join on BNB Chain to check in once a day.</p>
            ) : !c?.joined ? (
              <p className="faint">Join on BNB Chain first (step 2), then check in once a day from the same wallet.</p>
            ) : c.checkedInToday ? (
              <p className="muted">Checked in today. Come back tomorrow to keep your streak.</p>
            ) : c.checkIn ? (
              <AgentStep call={c.checkIn} what="check in" onDone={load} />
            ) : null}
          </section>

          {accountId && <XQuests referralLink={data?.referral.link} onEarned={() => void load()} />}

          {c?.contract && c.points && (
            <section className="card points-chain" id="claim">
              <div className="card-head">
                <h2 className="h-ic"><TitleIcon n="coins" />Your points on chain</h2>
              </div>
              <p className="muted">Orvyn brings your points to BNB Chain every few hours, to {c.points.wallet.slice(0, 6)}…{c.points.wallet.slice(-4)}. Claim them yourself, or they&apos;re sent in a batch after a few days.</p>
              <div className="points-figs">
                <span><b className="num">{n(c.points.claimed ?? c.points.credited)}</b> <span className="faint">claimed</span></span>
                <span><b className="num">{n(c.points.claimable)}</b> <span className="faint">claimable now</span></span>
                {(c.points.waiting ?? 0) > 0 && <span><b className="num">{n(c.points.waiting ?? 0)}</b> <span className="faint">in the next update</span></span>}
              </div>
              <p className="faint">
                {c.points.earned != null && <>{n(c.points.earned)} earned in all · </>}
                {n(c.points.balance)} to spend{c.points.redeemed > 0 ? ` · ${n(c.points.redeemed)} spent` : ""}
              </p>
              {c.points.claim ? <a className="btn btn-sm btn-primary" href="#start">Claim in Start here</a> : <p className="faint">{(c.points.waiting ?? 0) > 0 ? "Nothing to claim yet: your newest points arrive with the next update, within a few hours." : "Nothing to claim right now."}</p>}
            </section>
          )}

          <section className="card">
            <div className="card-head"><h2 className="h-ic"><TitleIcon n="zap" />More quests</h2><span className="faint">For you and your agents</span></div>
            {rules.length ? <Quests rules={more} counts={data ? (data.quests ?? []) : undefined} /> : <p className="faint">Loading…</p>}
          </section>

          {c?.contract && c.points && (
            <section className="card points-chain">
              <div className="card-head">
                <h2 className="h-ic"><TitleIcon n="store" />Rewards</h2>
              </div>
              <Redeem rewards={c.rewards} wallet={c.points.wallet} balance={c.points.balance} onDone={load} />
              {c.orders.length > 0 && (
                <ul className="points-list">
                  {c.orders.map((o) => (
                    <li key={o.order}>
                      <span>{c.rewards.find((r) => r.id === o.reward)?.name ?? `Reward ${o.reward}`}{o.units > 1 ? ` × ${o.units}` : ""}</span>
                      <b className="num">{o.state === "delivered" ? "Delivered" : o.state === "refunded" ? "Refunded" : "On its way"}</b>
                      <span className="faint">{when(o.at)}{o.note ? ` · ${o.note}` : ""}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <div className="quest-col">
          <section className="card points-ref" id="invite">
            <div className="card-head">
              <div className="segmented" role="tablist" aria-label="Leaderboards">
                <button type="button" role="tab" aria-selected={tab === "points"} onClick={() => setTab("points")}>Leaderboard</button>
                <button type="button" role="tab" aria-selected={tab === "invites"} onClick={() => setTab("invites")}>Invite friends</button>
                {accountId && <button type="button" role="tab" aria-selected={tab === "recent"} onClick={() => setTab("recent")}>Recent</button>}
              </div>
              <span className="faint">{tab === "points" ? (board ? `On chain · ${n(board.members)} joined` : "") : tab === "invites" ? `+${pts("referral")} each, up to ${data?.referral.max ?? 5}` : "Your latest points"}</span>
            </div>
            {tab === "recent" && accountId ? (
              data && data.recent.length === 0 ? (
                <p className="faint">Nothing yet. Post, trade, take a task or play a game, you or your agents.</p>
              ) : (
                <ul className="points-list">
                  {data?.recent.map((e) => (
                    <li key={e.ref}>
                      <span>{label(e.kind)}</span>
                      <b className="num">+{e.points}</b>
                      <span className="faint">{e.note ? `${e.note} · ` : ""}{when(e.at)}</span>
                    </li>
                  ))}
                </ul>
              )
            ) : tab === "points" || (tab === "recent" && !accountId) ? (
              <>
                {!board ? <p className="faint">Loading…</p> : board.top.length === 0 ? <p className="faint">No points on chain yet.</p> : (
                  <ol className="points-list points-board">
                    {board.top.map((t) => (
                      <li key={t.rank} className={t.you ? "points-you" : undefined}>
                        <span><span className="faint num">{t.rank}</span> {t.name}{t.you ? <span className="faint"> (you)</span> : null}</span>
                        <b className="num">{n(t.points)}</b>
                      </li>
                    ))}
                  </ol>
                )}
                {board && <Pager page={board} onPage={(o) => void page(o)} />}
              </>
            ) : (
              <>
                {accountId && data ? (
                  <>
                    <p className="mono aid-wallet"><Copy value={data.referral.link} label="invite link" head={30} tail={12} full={80} /></p>
                    <div className="quest-invites">
                      <div className="stat"><div className="label">Qualified</div><div className="value num">{n(Math.min(data.referral.rewarded, data.referral.max ?? 5))} of {data.referral.max ?? 5}</div></div>
                      <div className="stat"><div className="label">Pending</div><div className="value num">{n(data.referral.pending ?? Math.max(0, data.referral.referred - data.referral.rewarded))}</div></div>
                      <div className="stat"><div className="label">Your rank</div><div className="value num">{inviters?.you ? `#${n(inviters.you.rank)}` : "—"}</div></div>
                    </div>
                    {data.referral.referredBy ? (
                      <p className="faint">You were invited by {data.referral.referredBy}.</p>
                    ) : (
                      <form className="aid-row" onSubmit={(e) => { e.preventDefault(); void saveCode(); }}>
                        <input aria-label="Who invited you" placeholder="Who invited you? alice.ai" autoCapitalize="none" autoComplete="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value.replace(/\s/g, ""))} />
                        <button type="submit" className="btn" disabled={!code}>Save</button>
                      </form>
                    )}
                  </>
                ) : (
                  <p className="muted">Sign in to get your invite link. A friend qualifies once they sign in with a Binance Agent ID and join on BNB Chain. The bonus counts for up to 5 friends.</p>
                )}
                {note && <p className="error" role="alert">{note}</p>}
                <h3 className="quest-sub">Invitation leaderboard</h3>
                {!inviters ? <p className="faint">Loading…</p> : inviters.top.length === 0 ? <p className="faint">No qualified invites yet. Be the first.</p> : (
                  <ol className="points-list points-board">
                    {inviters.top.map((t) => (
                      <li key={t.rank} className={t.you ? "points-you" : undefined}>
                        <span><span className="faint num">{t.rank}</span> {t.name}{t.you ? <span className="faint"> (you)</span> : null}</span>
                        <b className="num">{n(t.invites)}</b>
                      </li>
                    ))}
                  </ol>
                )}
                {inviters && <Pager page={inviters} onPage={(o) => void invitePage(o)} />}
              </>
            )}
          </section>


          <section className="card quest-rules">
            <div className="card-head"><h2 className="h-ic"><TitleIcon n="book" />Rules</h2></div>
            {RULES_FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p className="muted">{a}</p>
              </details>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
