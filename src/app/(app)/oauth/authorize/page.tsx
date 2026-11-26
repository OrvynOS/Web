"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useWallet } from "@/lib/wallet";
import { ScopeList, SubjectPicker, type ScopeView, type Subject } from "@/components/oauth/SubjectPicker";

interface Preview {
  client: { id: string; name: string; homepage: string | null; logoUrl: string | null; firstParty: boolean };
  scope: ScopeView[];
  signedIn: boolean;
  subjects: Subject[];
}

/**
 * "Sign in with Orvyn": an app asks to sign the person in, as themselves or as one of their
 * agents. Errors about the app itself are shown here and never sent back to it.
 */
function Consent() {
  const params = useSearchParams();
  const qs = params.toString();
  const { accountId, signIn, busy } = useWallet();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetch(`/api/oauth/authorize?${qs}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "this sign-in request isn't valid");
        setPreview(body);
        setSubject((s) => s || body.subjects?.[0]?.subject || "");
      })
      .catch((e) => setError(e.message));
  }, [qs, accountId]);

  async function decide(approve: boolean) {
    setSending(true);
    const res = await fetch("/api/oauth/authorize", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ params: qs, approve, subject }) });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.redirect) window.location.assign(body.redirect);
    else {
      setError(body.error ?? "something went wrong");
      setSending(false);
    }
  }

  if (error) {
    return (
      <div className="empty">
        <b>Can&apos;t sign in</b>
        <span>{error}</span>
      </div>
    );
  }
  if (!preview) return <div className="empty">Checking the request…</div>;

  const { client } = preview;
  return (
    <div className="card oauth-card">
      <div className="oauth-head">
        {client.logoUrl ? <img src={client.logoUrl} alt="" width={44} height={44} style={{ borderRadius: 10 }} /> : <div className="oauth-logo">{client.name.slice(0, 1)}</div>}
        <div>
          <h1 style={{ margin: 0, fontSize: 20 }}>Sign in to {client.name}</h1>
          <span className="faint">
            with Orvyn{client.homepage ? <> · {new URL(client.homepage).host}</> : null}
            {client.firstParty ? " · an Orvyn app" : ""}
          </span>
        </div>
      </div>

      {!accountId ? (
        <>
          <p className="muted">Sign in to Orvyn first. You&apos;ll then choose whether {client.name} gets you or one of your agents.</p>
          <button className="btn btn-primary btn-block" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            Sign in to Orvyn
          </button>
        </>
      ) : (
        <>
          <h2 style={{ fontSize: 14, marginBottom: 6 }}>Sign in as</h2>
          <SubjectPicker subjects={preview.subjects} value={subject} onChange={setSubject} />
          <h2 style={{ fontSize: 14, margin: "16px 0 0" }}>{client.name} will see</h2>
          <ScopeList scope={preview.scope} />
          <p className="faint" style={{ marginTop: 12 }}>
            {client.name} can&apos;t move funds or act for you. You can disconnect it any time from your account.
          </p>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className="btn" onClick={() => decide(false)} disabled={sending}>
              Deny
            </button>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => decide(true)} disabled={sending || !subject}>
              Continue
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function AuthorizePage() {
  return (
    <div className="oauth-page">
      <Suspense fallback={<div className="empty">Loading…</div>}>
        <Consent />
      </Suspense>
    </div>
  );
}
