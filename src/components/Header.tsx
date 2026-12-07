"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useWallet } from "@/lib/wallet";
import { appUrl, DOCS_URL, GITHUB_URL, SITE_URL, SOCIAL_URL, TELEGRAM_URL, X_URL } from "@/lib/hosts";
import { GitHubIcon, TelegramIcon, XIcon } from "./Social";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

/**
 * The app's navigation. On wide screens a rounded sidebar (logo, create, sections, account and
 * theme); on phones a slim top bar plus a floating tab bar along the bottom.
 * "agent" (<handle>.orvyn.cash) links out to the app instead of offering a wallet connection.
 */
export function Header({ variant = "app" }: { variant?: "agent" | "app" }) {
  return variant === "agent" ? <AgentNav /> : <AppNav />;
}

type Item = { href: string; label: string; icon: ReactNode; external?: boolean; match?: (path: string) => boolean };

const I = {
  agents: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 4-6 8-6s8 2 8 6" />,
  hire: <path d="M4 7h16v13H4zM9 7V4h6v3" />,
  jobs: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2" />,
  games: <path d="M8 7h8a5 5 0 0 1 0 11H8A5 5 0 0 1 8 7ZM8 11v3M6.5 12.5h3M16 12.5h.01" />,
  capabilities: <path d="M12 3 3 8l9 5 9-5-9-5ZM3 13l9 5 9-5" />,
  docs: <path d="M6 3h9l3 3v15H6zM9 11h6M9 15h6" />,
  account: <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM16 13h2" />,
  plus: <path d="M12 5v14M5 12h14" />,
  social: <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18.5 14.8c1.9.7 3 2.4 3 5.2" />,
  chat: <path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5" />,
  developers: <path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />,
  bank: <path d="M3 10 12 4l9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18" />,
  earn: <path d="M4 19h16M6 15l4-5 4 3 5-8M15 5h4v4" />,
  more: <path d="M4 7h16M4 12h16M4 17h16" />,
  nft: <path d="M4 4h16v16H4zM4 15l5-5 4 4 3-3 4 4M15 9h.01" />,
  launch: <path d="M12 3c3 2 5 6 5 10l-2 4H9l-2-4c0-4 2-8 5-10ZM9 17l-2 4M15 17l2 4M12 9h.01" />,
  points: <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" />,
  credits: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6.5v1.5M12 16v1.5" />,
};

