"use client";

/** Orvyn models and credits, as the API returns them (client side; all calls go through /api). */

export interface OrvynModel {
  id: string;
  name: string;
  maker: string;
  contextLength?: number;
  inputPerMillion?: number;
  outputPerMillion?: number;
  tools?: boolean;
  soon?: boolean;
  default?: boolean;
}

export interface CreditEntry {
  id: number;
  kind: "deposit" | "usage" | "adjust";
  usd: number;
  txHash: string | null;
  token: string | null;
  amount: string | null;
  model: string | null;
  source: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  createdAt: string;
}

export interface CreditsSummary {
  usd: number;
  /** $ORVYN: 2.5% off; "live" once the token has launched. */
  orvyn?: { live: boolean; symbol: string; discountBps: number };
  deposit: {
    address: string | null;
    chain: string;
    chainId: number;
    minUsd: number;
    tokens: { symbol: "BNB" | "USDT" | "USDC" | "ORVYN"; address: string | null; decimals: number; discountBps?: number }[];
    /** Every network deposits are taken on. */
    chains?: { key: string; label: string; chainId: number; tokens: { symbol: string; decimals: number }[] }[];
  };
  entries: CreditEntry[];
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error ?? `Request failed (${res.status})`), { status: res.status });
  return body as T;
}

/** "$0.0042", "$1.20", "$1,234.50": enough digits to see small charges. */
export function credit(usd: number) {
  const a = Math.abs(usd);
  const digits = a === 0 ? 2 : a < 0.01 ? 4 : 2;
  return `${usd < 0 ? "−" : ""}$${a.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** "$2.40 in · $12 out per 1M tokens" */
export function priceLine(m: OrvynModel) {
  if (m.soon) return "Coming soon";
  const f = (n?: number) => (n == null ? "—" : `$${n < 1 ? n.toFixed(2) : Number(n.toFixed(2)).toString()}`);
  return `${f(m.inputPerMillion)} in · ${f(m.outputPerMillion)} out / 1M tokens`;
}

/** The provider-mark id for a model maker, when Orvyn has its mark. */
export function makerMark(maker: string): string | null {
  const m = maker.toLowerCase();
  if (m === "orvyn") return "orvyn";
  if (m.includes("anthropic")) return "anthropic";
  if (m.includes("openai")) return "openai";
  if (m.includes("google")) return "google";
  if (m.includes("xai") || m.includes("x-ai") || m.includes("spacexsi")) return "xai";
  if (m.includes("deepseek")) return "deepseek";
  if (m.includes("mistral")) return "mistral";
  if (m.includes("moonshot") || m.includes("kimi")) return "moonshot";
  if (m.includes("z.ai") || m.includes("zhipu") || m === "z-ai") return "zai";
  if (m.includes("qwen") || m.includes("alibaba")) return "qwen";
  if (m.includes("meta") || m.includes("llama")) return "meta";
  return null;
}

export function makerInitial(maker: string) {
  return maker.trim().charAt(0).toUpperCase() || "?";
}
