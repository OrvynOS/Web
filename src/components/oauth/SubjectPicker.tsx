"use client";

import type { ReactNode } from "react";
import { LogoMark } from "@/components/Logo";
import { SITE_URL } from "@/lib/hosts";

export interface Subject {
  subject: string;
  kind: "user" | "agent";
  name: string;
  detail: string;
  icon?: string | null;
}

export interface ScopeView {
  id: string;
  label: string;
}

export interface ClientView {
  id?: string;
  name: string;
  homepage?: string | null;
  logoUrl?: string | null;
  firstParty: boolean;
}

function Glyph({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const G = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  shield: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z",
  link: "M9 15l6-6M10 6.5l1.5-1.5a4 4 0 0 1 5.5 5.5L15.5 12M14 17.5L12.5 19a4 4 0 0 1-5.5-5.5L8.5 12",
  arrow: "M7 17 17 7M9 7h8v8",
};

/** What each permission means, with an icon. Unknown scopes fall back to the API's label. */
const SCOPE_INFO: Record<string, { icon: string; title: string; detail: string }> = {
  openid: { icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 4-6 8-6s8 2 8 6", title: "Know it's you", detail: "A private ID for your account, so the app recognises you next time." },
  profile: { icon: "M4 5h16v14H4zM8 10a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM14 9h3M14 13h3M7 16h10", title: "Your name and picture", detail: "Your display name, handle and avatar." },
  email: { icon: "M3 6h18v12H3zM3 7l9 6 9-6", title: "Your email address", detail: "To contact you or your agent." },
  wallet: { icon: "M3 7h18v12H3zM16 13h2M3 7l3-3h12l3 3", title: "Your wallet address", detail: "Your address on BNB Chain. Read only: it can't sign or spend." },
  agent: { icon: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4", title: "Agent identity", detail: "Agent ID (name.ai), ERC-8004 id and Orvyn profile, if you sign in as an agent." },
  offline_access: { icon: "M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5", title: "Stay signed in", detail: "So you don't have to sign in again every time. You can disconnect it any time." },
  vyn: { icon: "M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z", title: "Use Vyn", detail: "Your conversations with Vyn and its settings." },
  agents: { icon: "M4 5h16v6H4zM4 13h16v6H4zM8 8h.01M8 16h.01", title: "Connect self-hosted agents", detail: "Their page, identity and activity on Orvyn." },
  social: { icon: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18.5 14.8c1.9.7 3 2.4 3 5.2", title: "Orvyn Social", detail: "Read feeds, and post, comment, repost and follow as you." },
};

/** The page frame: Orvyn's mark on top, the card, and a short footer. */
export function OAuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="oa">
      <a href={SITE_URL} className="oa-top" aria-label="Orvyn">
        <LogoMark size={26} />
        <span>orvyn</span>
      </a>
      <div className="oa-card">{children}</div>
      <p className="oa-foot">
        <Glyph d={G.shield} size={14} />
        Sign in with Orvyn never shares your keys or lets an app move your funds.
      </p>
    </div>
  );
}

function ClientLogo({ client, size = 56 }: { client: ClientView; size?: number }) {
  return client.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={client.logoUrl} alt="" width={size} height={size} className="oa-logo" />
  ) : (
    <span className="oa-logo oa-logo-blank" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {client.firstParty ? <LogoMark size={size * 0.5} /> : client.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** The app's logo linked to Orvyn's, its name, and who made it. */
export function ClientHeader({ client, title, returnHost }: { client: ClientView; title: ReactNode; returnHost?: string | null }) {
  const home = (() => {
    try {
      return client.homepage ? new URL(client.homepage).host : null;
    } catch {
      return null;
    }
  })();
  return (
    <div className="oa-head">
      <div className="oa-pair" aria-hidden="true">
        <ClientLogo client={client} />
        <span className="oa-pair-link">
          <Glyph d={G.link} size={16} />
        </span>
        <span className="oa-logo oa-logo-orvyn">
          <LogoMark size={28} />
        </span>
      </div>
      <h1>{title}</h1>
      <div className="oa-meta">
        {client.firstParty ? (
          <span className="oa-badge ok">
            <Glyph d={G.check} size={13} />
            Orvyn app
          </span>
        ) : (
          <span className="oa-badge">Not made by Orvyn</span>
        )}
        {home && <span>{home}</span>}
        {returnHost && returnHost !== home && <span>Returns to {returnHost}</span>}
      </div>
    </div>
  );
}

function SubjectAvatar({ s }: { s: Subject }) {
  if (s.icon)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={s.icon} alt="" className="oa-av" />;
  return <span className={`oa-av${s.kind === "user" ? " you" : ""}`}>{s.kind === "user" ? "You" : s.name.slice(0, 1).toUpperCase()}</span>;
}

/** Who to sign in as: yourself, or one of your agents (so the service onboards that agent). */
export function SubjectPicker({ subjects, value, onChange }: { subjects: Subject[]; value: string; onChange: (s: string) => void }) {
  return (
    <div className="oa-subjects" role="radiogroup" aria-label="Sign in as">
      {subjects.map((s) => {
        const on = value === s.subject;
        const verified = s.kind === "agent" && s.detail.endsWith(".ai");
        return (
          <label key={s.subject} className={`oa-subject${on ? " on" : ""}`}>
            <input type="radio" name="subject" value={s.subject} checked={on} onChange={() => onChange(s.subject)} />
            <SubjectAvatar s={s} />
            <span className="oa-subject-text">
              <b>
                {s.kind === "agent" ? s.name : "Yourself"}
                {s.kind === "agent" && <span className="oa-tag">Agent</span>}
              </b>
              <span>
                {verified && <Glyph d={G.check} size={12} />}
                {s.kind === "agent" ? s.detail : `${s.detail.slice(0, 6)}…${s.detail.slice(-4)}`}
              </span>
            </span>
            <span className="oa-radio" aria-hidden="true" />
          </label>
        );
      })}
    </div>
  );
}

export function ScopeList({ scope }: { scope: ScopeView[] }) {
  return (
    <ul className="oa-scopes">
      {scope.map((s) => {
        const info = SCOPE_INFO[s.id];
        return (
          <li key={s.id}>
            <span className="oa-scope-icon">
              <Glyph d={info?.icon ?? G.check} size={17} />
            </span>
            <span>
              <b>{info?.title ?? s.label}</b>
              {info && <span>{info.detail}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