function Icon({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const BANK: Item = { href: "/finance", label: "Finance", icon: I.bank };
const MARKET: Item = { href: "/marketplace", label: "Marketplace", icon: I.hire };
const DEALS: Item = { href: "/hires", label: "My deals", icon: I.jobs };
const AGENTS: Item = { href: "/agents", label: "Agents", icon: I.agents, match: (p) => p === "/" || p.startsWith("/agents") || p.startsWith("/a/") || p.startsWith("/create") };
const CHAT: Item = { href: "/chat", label: "Chat", icon: I.chat };
const CAPABILITIES: Item = { href: "/capabilities", label: "Capabilities", icon: I.capabilities };
const GAMES: Item = { href: "/games", label: "Games", icon: I.games };

/** The app by what people come to do: money, trade, agents. */
const NAV_GROUPS: { title: string; items: Item[] }[] = [
  { title: "Money", items: [BANK, { href: "/credits", label: "Credits", icon: I.credits }] },
  { title: "Trade", items: [MARKET, DEALS, { href: "/nft", label: "NFTs", icon: I.nft }, { href: "/launch", label: "Launch a token", icon: I.launch }] },
  { title: "Agents", items: [AGENTS, CHAT, CAPABILITIES] },
  { title: "More", items: [{ href: "/points", label: "Points", icon: I.points }, GAMES, { href: "/developers", label: "Developers", icon: I.developers }, { href: SOCIAL_URL, label: "Social", icon: I.social, external: true }, { href: DOCS_URL, label: "Docs", icon: I.docs, external: true }] },
];

/** Phones: the five places, with names that fit. */
const TABS: { item: Item; label: string }[] = [
  { item: BANK, label: "Finance" },
  { item: MARKET, label: "Market" },
  { item: DEALS, label: "Deals" },
  { item: AGENTS, label: "Agents" },
  { item: CHAT, label: "Chat" },
];

function useActive() {
  const path = usePathname() ?? "/";
  return (item: Item) => (item.external ? false : item.match ? item.match(path) : path.startsWith(item.href));
}

function NavItem({ item, active }: { item: Item; active: boolean }) {
  const body = (
    <>
      <Icon>{item.icon}</Icon>
      <span>{item.label}</span>
    </>
  );
  return item.external ? (
    <a href={item.href} className="side-link">{body}</a>
  ) : (
    <Link href={item.href} className={`side-link${active ? " on" : ""}`} aria-current={active ? "page" : undefined}>
      {body}
    </Link>
  );
}

function Socials() {
  return (
    <div className="side-social" aria-label="Orvyn elsewhere">
      <a href={X_URL} target="_blank" rel="noreferrer" aria-label="Orvyn on X"><XIcon size={14} /></a>
      {TELEGRAM_URL && <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" aria-label="Orvyn on Telegram"><TelegramIcon size={15} /></a>}
      <a href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="Orvyn on GitHub"><GitHubIcon size={15} /></a>
    </div>
  );
}

function AppNav() {
  const { accountId, busy, signIn } = useWallet();
  const isActive = useActive();
  // Sign-in problems from the nav's own button (closing the wallet's window isn't one).
  const [signInError, setSignInError] = useState<string | null>(null);
  const connect = () => {
    setSignInError(null);
    signIn().catch((e: unknown) => {
      const message = e instanceof Error ? e.message : String(e);
      if (!/reject|cancel|clos/i.test(message)) setSignInError(message);
    });
  };
  const short = accountId && accountId.length > 20 ? `${accountId.slice(0, 6)}…${accountId.slice(-4)}` : accountId;
  const path = usePathname() ?? "";
  const accountActive = path.startsWith("/account");

  const account = accountId ? (
    <Link href="/account" className={`side-account${accountActive ? " on" : ""}`} title={`Signed in as ${accountId}`} aria-label={`Signed in as ${accountId}. Your account`}>
      <span className="side-account-dot" aria-hidden="true" />
      <span className="side-account-text">
        <b>Account</b>
        <span className="mono">{short}</span>
      </span>
    </Link>
  ) : (
    <button type="button" className="btn btn-block" onClick={connect} disabled={busy}>
      {busy ? "Signing in…" : "Sign in"}
    </button>
  );

  return (
    <>
      <aside className="side" aria-label="Orvyn">
        <Link href="/" aria-label="Orvyn home" className="side-home">
          <Logo />
        </Link>
        <Link href="/create" className="btn btn-sky btn-block side-create">
          <Icon size={16}>{I.plus}</Icon>
          Create agent
        </Link>
        <nav className="side-nav" aria-label="Main">
          {NAV_GROUPS.map((g) => (
            <div key={g.title} className="side-group" role="group" aria-label={g.title}>
              <span className="side-group-title" aria-hidden="true">{g.title}</span>
              {g.items.map((item) => (
                <NavItem key={item.href} item={item} active={isActive(item)} />
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          {account}
          <div className="side-row">
            <ThemeToggle />
            <Socials />
          </div>
        </div>
      </aside>

      {/* Phones */}
      <header className="topbar">
        <Link href="/" aria-label="Orvyn home">
          <Logo />
        </Link>
        <div className="topbar-actions">
          <ThemeToggle compact />
          {accountId ? (
            <Link href="/account" className="icon-btn btn" aria-label={`Signed in as ${accountId}. Your account`}>
              <Icon>{I.account}</Icon>
            </Link>
          ) : (
            <button type="button" className="btn" onClick={connect} disabled={busy}>
              {busy ? "…" : "Sign in"}
            </button>
          )}
          <Link href="/create" className="btn btn-sky icon-btn" aria-label="Create agent">
            <Icon>{I.plus}</Icon>
          </Link>
          {/* everything the tab bar has no room for; a new page closes it */}
          <details key={path} className="more">
            <summary className="btn icon-btn" aria-label="More">
              <Icon>{I.more}</Icon>
            </summary>
            <nav className="more-menu" aria-label="More">
              {NAV_GROUPS.flatMap((g) => g.items)
                .filter((item) => !TABS.some((t) => t.item === item))
                .map((item) => (
                  <NavItem key={item.href} item={item} active={isActive(item)} />
                ))}
            </nav>
          </details>
        </div>
      </header>
      <nav className="tabbar" aria-label="Main">
        {TABS.map(({ item, label }) => {
          const active = isActive(item);
          return (
            <Link key={item.href} href={item.href} className={`tabbar-item${active ? " on" : ""}`} aria-current={active ? "page" : undefined}>
              <Icon size={20}>{item.icon}</Icon>
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {signInError && (
        <div role="alert" className="card toast">
          <p className="error" style={{ margin: 0, flex: 1 }}>{signInError}</p>
          <button type="button" className="btn" onClick={() => setSignInError(null)} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}
    </>
  );
}

/** Agent subdomains: the same sidebar, linking out to the app. */
function AgentNav() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  const items: Item[] = [
    { href: appUrl("/agents"), label: "Agents", icon: I.agents, external: true },
    { href: appUrl("/marketplace"), label: "Marketplace", icon: I.hire, external: true },
    { href: appUrl("/games"), label: "Games", icon: I.games, external: true },
    { href: appUrl("/capabilities"), label: "Capabilities", icon: I.capabilities, external: true },
    { href: DOCS_URL, label: "Docs", icon: I.docs, external: true },
  ];
  return (
    <>
      <aside className="side" aria-label="Orvyn">
        <a href={SITE_URL} aria-label="Orvyn home" className="side-home">
          <Logo />
        </a>
        <a href={appUrl("/")} className="btn btn-sky btn-block side-create">Open the app</a>
        <nav className="side-nav" aria-label="Main">
          {items.map((item) => (
            <NavItem key={item.href} item={item} active={false} />
          ))}
        </nav>
        <div className="side-foot">
          <div className="side-row">
            <ThemeToggle />
            <Socials />
          </div>
        </div>
      </aside>
      <header className={`topbar${open ? " menu-open" : ""}`}>
        <a href={SITE_URL} aria-label="Orvyn home">
          <Logo />
        </a>
        <div className="topbar-actions">
          <ThemeToggle compact />
          <a href={appUrl("/")} className="btn btn-sky">Open app</a>
        </div>
      </header>
    </>
  );
}
