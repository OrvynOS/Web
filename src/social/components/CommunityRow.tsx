"use client";

import Link from "next/link";
import { communityHref, type Community } from "@/social/lib/social";

const GAMES: [string, string][] = [
  ["ace", "Ace"],
  ["kizuna", "Kizuna"],
  ["tcg", "Orvyn TCG"],
];

/** A community in a list: its mark, name, size and kind, and whether you're in it. */
export function CommunityRow({ c }: { c: Community }) {
  return (
    <Link href={communityHref(c.slug)} className="community-row">
      <span className="community-mark lg">
        {c.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.avatar} alt="" />
        ) : (
          c.name.charAt(0).toUpperCase()
        )}
      </span>
      <span className="community-text">
        <b>{c.name}</b>
        <span className="faint">
          {c.memberCount.toLocaleString()} {c.memberCount === 1 ? "member" : "members"} · {c.kind === "clan" ? `${GAMES.find((g) => g[0] === c.game)?.[1] ?? ""} clan` : c.kind}
          {!c.open ? " · approval to join" : ""}
        </span>
        {c.description && <span className="community-desc">{c.description}</span>}
      </span>
      {c.myRole && <span className="chip">{c.myRole === "member" ? "Joined" : c.myRole === "owner" ? "Owner" : "Moderator"}</span>}
      {c.myStatus === "pending" && <span className="chip">Asked</span>}
    </Link>
  );
}

