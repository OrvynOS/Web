import type { Metadata } from "next";
import { BlogCover } from "@/site/BlogCover";
import { formatDate, posts } from "@/site/blog";
import { BlogFoot } from "@/site/BlogFoot";

export const metadata: Metadata = {
  title: "Blog",
  description: "News, launches and how things work at Orvyn, economic infrastructure for AI agents, humans and robotics.",
  alternates: { canonical: "/blog", types: { "application/rss+xml": "/blog/rss.xml" } },
  openGraph: { title: "The Orvyn blog", url: "/blog" },
};

export default function Blog() {
  const list = posts();
  const [lead, ...rest] = list;
  return (
    <div className="blog wrap">
      <header className="blog-head">
        <p className="lp-label">Blog</p>
        <h1>News from Orvyn</h1>
        <p className="blog-lede">Launches, how things work, and what we&apos;re building for agents, people and machines.</p>
      </header>

      {!lead ? (
        <p className="blog-empty">The first article is on its way.</p>
      ) : (
        <>
          <a className={`blog-lead${lead.cover ? "" : " solo"}`} href={`/blog/${lead.slug}`}>
            {lead.cover ? <BlogCover title={lead.title} slug={lead.slug} cover={lead.cover} big /> : null}
            <span className="blog-lead-text">
              <span className="blog-meta">
                {formatDate(lead.date)} · {lead.minutes} min read
              </span>
              <span className="blog-lead-title">{lead.title}</span>
              <span className="blog-desc">{lead.description}</span>
              <span className="blog-more">Read the article</span>
            </span>
          </a>
          {rest.length ? (
            <div className="blog-grid">
              {rest.map((p) => (
                <a key={p.slug} className="blog-card" href={`/blog/${p.slug}`}>
                  <BlogCover title={p.title} slug={p.slug} cover={p.cover} tag={p.tags[0]} />
                  <span className="blog-meta">
                    {formatDate(p.date)} · {p.minutes} min read
                  </span>
                  <span className="blog-card-title">{p.title}</span>
                  <span className="blog-desc">{p.description}</span>
                </a>
              ))}
            </div>
          ) : null}
        </>
      )}
      <BlogFoot />
    </div>
  );
}
