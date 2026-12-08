// Builds the internal Media & Marketing hub's files (served, unlisted, at app.orvyn.cash/mmedia).
//
//   node scripts/mmedia.mjs ["<path to the Media & Marketing folder>"]
//
// Reads the kit (default: ../../../Media & Marketing from apps/web, or MMEDIA_SRC), then writes:
//   public/mmedia/<section>/…   every file the team can download, copied as is
//   public/mmedia/genesis/n.jpg 480 px previews of the Orvyn Genesis pieces (originals stay in the kit)
//   public/mmedia/genesis.json  every piece's traits, for the gallery
//   public/mmedia/*.zip         the brand pack and the sticker pack
//   src/mmedia/kit.json         the catalogue: sections, items, formats, sizes, and the post calendar
// Re-runnable: unchanged files and existing previews are skipped.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.resolve(
  process.argv[2] ??
    process.env.MMEDIA_SRC ??
    path.join(WEB, "../../../Media & Marketing"),
);
const PUB = path.join(WEB, "public/mmedia");
const KIT = path.join(WEB, "src/mmedia/kit.json");
const FFMPEG = [path.join(SRC, "_source/tools/ffmpeg.exe"), "ffmpeg"].find(
  (p) => p === "ffmpeg" || fs.existsSync(p),
);
if (!fs.existsSync(path.join(SRC, "README.md")))
  throw new Error(`No Media & Marketing kit at ${SRC}`);

// ---------- sizes ----------
function dims(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".svg") {
    const m = fs
      .readFileSync(file, "utf8")
      .match(/viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/);
    return m ? [Math.round(+m[1]), Math.round(+m[2])] : null;
  }
  const b = fs.readFileSync(file);
  if (ext === ".png" && b.toString("ascii", 12, 16) === "IHDR")
    return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (ext === ".jpg" || ext === ".jpeg") {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
        return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

// ---------- copying ----------
let copied = 0;
// big files that are byte for byte the same (an article video that is also an episode) are kept once
const seen = new Map();
function put(srcFile, rel) {
  const out = path.join(PUB, rel);
  const s = fs.statSync(srcFile);
  if (s.size > 4e6) {
    const h = createHash("sha256").update(fs.readFileSync(srcFile)).digest("hex");
    const first = seen.get(h);
    if (first && first !== rel) {
      fs.rmSync(out, { force: true });
      return first;
    }
    seen.set(h, rel);
  }
  if (fs.existsSync(out) && fs.statSync(out).size === s.size) return rel;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(srcFile, out);
  copied++;
  return rel;
}
const url = (rel) =>
  "/mmedia/" + rel.split("/").map(encodeURIComponent).join("/");

// ---------- names ----------
const WORDS = {
  x: "X",
  og: "OG",
  tcg: "TCG",
  bnb: "BNB",
  gm: "gm",
  gn: "gn",
  pfp: "Profile picture",
  srt: "SRT",
  vtt: "VTT",
  ui: "UI",
};
const title = (base) =>
  base
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[-_ ]+/)
    .map(
      (w, i) =>
        WORDS[w.toLowerCase()] ??
        (i === 0 ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase()),
    )
    .join(" ");
const NAMES = {
  "orvyn-brand-variants": "Every colour variant",
  "orvyn-mark-before-after": "The mark, before and after",
  "orvyn-mark-construction": "How the mark is built",
  "orvyn-palette-and-type": "Palette and type",
  "x-header-network": "X header · Orvyn",
  "x-header-arena": "X header · Arena",
  "og-card": "Link preview card",
  "github-social": "GitHub social card",
  "youtube-channel-art": "YouTube channel art",
  "browser-agentProfile": "Browser · Agent profile",
  "browser-chatAgent": "Browser · Chat with an agent",
  "browser-homeL": "Browser · Home (light)",
  "promo-social": "Social promo (22 s)",
  "promo-vertical": "Vertical promo (stories)",
  "logo-sting-square": "Logo sting (square)",
  "card-wen-race": "Race me card",
  "card-gm": "gm card",
  "card-gn": "gn card",
};
const TOPICS = {
  social: "Orvyn Social",
  messages: "Messages",
  tips: "Tips",
  communities: "Communities",
  agents: "Agents",
  arena: "The Arena",
  drones: "Robotics and drones",
  vyn: "Vyn",
  earn: "Earn",
  commerce: "Agent commerce on BNB Chain",
  nft: "NFTs",
  genesis: "Orvyn Genesis",
  launch: "Token launches",
  points: "Orvyn Points",
  "agent-earns": "Your agent earns",
  "agent-works": "Your agent works",
  "agent-trades": "Your agent trades",
  "agent-mail": "Your agent answers email",
  "agent-pays": "Your agent pays",
  "agent-posts": "Your agent has a voice",
  "agent-builds": "Your agent makes things",
  "agent-id": "Your agent has a name",
};
const VARIANT = { portrait: "Portrait", square: "Square", story: "Story" };

