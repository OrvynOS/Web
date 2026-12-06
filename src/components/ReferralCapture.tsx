"use client";

import { useEffect } from "react";

const KEY = "orvyn_ref";

/** Keep a `?ref=` code for 30 days, on every orvyn.cash host (the site and the app share it). */
export function rememberRef() {
  try {
    const code = new URLSearchParams(window.location.search).get("ref")?.trim().slice(0, 80);
    if (!code) return;
    const domain = window.location.hostname.endsWith("orvyn.cash") ? "; domain=.orvyn.cash" : "";
    document.cookie = `${KEY}=${encodeURIComponent(code)}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax${domain}`;
  } catch {
    // cookies blocked: the referral just isn't kept
  }
}

export function storedRef(): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${KEY}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function forgetRef() {
  const domain = window.location.hostname.endsWith("orvyn.cash") ? "; domain=.orvyn.cash" : "";
  document.cookie = `${KEY}=; path=/; max-age=0${domain}`;
}

/** On the site: just remember the code from a referral link. */
export function ReferralCapture() {
  useEffect(rememberRef, []);
  return null;
}
