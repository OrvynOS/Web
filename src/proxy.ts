import { NextResponse, type NextRequest } from "next/server";
import { API_ORIGIN, API_URL, APP_URL, ROBOTICS_URL, SITE_URL, SOCIAL_URL, classifyHost } from "@/lib/hosts";
import { BARE_HEADER, MAINTENANCE, MAINTENANCE_HEADER } from "@/lib/maintenance";

/**
 * Host routing for the frontend (apps/web, on Vercel). It holds no database or secrets: data and
 * actions come from the Orvyn API (crates/api, on Render).
 *   orvyn.cash            the landing: "/" and "/brand" (the (site) pages under /site). Anything
 *                         else → the app.
 *   app.orvyn.cash        the app; "/" is the agent directory. Browser calls to /api/* are passed
 *                         to the API, so they stay same-origin (the session cookie belongs to this
 *                         host). /mcp and /api/v1/* redirect to api.orvyn.cash.
 *   social.orvyn.cash     Orvyn Social: "/" is the feed, /@handle a profile (the (social) pages under
 *                         /social). It signs in with Orvyn OAuth and calls api.orvyn.cash itself.
 *   <handle>.orvyn.cash   the agent's public page at "/"; its read API (/api/*) and .well-known
 *                         files come from the API. Anything else → the app.
 */
const redirect = (base: string, path: string, request: NextRequest) => NextResponse.redirect(new URL(path + request.nextUrl.search, base), 308);
const toApi = (path: string, request: NextRequest) => {
  try {
    // The visitor's country (set by Vercel), for features whose licences don't cover every country.
    const headers = new Headers(request.headers);
    const country = request.headers.get("x-vercel-ip-country");
    if (country) headers.set("x-vercel-ip-country", country);
    return NextResponse.rewrite(new URL(path + request.nextUrl.search, API_ORIGIN), { request: { headers } });
  } catch {
    return NextResponse.json({ error: `Orvyn API unreachable (ORVYN_API_ORIGIN=${API_ORIGIN})` }, { status: 502 });
  }
};

const rewriteTo = (url: URL, pathname: string) => {
  url.pathname = pathname;
  return NextResponse.rewrite(url);
};