// what each folder is, in the hub
const SECTIONS = [
  {
    id: "brand",
    dir: "01 Brand",
    title: "Brand",
    blurb: "The mark, lockups, app icons, avatars and the brand sheets.",
  },
  {
    id: "banners",
    dir: "02 Social Banners",
    title: "Social banners",
    blurb: "Headers and cards, each at the platform's own size.",
  },
  {
    id: "posts",
    dir: "03 Posts",
    title: "Posts",
    blurb:
      "Twenty-two topics, each as portrait (1080×1350), square (1080×1080) and story (1080×1920): the product, and eight on what an agent does (earns, works, trades, answers email, pays, posts, makes things, has a name).",
  },
  {
    id: "mockups",
    dir: "04 Mockups",
    title: "Mockups",
    blurb: "Real Orvyn screens in phones and browser windows.",
  },
  {
    id: "arena",
    dir: "05 Arena",
    title: "Arena",
    blurb: "Key art for Ace, Kizuna and Orvyn TCG, the cast and the cards.",
  },
  {
    id: "wallpapers",
    dir: "06 Wallpapers",
    title: "Wallpapers",
    blurb: "4K desktop and phone wallpapers.",
  },
  {
    id: "motion",
    dir: "07 Motion",
    title: "Motion",
    blurb:
      "Logo stings, loops, promos and the Arena teaser, with poster frames.",
  },
  {
    id: "episodes",
    dir: "11 Episodes",
    title: "Episodes",
    blurb: "Our own animated shows: Welcome to Orvyn (the intro) and The Workshop, episode 0, each in 16:9 for YouTube and 9:16 for Shorts, with captions.",
  },
  {
    id: "article",
    dir: "12 X Article",
    title: "X article",
    blurb: "The article introducing Orvyn: ARTICLE.md has the text, where each picture and video goes, and a post to share it. Cover (5:2), seven graphics and five videos.",
  },
  {
    id: "fun",
    dir: "08 Stickers & Fun",
    title: "Stickers & fun",
    blurb:
      "Stickers for Telegram and Discord, profile pictures and greeting cards.",
  },
];
const FORMAT_ORDER = ["svg", "png", "jpg", "avif", "mp4", "gif", "vtt", "srt"];

function filesIn(dir) {
  return fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile() && !f.endsWith(".wav"))
    : [];
}

