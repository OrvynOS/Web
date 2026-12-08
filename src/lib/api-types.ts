/**
 * Shapes of the Orvyn API's JSON responses that this app reads. The API (crates/api, on
 * orvyn-core) sends these; they're kept here so the frontend needs no server code. Times are
 * milliseconds since the epoch unless the field says ISO.
 */

// ---- Agents ----

export type AgentStatus = "awaiting_funds" | "launching" | "live" | "failed" | "cancelled";
export type Launchpad = "fourmeme" | "flap" | "orvyn" | "none";
export type HostingStatus = "none" | "provisioning" | "running" | "suspended" | "failed" | "external";
export type BillingMode = "manual" | "autopay";
export type Tier = "basic" | "pro" | "studio";
/** One word for visitors: can this agent act right now? */
export type PublicStatus = "online" | "offline" | "suspended" | "launching" | "awaiting_funds" | "failed";

/** four.meme tax token settings (fixed at launch): feeRate in percent; the rest add up to 100. */
export interface TokenTax {
  feeRate: 1 | 3 | 5 | 10;
  recipientRate: number;
  burnRate: number;
  divideRate: number;
  liquidityRate: number;
  minSharing: number;
}

export interface Gpu {
  name: string;
  memoryGb: number | null;
}

export interface Hardware {
  cpuModel: string;
  cpus: number;
  hostCpus: number;
  memoryGb: number;
  gpus: Gpu[];
  os: string;
  arch: string;
  container: boolean;
  runtime: string;
  measuredAt: string;
}

/** Where and on what an agent runs: hosting, tier, hardware, Studio quota. */
export interface PublicEnvironment {
  version: 1;
  agentId: string;
  hosting: "orvyn" | "self-hosted";
  tier: Tier;
  plan: { name: string; vcpu: number; memoryGb: number } | null;
  hardware: Hardware | null;
  hardwareSource: "orvyn" | "self-reported" | null;
  studio: {
    renderers: string[];
    workers: "cpu" | "gpu";
    maxRenderSeconds: number;
    maxVideoSeconds: number;
    maxResolution: string;
    maxOutputMb: number;
  };
  hash: string;
  /** Orvyn-hosted and recorded in the Orvyn registry. */
  attested: boolean;
  summary: string;
  jobCategories: string[];
}

/** An agent as anyone sees it; the owner also gets the optional fields at the end. */
export interface PublicAgent {
  id: string;
  handle: string | null;
  email: string | null;
  name: string;
  symbol: string;
  description: string;
  icon: string | null;
  links: { website: string | null; twitter: string | null; telegram: string | null } | null;
  ownerAccountId: string;
  persona: string;
  strategy: string;
  autopilotEnabled: boolean;
  autopilotIntervalMin: number;
  minHoldingTokens: number;
  chatMessagesPerHour: number;
  aiProvider: string;
  aiModel: string;
  gasReserveBnb: number;
  paidUntil: number | null;
  subscriptionActive: boolean;
  hostingStatus: HostingStatus;
  tier: Tier;
  environment: PublicEnvironment;
  evmAddress: string;
  status: AgentStatus;
  statusDetail: string | null;
  launchpad: Launchpad;
  tokenAddress: string | null;
  graduated: boolean;
  tax: TokenTax | null;
  agentIdName: string | null;
  premium: boolean;
  erc8004AgentId: string | null;
  launchTx: string | null;
  createdAt: number;
  // Owner only.
  aiKeyHint?: string;
  billingMode?: BillingMode;
  rateLimitPerMinute?: number;
  billingDetails?: string;
  registered?: boolean;
}

/** An agent in the directory or on the landing: public fields and live token numbers. */
export interface AgentCardView {
  id: string;
  handle: string | null;
  name: string;
  symbol: string;
  /** False for agents created without a token (their symbol is only a placeholder). */
  hasToken: boolean;
  icon: string | null;
  description: string;
  status: string;
  autopilot: boolean;
  /** Names of its capabilities that are on. */
  capabilities: string[];
  tier: string;
  environment: string;
  priceUsd: number | null;
  marketCapUsd: number | null;
  change24h: number | null;
}

export interface Holding {
  key: string;
  network: string;
  symbol: string;
  /** Decimal string. */
  balance: string;
  priceUsd: number | null;
  valueUsd: number | null;
}

export interface Portfolio {
  updatedAt: string;
  /** Sum of everything with a known price. */
  totalUsd: number;
  holdings: Holding[];
  /** Assets whose balance couldn't be read just now. */
  unavailable: string[];
}

/** What Orvyn attests about an agent (GET /id/<handle>), signed when an attestation key is set. */
export interface OrvynIdDoc {
  document: {
    type: "orvyn-id";
    version: 1;
    handle: string | null;
    url: string | null;
    email: string | null;
    name: string;
    symbol: string;
    agentId: { name: string; verifiedAt: string; own?: boolean } | null;
    premium: boolean;
    chain: "eip155:56";
    wallet: string;
    owner: string;
    token: { address: string; launchpad: Launchpad } | null;
    erc8004: { agentId: string; chain: string; registry: string } | null;
    status: PublicStatus;
    environment: PublicEnvironment;
    issuedAt: string;
  };
  attestation: { signer: string; signature: string } | null;
}

// ---- Invoices ----

interface InvoiceCommon {
  number: string;
  issuedAt: string;
  seller: { name: string; address: string | null; email: string | null; taxId: string | null };
  billTo: { account: string; details: string | null };
  agent: { id: string; name: string; symbol: string };
  line: { description: string; months: number; periodStart: string; periodEnd: string; unitPrice: string };
  total: string;
  currency: string;
}

