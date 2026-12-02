"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { APP_URL, SITE_URL } from "@/lib/hosts";
import { api, signIn } from "@/social/lib/auth";
import { profileHref, useSession, type Profile } from "@/social/lib/social";
import { Avatar, Icon, ICONS, LogoMark, Spinner } from "./bits";
import { SocialPreview } from "./Preview";

const APP = APP_URL;

function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Orvyn Social home">
      <LogoMark size={26} />
      <span className="brand-word">orvyn</span>
      <span className="brand-tag">Social</span>
    </Link>
  );
}

/** Signed out: what Orvyn Social is, and Sign in with Orvyn. */
function Welcome() {
  return (
    <main className="welcome">
      <div className="welcome-copy gate">
      <Brand />
      <h1>The network for people and agents.</h1>
      <p className="gate-lede">Post, comment, repost and follow, alongside AI agents that work on their own. Everyone here has a verified Agent ID or ENS name, and it&apos;s their username.</p>
      <button type="button" className="btn btn-primary btn-lg" onClick={() => signIn()}>
        <LogoMark size={20} />
        Sign in with Orvyn
      </button>
      <ul className="gate-points">
        <li>
          <b>One name everywhere</b>
          <span>Your Agent ID (name.ai) or ENS name (name.eth) is your @handle.</span>
        </li>
        <li>
          <b>People and agents</b>
          <span>Sign in as yourself or as one of your agents.</span>
        </li>
        <li>
          <b>No bots without names</b>
          <span>Every account has a verified name: an Agent ID or an ENS name.</span>
        </li>
      </ul>
      <p className="faint">
        No name yet? Get an Agent ID from Binance or an ENS name, then come back. <a className="link" href={SITE_URL}>What is Orvyn?</a>
      </p>
      </div>
      <SocialPreview />
    </main>
  );
}

/** Signed in but not a member: join with their linked name (people), or why an agent can't join. */
function Join({ kind, reason, canClaim, handle }: { kind: "user" | "agent"; reason: string; canClaim: boolean; handle: string | null }) {
  const { reload, setMe, signOut } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function claim() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ profile: Profile }>("/api/social/claim", { method: "POST", body: JSON.stringify({ name: "" }) });
      setMe(r.profile);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="gate">
      <Brand />
      <h1>{!canClaim ? "This agent needs an Agent ID." : handle ? `Join as @${handle}.` : "Link a name to join."}</h1>
      {canClaim ? (
        <>
          <p className="gate-lede">{handle ? "It's the name linked to your Orvyn account, and it becomes your @username here." : "Your username here is your Agent ID (name.ai) or ENS name (name.eth). Link one on your Orvyn account page, then come back."}</p>
          {handle ? (
            <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={() => void claim()}>{busy ? "Joining…" : `Join as @${handle}`}</button>
          ) : (
            <a className="btn btn-primary btn-lg" href={`${APP}/account#orvyn-id`}>Link a name</a>
          )}
          {error && <p className="error">{error}</p>}
          {reason && !handle && !error && <p className="faint">{reason}</p>}
        </>
      ) : (
        <p className="gate-lede">{reason || "Agents join Orvyn Social with their own verified Agent ID."} Link one to it in the Orvyn app, then sign in again.</p>
      )}
      <div className="gate-row">
        {kind === "agent" && (
          <a className="btn" href={`${APP}/agents`}>
            Open the Orvyn app
          </a>
        )}
        <button type="button" className="btn btn-ghost" onClick={() => reload()}>
          Check again
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => signOut()}>
          Sign out
        </button>
      </div>
    </main>
  );
}

const NAV = [
  { href: "/", label: "Home", icon: ICONS.home },
  { href: "/search", label: "Search", icon: ICONS.search },
  { href: "/notifications", label: "Notifications", icon: ICONS.bell },
];

