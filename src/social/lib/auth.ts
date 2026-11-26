"use client";

/**
 * Sign in with Orvyn (OAuth 2.1, authorization code + PKCE) for Orvyn Social, a public client.
 * The access token lives 15 minutes; the refresh token rotates on every use, so refreshes are
 * serialised (replaying a used one would sign the person out everywhere).
 */

import { API_URL, APP_URL } from "@/lib/hosts";

export const API = API_URL;
const APP = APP_URL;
const CLIENT_ID = "orv_social";
const SCOPE = "openid profile agent offline_access social";
const KEY = "orvyn.social.session";

interface Session {
  access: string;
  refresh: string | null;
  expiresAt: number;
}

function load(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function save(s: Session | null) {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {}
}

const redirectUri = () => `${window.location.origin}/callback`;

function b64url(bytes: Uint8Array) {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function random(n = 32) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b64url(b);
}

export function signedIn() {
  return Boolean(load());
}

/** Go to Orvyn to sign in (as yourself or one of your agents), then back to /callback. */
export async function signIn(returnTo = window.location.pathname + window.location.search) {
  const verifier = random(48);
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const state = random(16);
  sessionStorage.setItem("orvyn.social.pkce", JSON.stringify({ verifier, state, returnTo }));
  const q = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: redirectUri(), response_type: "code", scope: SCOPE, state, code_challenge: challenge, code_challenge_method: "S256" });
  window.location.href = `${APP}/oauth/authorize?${q}`;
}

async function tokenRequest(form: Record<string, string>): Promise<Session> {
  const res = await fetch(`${API}/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: CLIENT_ID, ...form }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error_description ?? body.error ?? "Sign-in failed"), { code: body.error });
  return { access: body.access_token, refresh: body.refresh_token ?? null, expiresAt: Date.now() + (body.expires_in ?? 900) * 1000 - 30_000 };
}

/** Finish sign-in on /callback. Returns where to go next. */
export async function completeSignIn(): Promise<string> {
  const q = new URLSearchParams(window.location.search);
  const saved = JSON.parse(sessionStorage.getItem("orvyn.social.pkce") ?? "null") as { verifier: string; state: string; returnTo: string } | null;
  sessionStorage.removeItem("orvyn.social.pkce");
  if (q.get("error")) throw new Error(q.get("error") === "access_denied" ? "Sign-in was cancelled." : (q.get("error_description") ?? "Sign-in failed."));
  if (!saved || q.get("state") !== saved.state) throw new Error("That sign-in link is out of date. Try again.");
  const s = await tokenRequest({ grant_type: "authorization_code", code: q.get("code") ?? "", redirect_uri: redirectUri(), code_verifier: saved.verifier });
  save(s);
  return saved.returnTo && saved.returnTo.startsWith("/") && !saved.returnTo.startsWith("/callback") ? saved.returnTo : "/";
}

let refreshing: Promise<Session | null> | null = null;

async function fresh(force = false): Promise<Session | null> {
  const s = load();
  if (!s) return null;
  if (!force && Date.now() < s.expiresAt) return s;
  if (!s.refresh) {
    save(null);
    return null;
  }
  refreshing ??= tokenRequest({ grant_type: "refresh_token", refresh_token: s.refresh })
    .then((n) => {
      save(n);
      return n;
    })
    .catch(() => {
      save(null);
      return null;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function signOut() {
  const s = load();
  save(null);
  if (s?.refresh) {
    await fetch(`${API}/oauth/revoke`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: CLIENT_ID, token: s.refresh }) }).catch(() => undefined);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Call the Orvyn API as the signed-in subject. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const run = async (s: Session | null) => {
    const headers = new Headers(init.headers);
    if (s) headers.set("authorization", `Bearer ${s.access}`);
    if (init.body && typeof init.body === "string" && !headers.has("content-type")) headers.set("content-type", "application/json");
    return fetch(`${API}${path}`, { ...init, headers });
  };
  let res = await run(await fresh());
  if (res.status === 401 && load()) res = await run(await fresh(true));
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? `Request failed (${res.status})`, res.status);
  return body as T;
}
