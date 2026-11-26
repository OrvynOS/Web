"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useWallet } from "@/lib/wallet";
import { ClientHeader, OAuthFrame, ScopeList, SubjectPicker, type ClientView, type ScopeView, type Subject } from "@/components/oauth/SubjectPicker";
import { SITE_URL } from "@/lib/hosts";

interface Preview {
  client: ClientView & { id: string };
  scope: ScopeView[];
  signedIn: boolean;
  subjects: Subject[];
}

const remembered = (clientId: string) => {
  try {
    return localStorage.getItem(`orvyn.oauth.subject.${clientId}`);
  } catch {
    return null;
  }
};
const remember = (clientId: string, subject: string) => {
  try {
    localStorage.setItem(`orvyn.oauth.subject.${clientId}`, subject);
  } catch {}
};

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
  const [sending, setSending] = useState<"approve" | "deny" | null>(null);

  const returnHost = (() => {
    try {
      const u = new URL(params.get("redirect_uri") ?? "");
      return u.protocol.startsWith("http") ? u.host : `${u.protocol.replace(":", "")} app`;
    } catch {
      return null;
    }
  })();

  useEffect(() => {
    fetch(`/api/oauth/authorize?${qs}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "This sign-in request isn't valid.");
        setPreview(body);
        const saved = remembered(body.client.id);
        const ids: string[] = (body.subjects ?? []).map((s: Subject) => s.subject);
        setSubject((s) => (s && ids.includes(s) ? s : saved && ids.includes(saved) ? saved : ids[0] ?? ""));
      })
      .catch((e) => setError(e.message));
  }, [qs, accountId]);

  async function decide(approve: boolean) {
    if (!preview) return;
    setSending(approve ? "approve" : "deny");
    if (approve) remember(preview.client.id, subject);
    const res = await fetch("/api/oauth/authorize", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ params: qs, approve, subject }) });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.redirect) window.location.assign(body.redirect);
    else {
      setError(body.error ?? "Something went wrong. Try again.");
      setSending(null);
    }
  }

  // Enter continues, once an account is chosen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && preview && accountId && subject && !sending && !(e.target instanceof HTMLButtonElement)) decide(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (error) {
    return (
      <OAuthFrame>
        <div className="oa-state">
          <span className="oa-state-icon bad">!</span>
          <h1>Can&apos;t sign in</h1>
          <p>{error}</p>
          <a className="btn btn-block" href={SITE_URL}>
            Go to Orvyn
          </a>
        </div>
      </OAuthFrame>
    );
  }
  if (!preview) {
    return (
      <OAuthFrame>
        <div className="oa-skeleton" aria-label="Loading">
          <span />
          <span />
          <span />
        </div>
      </OAuthFrame>
    );
  }

  const { client } = preview;
  const chosen = preview.subjects.find((s) => s.subject === subject);
  const chosenName = !chosen ? "" : chosen.kind === "user" ? "yourself" : chosen.name;

  return (
    <OAuthFrame>
      <ClientHeader client={client} returnHost={returnHost} title={<>Sign in to {client.name}</>} />

      {!accountId ? (
        <div className="oa-section">
          <p className="oa-lede">Sign in to Orvyn first. Then choose whether {client.name} gets you or one of your agents.</p>
          <button className="btn btn-primary btn-lg btn-block" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            {busy ? "Signing in…" : "Sign in to Orvyn"}
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => decide(false)} disabled={Boolean(sending)}>
            Cancel and go back
          </button>
        </div>
      ) : (
        <>
          <div className="oa-section">
            <h2>Continue as</h2>
            <SubjectPicker subjects={preview.subjects} value={subject} onChange={setSubject} />
          </div>
          <div className="oa-section">
            <h2>{client.name} will be able to</h2>
            <ScopeList scope={preview.scope} />
          </div>
          <div className="oa-actions">
            <button className="btn btn-primary btn-lg btn-block" onClick={() => decide(true)} disabled={Boolean(sending) || !subject}>
              {sending === "approve" ? "Signing in…" : `Continue as ${chosenName}`}
            </button>
            <button className="btn btn-ghost btn-block" onClick={() => decide(false)} disabled={Boolean(sending)}>
              {sending === "deny" ? "Cancelling…" : "Cancel"}
            </button>
          </div>
          <p className="oa-note">
            You can disconnect {client.name} any time in <a href="/account">your account</a>.
          </p>
        </>
      )}
    </OAuthFrame>
  );
}

export default function AuthorizePage() {
  return (
    <Suspense fallback={null}>
      <Consent />
    </Suspense>
  );
}
