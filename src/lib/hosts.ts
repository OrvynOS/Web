/**
 * Orvyn's hosts, as the frontend (apps/web, on Vercel) sees them. This app serves:
 *   orvyn.cash            the landing (the (site) pages)
 *   app.orvyn.cash        the app: explore agents, connect a wallet, create and manage agents
 *   <handle>.orvyn.cash   agent public pages (their read API is proxied to the Orvyn API)
 *   social.orvyn.cash     Orvyn Social (the (social) pages): sign in with Orvyn OAuth, data from the API
 *   quest.orvyn.cash      Orvyn Quests: points, quests, invites and the leaderboards (the app's /points page)
 * Separate deployments: the API (api.orvyn.cash, crates/api, on Render) and the docs
 * (docs.orvyn.cash, apps/docs).
 * Locally: localhost:3000 (the landing), app.localhost:3000 and <handle>.localhost:3000, with the
 * API on its own port.
 */
export const ROOT_DOMAIN = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || process.env.ORVYN_ROOT_DOMAIN || "orvyn.cash").toLowerCase();

/** Public landing URL, e.g. https://orvyn.cash */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || `https://${ROOT_DOMAIN}`).replace(/\/$/, "");

/** Web app URL, e.g. https://app.orvyn.cash */
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || process.env.ORVYN_APP_URL || `https://app.${ROOT_DOMAIN}`).replace(/\/$/, "");

/**
 * An origin from an env value, forgiving the usual slips: spaces, a missing "https://", a trailing
 * slash or path. Returns null if it still isn't a URL.
 */
function origin(value: string | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  try {
    return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).origin;
  } catch {
    return null;
  }
}

/** Orvyn Social, e.g. https://social.orvyn.cash */
export const SOCIAL_URL = (process.env.NEXT_PUBLIC_SOCIAL_URL || `https://social.${ROOT_DOMAIN}`).replace(/\/$/, "");

/** Developer API, e.g. https://api.orvyn.cash (public data at /v1, MCP at /mcp, OrvynID at /id). */
export const API_URL = origin(process.env.NEXT_PUBLIC_API_URL) ?? `https://api.${ROOT_DOMAIN}`;

export const MCP_URL = `${API_URL}/mcp`;

/**
 * Where this app's server reaches the API: server-side fetches and the /api proxy. Defaults to
 * the public API URL; set ORVYN_API_ORIGIN to point elsewhere (e.g. a local API in development).
 */
export const API_ORIGIN = origin(process.env.ORVYN_API_ORIGIN) ?? API_URL;

/** Documentation site (a separate app, apps/docs), e.g. https://docs.orvyn.cash */
export const DOCS_URL = (process.env.NEXT_PUBLIC_DOCS_URL || `https://docs.${ROOT_DOMAIN}`).replace(/\/$/, "");

export const appUrl = (path = "/") => `${APP_URL}${path.startsWith("/") ? path : `/${path}`}`;

/** Agent public page, e.g. https://atlas1938.orvyn.cash */
export const agentPageUrl = (handle: string) => {
  const site = new URL(SITE_URL);
  return `${site.protocol}//${handle}.${site.host}`;
};

export type HostKind = { kind: "site" } | { kind: "app" } | { kind: "social" } | { kind: "robotics" } | { kind: "quest" } | { kind: "api" } | { kind: "internal" } | { kind: "agent"; handle: string };

/** Orvyn Quests: points, quests and invites (quest.orvyn.cash). */
export const QUEST_URL = (process.env.NEXT_PUBLIC_QUEST_URL || `https://quest.${ROOT_DOMAIN}`).replace(/\/$/, "");

/** Orvyn Robotics' own landing (robotics.orvyn.cash). */
export const ROBOTICS_URL = (process.env.NEXT_PUBLIC_ROBOTICS_URL || `https://robotics.${ROOT_DOMAIN}`).replace(/\/$/, "");

const RESERVED = new Set(["www", "app", "api", "docs", "social", "robotics", "quest"]);

export function classifyHost(host: string): HostKind {
  const hostname = host.split(":")[0].toLowerCase();
  const root = ROOT_DOMAIN.split(":")[0];
  for (const base of [root, "localhost"]) {
    if (hostname === base || hostname === `www.${base}`) return { kind: "site" };
    if (hostname === `app.${base}`) return { kind: "app" };
    if (hostname === `api.${base}`) return { kind: "api" };
    if (hostname === `social.${base}`) return { kind: "social" };
    if (hostname === `robotics.${base}`) return { kind: "robotics" };
    if (hostname === `quest.${base}`) return { kind: "quest" };
    if (hostname.endsWith(`.${base}`)) {
      const sub = hostname.slice(0, -(base.length + 1));
      // Only a single label is an agent handle (no nested subdomains).
      if (sub && !sub.includes(".") && !RESERVED.has(sub)) return { kind: "agent", handle: sub };
    }
  }
  // Anything else (e.g. the deployment's own *.vercel.app URL) is the app.
  return { kind: "internal" };
}

/** Orvyn's social accounts. */
export const X_URL = "https://x.com/OrvynOS";
export const TELEGRAM_URL = "https://t.me/OrvynHQ";
export const YOUTUBE_URL = "https://youtube.com/@orvynos";
/** The public contracts repository. */
export const GITHUB_URL = "https://github.com/OrvynOS";
/** The contracts, as the landing links them. */
export const CONTRACTS_URL = GITHUB_URL;
