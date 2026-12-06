"use client";

import { useEffect } from "react";
import { api } from "@/lib/inference";
import { useWallet } from "@/lib/wallet";
import { forgetRef, rememberRef, storedRef } from "./ReferralCapture";

/** In the app: remember a referral link's code, and once someone's signed in, tell Orvyn who referred them (once). */
export function ReferralClaim() {
  const { accountId } = useWallet();
  useEffect(rememberRef, []);
  useEffect(() => {
    const code = accountId ? storedRef() : null;
    if (!code) return;
    api("/api/points/referrer", { method: "POST", body: JSON.stringify({ code }) })
      .then(forgetRef)
      .catch((e: { status?: number }) => {
        // already set, or a code that isn't anyone (or themselves): nothing more to do
        if (e.status === 400 || e.status === 409) forgetRef();
      });
  }, [accountId]);
  return null;
}
