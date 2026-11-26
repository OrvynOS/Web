"use client";

import { Fragment, useState, type ReactNode } from "react";

/**
 * Model replies as Markdown, rendered to React elements (never HTML): code blocks with a copy
 * button, inline code, bold, italics, links (http/https only), headings, lists, quotes and tables.
 */
export function Markdown({ text }: { text: string }) {
  return <div className="md">{blocks(text)}</div>;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="md-code">
      <div className="md-code-head">
        <span>{lang || "code"}</span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(code).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            });
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function inline(text: string, key = ""): ReactNode[] {
  const out: ReactNode[] = [];
  // code | bold | italic | link
  const re = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(\*[^*\s][^*\n]*\*)|(_[^_\s][^_\n]*_)|(\[[^\]\n]+\]\((https?:\/\/[^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    const s = m[0];
    if (m[1]) out.push(<code key={k}>{s.slice(1, -1)}</code>);
    else if (m[2] || m[3]) out.push(<b key={k}>{inline(s.slice(2, -2), k)}</b>);
    else if (m[4] || m[5]) out.push(<i key={k}>{inline(s.slice(1, -1), k)}</i>);
    else if (m[6]) {
      const label = s.slice(1, s.indexOf("]("));
      out.push(
        <a key={k} href={m[7]} target="_blank" rel="noreferrer noopener" className="link">
          {label}
        </a>,
      );
    }
    last = m.index + s.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function lines(ls: string[], key: string) {
  return ls.map((l, i) => (
    <Fragment key={`${key}-${i}`}>
      {i > 0 && <br />}
      {inline(l, `${key}-${i}`)}
    </Fragment>
  ));
}

function table(rows: string[], key: string) {
  const cells = (r: string) => r.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|").map((c) => c.trim());
  const [head, , ...body] = rows;
  return (
    <div className="md-table" key={key}>
      <table>
        <thead>
          <tr>{cells(head).map((c, i) => <th key={i}>{inline(c, `${key}-h${i}`)}</th>)}</tr>
        </thead>
        <tbody>
          {body.map((r, j) => (
            <tr key={j}>{cells(r).map((c, i) => <td key={i}>{inline(c, `${key}-${j}-${i}`)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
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
      i++; // closing fence (or end: still streaming)
      out.push(<CodeBlock key={key} lang={fence[2]} code={body.join("\n")} />);
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const Tag = (["h3", "h3", "h4", "h5"] as const)[h[1].length - 1];
      out.push(<Tag key={key}>{inline(h[2], key)}</Tag>);
      i++;
      continue;
    }
    if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(line)) {
      out.push(<hr key={key} />);
      i++;
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < src.length && /^\s*\|?\s*:?-{2,}/.test(src[i + 1])) {
      const rows: string[] = [];
      while (i < src.length && /^\s*\|.*\|\s*$/.test(src[i])) rows.push(src[i++]);
      out.push(table(rows, key));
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
    while (i < src.length && src[i].trim() && !/^\s*(```|~~~|#{1,4}\s|>|[-*+]\s|\d+[.)]\s)/.test(src[i])) para.push(src[i++]);
    if (!para.length) para.push(src[i++]);
    out.push(<p key={key}>{lines(para, key)}</p>);
  }
  return out;
}
