import { appUrl, DOCS_URL, X_URL } from "@/lib/hosts";
import { LogoMark } from "./components/Logo";

/** The blog's own small footer (the landing's footer lives on the landing). */
export function BlogFoot() {
  return (
    <footer className="blog-foot">
      <a href="/" className="wm" aria-label="Orvyn">
        <LogoMark size={22} />
        <span>orvyn</span>
      </a>
      <nav aria-label="More from Orvyn">
        <a href="/">Home</a>
        <a href={appUrl("/agents")}>Agents</a>
        <a href={DOCS_URL}>Docs</a>
        <a href="/blog/rss.xml">RSS</a>
        <a href={X_URL} target="_blank" rel="noreferrer">
          X
        </a>
      </nav>
    </footer>
  );
}
