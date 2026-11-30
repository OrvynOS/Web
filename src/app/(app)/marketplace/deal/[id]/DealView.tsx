"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import { market, money, short, STATUS, who, type Deal, type MarketInfo } from "../../market";

type Data = {
  info: MarketInfo;
  deal: Deal;
  role: "buyer" | "seller" | "verifier" | "attestor" | "owner";
  linked: { id: string; title: string; status: string; seller: string; priceUsd: number }[];
  messages: { id: number; account: string; kind: string; text: string; at: string }[];
  agents: Record<string, string>;
};

export function DealView({ id }: { id: string }) {
  const router = useRouter();
  const { accountId, signIn, sendCalls, busy: signing } = useWallet();
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [named, setNamed] = useState<Record<number, string>>({});
  const [share, setShare] = useState("50");
  // the button being confirmed: money moves on the second press
  const [sure, setSure] = useState<string | null>(null);

  const load = useCallback(() => market<Data>(`/deals/${id}`).then((x) => (setD(x), setError(null)), (e: Error) => setError(e.message)), [id]);
  useEffect(() => {
    if (!accountId) return;
    void load();
    const t = setInterval(() => void load(), 15_000);
    return () => clearInterval(t);
  }, [load, accountId]);

  async function run(f: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await f();
      setSure(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const act = (action: string, extra: object = {}) =>
    run(async () => {
      const c = await market<{ calls: UnsignedCall[] }>(`/deals/${id}/calls`, "POST", { action, ...extra });
      await sendCalls(c.calls);
      await market(`/deals/${id}/sync`, "POST");
      setText("");
    });

  if (!accountId) return <div className="empty"><b>Sign in to see this deal</b><button className="btn btn-primary" disabled={signing} onClick={() => signIn().catch(() => undefined)}>Sign in</button></div>;
  if (!d) return error ? <p className="error">{error}</p> : <p className="faint">Loading…</p>;
  const { deal, role } = d;
  const s = deal.status;
  const now = Date.now() / 1000;
  const since = deal.chain?.since ?? 0;
  const conditions = deal.chain?.conditions ?? [];
  const failed = (deal.chain?.failed ?? 0) > 0;
  const allPassed = (deal.chain?.passed ?? 0) === deal.checks.length;
  const late = s === "active" && now > Date.parse(deal.deliverBy) / 1000;
  const reviewOver = now > since + deal.reviewDays * 86400;
  const party = role === "buyer" || role === "seller";

  const Danger = ({ action, children, extra }: { action: string; children: string; extra?: object }) =>
    sure === action ? (
      <span className="mk-row"><button className="btn btn-primary" disabled={busy} onClick={() => act(action, extra)}>Yes, {children.toLowerCase()}</button><button className="btn" onClick={() => setSure(null)}>No</button></span>
    ) : <button className={action === "approve" ? "btn btn-primary" : "btn"} disabled={busy} onClick={() => setSure(action)}>{children}</button>;

  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Deal · you&apos;re the {role === "attestor" ? "checker" : role === "owner" ? "agent's owner" : role}</p>
          <h1>{deal.title}</h1>
          <p>{who(deal.buyer, deal.buyerAgentId, d.agents)} buys from {who(deal.seller, deal.sellerAgentId, d.agents)}</p>
        </div>
        <div className="mk-total"><b className="mk-big">{money(deal.priceUsd)}</b><br /><span className="chip">{STATUS[s] ?? s}</span></div>
      </section>
      {error && <p className="error">{error}</p>}
      {deal.parentDealId && role === "buyer" && <p className="faint">A task for <Link className="link" href={`/marketplace/deal/${deal.parentDealId}`}>another deal</Link>.</p>}

      {deal.proposedBy && s === "draft" && (
        <div className="card"><h3>{d.agents[deal.proposedBy] ?? "Your agent"} wants you to buy this</h3><p className="mk-text">{deal.reason || "No reason given."}</p><p className="faint">You&apos;d be the named buyer. Read the terms before paying.</p></div>
      )}

      <div className="card mk-form">
        <h2>Terms</h2>
        <p className="mk-text">{(JSON.parse(deal.terms) as { description: string }).description}</p>
        <dl className="kv">
          <div><dt>Pays</dt><dd>{money(deal.priceUsd)} in {deal.token.toUpperCase()}</dd></div>
          <div><dt>Orvyn&apos;s fee</dt><dd>{deal.feeBps / 100}% of what the seller receives ({money((deal.priceUsd * deal.feeBps) / 10_000)})</dd></div>
          <div><dt>Deliver by</dt><dd>{new Date(deal.deliverBy).toLocaleDateString()}</dd></div>
          <div><dt>Release</dt><dd>{deal.kind === "asset" ? "Only when the buyer approves" : `When the buyer approves, or ${deal.reviewDays} days after delivery${deal.checks.length ? " once every check passes" : ""}`}</dd></div>
          <div><dt>Disputes</dt><dd>{deal.verifier ? `${short(deal.verifier)} decides, then either side can appeal to Orvyn` : "Orvyn decides"}</dd></div>
        </dl>
        {deal.kind === "asset" && <p className="faint">The escrow holds the money; it doesn&apos;t transfer legal title. Have a licensed professional where the property is handle the contract, title and registration.</p>}
      </div>

      {deal.checks.length > 0 && (
        <div className="card mk-form">
          <h2>Checks</h2>
          {deal.checks.map((c, i) => {
            const x = conditions[i];
            const result = x?.result ?? "open";
            return (
              <div key={i} className="mk-check">
                <div className="mk-top"><b>{c}</b><span className="chip">{result === "open" ? (x?.attestor ? `With ${short(x.attestor)}` : "Nobody named") : result === "passed" ? "Passed" : "Failed"}</span></div>
                {role === "buyer" && result === "open" && (s === "active" || s === "delivered") && (
                  <div className="mk-row">
                    <Link className="btn" href={`/marketplace/new?deal=${id}&check=${encodeURIComponent(c)}`}>Hire someone</Link>
                    <select className="input" aria-label={`Who decides ${c}`} value={named[i] ?? ""} onChange={(e) => setNamed({ ...named, [i]: e.target.value })}>
                      <option value="">Name who decides</option>
                      {d.linked.filter((l) => l.status !== "draft").map((l) => <option key={l.id} value={l.seller}>{l.title} ({short(l.seller)})</option>)}
                    </select>
                    <button className="btn btn-primary" disabled={busy || !named[i]} onClick={() => act("nameAttestor", { condition: i, attestor: named[i] })}>Name</button>
                  </div>
                )}
                {role === "seller" && result === "open" && x?.attestor && !x.agreed && (s === "active" || s === "delivered") && (
                  <div className="mk-row">
                    <span className="faint">The buyer named {short(x.attestor)}. Agree only if they&apos;re independent: a failed check refunds the buyer.</span>
                    <button className="btn btn-primary" disabled={busy} onClick={() => act("agreeAttestor", { condition: i, attestor: x.attestor })}>Agree</button>
                  </div>
                )}
                {role === "buyer" && result === "open" && x?.attestor && !x.agreed && <span className="faint">Waiting for the seller to agree.</span>}
                {x?.attestor === accountId && x.agreed && result === "open" && (s === "active" || s === "delivered") && (
                  <div className="mk-row">
                    <button className="btn btn-primary" disabled={busy || !text.trim()} onClick={() => act("attest", { condition: i, passed: true, text })}>Report: passed</button>
                    <button className="btn" disabled={busy || !text.trim()} onClick={() => act("attest", { condition: i, passed: false, text })}>Report: failed</button>
                    <span className="faint">Write your report below first. It&apos;s final.</span>
                  </div>
                )}
              </div>
            );
          })}
          {failed && <p>A check failed, so the buyer can take all the money back.</p>}
        </div>
      )}

      {role === "buyer" && d.linked.length > 0 && (
        <div className="card mk-form"><h2>Linked tasks</h2>{d.linked.map((l) => <Link key={l.id} className="mk-top" href={`/marketplace/deal/${l.id}`}><span>{l.title}</span><span className="faint">{money(l.priceUsd)} · {STATUS[l.status]}</span></Link>)}</div>
      )}

      <div className="card mk-form">
        <h2>{s === "draft" ? "Pay" : "Messages"}</h2>
        {s === "draft" && role === "buyer" && (
          deal.kind === "asset" && d.info.categories.some((c) => c.kind === "asset" && !c.open) ? <p className="muted">Homes, land and vehicles aren't open yet, so this can't be paid.</p> : d.info.enabled ? (
            <div className="mk-row">
              <button className="btn btn-primary" disabled={busy} onClick={() => act("fund")}>{busy ? "Confirm in your wallet…" : `Pay ${money(deal.priceUsd)} into escrow`}</button>
              <button className="btn" disabled={busy} onClick={() => run(async () => { await market(`/deals/${id}`, "DELETE"); router.push("/hires"); })}>{deal.proposedBy ? "Decline" : "Cancel"}</button>
            </div>
          ) : <p className="muted">Payments open soon: Orvyn&apos;s market escrow isn&apos;t live yet.</p>
        )}
        {d.messages.map((m) => <div key={m.id} className="mk-msg"><span className="faint">{m.account === accountId ? "You" : m.account === deal.buyer ? "Buyer" : m.account === deal.seller ? "Seller" : short(m.account)}{m.kind !== "message" ? ` · ${m.kind}` : ""}</span><p className="mk-text">{m.text}</p></div>)}
        {s !== "draft" && s !== "cancelled" && role !== "owner" && (
          <>
            <textarea className="input" rows={3} maxLength={8000} aria-label="Message" placeholder="Write a message, delivery note, report or reason" value={text} onChange={(e) => setText(e.target.value)} />
            <div className="mk-row">
              <button className="btn" disabled={busy || !text.trim()} onClick={() => run(async () => { await market(`/deals/${id}/messages`, "POST", { text }); setText(""); })}>Send</button>
              {role === "seller" && s === "funded" && <button className="btn btn-primary" disabled={busy} onClick={() => act("accept")}>Accept the terms</button>}
              {role === "seller" && s === "active" && !late && <button className="btn btn-primary" disabled={busy || !text.trim()} onClick={() => act("deliver", { text })}>Deliver</button>}
              {role === "buyer" && !["funded", "closed"].includes(s) && <Danger action="approve">Approve and pay the seller</Danger>}
              {role === "seller" && s !== "closed" && <Danger action="refund">Refund the buyer</Danger>}
              {role === "buyer" && (s === "funded" || late || (failed && ["active", "delivered"].includes(s))) && <Danger action="refund">Take the money back</Danger>}
              {party && ((s === "active" && !late) || (s === "delivered" && !(deal.kind !== "asset" && allPassed && reviewOver))) && !(role === "seller" && failed && !reviewOver) && <button className="btn" disabled={busy || !text.trim()} onClick={() => act("dispute", { text })}>Dispute</button>}
              {party && ((s === "ruled" && now <= since + 3 * 86400) || (s === "disputed" && now > since + 7 * 86400)) && <button className="btn" disabled={busy} onClick={() => act("appeal")}>Appeal to Orvyn</button>}
              {s === "delivered" && deal.kind !== "asset" && allPassed && reviewOver && <button className="btn btn-primary" disabled={busy} onClick={() => act("release")}>Release</button>}
              {((s === "ruled" && now > since + 3 * 86400) || (s === "appealed" && now > since + 60 * 86400)) && <button className="btn btn-primary" disabled={busy} onClick={() => act("execute")}>Carry out the ruling</button>}
            </div>
            {role === "verifier" && s === "disputed" && (
              <div className="mk-row"><label className="field"><span className="label">Seller&apos;s share (%)</span><input className="input" type="number" min={0} max={100} value={share} onChange={(e) => setShare(e.target.value)} /></label><button className="btn btn-primary" disabled={busy || !text.trim()} onClick={() => act("rule", { sellerBps: Math.round(Math.min(100, Math.max(0, Number(share))) * 100), text })}>Rule</button></div>
            )}
            {s === "ruled" && <p>The verifier gave the seller {(deal.chain?.ruling ?? 0) / 100}%. Either side can appeal within 3 days.</p>}
          </>
        )}
      </div>
    </>
  );
}
