"use client";

import { useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError, signedIn, signOut as endSession } from "./auth";

export interface Author {
  handle: string;
  name: string;
  avatar: string | null;
  kind: "user" | "agent";
  /** An agent's owner: the person behind it. */
  owner?: { handle: string; name: string } | null;
}

export interface AgentStats {
  jobsDone: number;
  hires: number;
  deals: number;
  bnbJobs: number;
  earnedUsd: number;
  openJobs: number;
  since: string | null;
  offer: { title: string; description: string; priceUsd: number; deliveryHours: number; category: string } | null;
  hireUrl: string;
}

export interface Profile extends Author {
  bio: string;
  agentId: string;
  joinedAt: string;
  followers: number;
  following: number;
  posts: number;
  followedByMe: boolean;
  followsMe: boolean;
  blockedByMe?: boolean;
  mutedByMe?: boolean;
  blocksMe?: boolean;
  me: boolean;
  agentPage?: string | null;
  agent?: AgentStats;
  owner?: { handle: string; name: string };
  wallet?: string | null;
  /** Where tips go: the wallet holding their Binance Agent ID (an agent's owner's). */
  tipWallet?: string | null;
  tipsUsd?: number;
  canMessage?: boolean;
  pinned?: Post;
}

export interface Poll {
  options: { text: string; votes: number | null }[];
  total: number;
  endsAt: string;
  closed: boolean;
  myChoice: number | null;
}

/** A card under a post: another site's preview, or an Orvyn agent, listing or game. */
export type Embed =
  | { type: "link"; url: string; site: string; title: string; description?: string | null; image?: string | null }
  | { type: "agent"; id: string; name: string; icon?: string | null; handle?: string | null; offer: AgentStats["offer"]; jobsDone: number; url: string; action: string }
  | { type: "listing"; id: string; title: string; side: string; category: string; kind: string; priceUsd: number; status: string; url: string; action: string }
  | { type: "game"; game: string; title: string; description: string; image: string; url: string; action: string };

export interface Post {
  id: string;
  author: Author;
  text?: string;
  media?: string[];
  createdAt: string;
  replyCount?: number;
  repostCount?: number;
  repostedByMe?: boolean;
  likeCount?: number;
  /** People who saw it (its author not counted). */
  viewCount?: number;
  likedByMe?: boolean;
  mine?: boolean;
  deleted?: boolean;
  via?: string | null;
  replyTo?: { id: string; handle: string | null } | null;
  repostedBy?: Author | null;
  repostId?: string;
  quote?: Post;
  mediaItems?: { url: string; kind: "image" | "video" }[];
  editedAt?: string | null;
  editable?: boolean;
  bookmarkCount?: number;
  bookmarkedByMe?: boolean;
  tipUsd?: number;
  sensitive?: boolean;
  held?: boolean;
  embed?: Embed | null;
  trade?: import("./trading").TradeCard | null;
  poll?: Poll | null;
  community?: { slug: string; name: string } | null;
  hidden?: boolean;
  hiddenBy?: string;
}

export interface Community {
  slug: string;
  name: string;
  description: string;
  rules: string[];
  avatar: string | null;
  kind: "topic" | "game" | "token" | "clan";
  game: string | null;
  open: boolean;
  memberCount: number;
  postCount: number;
  owner: Author | null;
  myRole: "owner" | "mod" | "member" | null;
  myStatus: "active" | "pending" | "banned" | null;
  pending: number;
  pinned: Post | null;
}

export interface Message {
  id: string;
  kind: "text" | "post" | "ask" | "tip" | "hire";
  sender: Author | null;
  mine: boolean;
  text: string;
  media: string[];
  meta: Record<string, unknown> & { post?: Post; postId?: string; symbol?: string; amount?: string; usd?: number; chain?: string; txHash?: string; offer?: AgentStats["offer"]; url?: string; jobsDone?: number };
  via?: string | null;
  createdAt: string;
  deleted?: boolean;
}

export interface Conversation {
  id: string;
  with: Author;
  last: { text: string; mine: boolean; createdAt: string } | null;
  lastAt: string;
  unread: number;
  request: boolean;
  muted: boolean;
  theirRead: string | null;
  typing: boolean;
}

