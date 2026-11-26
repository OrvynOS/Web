"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";

/** Where the app gets its one-time code back. Fixed: never taken from the URL. */
const APP_REDIRECT = "orvyn://auth";

/**
 * Orvyn Mobile's wallet sign-in: the app opens this page in a browser tab. Once signed in
 * here, it gets a one-time code bound to the app's PKCE challenge and returns to the app.
 * (Email / Telegram / X sign-in happens inside the app itself.)
 */
export function MobileConnect({ challenge, state }: { challenge: string; state: string }) {
  const { accountId, signIn, busy } = useWallet();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const valid = /^[A-Za-z0-9_-]{43}$/.test(challenge) && /^[A-Za-z0-9_-]{8,128}$/.test(state);

  useEffect(() => {
    if (!valid || !accountId || sent) return;
    setSent(true);
    fetch("/api/auth/mobile/code", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ codeChallenge: challenge }) })
      .then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok || !body?.code) throw new Error(body?.error ?? "Couldn't finish signing in.");
        window.location.href = `${APP_REDIRECT}?code=${encodeURIComponent(body.code)}&state=${encodeURIComponent(state)}`;
      })
      .catch((e: Error) => {
        setError(e.message);
        setSent(false);
      });
  }, [valid, accountId, sent, challenge, state]);

  if (!valid) return <div className="empty"><b>Open this from Orvyn Mobile</b><span>This page finishes signing in to the Orvyn app.</span></div>;
  return (
    <div className="empty">
      <b>Sign in to Orvyn Mobile</b>
      {accountId ? (
        <span>{sent ? "Returning to the app…" : `Signed in as ${accountId}.`}</span>
      ) : (
        <>
          <span>Sign in here, then you&apos;ll go back to the app.</span>
          <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            Sign in
          </button>
        </>
      )}
      {error && <span className="error">{error}</span>}
    </div>
  );
}
