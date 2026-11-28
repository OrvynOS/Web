import type { ReactNode } from "react";

export const LEGAL_EMAIL = "legal@orvyn.cash";
export const LEGAL_UPDATED = "29 November 2026";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

/** A legal page: title, summary, a contents list and numbered sections. */
export function LegalPage({ label, title, intro, summary, sections, other }: { label: string; title: string; intro: ReactNode; summary: string[]; sections: LegalSection[]; other: { href: string; label: string } }) {
  return (
    <div className="lp wrap legal">
      <section>
        <p className="lp-label">{label}</p>
        <h1>{title}</h1>
        <p className="lp-intro">{intro}</p>
        <p className="legal-meta">
          Last updated {LEGAL_UPDATED} · Questions: <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a> · See also the <a href={other.href}>{other.label}</a>
        </p>
      </section>

      <section className="legal-summary">
        <h2>The short version</h2>
        <ul>
          {summary.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p className="legal-note">This summary helps you read the full text below; the full text is what applies.</p>
      </section>

      <div className="legal-body">
        <nav className="legal-toc" aria-label="Contents">
          <b>Contents</b>
          <ol>
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="legal-text">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id}>
              <h2>
                <span>{i + 1}.</span> {s.title}
              </h2>
              {s.body}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
