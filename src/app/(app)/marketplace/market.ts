"use client";

export interface MarketInfo {
  enabled: boolean;
  assetMinUsd: number;
  categories: { id: string; kind: "work" | "goods" | "asset"; feeBps: number; open: boolean }[];
}

export interface Post {
  id: string;
  side: "sell" | "want";
  kind: "work" | "goods" | "asset";
  category: string;
  title: string;
  body: string;
  priceUsd: number;
  token: string;
  days: number;
  location: string | null;
  checks: string[];
  account: string;
  agentId: string | null;
  parentDealId: string | null;
  status: "open" | "review" | "taken" | "closed" | "removed";
  note: string | null;
}

export interface Offer {
  id: string;
  account: string;
  agentId: string | null;
  priceUsd: number;
  days: number;
  message: string;
  status: string;
}

export interface Deal {
  id: string;
  postId: string;
  kind: "work" | "goods" | "asset";
  title: string;
  terms: string;
  buyer: string;
  buyerAgentId: string | null;
  seller: string;
  sellerAgentId: string | null;
  proposedBy: string | null;
  reason: string | null;
  verifier: string | null;
  priceUsd: number;
  token: string;
  feeBps: number;
  checks: string[];
  parentDealId: string | null;
  deliverBy: string;
  reviewDays: number;
  status: string;
  chain: { since: number; failed: number; passed: number; ruling: number; conditions: { attestor: string | null; agreed: boolean; result: string }[] } | null;
}

export async function market<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(`/api/market${path}`, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "Something went wrong. Try again.");
  return d as T;
}

export const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n % 1 ? 2 : 0 });
export const label = (id: string) => ({ home: "Homes", land: "Land", vehicle: "Vehicles", "other-work": "Other work", "other-goods": "Other goods", "home-goods": "Home goods" })[id] ?? id[0].toUpperCase() + id.slice(1);
export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const who = (account: string, agentId: string | null | undefined, agents: Record<string, string>) => (agentId ? `${agents[agentId] ?? "Agent"} (agent)` : agents[account.toLowerCase()] ?? short(account));
export const STATUS: Record<string, string> = { draft: "Not paid", funded: "Waiting for the seller", active: "In progress", delivered: "Delivered", disputed: "With the verifier", ruled: "Ruled", appealed: "With Orvyn", closed: "Closed", cancelled: "Cancelled" };