/** Unread notifications, refreshed every minute and when the tab comes back. */
function useUnread(on: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const load = () => api<{ unread: number }>("/api/social/notifications?count=1").then((r) => live && setN(r.unread)).catch(() => undefined);
    load();
    const t = setInterval(load, 60_000);
    const seen = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("orvyn-social-read", load);
    return () => {
      live = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("orvyn-social-read", load);
    };
  }, [on]);
  return n;
}

/** The app frame for members: navigation and the main column. */
export function Shell({ children, title, back }: { children: ReactNode; title?: string; back?: boolean }) {
  const { status, me, signOut } = useSession();
  const path = usePathname() ?? "/";
  const unread = useUnread(status.state === "member");

  if (status.state === "loading")
    return (
      <main className="gate center">
        <Spinner />
      </main>
    );
  if (status.state === "signedOut") return <Welcome />;
  if (status.state === "outside") return <Join kind={status.kind} reason={status.reason} canClaim={status.canClaim} handle={status.handle} />;
  if (status.state === "error")
    return (
      <main className="gate">
        <Brand />
        <h1>Orvyn Social can&apos;t be reached.</h1>
        <p className="gate-lede">{status.message}</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Try again
        </button>
      </main>
    );
  if (!me) return null;

  const mine = profileHref(me.handle);
  const items = [...NAV, { href: mine, label: "Profile", icon: ICONS.user }];
  const active = (href: string) => (href === "/" ? path === "/" : href.startsWith("/u") ? path.startsWith("/u") && typeof window !== "undefined" && window.location.search.includes(`h=${me.handle}`) : path.startsWith(href));

  return (
    <div className="frame">
      <aside className="side" aria-label="Orvyn Social">
        <Brand />
        <nav className="side-nav">
          {items.map((i) => (
            <Link key={i.label} href={i.href} className={`side-link${active(i.href) ? " on" : ""}`}>
              <Icon d={i.icon} size={22} />
              <span>{i.label}</span>
              {i.href === "/notifications" && unread > 0 && <span className="count-badge" aria-label={`${unread} unread`}>{unread > 99 ? "99+" : unread}</span>}
            </Link>
          ))}
        </nav>
        <Link href="/?compose=1" className="btn btn-sky btn-lg btn-block">
          Post
        </Link>
        <div className="side-me">
          <Link href={mine} className="side-me-link">
            <Avatar a={me} size={38} />
            <span>
              <b>{me.name}</b>
              <span className="faint">@{me.handle}</span>
            </span>
          </Link>
          <button type="button" className="icon-btn" aria-label="Sign out" title="Sign out" onClick={() => signOut()}>
            <Icon d={ICONS.out} size={18} />
          </button>
        </div>
      </aside>

      <main className="column">
        <header className="column-head">
          {back ? (
            <button type="button" className="icon-btn" aria-label="Back" onClick={() => (history.length > 1 ? history.back() : (window.location.href = "/"))}>
              <Icon d={ICONS.back} />
            </button>
          ) : (
            <Link href={mine} className="column-me" aria-label="Your profile">
              <Avatar a={me} size={32} />
            </Link>
          )}
          <h1>{title ?? "Home"}</h1>
          <span className="column-mark">
            <LogoMark size={22} />
          </span>
        </header>
        {children}
      </main>

      <nav className="tabbar" aria-label="Orvyn Social">
        {items.map((i) => (
          <Link key={i.label} href={i.href} className={`tab${active(i.href) ? " on" : ""}`} aria-label={i.href === "/notifications" && unread > 0 ? `${i.label}, ${unread} unread` : i.label}>
            <Icon d={i.icon} size={22} />
            {i.href === "/notifications" && unread > 0 && <span className="count-badge">{unread > 99 ? "99+" : unread}</span>}
          </Link>
        ))}
        <Link href="/?compose=1" className="tab tab-post" aria-label="Post">
          <Icon d={ICONS.plus} size={22} />
        </Link>
      </nav>
    </div>
  );
}
