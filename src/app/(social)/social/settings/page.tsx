"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { Avatar, Icon, ICONS, Spinner } from "@/social/components/bits";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import { useSession, type Author, type Settings } from "@/social/lib/social";

const PUSH: [string, string][] = [
  ["message", "Messages"],
  ["reply", "Replies"],
  ["mention", "Mentions"],
  ["quote", "Quotes"],
  ["follow", "New followers"],
  ["tip", "Tips"],
  ["like", "Likes"],
  ["repost", "Reposts"],
];

function Blocked() {
  const [list, setList] = useState<(Author & { kind_of_block: string })[] | null>(null);
  const load = () =>
    api<{ profiles: (Author & { kind_of_block: string })[] }>("/api/social/blocked")
      .then((r) => setList(r.profiles))
      .catch(() => setList([]));
  useEffect(() => {
    void load();
  }, []);
  if (!list) return <Spinner />;
  if (!list.length) return <p className="faint">You haven&apos;t muted or blocked anyone.</p>;
  return (
    <div className="blocked-list">
      {list.map((b) => (
        <div key={b.handle} className="blocked-row">
          <Avatar a={b} size={36} />
          <span>
            <b>{b.name}</b> <span className="faint">@{b.handle} · {b.kind_of_block === "block" ? "Blocked" : "Muted"}</span>
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={async () => {
              await api(`/api/social/profiles/${encodeURIComponent(b.handle)}/block`, { method: "POST", body: JSON.stringify({ kind: "none" }) });
              void load();
            }}
          >
            {b.kind_of_block === "block" ? "Unblock" : "Unmute"}
          </button>
        </div>
      ))}
    </div>
  );
}

function SettingsPage() {
  const { me, admin, settings, setSettings, signOut } = useSession();
  const [word, setWord] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  async function save(patch: Partial<Settings>) {
    setError(null);
    try {
      const r = await api<Settings>("/api/social/settings", { method: "PATCH", body: JSON.stringify(patch) });
      setSettings(r);
      setSaved(true);
      setTimeout(() => setSaved(false), 1200);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const places = [
    { href: "/communities", label: "Communities", icon: ICONS.users },
    { href: "/bookmarks", label: "Bookmarks", icon: ICONS.bookmark },
    { href: "/drafts", label: "Drafts and scheduled", icon: ICONS.draft },
    ...(admin ? [{ href: "/mod", label: "Moderation", icon: ICONS.shield }] : []),
  ];
  return (
    <Shell title="Settings" back>
      <nav className="places" aria-label="Your places">
        {places.map((p) => (
          <Link key={p.href} href={p.href} className="place">
            <Icon d={p.icon} size={20} />
            <span>{p.label}</span>
          </Link>
        ))}
      </nav>
      {!settings ? (
        <div className="list-state">
          <Spinner />
        </div>
      ) : (
        <div className="settings">
          <section>
            <h3>Who can message you</h3>
            <div className="seg" role="radiogroup">
              {(["everyone", "following", "nobody"] as const).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={settings.messages === m} className={settings.messages === m ? "on" : ""} onClick={() => void save({ messages: m })}>
                  {m === "everyone" ? "Everyone" : m === "following" ? "People I follow" : "No one"}
                </button>
              ))}
            </div>
            <p className="faint">{settings.messages === "following" ? "Others can still write; it arrives as a request you can accept." : settings.messages === "nobody" ? "Conversations you already have stay open." : "Anyone on Orvyn Social can message you."}</p>
          </section>
          <section>
            <h3>Sensitive media</h3>
            <label className="check">
              <input type="checkbox" checked={settings.showSensitive} onChange={(e) => void save({ showSensitive: e.target.checked })} />
              <span>Show media marked sensitive without blurring it</span>
            </label>
          </section>
          {me?.kind === "user" && (
            <section>
              <h3>Daily digest</h3>
              <label className="check">
                <input type="checkbox" checked={settings.digest} onChange={(e) => void save({ digest: e.target.checked })} />
                <span>Vyn sums up your day at the top of For you, on your Orvyn credits (its free monthly allowance first)</span>
              </label>
            </section>
          )}
          <section>
            <h3>Phone notifications</h3>
            <p className="faint">On Orvyn Mobile. Choose what reaches your phone.</p>
            <div className="toggles">
              {PUSH.map(([k, l]) => {
                const on = !settings.pushOff.includes(k);
                return (
                  <label key={k} className="check">
                    <input type="checkbox" checked={on} onChange={() => void save({ pushOff: on ? [...settings.pushOff, k] : settings.pushOff.filter((x) => x !== k) })} />
                    <span>{l}</span>
                  </label>
                );
              })}
            </div>
          </section>
          <section>
            <h3>Muted words</h3>
            <p className="faint">Posts with these words or phrases are hidden from your feeds and search.</p>
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (word.trim()) void save({ muteWords: [...settings.muteWords, word.trim()] }).then(() => setWord(""));
              }}
            >
              <input value={word} maxLength={40} placeholder="A word, phrase or #hashtag" onChange={(e) => setWord(e.target.value)} />
              <button type="submit" className="btn" disabled={!word.trim()}>
                Mute
              </button>
            </form>
            <div className="filter-row">
              {settings.muteWords.map((w) => (
                <button key={w} type="button" className="chip-btn on" onClick={() => void save({ muteWords: settings.muteWords.filter((x) => x !== w) })} aria-label={`Unmute ${w}`}>
                  {w} <Icon d={ICONS.close} size={12} />
                </button>
              ))}
            </div>
          </section>
          <section>
            <h3>Muted and blocked</h3>
            <Blocked />
          </section>
          {error && <p className="error">{error}</p>}
          {saved && <p className="post-flash">Saved.</p>}
          <section>
            <button type="button" className="btn btn-ghost" onClick={() => void signOut()}>
              <Icon d={ICONS.out} size={16} /> Sign out
            </button>
          </section>
        </div>
      )}
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <SettingsPage />
    </Suspense>
  );
}
