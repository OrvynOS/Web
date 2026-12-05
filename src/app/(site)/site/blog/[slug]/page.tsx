import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE_URL } from "@/lib/hosts";
import { BlogArticle, outline } from "@/site/BlogArticle";
import { BlogCover } from "@/site/BlogCover";
import { BlogFoot } from "@/site/BlogFoot";
import { formatDate, post, posts } from "@/site/blog";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return posts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = post((await params).slug);
  if (!p) return { title: "Not found" };
  const url = `/blog/${p.slug}`;
  return {
    title: p.title,
    description: p.description,
    alternates: { canonical: url },
    authors: [{ name: p.author.name }],
    openGraph: { type: "article", title: p.title, description: p.description, url, publishedTime: p.date, ...(p.cover ? { images: [{ url: p.cover }] } : {}) },
    twitter: { card: "summary_large_image", title: p.title, description: p.description, ...(p.cover ? { images: [p.cover] } : {}) },
  };
}

export default async function Article({ params }: Props) {
  const p = post((await params).slug);
  if (!p) notFound();
  const toc = outline(p.body);
  const more = posts()
    .filter((x) => x.slug !== p.slug)
    .slice(0, 2);
  const share = `https://x.com/intent/post?text=${encodeURIComponent(p.title)}&url=${encodeURIComponent(`${SITE_URL}/blog/${p.slug}`)}`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: p.title,
    description: p.description,
    datePublished: p.date,
    author: { "@type": "Organization", name: p.author.name },
    publisher: { "@type": "Organization", name: "Orvyn", url: SITE_URL },
    mainEntityOfPage: `${SITE_URL}/blog/${p.slug}`,
  };
  return (
    <article className="blog wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <a className="blog-back" href="/blog">
        ← All articles
      </a>
      <header className="post-head">
        {p.tags.length ? (
          <span className="post-tags">
            {p.tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </span>
        ) : null}
        <h1>{p.title}</h1>
        <p className="post-desc">{p.description}</p>
        <p className="blog-meta">
          {p.author.name} · {formatDate(p.date)} · {p.minutes} min read
        </p>
      </header>
      {p.cover ? <BlogCover title={p.title} slug={p.slug} cover={p.cover} big /> : null}
      <div className="post-layout">
        <BlogArticle body={p.body} />
        <aside className="post-side">
          {toc.length > 1 ? (
            <nav aria-label="In this article">
              <b>In this article</b>
              {toc.map((t) => (
                <a key={t.id} href={`#${t.id}`}>
                  {t.text}
                </a>
              ))}
            </nav>
          ) : null}
          <a className="pill pill-ink pill-sm" href={share} target="_blank" rel="noreferrer">
            Share on X
          </a>
        </aside>
      </div>
      {more.length ? (
        <section className="post-more">
          <h2>More from the blog</h2>
          <div className="blog-grid">
            {more.map((x) => (
              <a key={x.slug} className="blog-card" href={`/blog/${x.slug}`}>
                <BlogCover title={x.title} slug={x.slug} cover={x.cover} tag={x.tags[0]} />
                <span className="blog-meta">{formatDate(x.date)}</span>
                <span className="blog-card-title">{x.title}</span>
              </a>
            ))}
          </div>
        </section>
      ) : null}
      <BlogFoot />
    </article>
  );
}
