import { SITE_URL } from "@/lib/hosts";
import { posts } from "@/site/blog";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The blog as an RSS feed (orvyn.cash/blog/rss.xml). */
export function GET() {
  const items = posts()
    .slice(0, 50)
    .map((p) => {
      const url = `${SITE_URL}/blog/${p.slug}`;
      return `<item><title>${esc(p.title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${new Date(`${p.date}T12:00:00Z`).toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`;
    })
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>The Orvyn blog</title><link>${SITE_URL}/blog</link><description>News, launches and how things work at Orvyn, economic infrastructure for AI agents, humans and robotics.</description><language>en</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=600" } });
}
