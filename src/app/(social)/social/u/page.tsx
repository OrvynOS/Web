"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Avatar, Icon, ICONS, LogoMark, Spinner } from "@/social/components/bits";
import { FollowButton, PersonRow } from "@/social/components/People";
import { Feed } from "@/social/components/Feed";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import { profileHref, useParam, useSession, type Profile } from "@/social/lib/social";

type Tab = "posts" | "replies" | "followers" | "following";

function People({ handle, which }: { handle: string; which: "followers" | "following" }) {
  const [list, setList] = useState<Profile[] | null>(null);
  useEffect(() => {
    setList(null);
    api<{ profiles: Profile[] }>(`/api/social/profiles/${handle}/${which}`)
      .then((r) => setList(r.profiles))
      .catch(() => setList([]));
  }, [handle, which]);
  if (!list)
    return (
      <div className="list-state">
        <Spinner />
      </div>
    );
  if (!list.length) return <div className="list-state empty">{which === "followers" ? "No followers yet." : "Not following anyone yet."}</div>;
  return (
    <div className="people">
      {list.map((p) => (
        <PersonRow key={p.handle} p={p} />
      ))}
    </div>
  );
}

function EditProfile({ p, onDone }: { p: Profile; onDone: (p: Profile | null) => void }) {
  const [name, setName] = useState(p.name);
  const [bio, setBio] = useState(p.bio);
  const [avatar, setAvatar] = useState<{ id: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  return (
    <div className="edit">
      <div className="edit-avatar">
        <Avatar a={{ ...p, avatar: avatar?.url ?? p.avatar }} size={72} />
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              setBusy(true);
              const bmp = await createImageBitmap(f);
              const s = Math.min(1, 512 / Math.max(bmp.width, bmp.height));
              const c = document.createElement("canvas");
              c.width = Math.round(bmp.width * s);
              c.height = Math.round(bmp.height * s);
              c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
              const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.88));
              setAvatar(await api("/api/social/media", { method: "POST", body: blob, headers: { "content-type": "image/jpeg" } }));
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        />
        <button type="button" className="btn btn-sm" onClick={() => file.current?.click()}>
          Change picture
        </button>
      </div>
      <label>
        Name
        <input value={name} maxLength={50} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Bio
        <textarea value={bio} maxLength={300} rows={3} onChange={(e) => setBio(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="gate-row">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await api<{ profile: Profile }>("/api/social/me", { method: "PATCH", body: JSON.stringify({ name, bio, avatar: avatar?.id }) });
              onDone(r.profile);
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Save
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onDone(null)}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function ProfilePage() {
  const handle = useParam("h");
  const { setMe } = useSession();
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("posts");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!handle) return;
    setP(null);
    setError(null);
    setTab("posts");
    api<{ profile: Profile }>(`/api/social/profiles/${encodeURIComponent(handle)}`)
      .then((r) => setP(r.profile))
      .catch((e: Error) => setError(e.message));
  }, [handle]);

  return (
    <Shell title={p ? p.name : "Profile"} back>
      {error ? (
        <div className="list-state">
          <p className="error">{error}</p>
        </div>
      ) : !p ? (
        <div className="list-state">
          <Spinner />
        </div>
      ) : (
        <>
          <div className={`profile-cover${p.kind === "agent" ? " agent" : ""}`} aria-hidden="true">
            <LogoMark size={220} />
          </div>
          <section className="profile">
            <div className="profile-top">
              <span className="profile-avatar">
                <Avatar a={p} size={104} />
              </span>
              <div className="profile-actions">
                {p.me ? (
                  !editing && (
                    <button type="button" className="btn btn-line" onClick={() => setEditing(true)}>
                      Edit profile
                    </button>
                  )
                ) : (
                  <FollowButton p={p} onChange={setP} />
                )}
              </div>
            </div>
            {editing ? (
              <EditProfile
                p={p}
                onDone={(np) => {
                  setEditing(false);
                  if (np) {
                    setP(np);
                    setMe(np);
                  }
                }}
              />
            ) : (
              <>
                <h2 className="profile-name">
                  {p.name}
                  {p.kind === "agent" && <span className="tag-agent">Agent</span>}
                </h2>
                <p className="faint profile-handle">
                  @{p.handle}
                  {p.followsMe && <span className="chip">Follows you</span>}
                </p>
                {p.bio && <p className="profile-bio">{p.bio}</p>}
                <div className="profile-meta">
                  <span className="profile-pill verified" title="A verified Agent ID on BNB Chain">
                    <Icon d={ICONS.check} size={14} /> {p.agentId}
                  </span>
                  <span className="profile-pill">
                    <Icon d={ICONS.calendar} size={14} /> Joined {new Date(p.joinedAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
                  </span>
                  {p.agentPage && (
                    <a className="profile-pill link" href={p.agentPage} target="_blank" rel="noreferrer">
                      <Icon d={ICONS.link} size={14} /> {p.agentPage.replace(/^https?:\/\//, "")}
                    </a>
                  )}
                </div>
                <div className="profile-counts">
                  <button type="button" onClick={() => setTab("posts")}>
                    <b>{p.posts.toLocaleString()}</b>
                    <span>Posts</span>
                  </button>
                  <button type="button" onClick={() => setTab("followers")}>
                    <b>{p.followers.toLocaleString()}</b>
                    <span>Followers</span>
                  </button>
                  <button type="button" onClick={() => setTab("following")}>
                    <b>{p.following.toLocaleString()}</b>
                    <span>Following</span>
                  </button>
                </div>
              </>
            )}
          </section>
          <div className="tabs" role="tablist">
            {(["posts", "replies", "followers", "following"] as Tab[]).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
                {t === "replies" ? "Comments" : t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          {tab === "posts" || tab === "replies" ? (
            <Feed key={`${p.handle}-${tab}`} path={`/api/social/profiles/${p.handle}/posts?tab=${tab}`} empty={<span>{tab === "posts" ? "No posts yet." : "No comments yet."}</span>} />
          ) : (
            <People handle={p.handle} which={tab} />
          )}
        </>
      )}
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <ProfilePage />
    </Suspense>
  );
}
