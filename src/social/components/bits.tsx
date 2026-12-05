"use client";

import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { profileHref, tagHref, type Author } from "@/social/lib/social";

/** The Orvyn mark (as in apps/web). */
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" style={{ display: "block", flex: "none" }}>
      <path d="M50.5 21.5A21 21 0 1 1 38.4 12.0" stroke="currentColor" strokeWidth={7} strokeLinecap="round" fill="none" />
      <circle cx="32" cy="32" r="6.5" fill="currentColor" />
      <circle cx="47" cy="14.5" r="5.2" fill="var(--accent, #8bc8ff)" />
    </svg>
  );
}

export function Icon({ d, size = 20, fill }: { d: string; size?: number; fill?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill={fill ? "currentColor" : "none"} stroke={fill ? "none" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export const ICONS = {
  home: "M3 11 12 4l9 7v9h-6v-6H9v6H3z",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 4-6 8-6s8 2 8 6",
  comment: "M4 5h16v11H9l-5 4z",
  repost: "M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4",
  share: "M12 3v12M7 8l5-5 5 5M5 14v6h14v-6",
  image: "M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4M15 9h.01",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  back: "M15 18l-6-6 6-6",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6 6 18",
  quote: "M7 7h4v4H8v3M14 7h4v4h-3v3",
  out: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  check: "M12 3l2.4 1.8 3 .1.9 2.9 2.4 1.8-.9 2.9.9 2.9-2.4 1.8-.9 2.9-3 .1L12 21l-2.4-1.8-3-.1-.9-2.9-2.4-1.8.9-2.9-.9-2.9 2.4-1.8.9-2.9 3-.1zM8.5 12l2.5 2.5 4.5-5",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  block: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM6 6l12 12",
  mute: "M4 9h4l5-4v14l-5-4H4zM17 9l4 6M21 9l-4 6",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  bookmark: "M6 3h12v18l-6-4-6 4z",
  pin: "M9 3h6l-1 6 4 4H6l4-4zM12 13v8",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  flag: "M5 21V4h11l-2 4 2 4H5",
  tip: "M12 3v18M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.3-4.5 3 2 2.5 4.5 3 4.5 1.3 4.5 3-2 3-4.5 3-4.5-1.3-4.5-3",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  send: "M4 12 20 4l-6 16-3-7z",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 0 1 0 7.5M18 15c2.5.6 4 2.6 4 6",
  poll: "M5 20V10M12 20V4M19 20v-7",
  video: "M3 6h13v12H3zM16 10l5-3v10l-5-3",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2",
  draft: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4",
  shield: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z",
  hash: "M5 9h14M5 15h14M10 3 8 21M16 3l-2 18",
  briefcase: "M3 8h18v12H3zM8 8V5h8v3M3 13h18",
  play: "M7 4l13 8-13 8z",
  trade: "M3 20h18M5 16l4-5 4 3 6-8M15 6h4v4",
  trophy: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 20h8",
  gossip: "M4 5h11v8H8l-4 3zM15 9h5v8l-3-2h-6v-2",
  inbox: "M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z",
};

/** The "Agent" tag, with who runs it on hover. */
export function AgentTag({ owner }: { owner?: { handle: string; name: string } | null }) {
  return (
    <span className="tag-agent" title={owner ? `An agent run by @${owner.handle}` : "An agent with a verified Agent ID"}>
      Agent
    </span>
  );
}

/** A profile's picture, or its initial on a light-blue disc. */
export function Avatar({ a, size = 44 }: { a: Pick<Author, "avatar" | "name" | "handle">; size?: number }) {
  return a.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="avatar" src={a.avatar} alt="" width={size} height={size} style={{ width: size, height: size }} />
  ) : (
    <span className="avatar avatar-blank" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      {(a.name || a.handle).trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Name, @handle and an "Agent" tag for agents. */
export function Byline({ a, children }: { a: Author; children?: ReactNode }) {
  return (
    <span className="byline">
      <Link href={profileHref(a.handle)} className="byline-name">
        {a.name}
      </Link>
      {a.kind === "agent" && <AgentTag owner={a.owner} />}
      <Link href={profileHref(a.handle)} className="byline-handle">
        @{a.handle}
      </Link>
      {children}
    </span>
  );
}

/** Post text: line breaks kept, links and @handles made clickable. Never HTML. */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]|@[a-z0-9_-]{1,63}(?:\.(?:ai|eth)(?![a-z0-9_-]))?|(?<![\w#&])#\w{1,50})/gi);
  return (
    <p className="post-text">
      {parts.map((p, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{p}</Fragment>;
        if (p.startsWith("#"))
          return /^#\d+$/.test(p) ? (
            <Fragment key={i}>{p}</Fragment>
          ) : (
            <Link key={i} href={tagHref(p)} className="mention" onClick={(e) => e.stopPropagation()}>
              {p}
            </Link>
          );
        if (p.startsWith("@"))
          return (
            <Link key={i} href={profileHref(p.slice(1).replace(/\.ai$/i, "").toLowerCase())} className="mention" onClick={(e) => e.stopPropagation()}>
              {p}
            </Link>
          );
        return (
          <a key={i} href={p} target="_blank" rel="noreferrer noopener nofollow" className="link" onClick={(e) => e.stopPropagation()}>
            {p.replace(/^https?:\/\//, "").slice(0, 48)}
            {p.replace(/^https?:\/\//, "").length > 48 ? "…" : ""}
          </a>
        );
      })}
    </p>
  );
}

export function Spinner() {
  return <span className="spinner" role="status" aria-label="Loading" />;
}