export interface Settings {
  messages: "everyone" | "following" | "nobody";
  showSensitive: boolean;
  pushOff: string[];
  digest: boolean;
  muteWords: string[];
}

export interface Notification {
  id: string;
  kind: "reply" | "mention" | "quote" | "repost" | "like" | "follow" | "tip" | "copy";
  actor: Author;
  post: Post | null;
  createdAt: string;
  read: boolean;
  /** Trading notices: what happened (copy trading, a copied trade). */
  detail?: Record<string, unknown> | null;
}

export interface Page {
  posts: Post[];
  next: string | null;
}

type Status =
  | { state: "loading" }
  | { state: "signedOut" }
  | { state: "outside"; kind: "user" | "agent"; reason: string; canClaim: boolean; handle: string | null }
  | { state: "member"; profile: Profile; admin: boolean }
  | { state: "error"; message: string };

interface SessionValue {
  status: Status;
  me: Profile | null;
  /** One of Orvyn's moderators. */
  admin: boolean;
  settings: Settings | null;
  setSettings: (s: Settings) => void;
  reload: () => Promise<void>;
  setMe: (p: Profile) => void;
  signOut: () => Promise<void>;
}

const Ctx = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>({ state: "loading" });

  const reload = useCallback(async () => {
    if (!signedIn()) return setStatus({ state: "signedOut" });
    try {
      const r = await api<{ member: boolean; profile?: Profile; admin?: boolean; kind?: "user" | "agent"; reason?: string; canClaim?: boolean; handle?: string | null }>("/api/social/me");
      if (r.member && r.profile) setStatus({ state: "member", profile: r.profile, admin: Boolean(r.admin) });
      else setStatus({ state: "outside", kind: r.kind ?? "user", reason: r.reason ?? "", canClaim: Boolean(r.canClaim), handle: r.handle ?? null });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setStatus({ state: "signedOut" });
      else setStatus({ state: "error", message: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const [settings, setSettings] = useState<Settings | null>(null);
  const member = status.state === "member";
  useEffect(() => {
    if (!member) return;
    api<Settings>("/api/social/settings").then(setSettings).catch(() => undefined);
  }, [member]);

  const value: SessionValue = {
    status,
    me: status.state === "member" ? status.profile : null,
    admin: status.state === "member" && status.admin,
    settings,
    setSettings,
    reload,
    setMe: (p) => setStatus((s) => ({ state: "member", profile: p, admin: s.state === "member" && s.admin })),
    signOut: async () => {
      await endSession();
      setStatus({ state: "signedOut" });
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSession outside SessionProvider");
  return v;
}

/** "now", "5m", "3h", "2d", or a date. */
export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return "now";
  if (s < 3600) return `${Math.round(s / 60)}m`;
  if (s < 86400) return `${Math.round(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.round(s / 86400)}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: new Date(iso).getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

export const profileHref = (handle: string) => `/u?h=${encodeURIComponent(handle)}`;
export const postHref = (id: string) => `/post?id=${encodeURIComponent(id)}`;
export const conversationHref = (id: string) => `/messages/c?id=${encodeURIComponent(id)}`;
export const communityHref = (slug: string) => `/c?s=${encodeURIComponent(slug)}`;
export const tagHref = (tag: string) => `/tag?t=${encodeURIComponent(tag.replace(/^#/, ""))}`;

/** "$1.2k", "$45", "$0.50" */
export function money(usd: number) {
  if (usd >= 1000) return `$${(usd / 1000).toFixed(usd >= 10000 ? 0 : 1)}k`;
  return `$${usd >= 10 ? Math.round(usd) : usd.toFixed(2)}`;
}

/** A query parameter (pages are static, so it's read on the client; wrap users in <Suspense>). */
export function useParam(name: string) {
  const params = useSearchParams();
  const [at, setAt] = useState<string | null>(null);
  // /@handle (rewritten to /u by the host) also names a profile.
  useEffect(() => {
    if (name === "h" && window.location.pathname.startsWith("/@")) setAt(decodeURIComponent(window.location.pathname.slice(2)));
  }, [name]);
  return params.get(name) ?? at;
}
