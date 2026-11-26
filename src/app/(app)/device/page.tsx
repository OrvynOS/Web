"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useWallet } from "@/lib/wallet";
import { ScopeList, SubjectPicker, type ScopeView, type Subject } from "@/components/oauth/SubjectPicker";

interface Found {
  userCode: string;
  client: { name: string; firstParty: boolean };
  scope: ScopeView[];
  subjects: Subject[];
}

/** Device sign-in: the person types the code Vyn (or another app) shows, and approves it. */
function Device() {
  const params = useSearchParams();
  const { accountId, signIn, busy } = useWallet();
  const [code, setCode] = useState(params.get("code") ?? "");
  const [found, setFound] = useState<Found | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function lookup(value = code) {
    setMessage(null);
    const res = await fetch(`/api/oauth/device?code=${encodeURIComponent(value)}`);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return setMessage(body.error ?? "that code isn't valid");
    setFound(body);
    setSubject(body.subjects?.[0]?.subject ?? "");
  }

  useEffect(() => {
    if (accountId && params.get("code")) void lookup(params.get("code")!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  async function decide(approve: boolean) {
    const res = await fetch("/api/oauth/device", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: found?.userCode, approve, subject }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return setMessage(body.error ?? "something went wrong");
    setDone(approve ? `You're signed in on ${found?.client.name}. You can close this page.` : "Denied. Nothing was shared.");
  }

  if (!accountId) {
    return (
      <div className="card oauth-card">
        <h1 style={{ margin: 0, fontSize: 20 }}>Connect a device</h1>
        <p className="muted">Sign in to Orvyn, then enter the code shown on your device.</p>
        <button className="btn btn-primary btn-block" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
          Sign in to Orvyn
        </button>
      </div>
    );
  }
  if (done) {
    return (
      <div className="card oauth-card">
        <h1 style={{ margin: 0, fontSize: 20 }}>Done</h1>
        <p className="muted">{done}</p>
      </div>
    );
  }
  return (
    <div className="card oauth-card">
      <h1 style={{ margin: 0, fontSize: 20 }}>Connect a device</h1>
      {!found ? (
        <>
          <p className="muted">Enter the code shown on your device.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void lookup();
            }}
            style={{ display: "flex", gap: 8 }}
          >
            <input className="mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABCD-EFGH" maxLength={9} autoFocus style={{ flex: 1, letterSpacing: 2 }} />
            <button className="btn btn-primary" type="submit">
              Next
            </button>
          </form>
        </>
      ) : (
        <>
          <p className="muted">
            <b>{found.client.name}</b>
            {found.client.firstParty ? " (an Orvyn app)" : ""} wants to sign in with the code <span className="mono">{found.userCode}</span>. Only continue if it&apos;s the code on your
            device.
          </p>
          <h2 style={{ fontSize: 14, marginBottom: 6 }}>Sign in as</h2>
          <SubjectPicker subjects={found.subjects} value={subject} onChange={setSubject} />
          <h2 style={{ fontSize: 14, margin: "16px 0 0" }}>It will see</h2>
          <ScopeList scope={found.scope} />
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button className="btn" onClick={() => decide(false)}>
              Deny
            </button>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => decide(true)} disabled={!subject}>
              Approve
            </button>
          </div>
        </>
      )}
      {message && <p className="error">{message}</p>}
    </div>
  );
}

export default function DevicePage() {
  return (
    <div className="oauth-page">
      <Suspense fallback={<div className="empty">Loading…</div>}>
        <Device />
      </Suspense>
    </div>
  );
}
