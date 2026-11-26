"use client";

import type { SettingField, SettingsValues } from "./types";

/** Renders a plugin's declarative settings. The server validates the same spec. */
export function SettingsForm({
  fields,
  values,
  onChange,
  idPrefix,
}: {
  fields: SettingField[];
  values: SettingsValues;
  onChange: (values: SettingsValues) => void;
  idPrefix: string;
}) {
  if (fields.length === 0) return <p className="faint" style={{ margin: 0 }}>No settings.</p>;
  const set = (key: string, value: SettingsValues[string]) => onChange({ ...values, [key]: value });

  return (
    <div className="row">
      {fields.map((f) => {
        const id = `${idPrefix}-${f.key}`;
        const value = values[f.key] ?? f.default;
        const label = (
          <label htmlFor={id}>
            {f.label}
            {f.type === "number" && f.unit ? ` (${f.unit})` : ""}
          </label>
        );
        let input;
        switch (f.type) {
          case "number":
            input = (
              <input id={id} type="number" min={f.min} max={f.max} step={f.step ?? "any"} value={String(value)} onChange={(e) => set(f.key, e.target.value === "" ? f.default : Number(e.target.value))} />
            );
            break;
          case "boolean":
            return (
              <div key={f.key} className="field" style={{ flexDirection: "row", alignItems: "center", gap: 8 }} title={f.help}>
                <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => set(f.key, e.target.checked)} style={{ width: "auto" }} />
                {label}
              </div>
            );
          case "text":
            input = f.multiline ? (
              <textarea id={id} maxLength={f.maxLength} value={String(value)} onChange={(e) => set(f.key, e.target.value)} />
            ) : (
              <input id={id} maxLength={f.maxLength} value={String(value)} onChange={(e) => set(f.key, e.target.value)} />
            );
            break;
          case "list":
            input = (
              <input
                id={id}
                value={(value as string[]).join(", ")}
                placeholder="comma separated"
                onChange={(e) =>
                  set(
                    f.key,
                    e.target.value
                      .split(/[\s,]+/)
                      .filter(Boolean)
                      .map((v) => (f.uppercase ? v.toUpperCase() : v)),
                  )
                }
              />
            );
            break;
          case "select":
            input = (
              <select id={id} value={String(value)} onChange={(e) => set(f.key, e.target.value)}>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            );
            break;
        }
        return (
          <div key={f.key} className="field" style={{ marginBottom: 0 }}>
            {label}
            {input}
            {f.help && <span className="faint">{f.help}</span>}
          </div>
        );
      })}
    </div>
  );
}
