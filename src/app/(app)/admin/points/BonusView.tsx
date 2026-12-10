"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { UsdtPayouts } from "./UsdtPayouts";

interface Grant { id: number; account: string; name: string; points: number; reason: string; by: string; at: string }
interface Bonuses { total: number; people: number; grants: Grant[] }

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Orvyn's admins (the orvyn.ai holder): give people bonus points, with a reason they see. */
export function BonusView() {
  const { accountId, signIn, busy } = useWallet();
  const [data, setData] = useState<Bonuses | null>(null);
  const [denied, setDenied] = useState(false);
  const [everyone, setEveryone] = useState(false);
  const [to, setTo] = useState("");
  const [points, setPoints] = useState("100");
  const [reason, setReason] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const call = useCallback(async (init?: RequestInit) => {
    setError(null);
    const r = await fetch("/api/admin/points/bonus", { ...init, headers: { "content-type": "application/json" } });
    if (r.status === 401 || r.status === 403) {
      setDenied(true);
      return null;
    }
    const d = (await r.json().catch(() => ({}))) as Bonuses & { bonuses?: Bonuses; granted?: { granted: number; points: number }; error?: string };
    if (!r.ok) {
      setError(d.error ?? `Request failed (${r.status})`);
      return null;
    }
    setData(d.bonuses ?? d);
    return d;
  }, []);
  useEffect(() => {
    if (accountId) void call();
  }, [accountId, call]);

  const names = to.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
  const n = Number(points);
  const ok = Number.isInteger(n) && n >= 1 && n <= 100000 && reason.trim().length >= 3 && (everyone || names.length > 0);

  async function give(e: React.FormEvent) {
    e.preventDefault();
    const who = everyone ? "everyone who has joined Orvyn Points" : names.length === 1 ? names[0] : `${names.length} people`;
    if (!window.confirm(`Give ${n.toLocaleString("en-US")} points to ${who}?\n\nReason: ${reason.trim()}\n\nThis can't be undone.`)) return;
    setWorking(true);
    setNote(null);
    try {
      const d = await call({ method: "POST", body: JSON.stringify({ to: names, everyone, points: n, reason: reason.trim() }) });
      if (d?.granted) {
        setNote(`Gave ${d.granted.points.toLocaleString("en-US")} points to ${d.granted.granted} ${d.granted.granted === 1 ? "person" : "people"}. They go on chain now and are claimable in a few minutes.`);
        setTo("");
        setReason("");
      }
    } finally {
      setWorking(false);
    }
  }

  if (!accountId)
    return (
      <div className="container">
        <div className="chat-gate card">
          <h1>Bonus points</h1>
          <p className="muted">For Orvyn&apos;s admins. Sign in with orvyn.ai.</p>
          <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>Sign in</button>
        </div>
      </div>
    );
  if (denied) return <div className="container"><p className="muted">Only Orvyn&apos;s admins can give bonus points.</p></div>;

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Bonus points</h1>
          <p>Give people Orvyn Points, with a reason they see on their Points page. They count like any points and go on chain straight away. Points aren&apos;t a token and have no cash value.</p>
        </div>
      </div>

      <section className="card">
        <form className="nb-form" onSubmit={give}>
          <div className="field nb-wide">
            <label className="aid-row" style={{ gap: 8 }}>
              <input type="checkbox" checked={everyone} onChange={(e) => setEveryone(e.target.checked)} /> Everyone who has joined Orvyn Points
            </label>
          </div>
          {!everyone && (
            <div className="field nb-wide">
              <label htmlFor="bonus-to">To</label>
              <textarea id="bonus-to" rows={3} placeholder="alice.ai, bob.bnb, 0x… (Orvyn IDs or account addresses; commas or new lines)" spellCheck={false} autoCapitalize="none" value={to} onChange={(e) => setTo(e.target.value)} />
              {names.length > 1 && <span className="faint">{names.length} people</span>}
            </div>
          )}
          <div className="field">
            <label htmlFor="bonus-points">Points each</label>
            <input id="bonus-points" inputMode="numeric" value={points} onChange={(e) => setPoints(e.target.value.replace(/\D/g, ""))} />
          </div>
          <div className="field nb-wide">
            <label htmlFor="bonus-reason">Reason (they see it)</label>
            <input id="bonus-reason" maxLength={200} placeholder="Thanks for testing Orvyn in the Agent ID hackathon" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={!ok || working}>{working ? "Giving…" : "Give points"}</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        {note && <p className="up" role="status">{note}</p>}
      </section>

      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <h2>Given so far</h2>
          {data && <span className="faint">{data.total.toLocaleString("en-US")} points to {data.people} {data.people === 1 ? "person" : "people"}</span>}
        </div>
        {!data ? (
          <p className="faint">Loading…</p>
        ) : data.grants.length === 0 ? (
          <p className="faint">No bonus points given yet.</p>
        ) : (
          <ul className="points-list">
            {data.grants.map((g) => (
              <li key={g.id}>
                <span>{g.name}</span>
                <b className="num">+{g.points.toLocaleString("en-US")}</b>
                <span className="faint">{g.reason} · {when(g.at)} · by {g.by}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <UsdtPayouts />
    </div>
  );
}
