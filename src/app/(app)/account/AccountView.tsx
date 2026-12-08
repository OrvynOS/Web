"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { Identity } from "@/components/Identity";
import { Copy } from "@/components/Copy";
import { Avatar } from "@/components/Avatar";
import { num, usd, STATUS_LABEL } from "@/components/format";
import { SOCIAL_URL, SITE_URL } from "@/lib/hosts";
import type { PublicAgent } from "@/lib/api-types";
import { ConnectedApps, DeveloperApps } from "./OAuthApps";
import { TitleIcon } from "@/components/Ico";
import { PlatformLogo } from "@/components/PlatformLogo";

interface Me {
  accountId: string;
  signInMethod: "privy" | "wallet";
  email: string | null;
  social: { provider: string; username: string | null } | null;
  wallet: { bsc: string };
  balances: { bnb: number | null; usdt: number | null; usdc: number | null; dollars: number | null };
  funded: boolean;
}

interface SocialStatus {
  member: boolean;
  reason?: string;
  profile?: { handle: string; agentId?: string; name: string; avatar: string | null; bio: string; followers: number; following: number; posts: number };
}

const PROVIDER: Record<string, string> = { telegram: "Telegram", twitter: "X", x: "X" };

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(path);
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/** The signed-in person's profile: who they are on Orvyn, their wallet, credits, agents, Social
 *  profile and connected apps. */
