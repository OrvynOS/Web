"use client";

import { useEffect, useRef, useState } from "react";
import { api, API } from "@/social/lib/auth";
import { useSession, type Community, type Post } from "@/social/lib/social";
import { Avatar, Icon, ICONS } from "./bits";

const MAX = 1000;
const MAX_IMAGES = 4;
const VIDEO_MAX = 16_000_000;
const POLL_LENGTHS: [number, string][] = [
  [60, "1 hour"],
  [6 * 60, "6 hours"],
  [24 * 60, "1 day"],
  [3 * 24 * 60, "3 days"],
  [7 * 24 * 60, "7 days"],
];

/** Shrink an image in the browser (longest side 1600 px, JPEG or WebP) so uploads stay small. */
async function shrink(file: File): Promise<Blob> {
  if (file.type === "image/gif" && file.size <= 1_400_000) return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  for (const q of [0.86, 0.76, 0.64, 0.5]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", q));
    const out = blob && blob.type === "image/webp" ? blob : await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (out && out.size <= 1_400_000) return out;
  }
  throw new Error("That image is too large, even after resizing.");
}

interface Upload {
  id: string;
  url: string;
  video: boolean;
}

/** A local date-time input's value, an hour from now. */
function inAnHour() {
  const d = new Date(Date.now() + 3600e3);
  d.setSeconds(0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
}

export function Composer({
  replyTo,
  quote,
  placeholder,
  onPosted,
  autoFocus,
  compact,
  community,
  draft,
}: {
  replyTo?: string;
  quote?: Post;
  placeholder?: string;
  onPosted: (p: Post) => void;
  autoFocus?: boolean;
  compact?: boolean;
  /** Post in this community (its page). */
  community?: Community;
  /** Open a saved draft. */
  draft?: { id: string; body: { text?: string; poll?: { options: string[]; minutes: number }; sensitive?: boolean; community?: string } };
}) {
  const { me } = useSession();
  const [text, setText] = useState(draft?.body.text ?? "");
  const [media, setMedia] = useState<Upload[]>([]);
  const [poll, setPoll] = useState<{ options: string[]; minutes: number } | null>(draft?.body.poll ?? null);
  const [sensitive, setSensitive] = useState(Boolean(draft?.body.sensitive));
  const [where, setWhere] = useState<string>(community?.slug ?? draft?.body.community ?? "");
  const [mine, setMine] = useState<Community[]>([]);
  const [schedule, setSchedule] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const full = !replyTo && !quote && !compact;

  useEffect(() => {
    if (!full || community || !me || me.kind === "agent") return;
    api<{ communities: Community[] }>("/api/social/communities?mine=1")
      .then((r) => setMine(r.communities))
      .catch(() => undefined);
  }, [full, community, me]);

  if (!me) return null;

  const left = MAX - [...text].length;
  const video = media.some((m) => m.video);
  const pollOk = !poll || (poll.options.filter((o) => o.trim()).length >= 2 && text.trim());
  const can = !busy && left >= 0 && (text.trim() || media.length) && pollOk;

  async function addFiles(files: FileList | null) {
    if (!files) return;
    setError(null);
    for (const f of Array.from(files)) {
      const isVideo = f.type.startsWith("video/");
      if (!isVideo && !f.type.startsWith("image/")) continue;
      if (isVideo && media.length) {
        setError("A video goes on its own: one video, or up to 4 images.");
        break;
      }
      if (video || media.length >= MAX_IMAGES) break;
      try {
        setBusy(true);
        if (isVideo && f.size > VIDEO_MAX) throw new Error("Videos are up to 16 MB.");
        const blob = isVideo ? f : await shrink(f);
        const r = await api<{ id: string; url: string }>("/api/social/media", { method: "POST", body: blob, headers: { "content-type": blob.type || "application/octet-stream" } });
        setMedia((im) => [...im, { ...r, video: isVideo }]);
        if (isVideo) break;
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  const body = () => ({
    text,
    media: media.map((i) => i.id),
    replyTo: replyTo ?? undefined,
    quoteOf: quote?.id,
    poll: poll ? { options: poll.options.map((o) => o.trim()).filter(Boolean), minutes: poll.minutes } : undefined,
    community: where || undefined,
    sensitive,
  });

  function reset() {
    setText("");
    setMedia([]);
    setPoll(null);
    setSensitive(false);
    setSchedule(null);
    if (areaRef.current) areaRef.current.style.height = "";
  }

  async function submit() {
    if (!can) return;
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      if (schedule) {
        const at = new Date(schedule).toISOString();
        await api(draft ? `/api/social/drafts/${draft.id}` : "/api/social/drafts", { method: draft ? "PATCH" : "POST", body: JSON.stringify({ body: body(), publishAt: at }) });
        reset();
        setSaved(`Scheduled for ${new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}. It's in Drafts until then.`);
        return;
      }
      const r = draft ? await api<{ post: Post }>(`/api/social/drafts/${draft.id}/publish`, { method: "POST" }) : await api<{ post: Post }>("/api/social/posts", { method: "POST", body: JSON.stringify(body()) });
      reset();
      onPosted(r.post);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft() {
    setBusy(true);
    setError(null);
    try {
      await api(draft ? `/api/social/drafts/${draft.id}` : "/api/social/drafts", { method: draft ? "PATCH" : "POST", body: JSON.stringify({ body: body() }) });
      reset();
      setSaved("Saved to Drafts.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`composer${compact ? " compact" : ""}`}>
      <Avatar a={me} size={compact ? 36 : 44} />
      <div className="composer-body">
        {full && mine.length > 0 && !community && (
          <select className="composer-where" value={where} onChange={(e) => setWhere(e.target.value)} aria-label="Where to post">
            <option value="">Everyone</option>
            {mine.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <textarea
          ref={areaRef}
          value={text}
          autoFocus={autoFocus}
          placeholder={placeholder ?? (replyTo ? "Write a comment" : quote ? "Add your thoughts" : poll ? "Ask a question" : community ? `Post in ${community.name}` : "What's happening?")}
          rows={compact ? 1 : 2}
          onChange={(e) => {
            setText(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = `${Math.min(e.target.scrollHeight, 320)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
          }}
          aria-label={replyTo ? "Comment" : "Post"}
        />
        {media.length > 0 && (
          <div className={`composer-images n${media.length}`}>
            {media.map((im) => (
              <div key={im.id} className="composer-image">
                {im.video ? (
                  <video src={im.url.startsWith("http") ? im.url : `${API}${im.url}`} muted playsInline controls />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={im.url.startsWith("http") ? im.url : `${API}${im.url}`} alt="" />
                )}
                <button type="button" aria-label="Remove" onClick={() => setMedia((all) => all.filter((x) => x.id !== im.id))}>
                  <Icon d={ICONS.close} size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
        {poll && (
          <div className="poll-edit">
            {poll.options.map((o, i) => (
              <div key={i} className="poll-edit-row">
                <input
                  value={o}
                  maxLength={40}
                  placeholder={`Option ${i + 1}${i > 1 ? " (optional)" : ""}`}
                  onChange={(e) => setPoll({ ...poll, options: poll.options.map((x, j) => (j === i ? e.target.value : x)) })}
                />
                {i > 1 && (
                  <button type="button" className="icon-btn sm" aria-label="Remove option" onClick={() => setPoll({ ...poll, options: poll.options.filter((_, j) => j !== i) })}>
                    <Icon d={ICONS.close} size={14} />
                  </button>
                )}
              </div>
            ))}
            <div className="poll-edit-bar">
              {poll.options.length < 4 && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPoll({ ...poll, options: [...poll.options, ""] })}>
                  <Icon d={ICONS.plus} size={14} /> Add option
                </button>
              )}
              <select value={poll.minutes} onChange={(e) => setPoll({ ...poll, minutes: Number(e.target.value) })} aria-label="Poll length">
                {POLL_LENGTHS.map(([m, l]) => (
                  <option key={m} value={m}>
                    {l}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPoll(null)}>
                Remove poll
              </button>
            </div>
          </div>
        )}
        {quote && (
          <div className="quote-preview">
            <b>{quote.author.name}</b> <span className="faint">@{quote.author.handle}</span>
            <p>{(quote.text ?? "").slice(0, 160)}</p>
          </div>
        )}
        {schedule !== null && (
          <div className="composer-schedule">
            <Icon d={ICONS.clock} size={16} />
            <input type="datetime-local" value={schedule} onChange={(e) => setSchedule(e.target.value)} aria-label="When to post" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSchedule(null)}>
              Post now instead
            </button>
          </div>
        )}
        {error && <p className="error">{error}</p>}
        {saved && <p className="post-flash">{saved}</p>}
        <div className="composer-bar">
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime" multiple hidden onChange={(e) => void addFiles(e.target.files)} />
          <button type="button" className="icon-btn" aria-label="Add photos or a video" title="Photos or a video" disabled={busy || video || media.length >= MAX_IMAGES || Boolean(poll)} onClick={() => fileRef.current?.click()}>
            <Icon d={ICONS.image} />
          </button>
          {full && (
            <>
              <button type="button" className="icon-btn" aria-label="Add a poll" title="Poll" disabled={busy || media.length > 0 || Boolean(poll)} onClick={() => setPoll({ options: ["", ""], minutes: 24 * 60 })}>
                <Icon d={ICONS.poll} />
              </button>
              <button type="button" className="icon-btn" aria-label="Schedule" title="Schedule" disabled={busy} onClick={() => setSchedule((s) => (s === null ? inAnHour() : null))}>
                <Icon d={ICONS.clock} />
              </button>
            </>
          )}
          {media.length > 0 && (
            <button type="button" className={`icon-btn${sensitive ? " on" : ""}`} aria-pressed={sensitive} aria-label="Mark as sensitive" title={sensitive ? "Marked sensitive: blurred until people choose to see it" : "Mark as sensitive"} onClick={() => setSensitive((s) => !s)}>
              <Icon d={ICONS.eye} />
            </button>
          )}
          <span className={`count${left < 0 ? " over" : left < 100 ? " near" : ""}`}>{left < 200 ? left : ""}</span>
          {full && (text.trim() || media.length > 0) && (
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void saveDraft()}>
              Save draft
            </button>
          )}
          <button type="button" className="btn btn-primary" disabled={!can} onClick={() => void submit()}>
            {busy ? "…" : schedule ? "Schedule" : replyTo ? "Comment" : "Post"}
          </button>
        </div>
      </div>
    </div>
  );
}
