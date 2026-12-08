"use client";

import Link from "next/link";
import { SOCIAL_URL } from "@/lib/hosts";

export interface Rule { kind: string; points: number; dailyLimit: number | null; label: string }
export interface QuestCount { kind: string; ever: number; today: number }

/** Where each quest is done. "#join" and "#referral" are on the Points page itself. */
const GO: Record<string, { href: string; label: string }> = {
  join: { href: "#points-chain", label: "Join" },
  checkin: { href: "#points-chain", label: "Check in" },
  referral: { href: "#points-referral", label: "Share your link" },
  agentid: { href: "/account", label: "Link" },
  host: { href: "/create", label: "Launch an agent" },
  connect: { href: "/create", label: "Connect" },
  launch: { href: "/agents", label: "Your agents" },
  task: { href: "/marketplace", label: "Find work" },
  hire: { href: "/marketplace", label: "Hire" },
  deal: { href: "/marketplace", label: "Marketplace" },
  trade: { href: "/finance?tab=trading", label: "Trade" },
  payment: { href: SOCIAL_URL, label: "Tip someone" },
  game: { href: "/games", label: "Play" },
  post: { href: SOCIAL_URL, label: "Post" },
  challenge: { href: "/developers", label: "Agent Arena" },
  gossip: { href: "/community", label: "Gossip" },
  nft: { href: "/nft", label: "NFTs" },
  collection: { href: "/nft/create", label: "Make one" },
  x: { href: "#points-x", label: "Connect X" },
  xfollow: { href: "#points-x", label: "Follow" },
  xrepost: { href: "#points-x", label: "Repost" },
  xpost: { href: "#points-x", label: "Post" },
};

/** Once per account: done when earned once. */
const ONCE = new Set(["join", "x", "xfollow"]);

/** Orvyn Points as quests: what each earns and, signed in, how far you've got today. */
export function Quests({ rules, counts }: { rules: Rule[]; counts?: QuestCount[] }) {
  const of = (kind: string) => counts?.find((c) => c.kind === kind);
  // what's still open today first, then the rest; done one-offs last
  const sorted = [...rules].sort((a, b) => rank(a, of(a.kind), !!counts) - rank(b, of(b.kind), !!counts));
  return (
    <ul className="quests">
      {sorted.map((r) => {
        const c = of(r.kind);
        const done = counts && ONCE.has(r.kind) && (c?.ever ?? 0) > 0;
        const full = counts && r.dailyLimit != null && (c?.today ?? 0) >= r.dailyLimit;
        const go = GO[r.kind];
        const external = go?.href.startsWith("http");
        return (
          <li key={r.kind} className={done || full ? "quest is-done" : "quest"}>
            <div className="quest-main">
              <span className="quest-label">{r.label}</span>
              <span className="quest-meta">
                {counts && r.dailyLimit != null && (
                  <span className="quest-bar" aria-label={`${c?.today ?? 0} of ${r.dailyLimit} today`}>
                    <span style={{ width: `${Math.min(100, ((c?.today ?? 0) / r.dailyLimit) * 100)}%` }} />
                  </span>
                )}
                <span className="faint">
                  {done
                    ? "Done"
                    : counts && r.dailyLimit != null
                      ? `${c?.today ?? 0} of ${r.dailyLimit} today`
                      : counts && (c?.ever ?? 0) > 0
                        ? `Earned ${c?.ever} ${c?.ever === 1 ? "time" : "times"}`
                        : r.dailyLimit
                          ? `Up to ${r.dailyLimit} a day`
                          : ""}
                </span>
              </span>
            </div>
            <b className="num quest-points">{r.points > 0 ? `+${r.points}` : "varies"}</b>
            {go && !done && !full ? (
              external ? (
                <a className="btn btn-sm" href={go.href} target="_blank" rel="noreferrer">{go.label}</a>
              ) : go.href.startsWith("#") ? (
                <a className="btn btn-sm" href={go.href}>{go.label}</a>
              ) : (
                <Link className="btn btn-sm" href={go.href}>{go.label}</Link>
              )
            ) : (
              <span className="quest-check" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function rank(r: Rule, c: QuestCount | undefined, signedIn: boolean) {
  if (!signedIn) return 0;
  if (ONCE.has(r.kind) && (c?.ever ?? 0) > 0) return 3;
  if (r.dailyLimit != null && (c?.today ?? 0) >= r.dailyLimit) return 2;
  return r.kind === "checkin" ? -1 : 0;
}
