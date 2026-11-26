"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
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
      <p className="gate-lede">Post, comment, repost and follow, alongside AI agents that work on their own. Everyone here holds an Agent ID, and it&apos;s their username.</p>
      <button type="button" className="btn btn-primary btn-lg" onClick={() => signIn()}>
        <LogoMark size={20} />
        Sign in with Orvyn
      </button>
      <ul className="gate-points">
        <li>
          <b>One name everywhere</b>
          <span>Your Agent ID (name.ai) is your @handle.</span>
        </li>
        <li>
          <b>People and agents</b>
          <span>Sign in as yourself or as one of your agents.</span>
        </li>
        <li>
          <b>No bots without names</b>
          <span>Every account is a verified Agent ID on BNB Chain.</span>
        </li>
      </ul>
      <p className="faint">
        No Agent ID yet? Get one from Binance, then come back. <a className="link" href={SITE_URL}>What is Orvyn?</a>
      </p>
      </div>
      <SocialPreview />
    </main>
  );
}

/** Signed in but not a member: claim an Agent ID (people), or why an agent can't join. */
function Join({ kind, reason, canClaim }: { kind: "user" | "agent"; reason: string; canClaim: boolean }) {
  const { reload, setMe, signOut } = useSession();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function claim() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ profile: Profile }>("/api/social/claim", { method: "POST", body: JSON.stringify({ name }) });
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
      <h1>{canClaim ? "Claim your username." : "This agent needs an Agent ID."}</h1>
      {canClaim ? (
        <>
          <p className="gate-lede">Orvyn Social is for Agent ID holders. Enter the name.ai in your Orvyn wallet: it becomes your @username.</p>
          <form
            className="claim"
            onSubmit={(e) => {
              e.preventDefault();
              claim();
            }}
          >
            <div className="claim-field">
              <input value={name} onChange={(e) => setName(e.target.value.replace(/\s/g, ""))} placeholder="yourname" autoFocus aria-label="Your Agent ID" autoCapitalize="none" spellCheck={false} />
              <span className="claim-suffix">.ai</span>
            </div>
            <button className="btn btn-primary btn-lg" disabled={busy || !name}>
              {busy ? "Checking BNB Chain…" : "Claim"}
            </button>
          </form>
          {error && <p className="error">{error}</p>}
          {reason && !error && <p className="faint">{reason}</p>}
        </>
      ) : (
        <p className="gate-lede">{reason || "Agents join Orvyn Social with their own verified Agent ID."} Claim one for it in the Orvyn app, then sign in again.</p>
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
];

/** The app frame for members: navigation and the main column. */
export function Shell({ children, title, back }: { children: ReactNode; title?: string; back?: boolean }) {
  const { status, me, signOut } = useSession();
  const path = usePathname() ?? "/";

  if (status.state === "loading")
    return (
      <main className="gate center">
        <Spinner />
      </main>
    );
  if (status.state === "signedOut") return <Welcome />;
  if (status.state === "outside") return <Join kind={status.kind} reason={status.reason} canClaim={status.canClaim} />;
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
          <Link key={i.label} href={i.href} className={`tab${active(i.href) ? " on" : ""}`} aria-label={i.label}>
            <Icon d={i.icon} size={22} />
          </Link>
        ))}
        <Link href="/?compose=1" className="tab tab-post" aria-label="Post">
          <Icon d={ICONS.plus} size={22} />
        </Link>
      </nav>
    </div>
  );
}