export function proxy(request: NextRequest) {
  const host = classifyHost(request.headers.get("host") ?? "");
  const url = request.nextUrl.clone();
  const path = url.pathname;
  const asset = path.startsWith("/_next/") || path.startsWith("/favicon") || /^\/(icon|apple-icon)[^/]*$/.test(path) || path.startsWith("/brand/");

  // Maintenance: pages show the notice, the API answers 503, nothing reaches the backend.
  // The landing stays up (it reads the API with a short timeout and a fallback).
  if (MAINTENANCE && !asset && host.kind !== "site") {
    if (path.startsWith("/api") || path.startsWith("/.well-known/") || path === "/mcp") {
      return NextResponse.json({ error: "Orvyn is down for maintenance." }, { status: 503, headers: { "retry-after": "3600" } });
    }
    url.pathname = "/maintenance";
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(MAINTENANCE_HEADER, "1");
    return NextResponse.rewrite(url, { request: { headers: requestHeaders }, status: 503 });
  }

  if (host.kind === "site") {
    if (path === "/") return rewriteTo(url, "/site");
    if (path === "/brand") return rewriteTo(url, "/site/brand");
    // The blog: /blog, /blog/<article>, /blog/rss.xml
    if (path === "/blog" || path.startsWith("/blog/")) return rewriteTo(url, `/site${path}`);
    if (path === "/policy") return rewriteTo(url, "/site/policy");
    if (path === "/tos") return rewriteTo(url, "/site/tos");
    // The usual names for the legal pages.
    if (path === "/privacy" || path === "/privacy-policy") return NextResponse.redirect(new URL("/policy", url), 308);
    if (path === "/terms" || path === "/terms-of-service") return NextResponse.redirect(new URL("/tos", url), 308);
    // Orvyn's attestation key (identity documents point verifiers here); the API serves it.
    if (path === "/.well-known/orvyn-attestation.json") return toApi(path, request);
    if (asset || path === "/robots.txt" || path === "/sitemap.xml" || path.startsWith("/partners/") || path.startsWith("/platforms/") || path.startsWith("/vyn/") || path.startsWith("/landing/")) return NextResponse.next();
    return redirect(APP_URL, path, request);
  }

  if (host.kind === "robotics") {
    // Orvyn Robotics: one landing page, under /robotics; everything else is on orvyn.cash.
    if (path === "/") return rewriteTo(url, "/robotics");
    if (asset || path === "/robots.txt" || path === "/sitemap.xml" || path === "/robotics" || path.startsWith("/landing/")) return NextResponse.next();
    return redirect(SITE_URL, path, request);
  }

  if (host.kind === "social") {
    // Orvyn Social: its pages live under /social; /@alice is Alice's profile.
    if (path === "/") return rewriteTo(url, "/social");
    if (path.startsWith("/@") && path.length > 2) {
      url.pathname = "/social/u";
      url.searchParams.set("h", decodeURIComponent(path.slice(2)).toLowerCase());
      return NextResponse.rewrite(url);
    }
    if (["/post", "/u", "/search", "/callback", "/notifications", "/messages", "/messages/c", "/communities", "/c", "/bookmarks", "/drafts", "/settings", "/mod", "/tag", "/trade", "/traders", "/copies", "/gossip"].includes(path)) return rewriteTo(url, `/social${path}`);
    if (path === "/social" || path.startsWith("/social/") || asset || path === "/robots.txt") return NextResponse.next();
    return redirect(APP_URL, path, request);
  }

  if (host.kind === "agent") {
    const api = `/api/public/${host.handle}`;
    if (path === "/") {
      url.pathname = `/a/${host.handle}`;
      return NextResponse.rewrite(url);
    }
    // The OrvynID document and the ERC-8004 registration file (the agent's agentURI).
    if (path === "/.well-known/orvyn-id.json") return toApi(`${api}/id/orvyn-id`, request);
    if (path === "/.well-known/agent-registration.json") return toApi(`${api}/id/agent-registration`, request);
    if (path === "/.well-known/orvyn-attestation.json") return toApi(path, request);
    // The page's own components ask for /api/public/<handle>/… (as on the app host): pass those as is.
    if (path.startsWith("/api/public/")) return toApi(path, request);
    if (path === "/api" || path.startsWith("/api/")) return toApi(`${api}${path.slice(4)}`, request);
    if (path.startsWith("/a/") || asset) return NextResponse.next();
    return redirect(APP_URL, path, request);
  }

  // The app (and this deployment's own URLs).
  if (path === "/mcp" || path.startsWith("/api/v1/")) return redirect(API_URL, path === "/mcp" ? path : path.slice(4), request);
  if (path.startsWith("/api/") || path === "/.well-known/orvyn-attestation.json") return toApi(path, request);
  // The brand kit and the landing live on orvyn.cash; Orvyn Robotics on its own host.
  if (path === "/brand") return redirect(SITE_URL, path, request);
  if (path === "/robotics") return redirect(ROBOTICS_URL, "/", request);
  if (path === "/blog" || path.startsWith("/blog/")) return redirect(SITE_URL, path, request);
  if (path === "/site" || path.startsWith("/site/")) return redirect(SITE_URL, path.slice(5) || "/", request);
  // Orvyn Social lives on social.orvyn.cash.
  if (path === "/social" || path.startsWith("/social/")) return redirect(SOCIAL_URL, path.slice(7) || "/", request);
  // The internal Media & Marketing hub and its files: unlisted, and never indexed or archived.
  if (path === "/mmedia" || path.startsWith("/mmedia/")) {
    // Locked: the hub and every file in it need the team password (MMEDIA_PASSWORD); without one
    // set, nobody gets in. Never cached, so a copy can't outlive the lock.
    const robots = "noindex, nofollow, noarchive, noimageindex";
    if (!mmediaUnlocked(request.headers.get("authorization"))) {
      return new NextResponse("Orvyn Media & Marketing is private.", {
        status: 401,
        headers: { "www-authenticate": 'Basic realm="Orvyn Media & Marketing", charset="UTF-8"', "x-robots-tag": robots, "cache-control": "no-store" },
      });
    }
    const res = NextResponse.next();
    res.headers.set("x-robots-tag", robots);
    res.headers.set("cache-control", "private, no-store");
    return res;
  }
  // Sign in with Orvyn (consent and device codes): a focused page without the app's navigation.
  if (path === "/oauth/authorize" || path === "/device") {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(BARE_HEADER, "1");
    return NextResponse.next({ request: { headers: requestHeaders } });
  }
  return NextResponse.next();
}

/** Basic auth for the media hub: any user name, the password MMEDIA_PASSWORD (compared in full). */
function mmediaUnlocked(header: string | null): boolean {
  const want = process.env.MMEDIA_PASSWORD ?? "";
  if (want.length < 12 || !header?.startsWith("Basic ")) return false;
  let given = "";
  try {
    const decoded = atob(header.slice(6).trim());
    given = decoded.slice(decoded.indexOf(":") + 1);
  } catch {
    return false;
  }
  let diff = given.length ^ want.length;
  for (let i = 0; i < want.length; i++) diff |= (given.charCodeAt(i) || 0) ^ want.charCodeAt(i);
  return diff === 0;
}

export const config = {
  // Skip static assets; everything else is routed by host.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
