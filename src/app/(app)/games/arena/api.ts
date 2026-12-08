"use client";

/** Orvyn Arena from the browser: the catalog, the player's Orvyn ID, lobbies and matches. */

export interface CarSpec {
  id: string;
  name: string;
  maker: string;
  body: string;
  class: string;
  blurb: string;
  top: number;
  accel: number;
  brake: number;
  turn: number;
  grip: number;
  nitro: number;
  charge: number;
}

export interface TrackInfo {
  id: string;
  name: string;
  scene: string;
  blurb: string;
  laps: number;
}

export interface Character {
  id: string;
  name: string;
  house: "ember" | "tide" | "gale" | "terra";
  title: string;
  bio: string;
  car: string;
  lines: Record<string, string>;
}

export interface CardDef {
  id: string;
  name: string;
  house: string;
  kind: "unit" | "art";
  cost: number;
  atk: number;
  hp: number;
  keywords: string[];
  pick: string | null;
  text: string;
  rarity: string;
  token: boolean;
}

export interface LeaderDef {
  id: string;
  house: string;
  burstName: string;
  burstText: string;
  pick: string | null;
  deck: string[];
}

export interface TcgCardDef {
  id: string;
  name: string;
  kind: "agent" | "drone" | "protocol";
  rarity: "common" | "rare" | "epic" | "legendary";
  cost: number;
  power: number;
  text: string;
  max: number;
}

export interface Catalog {
  tcg: {
    cards: TcgCardDef[];
    nodes: number[];
    perNode: number;
    target: number;
    rounds: number;
    deckSize: number;
    capsule: { cost: number; cards: number; pity: number; starting: number; odds: { rarity: string; perThousand: number }[] };
  };
  cars: CarSpec[];
  tracks: TrackInfo[];
  cast: Character[];
  kizuna: { cards: CardDef[]; leaders: LeaderDef[]; rules: Record<string, number> };
  stakes: { enabled: boolean; stakesUsd: number[]; feeBps: number; tokens: string[]; fundingMinutes: number };
  botLevels: string[];
}

export interface Player {
  handle: string;
  /** Their Orvyn ID is the Agent ID they hold. */
  agentId: boolean;
  character: string;
  car: string;
  paint: string;
}

export interface RatingView {
  game: string;
  rating: number;
  rank: string;
  wins: number;
  losses: number;
  draws: number;
}

export interface Me {
  player: Player | null;
  ratings: RatingView[];
  account: string;
  /** Their linked Orvyn ID: an Agent ID without ".ai" ("alice"), or a .bnb name ("alice.bnb"). */
  agentId: string | null;
}

export interface SeatView {
  seat: number;
  handle: string;
  character: string;
  car?: string | null;
  paint?: string | null;
  leader?: string | null;
  bot?: string | null;
  funded: boolean;
}

export interface UnsignedCallView {
  to: string;
  data: string;
  value: string;
}

export interface MatchView {
  id: string;
  game: "ace" | "kizuna" | "tcg";
  mode: "bot" | "pvp";
  status: "waiting" | "funding" | "live" | "done" | "cancelled";
  seats: number;
  players: SeatView[];
  config: { track?: string; private?: boolean; quick?: boolean; host?: string };
  token: string | null;
  stake: string | null;
  stakeUsd: number | null;
  feeBps: number;
  joinBy: string | null;
  seedHash: string;
  seed?: string;
  result: Record<string, unknown> | null;
  winner: string | null;
  settleTx: string | null;
  createdBy: string;
  calls?: { chainId: number; calls: UnsignedCallView[] };
  yourSeat?: number | null;
  solo?: SoloSetup;
}

export interface SoloSetup {
  id: string;
  track: string;
  you: number;
  cars: { slot: number; car: string; paint: string; handle: string; character: string; bot: { skill: number; seed: number } | null }[];
}

export class ArenaError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function arena<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(`/api/arena${path}`, {
    method: init?.method ?? (init?.body ? "POST" : "GET"),
    headers: init?.body ? { "content-type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ArenaError((data as { error?: string }).error ?? `Something went wrong (${res.status}).`, res.status);
  return data as T;
}

let catalogPromise: Promise<Catalog> | null = null;
export function loadCatalog(): Promise<Catalog> {
  catalogPromise ??= arena<Catalog>("").catch((e) => {
    catalogPromise = null;
    throw e;
  });
  return catalogPromise;
}

/** A live socket for a match: asks the API for a ticket, then connects straight to the API. */
export async function openSocket(matchId: string): Promise<WebSocket> {
  const { ticket, url } = await arena<{ ticket: string; url: string }>(`/matches/${matchId}/ticket`, { method: "POST" });
  return new WebSocket(`${url}?ticket=${encodeURIComponent(ticket)}`);
}

export const HOUSE_LABEL: Record<string, string> = { ember: "Ember", tide: "Tide", gale: "Gale", terra: "Terra", neutral: "Neutral" };

export function fmtTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, "0")}`;
}

/** Ticks (60 a second) as race time. */
export function fmtTicks(ticks: number | null | undefined) {
  return ticks == null ? "DNF" : fmtTime(ticks / 60);
}

export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}
