"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LogoMark } from "@/components/Logo";
import { THEME_KEY } from "@/lib/theme";
import { Genesis } from "./Genesis";
import rawKit from "./kit.json";
import {
  BOILERPLATE,
  COLOURS,
  LINKS,
  NAMES,
  NEVER,
  RISK_LINE,
  SAY,
} from "./words";

// ---------- the catalogue (built by scripts/mmedia.mjs) ----------
export type File = {
  fmt: string;
  url: string;
  bytes: number;
  variant: string | null;
  dims: [number, number] | null;
};
export type Item = {
  id: string;
  title: string;
  group: string | null;
  kind: "image" | "video" | "vector";
  preview: string | null;
  ground: "ink" | "paper" | null;
  dims: [number, number] | null;
  variants: { id: string; label: string }[] | null;
  files: File[];
  posters: { fmt: string; url: string; bytes: number }[];
  captions: { fmt: string; url: string; bytes: number }[];
};
type Section = { id: string; title: string; blurb: string; items: Item[] };
type Post = {
  date: string;
  day: string;
  time: string;
  channels: string[];
  theme: string;
  file: string;
  item: string | null;
  caption: string;
};
type Kit = {
  built: string;
  sections: Section[];
  calendar: {
    sheet: { csv: string; md: string; image: string };
    posts: Post[];
  };
  genesis: {
    total: number;
    traits: number;
    json: string;
    rarity: string;
    previews: string;
  } | null;
  packs: {
    brand: { url: string; bytes: number } | null;
    stickers: { url: string; bytes: number } | null;
  };
};
const kit = rawKit as unknown as Kit;
const ITEMS = new Map(
  kit.sections.flatMap((s) => s.items.map((i) => [i.id, i] as const)),
);

const PAGES = [
  { id: "start", title: "Start here" },
  { id: "brand", title: "Brand" },
  { id: "words", title: "Words" },
  { id: "calendar", title: "Post calendar" },
  ...kit.sections
    .filter((s) => s.id !== "brand")
    .map((s) => ({ id: s.id, title: s.title })),
  ...(kit.genesis ? [{ id: "genesis", title: "Orvyn Genesis" }] : []),
];

// ---------- small helpers ----------
export const size = (b: number) =>
  b >= 1e6
    ? `${(b / 1e6).toFixed(1)} MB`
    : b >= 1e3
      ? `${Math.round(b / 1e3)} KB`
      : `${b} B`;
const FMT_NOTE: Record<string, string> = {
  svg: "Vector, any size",
  png: "Lossless, keeps transparency",
  jpg: "Works anywhere",
  avif: "Smallest, sharp",
  mp4: "Video (H.264)",
  gif: "Animated, for chats",
  vtt: "Captions for the web",
  srt: "Captions for editors",
};
const dimText = (d: [number, number] | null) => (d ? `${d[0]}×${d[1]}` : "");

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = useCallback((text: string, label = "Copied") => {
    void navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(label);
        window.setTimeout(() => setCopied(null), 1600);
      },
      () => setCopied("Couldn't copy"),
    );
  }, []);
  return { copied, copy };
}

function Thumb({
  item,
  variant,
  fit = "contain",
}: {
  item: Item;
  variant?: string | null;
  fit?: "contain" | "cover";
}) {
  const src = variant
    ? (
        item.files.find((f) => f.variant === variant && f.fmt === "jpg") ??
        item.files.find((f) => f.variant === variant && f.fmt === "png")
      )?.url
    : item.preview;
  if (!src) return <div className="mm-thumb empty" />;
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      className={`mm-thumb ${fit}${item.kind === "vector" ? " vector" : ""}`}
      src={src}
      alt={item.title}
      loading="lazy"
      decoding="async"
    />
  );
}

