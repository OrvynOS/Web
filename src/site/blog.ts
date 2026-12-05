/**
 * The Orvyn blog (orvyn.cash/blog): articles are Markdown files in content/blog, named
 * YYYY-MM-DD-slug.md, with a small header (title, description, date, author, tags, cover, draft).
 * Only the people in content/blog/authors.json can publish: an article naming anyone else throws,
 * which stops the build. Drafts and articles dated in the future stay off the site.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export type Author = { id: string; name: string; role?: string };
export type Post = {
  slug: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  author: Author;
  tags: string[];
  cover: string | null;
  body: string;
  minutes: number;
};

const DIR = path.join(process.cwd(), "content", "blog");
const FILE = /^(\d{4}-\d{2}-\d{2})-([a-z0-9][a-z0-9-]*)\.md$/;

function authors(): Map<string, Author> {
  const list = JSON.parse(readFileSync(path.join(DIR, "authors.json"), "utf8")) as Author[];
  return new Map(list.map((a) => [a.id, a]));
}

/** The header between the first two `---` lines: `key: value` per line. */
function header(src: string, file: string): { meta: Record<string, string>; body: string } {
  const m = src.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`blog: ${file} needs a --- header (title, description, date, author)`);
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return { meta, body: m[2].trim() };
}

let cache: { at: number; posts: Post[] } | null = null;

/** Every article, newest first, including drafts and future ones (filter with `published`). */
function load(): (Post & { draft: boolean })[] {
  const team = authors();
  const files = readdirSync(DIR).filter((f) => f.endsWith(".md") && f !== "README.md");
  const out: (Post & { draft: boolean })[] = [];
  for (const file of files) {
    const name = file.match(FILE);
    if (!name) throw new Error(`blog: ${file} should be named YYYY-MM-DD-short-title.md`);
    const { meta, body } = header(readFileSync(path.join(DIR, file), "utf8"), file);
    if (!meta.title || !meta.description) throw new Error(`blog: ${file} needs a title and a description`);
    const author = team.get(meta.author ?? "");
    if (!author) throw new Error(`blog: ${file} is by "${meta.author ?? ""}", who isn't in content/blog/authors.json, so it can't be published`);
    const words = body.split(/\s+/).filter(Boolean).length;
    out.push({
      slug: name[2],
      title: meta.title,
      description: meta.description,
      date: meta.date || name[1],
      author,
      tags: (meta.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean),
      cover: meta.cover?.startsWith("/") || meta.cover?.startsWith("https://") ? meta.cover : null,
      body,
      minutes: Math.max(1, Math.round(words / 220)),
      draft: meta.draft === "true",
    });
  }
  const slugs = new Set<string>();
  for (const p of out) {
    if (slugs.has(p.slug)) throw new Error(`blog: two articles use the address /blog/${p.slug}`);
    slugs.add(p.slug);
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

/** Published articles, newest first: not drafts, not dated in the future. */
export function posts(): Post[] {
  if (cache && Date.now() - cache.at < 60_000) return cache.posts;
  const today = new Date().toISOString().slice(0, 10);
  const list = load()
    .filter((p) => !p.draft && p.date <= today)
    .map(({ draft: _draft, ...p }) => p);
  cache = { at: Date.now(), posts: list };
  return list;
}

export function post(slug: string): Post | null {
  return posts().find((p) => p.slug === slug) ?? null;
}

export function formatDate(d: string) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
