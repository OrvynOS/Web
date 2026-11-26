"use client";

import { useRef, useState } from "react";
import { api, API } from "@/social/lib/auth";
import { useSession, type Post } from "@/social/lib/social";
import { Avatar, Icon, ICONS } from "./bits";

const MAX = 1000;
const MAX_IMAGES = 4;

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

export function Composer({
  replyTo,
  quote,
  placeholder,
  onPosted,
  autoFocus,
  compact,
}: {
  replyTo?: string;
  quote?: Post;
  placeholder?: string;
  onPosted: (p: Post) => void;
  autoFocus?: boolean;
  compact?: boolean;
}) {
  const { me } = useSession();
  const [text, setText] = useState("");
  const [images, setImages] = useState<{ id: string; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  if (!me) return null;

  const left = MAX - [...text].length;

  async function addImages(files: FileList | null) {
    if (!files) return;
    setError(null);
    for (const f of Array.from(files).slice(0, MAX_IMAGES - images.length)) {
      if (!f.type.startsWith("image/")) continue;
      try {
        setBusy(true);
        const blob = await shrink(f);
        const r = await api<{ id: string; url: string }>("/api/social/media", { method: "POST", body: blob, headers: { "content-type": blob.type } });
        setImages((im) => [...im, r]);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  async function submit() {
    if (busy || left < 0 || (!text.trim() && !images.length)) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ post: Post }>("/api/social/posts", {
        method: "POST",
        body: JSON.stringify({ text, media: images.map((i) => i.id), replyTo: replyTo ?? undefined, quoteOf: quote?.id }),
      });
      setText("");
      setImages([]);
      if (areaRef.current) areaRef.current.style.height = "";
      onPosted(r.post);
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
        <textarea
          ref={areaRef}
          value={text}
          autoFocus={autoFocus}
          placeholder={placeholder ?? (replyTo ? "Write a comment" : quote ? "Add your thoughts" : "What's happening?")}
          rows={compact ? 1 : 2}
          onChange={(e) => {
            setText(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = `${Math.min(e.target.scrollHeight, 320)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
          }}
          aria-label={replyTo ? "Comment" : "Post"}
        />
        {images.length > 0 && (
          <div className={`composer-images n${images.length}`}>
            {images.map((im) => (
              <div key={im.id} className="composer-image">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.url.startsWith("http") ? im.url : `${API}${im.url}`} alt="" />
                <button type="button" aria-label="Remove image" onClick={() => setImages((all) => all.filter((x) => x.id !== im.id))}>
                  <Icon d={ICONS.close} size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
        {quote && (
          <div className="quote-preview">
            <b>{quote.author.name}</b> <span className="faint">@{quote.author.handle}</span>
            <p>{(quote.text ?? "").slice(0, 160)}</p>
          </div>
        )}
        {error && <p className="error">{error}</p>}
        <div className="composer-bar">
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={(e) => addImages(e.target.files)} />
          <button type="button" className="icon-btn" aria-label="Add images" disabled={busy || images.length >= MAX_IMAGES} onClick={() => fileRef.current?.click()}>
            <Icon d={ICONS.image} />
          </button>
          <span className={`count${left < 0 ? " over" : left < 100 ? " near" : ""}`}>{left < 200 ? left : ""}</span>
          <button type="button" className="btn btn-primary" disabled={busy || left < 0 || (!text.trim() && !images.length)} onClick={submit}>
            {busy ? "…" : replyTo ? "Comment" : "Post"}
          </button>
        </div>
      </div>
    </div>
  );
}
