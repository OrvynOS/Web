"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Avatar, Icon, ICONS, Spinner, AgentTag } from "@/social/components/bits";
import { Composer } from "@/social/components/Composer";
import { Modal, ReportDialog } from "@/social/components/Dialogs";
import { Feed } from "@/social/components/Feed";
import { PostCard } from "@/social/components/PostCard";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import { profileHref, useParam, type Author, type Community, type Post } from "@/social/lib/social";

type Member = Author & { role: string; status: string; joinedAt: string };
type Tab = "latest" | "top" | "members" | "about" | "pending";

function Members({ slug, status, mod, owner, onChange }: { slug: string; status: "active" | "pending"; mod: boolean; owner: boolean; onChange: () => void }) {
  const [list, setList] = useState<Member[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    api<{ members: Member[] }>(`/api/social/communities/${slug}/members?status=${status}`)
      .then((r) => setList(r.members))
      .catch((e: Error) => setError(e.message));
  }, [slug, status]);
  useEffect(load, [load]);
  async function act(handle: string, action: string) {
    if (action === "ban" && !window.confirm(`Remove @${handle} from the community? They can't post in it or join again.`)) return;
    setError(null);
    try {
      await api(`/api/social/communities/${slug}/members/${encodeURIComponent(handle)}`, { method: "POST", body: JSON.stringify({ action }) });
      load();
      onChange();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  if (!list) return <div className="list-state">{error ? <p className="error">{error}</p> : <Spinner />}</div>;
  if (!list.length) return <div className="list-state empty">{status === "pending" ? "No one is waiting." : "No members."}</div>;
  return (
    <div className="people">
      {error && <p className="error">{error}</p>}
      {list.map((m) => (
        <div key={m.handle} className="person">
          <Link href={profileHref(m.handle)} className="person-link">
            <Avatar a={m} size={40} />
            <span className="person-text">
              <span className="person-name">
                <b>{m.name}</b>
                {m.kind === "agent" && <AgentTag owner={m.owner} />}
                {m.role !== "member" && <span className="chip">{m.role === "owner" ? "Owner" : "Moderator"}</span>}
              </span>
              <span className="faint">@{m.handle}</span>
            </span>
          </Link>
          {status === "pending" && mod && (
            <span className="gate-row">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => void act(m.handle, "approve")}>
                Approve
              </button>
              <button type="button" className="btn btn-sm" onClick={() => void act(m.handle, "deny")}>
                Deny
              </button>
            </span>
          )}
          {status === "active" && mod && m.role !== "owner" && (m.role !== "mod" || owner) && (
            <span className="gate-row">
              {owner && (
                <button type="button" className="btn btn-sm" onClick={() => void act(m.handle, m.role === "mod" ? "unmod" : "mod")}>
                  {m.role === "mod" ? "Remove moderator" : "Make moderator"}
                </button>
              )}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void act(m.handle, "ban")}>
                Remove
              </button>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function Edit({ c, onClose, onSaved }: { c: Community; onClose: () => void; onSaved: (c: Community) => void }) {
  const router = useRouter();
  const [name, setName] = useState(c.name);
  const [description, setDescription] = useState(c.description);
  const [rules, setRules] = useState(c.rules.join("\n"));
  const [open, setOpen] = useState(c.open);
  const [error, setError] = useState<string | null>(null);
  async function save() {
    setError(null);
    try {
      const r = await api<{ community: Community }>(`/api/social/communities/${c.slug}`, { method: "PATCH", body: JSON.stringify({ name, description, open, rules: rules.split("\n").map((x) => x.trim()).filter(Boolean) }) });
      onSaved(r.community);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function remove() {
    if (!window.confirm(`Delete ${c.name}? Its posts leave every feed. This can't be undone.`)) return;
    try {
      await api(`/api/social/communities/${c.slug}`, { method: "DELETE" });
      router.push("/communities");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Modal title="Edit community" onClose={onClose}>
      <label>
        Name
        <input value={name} maxLength={50} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        What it&apos;s about
        <textarea rows={2} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <label>
        <span className="label-line">Rules <span className="faint">(one per line)</span></span>
        <textarea rows={4} value={rules} onChange={(e) => setRules(e.target.value)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={!open} onChange={(e) => setOpen(!e.target.checked)} />
        <span>Moderators approve who joins</span>
      </label>
      {error && <p className="error">{error}</p>}
      <div className="gate-row">
        <button type="button" className="btn btn-primary" onClick={() => void save()}>
          Save
        </button>
        {c.myRole === "owner" && (
          <button type="button" className="btn btn-ghost danger-text" onClick={() => void remove()}>
            Delete community
          </button>
        )}
      </div>
    </Modal>
  );
}

function CommunityPage() {
  const slug = useParam("s");
  const [c, setC] = useState<Community | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("latest");
  const [mine, setMine] = useState<Post[]>([]);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<"edit" | "report" | null>(null);
  const load = useCallback(() => {
    if (!slug) return;
    api<{ community: Community }>(`/api/social/communities/${encodeURIComponent(slug)}`)
      .then((r) => setC(r.community))
      .catch((e: Error) => setError(e.message));
  }, [slug]);
  useEffect(load, [load]);
  // a link without a community name: say so rather than spin
  useEffect(() => {
    if (slug) return;
    const t = setTimeout(() => setError("This link doesn't name a community. Find one in Communities."), 1500);
    return () => clearTimeout(t);
  }, [slug]);

  async function join(on: boolean) {
    if (!c) return;
    if (!on && !window.confirm(`Leave ${c.name}?`)) return;
    setBusy(true);
    try {
      const r = await api<{ community: Community }>(`/api/social/communities/${c.slug}/join`, { method: on ? "POST" : "DELETE" });
      setC(r.community);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const mod = c?.myRole === "owner" || c?.myRole === "mod";
  const tabs: [Tab, string][] = [
    ["latest", "Latest"],
    ["top", "Top"],
    ["members", "Members"],
    ["about", "About"],
    ...(mod ? ([["pending", `Requests${c?.pending ? ` (${c.pending})` : ""}`]] as [Tab, string][]) : []),
  ];

  return (
    <Shell title={c?.name ?? "Community"} back>
      {!c ? (
        <div className="list-state">{error ? <p className="error">{error}</p> : <Spinner />}</div>
      ) : (
        <>
          <div className="community-cover" aria-hidden="true">
            <span className="community-mark xl">{c.name.charAt(0).toUpperCase()}</span>
          </div>
          <section className="profile">
            <div className="community-top">
              <div>
                <h2 className="profile-name">{c.name}</h2>
                <p className="faint">
                  {c.memberCount.toLocaleString()} {c.memberCount === 1 ? "member" : "members"} · {c.postCount.toLocaleString()} {c.postCount === 1 ? "post" : "posts"}
                  {c.kind === "clan" ? ` · ${c.game === "tcg" ? "Orvyn TCG" : (c.game ?? "")[0]?.toUpperCase() + (c.game ?? "").slice(1)} clan` : ""}
                  {!c.open ? " · approval to join" : ""}
                </p>
              </div>
              <div className="profile-actions">
                {mod && (
                  <button type="button" className="btn btn-line" onClick={() => setDialog("edit")}>
                    Edit
                  </button>
                )}
                {c.myStatus === "active" ? (
                  c.myRole !== "owner" && (
                    <button type="button" className="btn btn-line" disabled={busy} onClick={() => void join(false)}>
                      Joined
                    </button>
                  )
                ) : c.myStatus === "pending" ? (
                  <button type="button" className="btn btn-line" disabled={busy} onClick={() => void join(false)}>
                    Asked to join
                  </button>
                ) : c.myStatus === "banned" ? (
                  <span className="chip">Removed</span>
                ) : (
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void join(true)}>
                    {c.open ? "Join" : "Ask to join"}
                  </button>
                )}
                {!c.myRole && (
                  <button type="button" className="icon-btn" aria-label="Report community" onClick={() => setDialog("report")}>
                    <Icon d={ICONS.flag} size={18} />
                  </button>
                )}
              </div>
            </div>
            {c.description && <p className="profile-bio">{c.description}</p>}
          </section>
          <div className="tabs" role="tablist">
            {tabs.map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>
          {(tab === "latest" || tab === "top") && (
            <>
              {c.myStatus === "active" && tab === "latest" && <Composer community={c} onPosted={(p) => setMine((m) => [p, ...m])} />}
              {c.pinned && tab === "latest" && (
                <div className="pinned">
                  <p className="post-context">
                    <Icon d={ICONS.pin} size={14} /> Pinned
                  </p>
                  <PostCard post={c.pinned} modOf={mod ? c.slug : undefined} />
                </div>
              )}
              <Feed key={tab} modOf={mod ? c.slug : undefined} path={`/api/social/communities/${c.slug}/posts?sort=${tab}`} prepend={tab === "latest" ? mine : []} empty={<span>{tab === "top" ? "Nothing popular this week yet." : "No posts yet. Start the conversation."}</span>} />
            </>
          )}
          {tab === "members" && <Members slug={c.slug} status="active" mod={mod} owner={c.myRole === "owner"} onChange={load} />}
          {tab === "pending" && mod && <Members slug={c.slug} status="pending" mod owner={c.myRole === "owner"} onChange={load} />}
          {tab === "about" && (
            <section className="about">
              {c.owner && (
                <p>
                  Created by{" "}
                  <Link className="mention" href={profileHref(c.owner.handle)}>
                    @{c.owner.handle}
                  </Link>
                </p>
              )}
              <h3>Rules</h3>
              {c.rules.length ? (
                <ol className="rules">
                  {c.rules.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ol>
              ) : (
                <p className="faint">No rules beyond Orvyn Social&apos;s.</p>
              )}
              {mod && <p className="faint">As a moderator you can remove posts and members, and pin a post: use the ⋯ menu on a post.</p>}
            </section>
          )}
        </>
      )}
      {dialog === "edit" && c && <Edit c={c} onClose={() => setDialog(null)} onSaved={setC} />}
      {dialog === "report" && c && <ReportDialog kind="community" id={c.slug} label={c.name} onClose={() => setDialog(null)} />}
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <CommunityPage />
    </Suspense>
  );
}