function buildSection(sec) {
  const items = new Map();
  const subdirs = [""].concat(
    fs
      .readdirSync(path.join(SRC, sec.dir))
      // rig-check: the episode engine's test frames, not for the team
      .filter((d) => fs.statSync(path.join(SRC, sec.dir, d)).isDirectory() && d !== "rig-check"),
  );
  for (const sub of subdirs) {
    for (const f of filesIn(path.join(SRC, sec.dir, sub))) {
      const ext = path.extname(f).slice(1).toLowerCase();
      let base = f.slice(0, -(ext.length + 1));
      const rel = [sec.id, sub, f].filter(Boolean).join("/");
      const at = put(path.join(SRC, sec.dir, sub, f), rel);
      let role = "file";
      if (
        base.endsWith(".srt") ||
        base.endsWith(".vtt") ||
        ext === "srt" ||
        ext === "vtt"
      ) {
        base = base.replace(/\.(srt|vtt)$/, "");
        role = "captions";
      }
      if ((sec.id === "motion" || sec.id === "episodes") && base.endsWith("-poster")) {
        base = base.slice(0, -7);
        role = "poster";
      }
      // posts: one item per topic, with its three shapes
      let key = `${sub}/${base}`;
      let variant = null;
      if (sec.id === "posts") {
        const m = base.match(/^(.*)-(portrait|square|story)$/);
        if (m) {
          key = m[1];
          variant = m[2];
        }
      }
      // icons: one item per colour, with its sizes
      if (sub === "icons") {
        const m = base.match(/^(orvyn-icon-[a-z]+)-(\d+)$/);
        if (m) {
          key = `icons/${m[1]}`;
          variant = m[2];
        }
      }
      if (!items.has(key))
        items.set(key, {
          key,
          sub,
          base: variant ? key.split("/").pop() : base,
          files: [],
          posters: [],
          captions: [],
        });
      const it = items.get(key);
      const entry = {
        fmt: ext,
        url: url(at),
        bytes: fs.statSync(path.join(SRC, sec.dir, sub, f)).size,
        variant,
      };
      if (role === "poster")
        it.posters.push({
          ...entry,
          dims: dims(path.join(SRC, sec.dir, sub, f)),
        });
      else if (role === "captions") it.captions.push(entry);
      else
        it.files.push({
          ...entry,
          dims: ["png", "jpg", "svg"].includes(ext)
            ? dims(path.join(SRC, sec.dir, sub, f))
            : null,
        });
    }
  }
  const out = [];
  for (const it of items.values()) {
    const order = (a, b) =>
      FORMAT_ORDER.indexOf(a.fmt) - FORMAT_ORDER.indexOf(b.fmt) ||
      (+a.variant || 0) - (+b.variant || 0);
    it.files.sort(order);
    const variants = [
      ...new Set(it.files.map((f) => f.variant).filter(Boolean)),
    ];
    const pick = (fs_) =>
      fs_.find((f) => f.fmt === "jpg") ??
      fs_.find((f) => f.fmt === "png") ??
      fs_.find((f) => f.fmt === "svg") ??
      fs_.find((f) => f.fmt === "avif");
    const isVideo = it.files.some((f) => f.fmt === "mp4");
    const preview = isVideo
      ? pick(it.posters)
      : pick(
          it.files.filter(
            (f) =>
              !variants.length ||
              f.variant ===
                (variants.includes("portrait")
                  ? "portrait"
                  : variants[variants.length - 1]),
          ),
        );
    const d = preview?.dims ?? it.files.find((f) => f.dims)?.dims ?? null;
    const base = it.base;
    const name =
      sec.id === "posts"
        ? (TOPICS[base] ?? title(base))
        : base.startsWith("orvyn-icon-")
          ? `App icon · ${title(base.replace("orvyn-icon-", ""))}`
          : (NAMES[base] ??
            title(
              base
                .replace(/^orvyn-/, "")
                .replace(/^(desktop|phone)-/, "")
                .replace(/^character-/, "")
                .replace(/^sticker-/, "")
                .replace(/^pfp-/, "")
                .replace(/^vyn-/, "Vyn "),
            ));
    // a group for the section's filter chips
    const group =
      sec.id === "brand"
        ? it.sub === "svg"
          ? "Vector (SVG)"
          : it.sub === "png"
            ? "Logo PNGs"
            : it.sub === "icons"
              ? "Icons and avatars"
              : "Brand sheets"
        : sec.id === "arena"
          ? base.startsWith("ace")
            ? "Ace"
            : base.startsWith("kizuna")
              ? "Kizuna"
              : base.startsWith("tcg")
                ? "Orvyn TCG"
                : "The cast"
          : sec.id === "wallpapers"
            ? base.startsWith("desktop")
              ? "Desktop 4K"
              : "Phone"
            : sec.id === "fun"
              ? base.startsWith("card")
                ? "Greeting cards"
                : base.startsWith("pfp")
                  ? "Profile pictures"
                  : base.startsWith("sticker")
                    ? "Cast stickers"
                    : "Vyn stickers"
              : sec.id === "mockups"
                ? base.startsWith("browser")
                  ? "Browser"
                  : base.startsWith("phone")
                    ? "Phones"
                    : "Apps and devices"
                : null;
    out.push({
      id: `${sec.id}:${it.key}`,
      title: name,
      group,
      kind: isVideo
        ? "video"
        : it.files.every((f) => f.fmt === "svg")
          ? "vector"
          : "image",
      preview: preview?.url ?? null,
      // logos with transparency sit on the ground they're drawn for: white ones on ink, the rest on paper
      ground:
        sec.id === "brand" &&
        (it.sub === "svg" || it.sub === "png") &&
        !base.startsWith("orvyn-icon")
          ? /white|sky/.test(base)
            ? "ink"
            : "paper"
          : null,
      dims: d,
      variants: variants.length
        ? variants.map((v) => ({ id: v, label: VARIANT[v] ?? `${v} px` }))
        : null,
      files: it.files.map(({ fmt, url, bytes, variant, dims }) => ({
        fmt,
        url,
        bytes,
        variant,
        dims,
      })),
      posters: it.posters.map(({ fmt, url, bytes }) => ({ fmt, url, bytes })),
      captions: it.captions.map(({ fmt, url, bytes }) => ({ fmt, url, bytes })),
    });
  }
  const groupOrder = (g) =>
    ({
      "Brand sheets": 0,
      "Vector (SVG)": 1,
      "Logo PNGs": 2,
      "Icons and avatars": 3,
    })[g] ?? 9;
  out.sort(
    (a, b) =>
      groupOrder(a.group) - groupOrder(b.group) ||
      (a.group ?? "").localeCompare(b.group ?? "") ||
      a.title.localeCompare(b.title),
  );
  return { id: sec.id, title: sec.title, blurb: sec.blurb, items: out };
}

