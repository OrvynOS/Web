// Client-side shapes of the Bliss catalog (GET /api/bliss). As the API sends them.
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
  /** Set for third-party plugins (remote MCP servers reviewed by Orvyn). */
  thirdParty: { slug: string; homepage: string | null; auth: "none" | "api_key"; host: string; tools: string[] } | null;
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
  "third-party": "Third-party service",
};

export const CATEGORY_LABELS = { capability: "Capabilities", data: "Market data", knowledge: "Knowledge" } as const;
