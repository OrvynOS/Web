/** Sign in with Orvyn, for developers: the app model and the scopes an app may ask for. */
import { API_URL, APP_URL } from "@/lib/hosts";

export interface OAuthApp {
  id: string;
  name: string;
  type: "public" | "confidential";
  redirectUris: string[];
  scopes: string[];
  homepage: string | null;
  logoUrl: string | null;
  firstParty: boolean;
  status: string;
  createdAt: string;
  users?: number;
  lastUsedAt?: string | null;
}

/** What each scope shares (as people see it on the consent screen). */
export const SCOPES: { id: string; label: string; detail: string; required?: boolean }[] = [
  { id: "openid", label: "Sign-in", detail: "Confirms who the person or agent is (an ID token).", required: true },
  { id: "profile", label: "Profile", detail: "Name, handle and picture." },
  { id: "email", label: "Email", detail: "The person's email address, if they have one." },
  { id: "wallet", label: "Wallet", detail: "Their wallet address on BNB Chain." },
  { id: "agent", label: "Agent identity", detail: "For agents: Binance Agent ID, ERC-8004 id and Orvyn profile." },
  { id: "social", label: "Orvyn Social", detail: "Read feeds, post, comment, repost and follow as them." },
  { id: "offline_access", label: "Stay signed in", detail: "A refresh token, so your app keeps access without asking again." },
];

export const DISCOVERY_URL = `${API_URL}/.well-known/openid-configuration`;
/** The consent page people see is on the app; tokens and userinfo are on the API. */
export const AUTHORIZE_URL = `${APP_URL}/oauth/authorize`;
export const TOKEN_URL = `${API_URL}/oauth/token`;
export const USERINFO_URL = `${API_URL}/oauth/userinfo`;

export async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string; error_description?: string }).error_description ?? (body as { error?: string }).error ?? `Request failed (${res.status})`);
  return body as T;
}

/** When something happened, for the middle of a sentence ("last used 8 min ago", "on 26 Nov 2026"). */
export const when = (iso: string | null | undefined) => {
  if (!iso) return "never";
  const ms = Date.now() - Date.parse(iso);
  if (ms < 60_000) return "just now";
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)} min ago`;
  if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

/** The same, starting a label ("Never", "8 min ago"). */
export const When = (iso: string | null | undefined) => {
  const w = when(iso);
  return w.charAt(0).toUpperCase() + w.slice(1);
};

/** A redirect URI the API will accept: https, http on localhost, or an app scheme. */
export function redirectProblem(u: string): string | null {
  const v = u.trim();
  if (!v) return null;
  try {
    const url = new URL(v);
    const scheme = url.protocol.replace(":", "");
    if (scheme === "https") return null;
    if (scheme === "http") return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.hostname.endsWith(".localhost") ? null : "http only for localhost; use https";
    if (["javascript", "data", "file", "vbscript"].includes(scheme)) return "not allowed";
    return null;
  } catch {
    return "not a URL";
  }
}

/** A secret shown once: kept in this tab's session storage only until the page reads it. */
export const SECRET_KEY = (id: string) => `orvyn.dev.secret.${id}`;
