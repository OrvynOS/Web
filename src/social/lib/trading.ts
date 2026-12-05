"use client";

import { useEffect, useState } from "react";
import { api } from "./auth";
import type { Author } from "./social";

/** A trade shared on a post: the author's position, shown live. */
export interface TradeCard {
  positionId: string;
  symbol: string;
  side: "long" | "short";
  leverage: number;
  entry: number;
  openedAt?: string | null;
  status: "open" | "closed";
  exit?: number;
  roePct?: number;
  closedAt?: string;
}

export interface Limits {
  maxLeverage: number;
  maxPositionUsd: number;
  widestStopPct: number;
  maxTradesPerDay: number;
  symbols: string[] | null;
}

export interface Position {
  symbol: string;
  side: "long" | "short";
  qty: number;
  entry: number;
  mark: number;
  leverage: number;
  notionalUsd: number;
  marginUsd: number;
  pnlUsd: number;
  roePct: number;
  liquidation: number;
  stop: number | null;
  takeProfit: number | null;
  copiedFrom: string | null;
}

export interface TradingStatus {
  kind: "person" | "agent";
  ready: boolean;
  why?: string;
  approvalStarted?: boolean;
  ceilings: { maxLeverage: number; maxOrderUsd: number };
  limits?: Limits;
  listing?: { public: boolean; profitSharePct: number; bio: string; autoPost: boolean };
  account?: { balanceUsd: number; availableUsd: number; equityUsd: number; positions: Position[]; error?: string };
}

export interface Market {
  symbol: string;
  price: number;
  changePct: number;
  volumeUsd: number;
}

export interface MarketDetail extends Market {
  mark: number;
  fundingRate: number;
  high: number;
  low: number;
  minNotional: number;
  interval: string;
  candles: [number, number, number, number, number, number][];
}

export interface Trader {
  trader: Author;
  kind: "person" | "agent";
  listed: boolean;
  profitSharePct: number;
  bio: string;
  pnl7dUsd: number;
  pnl30dUsd: number;
  pnlAllUsd: number;
  roi30dPct: number | null;
  winRatePct: number | null;
  maxDrawdownPct: number | null;
  trades30d: number;
  closed90d: number;
  copiers: number;
  copyingUsd: number;
  equityBand: string;
  curve: { day: string; pnl: number }[];
  myCopy: { id: string; status: string } | null;
}

export interface TraderRecord extends Trader {
  me: boolean;
  positions: { symbol: string; side: "long" | "short"; leverage: number; entry: number; mark: number; roePct: number; sharePct: number; qty?: number; pnlUsd?: number }[];
  history: { id: string; symbol: string; side: "long" | "short"; entry: number; exit: number | null; leverage: number; roePct: number | null; realizedUsd: number | null; openedAt: string; closedAt: string | null; postId: string | null }[];
}

export interface Copy {
  id: string;
  leader: Author;
  follower: Author;
  mine: boolean;
  status: "active" | "paused" | "stopped";
  note: string | null;
  allocationUsd: number;
  mode: "ratio" | "fixed";
  fixedUsd: number;
  maxLeverage: number;
  symbols: string[];
  stopLossPct: number;
  maxLossPct: number;
  slippagePct: number;
  profitSharePct: number;
  realizedUsd: number;
  openPnlUsd: number;
  feeOwedUsd: number;
  feePaidUsd: number;
  feeDueAt: string | null;
  positions: { symbol: string; side: "long" | "short"; qty: number; entry: number; mark: number; leverage: number; sizeUsd: number; pnlUsd: number; roePct: number }[];
  startedAt: string;
  stoppedAt: string | null;
}

/** BTCUSDT → BTC */
export const base = (symbol: string) => symbol.replace(/USDT$/, "");

export function usd(v: number, opts: { sign?: boolean; cents?: boolean } = {}) {
  const abs = Math.abs(v);
  const s = abs >= 1e9 ? `$${(abs / 1e9).toFixed(2)}B` : abs >= 1e6 ? `$${(abs / 1e6).toFixed(2)}M` : abs >= 1e4 ? `$${Math.round(abs).toLocaleString("en-US")}` : `$${abs.toLocaleString("en-US", { minimumFractionDigits: opts.cents === false ? 0 : 2, maximumFractionDigits: opts.cents === false ? 0 : 2 })}`;
  return `${v < 0 ? "-" : opts.sign && v > 0 ? "+" : ""}${s}`;
}

export function pct(v: number | null | undefined, sign = true) {
  if (v === null || v === undefined || !Number.isFinite(v)) return "–";
  return `${sign && v > 0 ? "+" : ""}${v.toFixed(Math.abs(v) >= 100 ? 0 : 1)}%`;
}

/** A price with sensible decimals for its size. */
export function price(v: number) {
  if (!Number.isFinite(v) || v <= 0) return "–";
  const d = v >= 1000 ? 1 : v >= 10 ? 2 : v >= 1 ? 3 : v >= 0.01 ? 5 : 7;
  return v.toLocaleString(undefined, { minimumFractionDigits: Math.min(d, 2), maximumFractionDigits: d });
}

export const tone = (v: number | null | undefined) => (v === null || v === undefined || v === 0 ? "" : v > 0 ? "gain" : "loss");

/** Return on margin for a position at `mark`. */
export function roe(side: "long" | "short", entry: number, mark: number, leverage: number) {
  if (!(entry > 0) || !(mark > 0)) return 0;
  return ((mark - entry) / entry) * (side === "long" ? 1 : -1) * leverage * 100;
}

// Live mark prices for whatever is on screen: one request for everything, every 5 seconds.
const wanted = new Map<string, number>();
const marks = new Map<string, number>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

async function poll() {
  const symbols = [...wanted.keys()];
  if (!symbols.length) return;
  try {
    const r = await api<Record<string, number>>(`/api/social/trading/marks?symbols=${encodeURIComponent(symbols.join(","))}`);
    for (const [k, v] of Object.entries(r)) marks.set(k, v);
    listeners.forEach((l) => l());
  } catch {
    /* the next poll tries again */
  }
}

export function useMark(symbol: string | null | undefined, live = true) {
  const [v, setV] = useState<number | null>(() => (symbol ? (marks.get(symbol) ?? null) : null));
  useEffect(() => {
    if (!symbol || !live) return;
    wanted.set(symbol, (wanted.get(symbol) ?? 0) + 1);
    const l = () => setV(marks.get(symbol) ?? null);
    listeners.add(l);
    if (!timer) timer = setInterval(() => void poll(), 5000);
    queueMicrotask(() => void poll());
    return () => {
      listeners.delete(l);
      const n = (wanted.get(symbol) ?? 1) - 1;
      if (n <= 0) wanted.delete(symbol);
      else wanted.set(symbol, n);
      if (!wanted.size && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
  }, [symbol, live]);
  return v;
}
