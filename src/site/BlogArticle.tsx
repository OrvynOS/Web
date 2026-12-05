import { Fragment, type ReactNode } from "react";

/**
 * A blog article's Markdown, rendered on the server to React elements (never raw HTML): ## and ###
 * headings with anchors, paragraphs, bold, italics, code, links (internal ones stay in the tab),
 * images with captions, lists, quotes, tables and code blocks. A `---` line is a pause in the
 * article, shown as space, never a rule.
 */
export function BlogArticle({ body }: { body: string }) {
  return <div className="post-body">{blocks(body)}</div>;
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[`*_]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function safeHref(href: string) {
  return /^https?:\/\//.test(href) || href.startsWith("/") || href.startsWith("#") || href.startsWith("mailto:") ? href : null;
}

function inline(text: string, key = ""): ReactNode[] {
  const out: ReactNode[] = [];
  // code | bold | italic | link
  const re = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(\*[^*\s][^*\n]*\*)|(_[^_\s][^_\n]*_)|(\[[^\]\n]+\]\(([^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    const s = m[0];
    if (m[1]) out.push(<code key={k}>{s.slice(1, -1)}</code>);
    else if (m[2] || m[3]) out.push(<strong key={k}>{inline(s.slice(2, -2), k)}</strong>);
    else if (m[4] || m[5]) out.push(<em key={k}>{inline(s.slice(1, -1), k)}</em>);
    else if (m[6]) {
      const label = s.slice(1, s.indexOf("]("));
      const href = safeHref(m[7]);
      if (!href) out.push(label);
      else {
        const external = /^https?:\/\//.test(href) && !/^https:\/\/([a-z0-9-]+\.)*orvyn\.cash/.test(href);
        out.push(
          <a key={k} href={href} {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}>
            {inline(label, k)}
          </a>,
        );
      }
    }
    last = m.index + s.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function lines(ls: string[], key: string) {
  return ls.map((l, i) => (
    <Fragment key={`${key}-${i}`}>
      {i > 0 && " "}
      {inline(l, `${key}-${i}`)}
    </Fragment>
  ));
}

function blocks(text: string): ReactNode[] {
  const src = text.replace(/\r\n/g, "\n").split("\n");
  const out: ReactNode[] = [];
  let i = 0;
  let n = 0;
  while (i < src.length) {
    const line = src[i];
    const key = `b${n++}`;
    const fence = line.match(/^\s*(```|~~~)\s*([\w+#.-]*)/);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < src.length && !src[i].trim().startsWith(fence[1])) body.push(src[i++]);
      i++;
      out.push(
        <pre key={key} className="post-code" data-lang={fence[2] || undefined}>
          <code>{body.join("\n")}</code>
        </pre>,
      );
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = Math.min(4, Math.max(2, h[1].length));
      const Tag = (`h${level}` as "h2" | "h3" | "h4");
      const id = slugify(h[2]);
      out.push(
        <Tag key={key} id={id}>
          {inline(h[2], key)}
        </Tag>,
      );
      i++;
      continue;
    }
    if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(line)) {
      out.push(<div key={key} className="post-pause" aria-hidden />);
      i++;
      continue;
    }
    const img = line.match(/^\s*!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)\s*$/);
    if (img) {
      const src2 = safeHref(img[2]);
      if (src2) {
        out.push(
          <figure key={key}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src2} alt={img[1]} loading="lazy" />
            {img[3] ? <figcaption>{img[3]}</figcaption> : null}
          </figure>,
        );
      }
      i++;
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < src.length && /^\s*\|?\s*:?-{2,}/.test(src[i + 1])) {
      const rows: string[] = [];
      while (i < src.length && /^\s*\|.*\|\s*$/.test(src[i])) rows.push(src[i++]);
      const cells = (r: string) => r.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|").map((c) => c.trim());
      const [head, , ...body] = rows;
      out.push(
        <div className="post-table" key={key}>
          <table>
            <thead>
              <tr>{cells(head).map((c, j) => <th key={j}>{inline(c, `${key}-h${j}`)}</th>)}</tr>
            </thead>
            <tbody>
              {body.map((r, j) => (
                <tr key={j}>{cells(r).map((c, k) => <td key={k}>{inline(c, `${key}-${j}-${k}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^\s*>/.test(line)) {
      const q: string[] = [];
      while (i < src.length && /^\s*>/.test(src[i])) q.push(src[i++].replace(/^\s*>\s?/, ""));
      out.push(<blockquote key={key}>{lines(q, key)}</blockquote>);
      continue;
    }
    const bullet = /^\s*[-*+]\s+/;
    const ordered = /^\s*\d+[.)]\s+/;
    if (bullet.test(line) || ordered.test(line)) {
      const isOrdered = ordered.test(line);
      const re = isOrdered ? ordered : bullet;
      const items: string[][] = [];
      while (i < src.length && (re.test(src[i]) || (items.length && /^\s{2,}\S/.test(src[i])))) {
        if (re.test(src[i])) items.push([src[i].replace(re, "")]);
        else items[items.length - 1].push(src[i].trim());
        i++;
      }
      const List = isOrdered ? "ol" : "ul";
      out.push(
        <List key={key}>
          {items.map((it, j) => (
            <li key={j}>{lines(it, `${key}-${j}`)}</li>
          ))}
        </List>,
      );
      continue;
    }
    const para: string[] = [];
    while (i < src.length && src[i].trim() && !/^\s*(```|~~~|#{1,4}\s|>|[-*+]\s|\d+[.)]\s|!\[)/.test(src[i])) para.push(src[i++]);
    if (!para.length) para.push(src[i++]);
    out.push(<p key={key}>{lines(para, key)}</p>);
  }
  return out;
}

/** Headings for the article's contents list. */
export function outline(body: string) {
  return body
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.match(/^##\s+(.*)$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ id: slugify(m[1]), text: m[1].replace(/[`*_]/g, "") }));
}
