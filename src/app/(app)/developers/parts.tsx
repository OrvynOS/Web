"use client";

import { redirectProblem, SCOPES } from "./lib";

/** Redirect URIs as an editable list, each checked as you type. */
export function RedirectList({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const set = (i: number, v: string) => onChange(value.map((x, j) => (j === i ? v : x)));
  return (
    <div className="dev-uris">
      {value.map((u, i) => {
        const problem = redirectProblem(u);
        return (
          <div key={i} className="dev-uri">
            <input value={u} onChange={(e) => set(i, e.target.value)} placeholder={i === 0 ? "https://yourapp.example/auth/callback" : "http://localhost:3000/auth/callback"} className={problem ? "bad" : ""} aria-invalid={!!problem} spellCheck={false} />
            {value.length > 1 && (
              <button type="button" className="btn btn-sm" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Remove this redirect URI">
                Remove
              </button>
            )}
            {problem && <small className="error">{problem}</small>}
          </div>
        );
      })}
      {value.length < 10 && (
        <div>
          <button type="button" className="btn btn-sm" onClick={() => onChange([...value, ""])}>
            Add another
          </button>
        </div>
      )}
    </div>
  );
}

/** Scopes as checkboxes with what each one shares; sign-in (openid) is always on. */
export function ScopePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((s) => s !== id) : [...value, id]);
  return (
    <div className="dev-scopes">
      {SCOPES.map((s) => (
        <label key={s.id} className={`dev-scope${value.includes(s.id) ? " on" : ""}`}>
          <input type="checkbox" checked={s.required || value.includes(s.id)} disabled={s.required} onChange={() => toggle(s.id)} />
          <span>
            <b>
              {s.label} <code>{s.id}</code>
            </b>
            <small>{s.detail}</small>
          </span>
        </label>
      ))}
    </div>
  );
}