// ---------- the post calendar ----------
function csv(text) {
  const rows = [];
  let row = [],
    cell = "",
    q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
function calendar(sections) {
  const dir = path.join(SRC, "09 Post Calendar");
  for (const f of filesIn(dir)) put(path.join(dir, f), `calendar/${f}`);
  const rows = csv(
    fs
      .readFileSync(path.join(dir, "post-calendar.csv"), "utf8")
      .replace(/^\uFEFF/, ""),
  );
  const [head, ...body] = rows;
  const col = (n) => head.indexOf(n);
  const byFile = new Map();
  for (const s of sections)
    for (const it of s.items)
      for (const f of it.files) byFile.set(decodeURIComponent(f.url), it.id);
  const secDir = Object.fromEntries(SECTIONS.map((s) => [s.dir, s.id]));
  return {
    sheet: {
      csv: url("calendar/post-calendar.csv"),
      md: url("calendar/post-calendar.md"),
      image: url("calendar/post-calendar.jpg"),
    },
    posts: body.map((r) => {
      const file = r[col("File")];
      const [d0, ...rest] = file.split("/");
      const rel = secDir[d0] ? `/mmedia/${secDir[d0]}/${rest.join("/")}` : null;
      return {
        date: r[col("Date")],
        day: r[col("Day")],
        time: r[col("Time (UTC)")],
        channels: r[col("Channels")]
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean),
        theme: r[col("Theme")],
        file,
        item: rel ? (byFile.get(rel) ?? null) : null,
        caption: r[col("Caption")],
      };
    }),
  };
}

