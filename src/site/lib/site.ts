import "server-only";
import { API_URL } from "@/lib/hosts";

/**
 * Live numbers for the landing, from the Orvyn API (GET /v1/site, cached for a minute). If the
 * API isn't reachable (e.g. the app isn't deployed yet), the landing falls back to the default
 * pricing and simply doesn't show live agents or totals.
 */
export interface Pricing {
  monthlyUsd: number;
  monthlyBnb: number | null;
  /** Orvyn's share of each agent's token-tax income, in %. */
  /** The default token tax on four.meme, in % of each trade. */
  defaultTokenTaxPct: number;
}

/** A featured agent: public fields only (the API never returns private ones). */
export interface FeaturedAgent {
  id: string;
  handle: string | null;
  name: string;
  symbol: string;
  icon: string | null;
  description: string;
  status: string;
  autopilot: boolean;
  capabilities: string[];
  priceUsd: number | null;
  marketCapUsd: number | null;
  change24h: number | null;
}

export interface SiteData {
  pricing: Pricing;
  stats: { agents: number; premiumAgents: number; marketCapUsd: number; volume24hUsd: number; liquidityUsd: number };
  featured: FeaturedAgent[];
  live: boolean;
}

const n = (key: string, fallback: number) => (process.env[key] ? Number(process.env[key]) : fallback);

/** The same defaults as the app, overridable with the same env vars. */
export const DEFAULT_PRICING: Pricing = {
  monthlyUsd: n("ORVYN_MONTHLY_PRICE_USD", 20),
  monthlyBnb: null,
  defaultTokenTaxPct: 1,
};

const FALLBACK: SiteData = { pricing: DEFAULT_PRICING, stats: { agents: 0, premiumAgents: 0, marketCapUsd: 0, volume24hUsd: 0, liquidityUsd: 0 }, featured: [], live: false };

export async function siteData(): Promise<SiteData> {
  try {
    const res = await fetch(`${API_URL}/v1/site`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(4_000) });
    if (!res.ok) return FALLBACK;
    const data = (await res.json()) as Omit<SiteData, "live">;
    return { pricing: { ...DEFAULT_PRICING, ...data.pricing }, stats: data.stats ?? FALLBACK.stats, featured: data.featured ?? [], live: true };
  } catch {
    return FALLBACK;
  }
}
