"use client";

import { CapabilityCard } from "./CapabilityCard";
import { SettingsForm } from "./SettingsForm";
import { GROUPS, NEEDS, shareOf, type CatalogEntry, type SettingsValues } from "./types";

/** A change to what a new agent starts with. */
export interface Choice {
  id: string;
  config: SettingsValues;
  on: boolean;
}

/** What a new agent will have, with the owner's changes. */
export function withChoices(catalog: CatalogEntry[], value: Choice[]): Choice[] {
  return catalog.map((c) => {
    const v = value.find((x) => x.id === c.id);
    return v ? { ...v, config: { ...c.defaults, ...v.config } } : { id: c.id, config: c.defaults, on: c.start !== "asks" };
  });
}

/** Percent of income set aside for what's on. */
export const incomeShare = (all: Choice[]) => all.reduce((sum, c) => sum + (c.on ? shareOf(c.config) : 0), 0);

/** Every agent has every capability. Here its owner can change limits, turn some off, and turn on the
 *  ones that wait for them. Only changes are kept. */
export function CapabilityPicker({ catalog, value, onChange }: { catalog: CatalogEntry[]; value: Choice[]; onChange: (v: Choice[]) => void }) {
  const all = withChoices(catalog, value);
  const get = (id: string) => all.find((c) => c.id === id);

  function change(id: string, patch: Partial<Choice>) {
    const changes = new Map<string, Choice>([[id, { ...get(id)!, ...patch }]]);
    // Turning one off also turns off what needs it, and the other way round.
    if (patch.on === false) for (const [x, needs] of Object.entries(NEEDS)) if (needs === id && get(x)?.on) changes.set(x, { ...get(x)!, on: false });
    const needed = NEEDS[id];
    if (patch.on && needed && get(needed) && !get(needed)!.on) changes.set(needed, { ...get(needed)!, on: true });
    onChange([...value.filter((v) => !changes.has(v.id)), ...changes.values()]);
  }

  const share = incomeShare(all);
  return (
    <div className="stack" style={{ gap: 20 }}>
      {GROUPS.map((g) => {
        const list = catalog.filter((c) => c.start === g.start);
        if (list.length === 0) return null;
        const cards = (
          <div className="grid grid-plugins">
            {list.map((c) => {
              const mine = get(c.id)!;
              return (
                <CapabilityCard
                  key={c.id}
                  capability={c}
                  action={
                    <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                      <input type="checkbox" aria-label={c.name} checked={mine.on} onChange={(e) => change(c.id, { on: e.target.checked })} style={{ width: "auto" }} />
                      {mine.on ? "On" : "Off"}
                    </label>
                  }
                >
                  {mine.on && c.settings.length > 0 && (
                    <details open={g.start === "asks"}>
                      <summary className="faint" style={{ cursor: "pointer" }}>
                        {g.start === "acts" ? "Limits and settings" : "Settings"}
                      </summary>
                      <div style={{ marginTop: 10 }}>
                        <SettingsForm fields={c.settings} values={mine.config} onChange={(config) => change(c.id, { config })} idPrefix={`pick-${c.id}`} />
                      </div>
                    </details>
                  )}
                </CapabilityCard>
              );
            })}
          </div>
        );
        const on = list.filter((c) => get(c.id)!.on).length;
        return (
          <section key={g.start} className="stack" style={{ gap: 10 }} aria-label={g.title}>
            <div>
              <h3 style={{ margin: 0 }}>
                {g.title} <span className="faint">{on} of {list.length} on</span>
              </h3>
              <p className="faint" style={{ margin: "4px 0 0" }}>{g.blurb}</p>
            </div>
            {g.start === "on" ? (
              <details>
                <summary style={{ cursor: "pointer" }}>Show all {list.length}</summary>
                <div style={{ marginTop: 12 }}>{cards}</div>
              </details>
            ) : (
              cards
            )}
          </section>
        );
      })}
      {share > 0 && (
        <p className={share > 100 ? "error" : "faint"} style={{ margin: 0 }}>
          {share > 100 ? `These would set aside ${share}% of the agent's income. Lower their income shares to 100% or less in total.` : `${share}% of the agent's token income is set aside as budgets for these. The other ${100 - share}% stays free. You can withdraw all of it.`}
        </p>
      )}
    </div>
  );
}
