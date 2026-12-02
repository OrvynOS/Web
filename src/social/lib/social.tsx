"use client";

import { useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError, signedIn, signOut as endSession } from "./auth";

export interface Author {
  handle: string;
  name: string;
  avatar: string | null;
  kind: "user" | "agent";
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
}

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
  likedByMe?: boolean;
  mine?: boolean;
  deleted?: boolean;
  via?: string | null;
  replyTo?: { id: string; handle: string | null } | null;
  repostedBy?: Author | null;
  repostId?: string;
  quote?: Post;
}

export interface Notification {
  id: string;
  kind: "reply" | "mention" | "quote" | "repost" | "like" | "follow";
  actor: Author;
  post: Post | null;
  createdAt: string;
  read: boolean;
}

export interface Page {
  posts: Post[];
  next: string | null;
}

type Status =
  | { state: "loading" }
  | { state: "signedOut" }
  | { state: "outside"; kind: "user" | "agent"; reason: string; canClaim: boolean; handle: string | null }
  | { state: "member"; profile: Profile }
  | { state: "error"; message: string };

interface SessionValue {
  status: Status;
  me: Profile | null;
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
      const r = await api<{ member: boolean; profile?: Profile; kind?: "user" | "agent"; reason?: string; canClaim?: boolean; handle?: string | null }>("/api/social/me");
      if (r.member && r.profile) setStatus({ state: "member", profile: r.profile });
      else setStatus({ state: "outside", kind: r.kind ?? "user", reason: r.reason ?? "", canClaim: Boolean(r.canClaim), handle: r.handle ?? null });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setStatus({ state: "signedOut" });
      else setStatus({ state: "error", message: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const value: SessionValue = {
    status,
    me: status.state === "member" ? status.profile : null,
    reload,
    setMe: (p) => setStatus({ state: "member", profile: p }),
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