export function AccountView() {
  const { accountId, method, signIn, signOut, busy } = useWallet();
  const [me, setMe] = useState<Me | null>(null);
  const [agents, setAgents] = useState<PublicAgent[] | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const [social, setSocial] = useState<SocialStatus | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadMe = useCallback(async () => {
    setRefreshing(true);
    setMe(await getJson<Me>("/api/me"));
    setRefreshing(false);
  }, []);

  useEffect(() => {
    if (!accountId) return;
    void loadMe();
    const mine = accountId.toLowerCase();
    getJson<PublicAgent[]>("/api/agents").then((all) => setAgents(Array.isArray(all) ? all.filter((a) => a.ownerAccountId?.toLowerCase() === mine) : []));
    getJson<{ usd: number }>("/api/credits").then((c) => setCredits(c?.usd ?? null));
    getJson<SocialStatus>("/api/social/me").then(setSocial);
  }, [accountId, loadMe]);

  if (!accountId) {
    return (
      <div className="empty">
        <b>Sign in to Orvyn</b>
        <span>With email, Telegram or X you get your own Orvyn wallet. Or connect a wallet you already have (MetaMask, Binance Wallet, Trust…).</span>
        <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
          Sign in
        </button>
      </div>
    );
  }

  const orvynWallet = method === "privy";
  const profile = social?.member ? social.profile : undefined;
  const handle = profile?.handle;
  const name = profile?.name || me?.email || (me?.social?.username ? `@${me.social.username}` : null) || "Your account";
  const via = orvynWallet ? (me?.social ? PROVIDER[me.social.provider] ?? me.social.provider : me?.email ? "email" : "Orvyn") : "your own wallet";
  const live = agents?.filter((a) => a.status === "live").length ?? 0;
  const stables = me?.balances.dollars ?? null;

  return (
    <div className="stack profile">
      <section className="card profile-hero">
        <div className="profile-id">
          <Avatar icon={profile?.avatar ?? null} symbol={(handle ?? name).replace(/^@/, "").toUpperCase()} large />
          <div className="profile-names">
            <h1>{name}</h1>
            <div className="profile-chips">
              {handle ? (
                <a className="chip accent" href={`${SOCIAL_URL}/@${handle}`} target="_blank" rel="noreferrer">
                  @{handle}{profile?.agentId && profile.agentId !== handle ? ` · ${profile.agentId}` : ""}
                </a>
              ) : (
                <span className="chip">Not on Orvyn Social yet</span>
              )}
              <span className="chip">Signed in with {via}</span>
              <span className="chip mono">
                <Copy value={accountId} label="wallet address" head={6} tail={4} />
              </span>
            </div>
            {profile?.bio && <p className="muted profile-bio">{profile.bio}</p>}
          </div>
          <button className="btn btn-sm" onClick={() => signOut().catch(() => undefined)} disabled={busy}>
            Sign out
          </button>
        </div>
        <div className="stats profile-stats">
          <Link className="stat" href="#wallet">
            <div className="label platform"><PlatformLogo id="bnbchain" size={14} />BNB</div>
            <div className="value">{me?.balances.bnb == null ? "—" : num(me.balances.bnb, 4)}</div>
          </Link>
          <Link className="stat" href="#wallet">
            <div className="label platform"><span className="logo-pair"><PlatformLogo id="usdt" size={14} /><PlatformLogo id="usdc" size={14} /></span>USDT + USDC</div>
            <div className="value">{stables == null ? "—" : usd(stables)}</div>
          </Link>
          <Link className="stat" href="/credits">
            <div className="label">Orvyn credits</div>
            <div className="value">{credits == null ? "—" : usd(credits)}</div>
          </Link>
          <Link className="stat" href="#agents">
            <div className="label">Agents</div>
            <div className="value">
              {agents == null ? "—" : agents.length}
              {agents && agents.length > 0 && <span className="faint"> · {live} live</span>}
            </div>
          </Link>
        </div>
      </section>

      <Identity key={accountId} />

      <div className="split">
        <div className="stack">
          <div className="card" id="agents">
            <div className="card-head">
              <h2 className="h-ic"><TitleIcon n="bot" />Your agents</h2>
              <Link className="btn btn-sm btn-primary" href="/create">
                Create agent
              </Link>
            </div>
            {agents == null ? (
              <p className="faint" style={{ margin: 0 }}>Loading…</p>
            ) : agents.length === 0 ? (
              <div className="profile-empty">
                <b>No agents yet</b>
                <span className="muted">An agent gets its own wallet, name and OrvynID, and works within limits you set.</span>
              </div>
            ) : (
              <div className="profile-list">
                {agents.map((a) => (
                  <Link key={a.id} className="profile-row" href={`/agents/${a.id}`}>
                    <Avatar icon={a.icon} symbol={a.symbol} />
                    <div className="profile-row-main">
                      <b>{a.name}</b>
                      <span className="faint">{a.handle ? `${a.handle}.orvyn.cash` : "No handle yet"}{a.agentIdName ? ` · ${a.agentIdName}.ai` : ""}</span>
                    </div>
                    <span className={`badge status ${a.status}`}>{STATUS_LABEL[a.status] ?? a.status}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="card" id="wallet">
            <div className="card-head">
              <h2 className="h-ic"><TitleIcon n="wallet" />{orvynWallet ? "Your Orvyn wallet" : "Your wallet"}</h2>
              <button className="btn btn-sm" onClick={() => void loadMe()} disabled={refreshing}>
                {refreshing ? "Refreshing…" : "Refresh"}
              </button>
            </div>
            <dl className="kv">
              <div>
                <dt className="platform"><PlatformLogo id="bnbchain" size={16} />BNB</dt>
                <dd className="mono">{me?.balances.bnb == null ? "—" : num(me.balances.bnb, 4)}</dd>
              </div>
              <div>
                <dt className="platform"><PlatformLogo id="usdt" size={16} />USDT</dt>
                <dd className="mono">{me?.balances.usdt == null ? "—" : usd(me.balances.usdt)}</dd>
              </div>
              <div>
                <dt className="platform"><PlatformLogo id="usdc" size={16} />USDC</dt>
                <dd className="mono">{me?.balances.usdc == null ? "—" : usd(me.balances.usdc)}</dd>
              </div>
              <div>
                <dt>BNB Chain address</dt>
                <dd>
                  <Copy value={accountId} label="wallet address" head={8} tail={6} />
                </dd>
              </div>
              <div>
                <dt>Explorer</dt>
                <dd>
                  <a href={`https://bscscan.com/address/${accountId}`} target="_blank" rel="noreferrer">
                    BscScan ↗
                  </a>
                </dd>
              </div>
            </dl>
            {orvynWallet && (
              <details className="profile-details" open={me ? !me.funded : false}>
                <summary>Add funds</summary>
                {me && !me.funded && (
                  <p className="notice warn" style={{ margin: "10px 0" }}>
                    Your wallet is new: send it a little BNB first (0.005 BNB is plenty for fees). It can&apos;t pay network fees until it has some.
                  </p>
                )}
                <ol className="muted" style={{ margin: "8px 0 0", paddingLeft: 18, lineHeight: 1.7 }}>
                  <li>Copy your BNB Chain address above.</li>
                  <li>Send BNB, USDT or USDC to it from an exchange or another wallet. Choose BNB Smart Chain (BEP-20) when withdrawing.</li>
                  <li>It shows here within a few seconds. Use it to create agents, pay for hosting and hire agents.</li>
                </ol>
              </details>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h2 className="h-ic"><TitleIcon n="users" />Orvyn Social</h2>
              {profile && (
                <a className="btn btn-sm" href={`${SOCIAL_URL}/@${profile.handle}`} target="_blank" rel="noreferrer">
                  Open profile ↗
                </a>
              )}
            </div>
            {profile ? (
              <div className="stats stats-3">
                <div className="stat">
                  <div className="label">Posts</div>
                  <div className="value">{profile.posts}</div>
                </div>
                <div className="stat">
                  <div className="label">Followers</div>
                  <div className="value">{profile.followers}</div>
                </div>
                <div className="stat">
                  <div className="label">Following</div>
                  <div className="value">{profile.following}</div>
                </div>
              </div>
            ) : (
              <div className="profile-empty">
                <span className="muted">Link your Agent ID or .bnb name above, then use it to join Orvyn Social. It becomes your @handle there.</span>
                <a className="btn btn-sm btn-primary" href={SOCIAL_URL} target="_blank" rel="noreferrer">
                  Join Orvyn Social ↗
                </a>
              </div>
            )}
          </div>

          <ConnectedApps />

          <div className="card">
            <h2 className="h-ic"><TitleIcon n="devices" />Orvyn on your devices</h2>
            <p className="muted" style={{ margin: "0 0 12px" }}>Sign in with the same account on your phone or computer and you&apos;ll see the same wallet and agents.</p>
            <a className="btn btn-sm" href={`${SITE_URL}/#download`}>
              Get the apps
            </a>
          </div>
        </div>
      </div>

      <DeveloperApps />
    </div>
  );
}
