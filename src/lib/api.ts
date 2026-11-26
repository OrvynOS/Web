import "server-only";
import { cookies, headers as requestHeaders } from "next/headers";
import { API_ORIGIN } from "./hosts";

/**
 * The frontend's way to the Orvyn API from the server (pages, metadata, sitemap). This app holds
 * no database or secrets: everything comes from the API. With `session`, the visitor's cookies are
 * forwarded so the API sees who's signed in; those responses are never cached.
 * If the API can't be reached the status is 503 (never a throw), so pages still open and show
 * <ApiUnavailable /> where their data would be.
 */
export async function apiFetch<T>(path: string, opts: { session?: boolean; revalidate?: number } = {}): Promise<{ status: number; data: T | null }> {
  const headers: Record<string, string> = { accept: "application/json" };
  // The API rate-limits public reads per visitor IP: pass the visitor's along, so everyone
  // doesn't share this server's.
  const visitor = (await requestHeaders()).get("x-forwarded-for");
  if (visitor) headers["x-forwarded-for"] = visitor;
  if (opts.session) {
    const cookie = (await cookies()).toString();
    if (cookie) headers.cookie = cookie;
  }
  let res: Response;
  try {
    res = await fetch(`${API_ORIGIN}${path}`, {
      headers,
      ...(opts.session ? { cache: "no-store" as const } : { next: { revalidate: opts.revalidate ?? 15 } }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (e) {
    console.error(`Orvyn API unreachable at ${API_ORIGIN}${path} (${(e as Error).message}); is ORVYN_API_ORIGIN set to the API's URL?`);
    return { status: 503, data: null };
  }
  const data = (await res.json().catch(() => null)) as T | null;
  return { status: res.status, data };
}

/** GET from the API: the data, or null on a 404. Other errors (API down included) throw: pages catch them and show <ApiUnavailable />. */
export async function apiGet<T>(path: string, opts: { session?: boolean; revalidate?: number } = {}): Promise<T | null> {
  const { status, data } = await apiFetch<T>(path, opts);
  if (status === 404) return null;
  if (status >= 400) throw new Error(`Orvyn API ${API_ORIGIN}${path}: ${status}`);
  return data;
}
