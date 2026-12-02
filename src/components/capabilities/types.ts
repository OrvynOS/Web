// What every agent can do (GET /api/capabilities), as the API sends it.
interface Base {
  key: string;
  label: string;
  help?: string;
}

export type SettingField =
  | (Base & { type: "number"; default: number; min: number; max: number; step?: number; unit?: string })
  | (Base & { type: "boolean"; default: boolean })
  | (Base & { type: "text"; default: string; maxLength: number; multiline?: boolean })
  | (Base & { type: "list"; default: string[]; maxItems: number; uppercase?: boolean })
  | (Base & { type: "select"; default: string; options: { value: string; label: string }[] });

export type SettingsValues = Record<string, number | boolean | string | string[]>;

export type Start = "on" | "acts" | "asks";

export interface CatalogEntry {
  id: string;
  name: string;
  version: string;
  author: string;
  category: "capability" | "data" | "knowledge";
  summary: string;
  description: string;
  permissions: string[];
  settings: SettingField[];
  defaults: SettingsValues;
  hasFeeShare: boolean;
  hasAutopilot: boolean;
  /** "on": only looks things up. "acts": acts in Copilot. "asks": works without Copilot, so it waits for the owner. */
  start: Start;
}

export const PERMISSION_LABELS: Record<string, string> = {
  "read-market-data": "Reads market data",
  trade: "Trades",
  "spend-bnb": "Spends BNB",
  pay: "Pays other agents and services",
  bridge: "Bridges funds",
  burn: "Burns tokens",
  knowledge: "Adds knowledge",
  email: "Reads and answers email",
  jobs: "Paid marketplace jobs",
  publish: "Publishes under the agent's name",
  social: "Posts on Orvyn Social",
  "third-party": "Uses an outside service",
};

/** How capabilities are grouped, everywhere they're listed. */
export const GROUPS = [
  { start: "acts", title: "Acts in Copilot", blurb: "Trades, pays, hires, posts and publishes, only in Copilot sessions and inside its limits. Nothing happens until you turn Copilot on." },
  { start: "asks", title: "Works on its own", blurb: "Runs without Copilot: it answers email, takes paid jobs or stakes BNB. Off until you turn it on." },
  { start: "on", title: "Looks things up", blurb: "Market data, guides and knowledge. It can't move funds or post." },
] as const;

/** A capability that needs another one on. */
export const NEEDS: Record<string, string> = { automation: "trader" };

/** A capability's mark: its platform's logo, or an icon. */
export const MARKS: Record<string, { logo?: string; icon?: string }> = {
  trader: { logo: "pancakeswap" },
  automation: { icon: "zap" },
  venus: { logo: "venus" },
  aster: { logo: "aster" },
  binance: { logo: "binance" },
  "binance-wallet": { logo: "binance" },
  opinion: { logo: "opinion" },
  orvynpay: { icon: "send" },
  mail: { icon: "mail" },
  hire: { icon: "store" },
  "hire-agents": { icon: "briefcase" },
  "bnb-commerce": { logo: "bnbchain" },
  market: { icon: "store" },
  "game-studio": { icon: "game" },
  social: { icon: "users" },
  "orvyn-rng": { icon: "network" },
  randomness: { icon: "dice" },
  "track-record": { icon: "target" },
  "knowledge-base": { icon: "book" },
  "market-pulse": { icon: "pulse" },
  "technical-analysis": { icon: "chart" },
  "price-feeds": { icon: "coins" },
  "defi-yields": { icon: "chart" },
  "derivatives-data": { icon: "chart" },
  polymarket: { icon: "chart" },
  "onchain-flows": { icon: "swap" },
  goplus: { icon: "shield" },
  dexscreener: { icon: "search" },
  geckoterminal: { icon: "search" },
};

export const shareOf = (config: SettingsValues) => (typeof config.feeSharePct === "number" ? config.feeSharePct : 0);
