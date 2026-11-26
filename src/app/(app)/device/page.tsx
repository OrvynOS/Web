"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useWallet } from "@/lib/wallet";
import { ClientHeader, OAuthFrame, ScopeList, SubjectPicker, type ScopeView, type Subject } from "@/components/oauth/SubjectPicker";

interface Found {
  userCode: string;
  client: { name: string; firstParty: boolean };
  scope: ScopeView[];
  subjects: Subject[];
}

/** "ABCDEFGH" or "abcd efgh" → "ABCD-EFGH" (as the device shows it). */
const formatCode = (v: string) => {
  const raw = v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  return raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw;
};

/** Device sign-in: the person types the code Vyn (or another app) shows, and approves it. */
function Device() {
  const params = useSearchParams();
  const { accountId, signIn, busy } = useWallet();
  const [code, setCode] = useState(formatCode(params.get("code") ?? ""));
  const [found, setFound] = useState<Found | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState<{ ok: boolean; text: string } | null>(null);
  const [working, setWorking] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function lookup(value = code) {
    setMessage(null);
    setWorking(true);
    const res = await fetch(`/api/oauth/device?code=${encodeURIComponent(value)}`);
    const body = await res.json().catch(() => ({}));
    setWorking(false);
    if (!res.ok) {
      setMessage(body.error ?? "That code isn't valid. Check the code on your device.");
      input.current?.focus();
      return;
    }
    setFound(body);
    setSubject(body.subjects?.[0]?.subject ?? "");
  }

  useEffect(() => {
    if (accountId && params.get("code")) void lookup(formatCode(params.get("code")!));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  async function decide(approve: boolean) {
    setWorking(true);
    const res = await fetch("/api/oauth/device", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: found?.userCode, approve, subject }) });
    const body = await res.json().catch(() => ({}));
    setWorking(false);
    if (!res.ok) return setMessage(body.error ?? "Something went wrong. Try again.");
    setDone(approve ? { ok: true, text: `You're signed in on ${found?.client.name}. You can close this page and go back to your device.` } : { ok: false, text: "Cancelled. Nothing was shared." });
  }

  if (done) {
    return (
      <OAuthFrame>
        <div className="oa-state">
          <span className={`oa-state-icon${done.ok ? " ok" : ""}`}>{done.ok ? "✓" : "×"}</span>
          <h1>{done.ok ? "You're connected" : "Cancelled"}</h1>
          <p>{done.text}</p>
        </div>
      </OAuthFrame>
    );
  }

  if (found) {
    const chosen = found.subjects.find((s) => s.subject === subject);
    return (
      <OAuthFrame>
        <ClientHeader client={found.client} title={<>Connect {found.client.name}</>} />
        <div className="oa-code-check">
          <span>Code on your device</span>
          <b className="mono">{found.userCode}</b>
          <small>Only continue if this matches the code on your screen.</small>
        </div>
        <div className="oa-section">
          <h2>Continue as</h2>
          <SubjectPicker subjects={found.subjects} value={subject} onChange={setSubject} />
        </div>
        <div className="oa-section">
          <h2>{found.client.name} will be able to</h2>
          <ScopeList scope={found.scope} />
        </div>
        <div className="oa-actions">
          <button className="btn btn-primary btn-lg btn-block" onClick={() => decide(true)} disabled={!subject || working}>
            {working ? "Connecting…" : `Connect as ${chosen?.kind === "agent" ? chosen.name : "yourself"}`}
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => decide(false)} disabled={working}>
            Cancel
          </button>
        </div>
        {message && <p className="error">{message}</p>}
      </OAuthFrame>
    );
  }

  return (
    <OAuthFrame>
      <div className="oa-head">
        <h1>Connect a device</h1>
        <p className="oa-lede">Enter the code shown in Vyn or the app you&apos;re signing in to.</p>
      </div>
      {!accountId ? (
        <div className="oa-section">
          <button className="btn btn-primary btn-lg btn-block" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            {busy ? "Signing in…" : "Sign in to Orvyn"}
          </button>
          <p className="oa-note">Sign in first, then enter the code.</p>
        </div>
      ) : (
        <form
          className="oa-section"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.replace("-", "").length === 8) void lookup();
          }}
        >
          <input
            ref={input}
            className="oa-code mono"
            value={code}
            onChange={(e) => setCode(formatCode(e.target.value))}
            placeholder="ABCD-EFGH"
            autoFocus
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
            aria-label="Device code"
          />
          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={code.replace("-", "").length !== 8 || working}>
            {working ? "Checking…" : "Continue"}
          </button>
          {message && <p className="error">{message}</p>}
        </form>
      )}
    </OAuthFrame>
  );
}

export default function DevicePage() {
  return (
    <Suspense fallback={null}>
      <Device />
    </Suspense>
  );
}
