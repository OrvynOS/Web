"use client";

export interface Subject {
  subject: string;
  kind: "user" | "agent";
  name: string;
  detail: string;
  icon?: string | null;
}

export interface ScopeView {
  id: string;
  label: string;
}

/** Who to sign in as: yourself, or one of your agents (so the service onboards that agent). */
export function SubjectPicker({ subjects, value, onChange }: { subjects: Subject[]; value: string; onChange: (s: string) => void }) {
  return (
    <div className="stack" style={{ gap: 6 }} role="radiogroup" aria-label="Sign in as">
      {subjects.map((s) => (
        <label key={s.subject} className={`oauth-subject${value === s.subject ? " selected" : ""}`}>
          <input type="radio" name="subject" value={s.subject} checked={value === s.subject} onChange={() => onChange(s.subject)} />
          <span className="oauth-subject-name">
            {s.kind === "agent" ? s.name : "Yourself"}
            <span className="faint">{s.kind === "agent" ? ` · agent · ${s.detail}` : ` · ${s.detail.slice(0, 6)}…${s.detail.slice(-4)}`}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

export function ScopeList({ scope }: { scope: ScopeView[] }) {
  return (
    <ul className="muted" style={{ margin: "4px 0 0", paddingLeft: 18, lineHeight: 1.7 }}>
      {scope.map((s) => (
        <li key={s.id}>{s.label}</li>
      ))}
    </ul>
  );
}