// ---------- asset cards and the viewer ----------
function Card({ item, onOpen }: { item: Item; onOpen: (i: Item) => void }) {
  const formats = [...new Set(item.files.map((f) => f.fmt))];
  return (
    <button
      type="button"
      className={`mm-card${item.dims && item.dims[1] > item.dims[0] * 1.15 ? " tall" : ""}`}
      onClick={() => onOpen(item)}
    >
      <span className={`mm-card-art${item.ground ? ` on-${item.ground}` : ""}`}>
        <Thumb item={item} />
        {item.kind === "video" && <span className="mm-play" aria-hidden />}
      </span>
      <span className="mm-card-body">
        <b>{item.title}</b>
        <span className="mm-meta">
          {item.variants
            ? item.variants.map((v) => v.label).join(" · ")
            : dimText(item.dims)}
          <span className="mm-fmts">
            {formats.map((f) => (
              <span key={f} className="mm-fmt">
                {f}
              </span>
            ))}
          </span>
        </span>
      </span>
    </button>
  );
}

function Viewer({
  item,
  list,
  onClose,
  onMove,
}: {
  item: Item;
  list: Item[];
  onClose: () => void;
  onMove: (i: Item) => void;
}) {
  const [variant, setVariant] = useState<string | null>(
    item.variants?.[0]?.id ?? null,
  );
  const { copied, copy } = useCopy();
  useEffect(() => setVariant(item.variants?.[0]?.id ?? null), [item]);
  const at = list.findIndex((i) => i.id === item.id);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && at < list.length - 1) onMove(list[at + 1]);
      if (e.key === "ArrowLeft" && at > 0) onMove(list[at - 1]);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [at, list, onClose, onMove]);
  const files = item.files.filter((f) => !variant || f.variant === variant);
  const mp4 = item.files.find((f) => f.fmt === "mp4");
  const vtt = item.captions.find((c) => c.fmt === "vtt");
  const dims = files.find((f) => f.dims)?.dims ?? item.dims;
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return (
    <div className="mm-viewer" role="dialog" aria-modal aria-label={item.title}>
      <button
        type="button"
        className="mm-scrim"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="mm-viewer-panel">
        <div
          className={`mm-viewer-stage${item.ground ? ` on-${item.ground}` : ""}`}
        >
          {mp4 ? (
            <video
              key={mp4.url}
              src={mp4.url}
              poster={item.preview ?? undefined}
              controls
              autoPlay
              muted
              loop
              playsInline
            >
              {vtt && (
                <track
                  kind="captions"
                  src={vtt.url}
                  srcLang="en"
                  label="English"
                  default
                />
              )}
            </video>
          ) : (
            <Thumb item={item} variant={variant} />
          )}
        </div>
        <aside className="mm-viewer-side">
          <div className="mm-viewer-top">
            <span className="mm-eyebrow">
              {kit.sections.find((s) => item.id.startsWith(s.id + ":"))?.title}
            </span>
            <button
              type="button"
              className="mm-icon"
              onClick={onClose}
              aria-label="Close"
            >
              ✕
            </button>
          </div>
          <h2>{item.title}</h2>
          <p className="mm-faint">
            {[dimText(dims), item.group].filter(Boolean).join(" · ")}
          </p>
          {item.variants && (
            <div className="mm-seg" role="tablist" aria-label="Shape">
              {item.variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  role="tab"
                  aria-selected={variant === v.id}
                  className={variant === v.id ? "on" : ""}
                  onClick={() => setVariant(v.id)}
                >
                  {v.label}
                </button>
              ))}
            </div>
          )}
          <h3>Download</h3>
          <div className="mm-downloads">
            {files.map((f) => (
              <a key={f.url} className="mm-dl" href={f.url} download>
                <span className="mm-fmt big">{f.fmt}</span>
                <span>
                  <b>{FMT_NOTE[f.fmt] ?? f.fmt.toUpperCase()}</b>
                  <span className="mm-faint">
                    {[dimText(f.dims), size(f.bytes)]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="mm-dl-arrow" aria-hidden>
                  ↓
                </span>
              </a>
            ))}
            {item.posters.map((f) => (
              <a key={f.url} className="mm-dl" href={f.url} download>
                <span className="mm-fmt big">{f.fmt}</span>
                <span>
                  <b>Poster frame</b>
                  <span className="mm-faint">{size(f.bytes)}</span>
                </span>
                <span className="mm-dl-arrow" aria-hidden>
                  ↓
                </span>
              </a>
            ))}
            {item.captions.map((f) => (
              <a key={f.url} className="mm-dl" href={f.url} download>
                <span className="mm-fmt big">{f.fmt}</span>
                <span>
                  <b>{FMT_NOTE[f.fmt]}</b>
                  <span className="mm-faint">{size(f.bytes)}</span>
                </span>
                <span className="mm-dl-arrow" aria-hidden>
                  ↓
                </span>
              </a>
            ))}
          </div>
          <button
            type="button"
            className="mm-btn soft"
            onClick={() =>
              copy(
                origin +
                  (
                    files.find(
                      (f) =>
                        f.fmt === "png" || f.fmt === "mp4" || f.fmt === "svg",
                    ) ?? files[0]
                  ).url,
                "Link copied",
              )
            }
          >
            {copied ?? "Copy link to the file"}
          </button>
          <div className="mm-viewer-nav">
            <button
              type="button"
              className="mm-btn soft"
              disabled={at <= 0}
              onClick={() => onMove(list[at - 1])}
            >
              ← Previous
            </button>
            <span className="mm-faint">
              {at + 1} of {list.length}
            </span>
            <button
              type="button"
              className="mm-btn soft"
              disabled={at >= list.length - 1}
              onClick={() => onMove(list[at + 1])}
            >
              Next →
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Grid({
  items,
  onOpen,
}: {
  items: Item[];
  onOpen: (i: Item, list: Item[]) => void;
}) {
  return (
    <div className="mm-grid">
      {items.map((i) => (
        <Card key={i.id} item={i} onOpen={(x) => onOpen(x, items)} />
      ))}
    </div>
  );
}

function AssetSection({
  section,
  onOpen,
}: {
  section: Section;
  onOpen: (i: Item, list: Item[]) => void;
}) {
  const groups = [
    ...new Set(section.items.map((i) => i.group).filter(Boolean)),
  ] as string[];
  const [group, setGroup] = useState<string | null>(null);
  const items = section.items.filter((i) => !group || i.group === group);
  return (
    <>
      {groups.length > 1 && (
        <div className="mm-chips" role="tablist" aria-label="Filter">
          <button
            type="button"
            className={!group ? "on" : ""}
            onClick={() => setGroup(null)}
          >
            All <span>{section.items.length}</span>
          </button>
          {groups.map((g) => (
            <button
              key={g}
              type="button"
              className={group === g ? "on" : ""}
              onClick={() => setGroup(g)}
            >
              {g}{" "}
              <span>{section.items.filter((i) => i.group === g).length}</span>
            </button>
          ))}
        </div>
      )}
      <Grid items={items} onOpen={onOpen} />
    </>
  );
}

// ---------- pages ----------
function Head({
  title,
  blurb,
  children,
}: {
  title: string;
  blurb?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="mm-head">
      <div>
        <h1>{title}</h1>
        {blurb && <p>{blurb}</p>}
      </div>
      {children && <div className="mm-head-acts">{children}</div>}
    </header>
  );
}

function upcoming(posts: Post[]) {
  const today = new Date().toISOString().slice(0, 10);
  const next = posts.filter((p) => p.date >= today);
  return (next.length ? next : posts).slice(0, 4);
}

function Start({
  go,
  onOpen,
}: {
  go: (id: string) => void;
  onOpen: (i: Item, list: Item[]) => void;
}) {
  const quick = [
    "brand:svg/orvyn-lockup",
    "brand:svg/orvyn-mark",
    "brand:icons/orvyn-avatar-round",
    "banners:/og-card",
    "banners:/x-header-network",
    "motion:/logo-sting",
  ]
    .map((id) => ITEMS.get(id))
    .filter(Boolean) as Item[];
  const counts = kit.sections.reduce((n, s) => n + s.items.length, 0);
  return (
    <>
      <section className="mm-hero">
        <div>
          <span className="mm-eyebrow">Orvyn · internal</span>
          <h1>Everything marketing needs, in one place.</h1>
          <p>
            {counts} ready-made assets, the brand rules, the words we use, four
            weeks of planned posts
            {kit.genesis ? " and the Orvyn Genesis collection" : ""}. Every file
            was made with Orvyn&apos;s own code: no outside image, video or
            voice models.
          </p>
          <div className="mm-hero-acts">
            <button
              type="button"
              className="mm-btn sky"
              onClick={() => go("calendar")}
            >
              This week&apos;s posts
            </button>
            {kit.packs.brand && (
              <a className="mm-btn soft" href={kit.packs.brand.url} download>
                Brand pack · {size(kit.packs.brand.bytes)}
              </a>
            )}
          </div>
        </div>
        <div className="mm-hero-mark" aria-hidden>
          <LogoMark size={168} />
        </div>
      </section>

      <h2 className="mm-h2">Most used</h2>
      <Grid items={quick} onOpen={onOpen} />

      <h2 className="mm-h2">Next up</h2>
      <div className="mm-posts">
        {upcoming(kit.calendar.posts).map((p) => (
          <PostTile
            key={p.date + p.time + p.channels.join()}
            p={p}
            onOpen={onOpen}
          />
        ))}
      </div>

      <h2 className="mm-h2">The four rules</h2>
      <div className="mm-rules">
        <article>
          <LogoMark size={36} />
          <b>The mark</b>
          <p>
            An orbit, a core and a node at 45°. Keep the node&apos;s width clear
            all round, never under 16 px, never rotated, outlined or recoloured.
          </p>
        </article>
        <article>
          <span className="mm-dots" aria-hidden>
            <i style={{ background: "#050608" }} />
            <i style={{ background: "#ffffff" }} />
            <i style={{ background: "#8bc8ff" }} />
          </span>
          <b>Colour</b>
          <p>
            Ink, black, white, paper and sky. No gold, no purple, no gradients,
            no decorative lines.
          </p>
        </article>
        <article>
          <span className="mm-aa" aria-hidden>
            Aa
          </span>
          <b>Type</b>
          <p>
            Schibsted Grotesk for words (800 for headlines, 500 for text).
            JetBrains Mono for numbers and addresses.
          </p>
        </article>
        <article>
          <span className="mm-aa" aria-hidden>
            “ ”
          </span>
          <b>Words</b>
          <p>
            Say what Orvyn does, plainly. Never promise returns, quote a price,
            name a ticker or place the factory.
          </p>
          <button type="button" className="mm-link" onClick={() => go("words")}>
            All the wording rules →
          </button>
        </article>
      </div>

      <h2 className="mm-h2">How the files come</h2>
      <div className="mm-formats">
        {["png", "jpg", "avif", "svg", "mp4", "gif"].map((f) => (
          <div key={f}>
            <span className="mm-fmt big">{f}</span>
            <span>{FMT_NOTE[f]}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Brand({ onOpen }: { onOpen: (i: Item, list: Item[]) => void }) {
  const { copied, copy } = useCopy();
  const section = kit.sections.find((s) => s.id === "brand")!;
  return (
    <>
      <Head
        title="Brand"
        blurb="The mark, the colours, the type and every logo file."
      >
        {kit.packs.brand && (
          <a className="mm-btn sky" href={kit.packs.brand.url} download>
            Download the brand pack · {size(kit.packs.brand.bytes)}
          </a>
        )}
      </Head>
      <div className="mm-marks">
        <div className="mm-mark ink">
          <LogoMark size={120} />
          <span>On ink</span>
        </div>
        <div className="mm-mark paper">
          <LogoMark size={120} />
          <span>On paper</span>
        </div>
        <div className="mm-mark sky">
          <LogoMark size={120} mono />
          <span>On sky (mono)</span>
        </div>
      </div>

      <h2 className="mm-h2">Colour</h2>
      <p className="mm-faint mm-under">Click a colour to copy its hex.</p>
      <div className="mm-swatches">
        {COLOURS.map((c) => (
          <button
            key={c.hex}
            type="button"
            className="mm-swatch"
            onClick={() => copy(c.hex, `${c.hex} copied`)}
          >
            <span className="mm-chip-colour" style={{ background: c.hex }} />
            <b>{c.name}</b>
            <span className="mm-mono">{c.hex}</span>
            <span className="mm-faint">{c.use}</span>
          </button>
        ))}
      </div>
      {copied && <div className="mm-toast">{copied}</div>}

      <h2 className="mm-h2">Type</h2>
      <div className="mm-type">
        <div>
          <span className="mm-eyebrow">Schibsted Grotesk 800 · headlines</span>
          <p className="mm-type-display">Economic infrastructure for agents, people and machines.</p>
        </div>
        <div>
          <span className="mm-eyebrow">Schibsted Grotesk 500 · text</span>
          <p className="mm-type-text">
            Every agent gets an Orvyn ID, a wallet, payments and private
            inference, so it can do real work and get paid for it.
          </p>
        </div>
        <div>
          <span className="mm-eyebrow">
            JetBrains Mono · numbers and addresses
          </span>
          <p className="mm-type-mono">1,111 · 0x8bc8…ff05 · 14:00 UTC</p>
        </div>
      </div>

      <h2 className="mm-h2">Files</h2>
      <AssetSection section={section} onOpen={onOpen} />
    </>
  );
}

function Words() {
  const { copied, copy } = useCopy();
  return (
    <>
      <Head
        title="Words"
        blurb="How we describe Orvyn, the names we use, and what we never say."
      />
      <h2 className="mm-h2">Copy you can paste</h2>
      <div className="mm-blocks">
        {BOILERPLATE.map((b) => (
          <article key={b.id} className="mm-block">
            <div className="mm-block-top">
              <b>{b.label}</b>
              <span className="mm-faint">{b.text.length} characters</span>
            </div>
            <p>{b.text}</p>
            <button
              type="button"
              className="mm-btn soft"
              onClick={() => copy(b.text, `${b.label} copied`)}
            >
              Copy
            </button>
          </article>
        ))}
        <article className="mm-block">
          <div className="mm-block-top">
            <b>Risk line for any trading post</b>
            <span className="mm-faint">Word for word, every time</span>
          </div>
          <p>{RISK_LINE}</p>
          <button
            type="button"
            className="mm-btn soft"
            onClick={() => copy(RISK_LINE, "Risk line copied")}
          >
            Copy
          </button>
        </article>
      </div>

      <h2 className="mm-h2">Never</h2>
      <div className="mm-never">
        {NEVER.map((n) => (
          <article key={n.rule}>
            <b>{n.rule}</b>
            <p>{n.why}</p>
          </article>
        ))}
      </div>

      <h2 className="mm-h2">Say this, not that</h2>
      <div className="mm-say">
        {SAY.map((s) => (
          <div key={s.say}>
            <span className="mm-avoid">{s.avoid}</span>
            <span className="mm-arrow" aria-hidden>
              →
            </span>
            <b>{s.say}</b>
          </div>
        ))}
      </div>

      <h2 className="mm-h2">Names</h2>
      <div className="mm-names">
        {NAMES.map((n) => (
          <div key={n.name}>
            <b>{n.name}</b>
            <span>{n.note}</span>
          </div>
        ))}
      </div>

      <h2 className="mm-h2">Links</h2>
      <div className="mm-names">
        {LINKS.map((l) => (
          <button
            key={l.url}
            type="button"
            className="mm-linkrow"
            onClick={() => copy(l.url, "Link copied")}
          >
            <b>{l.label}</b>
            <span className="mm-mono">{l.url}</span>
          </button>
        ))}
      </div>
      {copied && <div className="mm-toast">{copied}</div>}
    </>
  );
}

function PostTile({
  p,
  onOpen,
}: {
  p: Post;
  onOpen: (i: Item, list: Item[]) => void;
}) {
  const { copied, copy } = useCopy();
  const item = p.item ? ITEMS.get(p.item) : undefined;
  const d = new Date(`${p.date}T${p.time}:00Z`);
  return (
    <article className="mm-post">
      <button
        type="button"
        className="mm-post-art"
        onClick={() => item && onOpen(item, [item])}
        disabled={!item}
        aria-label={item ? `Open ${item.title}` : undefined}
      >
        {item ? (
          <Thumb item={item} fit="cover" />
        ) : (
          <span className="mm-thumb empty" />
        )}
        {item?.kind === "video" && <span className="mm-play" aria-hidden />}
      </button>
      <div className="mm-post-body">
        <div className="mm-post-when">
          <b>
            {d.toLocaleDateString("en-GB", {
              weekday: "short",
              day: "numeric",
              month: "short",
              timeZone: "UTC",
            })}
          </b>
          <span className="mm-mono">{p.time} UTC</span>
        </div>
        <div className="mm-post-chans">
          {p.channels.map((c) => (
            <span key={c} className="mm-pill">
              {c}
            </span>
          ))}
        </div>
        <p className="mm-caption">{p.caption}</p>
        <div className="mm-post-acts">
          <button
            type="button"
            className="mm-btn soft sm"
            onClick={() => copy(p.caption, "Caption copied")}
          >
            {copied ?? "Copy caption"}
          </button>
          <span className="mm-faint">{p.caption.length} chars</span>
          {item && (
            <button
              type="button"
              className="mm-link"
              onClick={() => onOpen(item, [item])}
            >
              {item.title}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function Calendar({ onOpen }: { onOpen: (i: Item, list: Item[]) => void }) {
  const weeks = useMemo(() => {
    const m = new Map<string, Post[]>();
    for (const p of kit.calendar.posts)
      m.set(p.theme, [...(m.get(p.theme) ?? []), p]);
    return [...m.entries()];
  }, []);
  const { sheet } = kit.calendar;
  return (
    <>
      <Head
        title="Post calendar"
        blurb={`${kit.calendar.posts.length} posts over four weeks, each with its file and caption. Times are UTC.`}
      >
        <a className="mm-btn soft" href={sheet.csv} download>
          Spreadsheet (CSV)
        </a>
        <a className="mm-btn soft" href={sheet.image} download>
          Calendar image
        </a>
      </Head>
      {weeks.map(([theme, posts]) => (
        <section key={theme}>
          <h2 className="mm-h2">{theme}</h2>
          <div className="mm-posts">
            {posts.map((p) => (
              <PostTile
                key={p.date + p.time + p.channels.join()}
                p={p}
                onOpen={onOpen}
              />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

// ---------- the hub ----------
export function Hub() {
  const [page, setPage] = useState("start");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<{ item: Item; list: Item[] } | null>(null);
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1);
      if (PAGES.some((p) => p.id === h)) setPage(h);
    };
    read();
    window.addEventListener("hashchange", read);
    try {
      const t = localStorage.getItem(THEME_KEY);
      if (t === "light" || t === "dark") setTheme(t);
    } catch {}
    return () => window.removeEventListener("hashchange", read);
  }, []);

  // On phones the sections are a sideways strip: keep the open one in view.
  useEffect(() => {
    document
      .querySelector(".mm-nav .on")
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [page]);

  const go = useCallback((id: string) => {
    setQuery("");
    setPage(id);
    history.replaceState(null, "", `#${id}`);
    window.scrollTo({ top: 0 });
  }, []);
  const onOpen = useCallback(
    (item: Item, list: Item[]) => setOpen({ item, list }),
    [],
  );

  const flip = () => {
    const sysDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const next =
      (theme ?? (sysDark ? "dark" : "light")) === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const all = kit.sections.flatMap((s) =>
      s.items.map((i) => ({
        i,
        hay: `${s.title} ${i.title} ${i.group ?? ""} ${dimText(i.dims)} ${i.files.map((f) => f.url).join(" ")}`.toLowerCase(),
      })),
    );
    return all
      .filter((x) => q.split(/\s+/).every((w) => x.hay.includes(w)))
      .map((x) => x.i);
  }, [query]);

  const section = kit.sections.find((s) => s.id === page);
  const count = (id: string) =>
    id === "genesis"
      ? kit.genesis?.total
      : id === "calendar"
        ? kit.calendar.posts.length
        : kit.sections.find((s) => s.id === id)?.items.length;

  return (
    <div className="mm">
      <aside className="mm-side">
        <button type="button" className="mm-brand" onClick={() => go("start")}>
          <LogoMark size={28} />
          <span>
            <b>Media & Marketing</b>
            <span>Orvyn · internal</span>
          </span>
        </button>
        <label className="mm-search">
          <span className="mm-sr">Search every asset</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search assets, e.g. x header"
            type="search"
          />
        </label>
        <nav className="mm-nav" aria-label="Sections">
          {PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={!results && page === p.id ? "on" : ""}
              onClick={() => go(p.id)}
            >
              {p.title}
              {count(p.id) !== undefined && (
                <span>{count(p.id)?.toLocaleString("en-US")}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="mm-side-foot">
          <button type="button" className="mm-btn soft sm" onClick={flip}>
            {theme === "light" ? "Dark" : theme === "dark" ? "Light" : "Switch"}{" "}
            theme
          </button>
          <span className="mm-faint">
            Updated{" "}
            {new Date(kit.built + "T00:00:00Z").toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            })}
          </span>
        </div>
      </aside>

      <main className="mm-main">
        {results ? (
          <>
            <Head
              title={`${results.length} ${results.length === 1 ? "result" : "results"}`}
              blurb={`For “${query.trim()}”, across every section.`}
            >
              <button
                type="button"
                className="mm-btn soft"
                onClick={() => setQuery("")}
              >
                Clear
              </button>
            </Head>
            {results.length ? (
              <Grid items={results} onOpen={onOpen} />
            ) : (
              <p className="mm-empty">
                Nothing matches. Try a platform (x, linkedin), a shape (story,
                square) or a name (akane, vyn).
              </p>
            )}
          </>
        ) : page === "start" ? (
          <Start go={go} onOpen={onOpen} />
        ) : page === "brand" ? (
          <Brand onOpen={onOpen} />
        ) : page === "words" ? (
          <Words />
        ) : page === "calendar" ? (
          <Calendar onOpen={onOpen} />
        ) : page === "genesis" && kit.genesis ? (
          <Genesis meta={kit.genesis} />
        ) : section ? (
          <>
            <Head title={section.title} blurb={section.blurb}>
              {section.id === "fun" && kit.packs.stickers && (
                <a
                  className="mm-btn sky"
                  href={kit.packs.stickers.url}
                  download
                >
                  Sticker pack · {size(kit.packs.stickers.bytes)}
                </a>
              )}
            </Head>
            <AssetSection key={section.id} section={section} onOpen={onOpen} />
          </>
        ) : null}
      </main>

      {open && (
        <Viewer
          item={open.item}
          list={open.list}
          onClose={() => setOpen(null)}
          onMove={(item) => setOpen({ item, list: open.list })}
        />
      )}
    </div>
  );
}
