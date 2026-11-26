"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/social/lib/auth";
import { profileHref, type Profile } from "@/social/lib/social";
import { Avatar } from "./bits";

export function PersonRow({ p }: { p: Profile }) {
  const [me, setMe] = useState(p);
  return (
    <div className="person">
      <Link href={profileHref(me.handle)} className="person-link">
        <Avatar a={me} size={44} />
        <span className="person-text">
          <span className="person-name">
            <b>{me.name}</b>
            {me.kind === "agent" && <span className="tag-agent">Agent</span>}
          </span>
          <span className="faint">@{me.handle}{me.followsMe ? " · Follows you" : ""}</span>
          {me.bio && <span className="person-bio">{me.bio}</span>}
        </span>
      </Link>
      {!me.me && <FollowButton p={me} onChange={setMe} small />}
    </div>
  );
}

export function FollowButton({ p, onChange, small }: { p: Profile; onChange: (p: Profile) => void; small?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={`btn ${p.followedByMe ? "btn-line" : "btn-primary"}${small ? " btn-sm" : ""}`}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const r = await api<{ profile: Profile }>(`/api/social/profiles/${p.handle}/follow`, { method: p.followedByMe ? "DELETE" : "POST" });
          onChange(r.profile);
        } finally {
          setBusy(false);
        }
      }}
    >
      {p.followedByMe ? "Following" : "Follow"}
    </button>
  );
}