// ---------- Orvyn Genesis ----------
function genesis() {
  const g = path.join(SRC, "10 Orvyn Genesis");
  const ids = fs
    .readdirSync(path.join(g, "metadata"))
    .filter((f) => /^\d+\.json$/.test(f))
    .map((f) => +f.slice(0, -5))
    .sort((a, b) => a - b);
  const traits = [];
  const values = {};
  const pieces = ids.map((id) => {
    const m = JSON.parse(
      fs.readFileSync(path.join(g, "metadata", `${id}.json`), "utf8"),
    );
    const row = [];
    for (const a of m.attributes) {
      let t = traits.indexOf(a.trait_type);
      if (t < 0) {
        traits.push(a.trait_type);
        values[a.trait_type] = [];
        t = traits.length - 1;
      }
      let v = values[a.trait_type].indexOf(a.value);
      if (v < 0) {
        values[a.trait_type].push(a.value);
        v = values[a.trait_type].length - 1;
      }
      row[t] = v;
    }
    return { id, name: m.name, row };
  });
  // counts → a rarity score (rarer traits score higher) and a rank
  const counts = traits.map((t) => values[t].map(() => 0));
  for (const p of pieces)
    p.row.forEach((v, t) => v !== undefined && counts[t][v]++);
  for (const p of pieces)
    p.score = traits.reduce(
      (s, _, t) =>
        p.row[t] === undefined ? s : s + pieces.length / counts[t][p.row[t]],
      0,
    );
  [...pieces]
    .sort((a, b) => b.score - a.score)
    .forEach((p, i) => (p.rank = i + 1));

  // previews: one ffmpeg run over the whole numbered sequence, only when some are missing
  const out = path.join(PUB, "genesis");
  fs.mkdirSync(out, { recursive: true });
  const missing = ids.filter(
    (id) => !fs.existsSync(path.join(out, `${id}.jpg`)),
  );
  if (missing.length) {
    console.log(`genesis: making ${missing.length} previews…`);
    execFileSync(
      FFMPEG,
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-start_number",
        String(ids[0]),
        "-i",
        path.join(g, "images", "%d.png"),
        "-vf",
        "scale=480:-1:flags=lanczos",
        "-q:v",
        "4",
        "-start_number",
        String(ids[0]),
        path.join(out, "%d.jpg"),
      ],
      { stdio: "inherit" },
    );
  }
  const collection = JSON.parse(
    fs.readFileSync(path.join(g, "collection.json"), "utf8"),
  );
  const data = {
    name: collection.name,
    description: collection.description,
    total: pieces.length,
    traits,
    values: traits.map((t) => values[t]),
    counts,
    pieces: pieces.map((p) => [
      p.id,
      p.rank,
      ...traits.map((_, t) => p.row[t] ?? -1),
    ]),
  };
  fs.writeFileSync(path.join(PUB, "genesis.json"), JSON.stringify(data));
  put(path.join(g, "rarity.csv"), "genesis-rarity.csv");
  return {
    total: pieces.length,
    traits: traits.length,
    json: "/mmedia/genesis.json",
    rarity: "/mmedia/genesis-rarity.csv",
    previews: "/mmedia/genesis/",
  };
}

// ---------- packs ----------
function zip(name, dirs) {
  const tar = ["C:/Windows/System32/tar.exe", "/usr/bin/bsdtar"].find((p) =>
    fs.existsSync(p),
  );
  const dest = path.join(PUB, name);
  if (!tar) return null;
  if (fs.existsSync(dest)) fs.rmSync(dest);
  execFileSync(tar, ["-a", "-c", "-f", dest, "-C", PUB, ...dirs]);
  return { url: url(name), bytes: fs.statSync(dest).size };
}

const sections = SECTIONS.map(buildSection);
const cal = calendar(sections);
// The Genesis gallery stays out of the hub until the collection is revealed: the hub is open to
// anyone with the link. Set MMEDIA_GENESIS=1 to put it back.
const GENESIS_OPEN = process.env.MMEDIA_GENESIS === "1";
const gen = GENESIS_OPEN ? genesis() : null;
if (!GENESIS_OPEN)
  for (const f of ["genesis", "genesis.json", "genesis-rarity.csv"])
    fs.rmSync(path.join(PUB, f), { recursive: true, force: true });
const packs = {
  brand: zip("orvyn-brand-pack.zip", ["brand/svg", "brand/png", "brand/icons"]),
  stickers: zip("orvyn-sticker-pack.zip", ["fun"]),
};
fs.mkdirSync(path.dirname(KIT), { recursive: true });
fs.writeFileSync(
  KIT,
  JSON.stringify({
    built: new Date().toISOString().slice(0, 10),
    sections,
    calendar: cal,
    genesis: gen,
    packs,
  }),
);
const n = sections.reduce((s, x) => s + x.items.length, 0);
console.log(
  `mmedia: ${n} items in ${sections.length} sections, ${cal.posts.length} calendar posts, ${gen ? `${gen.total} Genesis pieces` : "Genesis held back"}; ${copied} files copied`,
);
