"use client";

import { APP_URL } from "@/lib/hosts";
import { useWallet } from "@/lib/wallet";
import { Logo } from "./Logo";

/** The top bar on quest.orvyn.cash: Orvyn Quests on its own, with sign-in and a way back to the app. */
export function QuestBar() {
  const { accountId, signIn, signOut, busy } = useWallet();
  return (
    <header className="topbar topbar-always qbar">
      <a href="/" className="qbar-brand" aria-label="Orvyn Quests">
        <Logo />
        <span className="qbar-word">Quests</span>
      </a>
      <div className="topbar-actions">
        <a className="btn btn-sm btn-ghost" href={APP_URL}>Open Orvyn</a>
        {accountId ? (
          <button type="button" className="btn btn-sm" onClick={() => void signOut()}>Sign out</button>
        ) : (
          <button type="button" className="btn btn-sm btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        )}
      </div>
    </header>
  );
}