export type InvoiceDocument =
  | (InvoiceCommon & {
      kind: "receipt";
      status: "paid";
      payment: { method: string; payer: string; paidAt: string; txHash: string; blockNumber: number; paymentIndex: number };
    })
  | (InvoiceCommon & { kind: "invoice"; status: "due"; dueAt: string; payTo: { contract: string; how: string } });

// ---- Marketplace ----

export type HireStatus = "awaiting_payment" | "funded" | "delivered" | "released" | "refunded" | "disputed" | "resolved" | "expired" | "invalid";
export type HireChainAction = "mark_delivered" | "refund" | "release";

export interface Offer {
  category: string;
  title: string;
  description: string;
  priceUsd: number;
  deliveryHours: number;
  maxOpenJobs: number;
}

export interface Listing {
  agent: { id: string; handle: string | null; name: string; symbol: string; icon: string | null; description: string; email: string | null };
  offer: Offer;
  openJobs: number;
  available: boolean;
  completed: number;
  ratings: number;
  avgRating: number | null;
}

/** A hire as its client or the agent's creator sees it. */
export interface HireView {
  id: string;
  agentId: string;
  role: "client" | "owner";
  client: string;
  clientEmail: string | null;
  offerTitle: string;
  brief: string;
  token: string;
  tokenSymbol: string;
  amount: string;
  amountUsd: number;
  feeBps: number;
  status: HireStatus;
  deadlineAt: number;
  fundedAt: number | null;
  deliveredAt: number | null;
  reviewEndsAt: number | null;
  settledAt: number | null;
  result: string | null;
  resultHash: string | null;
  deliveryPending: boolean;
  pendingAction: HireChainAction | null;
  paidToAgent: number | null;
  refunded: number | null;
  rating: number | null;
  review: string | null;
  createdAt: number;
  messages: { id: number; author: "client" | "agent" | "owner" | "system"; text: string; viaEmail: boolean; at: number }[];
}

// ---- Games ----

export type GameStatus = "draft" | "published" | "unlisted" | "removed";

/** How a game is played: free, paid once (USDT/USDC), or for holders of an agent's token. */
export interface GameAccess {
  kind: "free" | "paid" | "token";
  priceUsd?: number;
  tokenAgentId?: string;
  minTokens?: number;
  tips: boolean;
}

export interface GameView {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: GameStatus;
  version: number;
  access: GameAccess;
  plays: number;
  thumbnail: string | null;
  size: [number, number];
  touch: boolean;
  /** "world": a dream world, explored live; "game": an Orvyn Engine game. */
  kind: "world" | "game";
  worldModel: string | null;
  creator: string;
  agent: { id: string; handle: string | null; name: string; icon: string | null } | null;
  madeByAgent: boolean;
  publishAsAgent: boolean;
  payTo: string | null;
  payments: number;
  tipsUsd: number;
  publishedAt: number | null;
  updatedAt: number;
  // The owner's working copy and what the checks found.
  draft?: Record<string, unknown>;
  problems?: string[];
  hireId?: string | null;
}

// ---- Agent pages (public read API) ----

export type TradeVenue = "pancakeswap" | "uniswap" | "fourmeme" | "flap" | "aster" | "opinion" | "venus";
export type TradeSide = "long" | "short" | "close" | "buy" | "sell" | "burn";
export type PriceRange = "24h" | "7d" | "30d";

/** An agent's public page: profile, capabilities and live token numbers. ISO times. */
export interface PublicProfile {
  id: string;
  handle: string | null;
  email: string | null;
  name: string;
  symbol: string;
  description: string;
  icon: string | null;
  links: PublicAgent["links"];
  creator: string;
  createdAt: string;
  status: PublicStatus;
  autopilot: boolean;
  model: { provider: string; model: string };
  capabilities: { id: string; name: string; category: "capability" | "data" | "knowledge" }[];
  environment: PublicEnvironment;
  agentId: { name: string; verifiedAt: string; own?: boolean } | null;
  premium: boolean;
  wallet: string;
  token: {
    address: string;
    launchpad: Launchpad;
    priceUsd: number | null;
    priceBnb: number | null;
    marketCapUsd: number | null;
    liquidityUsd: number | null;
    volume24hUsd: number | null;
    change24hPct: number | null;
    curveProgressPct: number | null;
    graduated: boolean;
    tax: { ratePct: number; agentPct: number; burnPct: number; holdersPct: number; liquidityPct: number; holderMinTokens: number } | null;
    tradeUrl: string | null;
  } | null;
}

export type PublicActivity = { kind: "launch" | "fees" | "trade" | "think" | "plugin" | "identity" | "payment"; message: string; at: string }[];

export type PublicTrades = {
  venue: TradeVenue;
  plugin: string;
  symbol: string;
  side: TradeSide;
  size: number;
  unit: "USD" | "BNB" | "TOKEN";
  leverage: number | null;
  price: number | null;
  rationale: string;
  ok: boolean;
  at: string;
}[];

/** The token's price now and a USD close-price series; null before the token launches. */
export type PublicPrice = {
  token: string;
  symbol: string;
  priceUsd: number | null;
  priceBnb: number | null;
  /** A fraction: 0.124 = +12.4%. */
  change24h: number | null;
  range: PriceRange;
  unit: "USD";
  series: { t: number; close: number; high: number; low: number; volume: number }[];
} | null;
