"use client";

import { useMemo, useState } from "react";
import { Machine3D, type Cue, type MachineKind } from "./Machine3D";

/**
 * Try it: be a machine's owner. Set its limits, give it tasks, and watch its agent decide: done,
 * refused (with the reason) or "needs you" for anything outside what it already knows. A simulation
 * in the browser of how an Orvyn agent's policy works; nothing is sent anywhere.
 */

type Task = { label: string; meters?: number; kg?: number; usd?: number; novel?: boolean };
type Limits = { area: number; load: number; spend: number };
type Spec = { name: string; limits: Limits; ranges: { area: [number, number]; load: [number, number]; spend: [number, number] }; tasks: Task[] };

const MACHINES: Record<MachineKind, Spec> = {
  q4: {
    name: "Orvyn Q4",
    limits: { area: 800, load: 0.5, spend: 5 },
    ranges: { area: [100, 3000], load: [0, 2], spend: [0, 20] },
    tasks: [
      { label: "Inspect the roof", meters: 300 },
      { label: "Map the far field", meters: 1400 },
      { label: "Pay for charging", usd: 0.4 },
      { label: "Drop a 1 kg sensor", meters: 200, kg: 1 },
      { label: "Lend itself to a neighbour", novel: true },
    ],
  },
  h6: {
    name: "Orvyn H6",
    limits: { area: 1500, load: 5, spend: 10 },
    ranges: { area: [200, 5000], load: [1, 15], spend: [0, 50] },
    tasks: [
      { label: "Carry 3 kg to the gate", meters: 400, kg: 3 },
      { label: "Carry 8 kg to the barn", meters: 600, kg: 8 },
      { label: "Deliver across town", meters: 5000, kg: 2 },
      { label: "Buy a spare propeller", usd: 6 },
      { label: "Fly at night", novel: true },
    ],
  },
  rover: {
    name: "Orvyn Rover",
    limits: { area: 500, load: 20, spend: 5 },
    ranges: { area: [50, 2000], load: [5, 60], spend: [0, 20] },
    tasks: [
      { label: "Patrol the yard", meters: 200 },
      { label: "Haul 25 kg of feed", meters: 150, kg: 25 },
      { label: "Check the far fence", meters: 900 },
      { label: "Pay for a tyre", usd: 12 },
      { label: "Open the gate for a truck", novel: true },
    ],
  },
  unit: {
    name: "Orvyn Unit",
    limits: { area: 60, load: 8, spend: 10 },
    ranges: { area: [10, 200], load: [1, 20], spend: [0, 50] },
    tasks: [
      { label: "Bring a parcel from the door", meters: 30, kg: 2 },
      { label: "Carry a 12 kg box", meters: 20, kg: 12 },
      { label: "Order cleaning supplies", usd: 14 },
      { label: "Fetch a drink from the kitchen", meters: 15, kg: 0.5 },
      { label: "Let a visitor in", novel: true },
    ],
  },
};

type Entry = { id: number; who: string; text: string; state: "done" | "refused" | "asks" | "declined"; task?: Task };

const money = (n: number) => `$${n.toFixed(n % 1 ? 2 : 0)}`;
const dist = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(m % 1000 ? 1 : 0)} km` : `${m} m`);
const detail = (t: Task) => [t.meters !== undefined && dist(t.meters), t.kg !== undefined && `${t.kg} kg`, t.usd !== undefined && money(t.usd)].filter(Boolean).join(" · ");

export function TryIt() {
  const [kind, setKind] = useState<MachineKind>("h6");
  const [limits, setLimits] = useState<Record<MachineKind, Limits>>(() => Object.fromEntries(Object.entries(MACHINES).map(([k, v]) => [k, { ...v.limits }])) as Record<MachineKind, Limits>);
  const [spent, setSpent] = useState<Record<MachineKind, number>>({ q4: 0, h6: 0, rover: 0, unit: 0 });
  const [log, setLog] = useState<Entry[]>([]);
  const [cue, setCue] = useState<Cue | undefined>();
  const [n, setN] = useState(1);
  const spec = MACHINES[kind];
  const lim = limits[kind];
  const left = Math.max(0, lim.spend - spent[kind]);

  const add = (e: Omit<Entry, "id">) => {
    setN((x) => x + 1);
    setLog((l) => [{ ...e, id: n }, ...l].slice(0, 6));
  };
  const go = (act: "go" | "no") => setCue({ act, n });

  // The agent's decision, as its policy would make it.
  const decide = (t: Task) => {
    const who = spec.name;
    if (t.novel) return add({ who, text: `${t.label}: it hasn't done this before`, state: "asks", task: t });
    if (t.meters !== undefined && t.meters > lim.area) {
      go("no");
      return add({ who, text: `${t.label}: ${dist(t.meters)} leaves its ${dist(lim.area)} area`, state: "refused" });
    }
    if (t.usd !== undefined && t.usd > left) {
      go("no");
      return add({ who, text: `${t.label}: ${money(t.usd)} is over the ${money(left)} left today`, state: "refused" });
    }
    if (t.kg !== undefined && t.kg > lim.load) return add({ who, text: `${t.label}: ${t.kg} kg is over its ${lim.load} kg limit`, state: "asks", task: t });
    go("go");
    if (t.usd) setSpent((s) => ({ ...s, [kind]: s[kind] + (t.usd ?? 0) }));
    add({ who, text: t.usd ? `${t.label}: paid ${money(t.usd)}` : `${t.label}: done`, state: "done" });
  };
  const answer = (e: Entry, yes: boolean) => {
    setLog((l) => l.map((x) => (x.id === e.id ? { ...x, state: yes ? "done" : "declined", text: `${x.text}. ${yes ? "You approved it once." : "You declined."}` } : x)));
    go(yes ? "go" : "no");
    if (yes && e.task?.usd) setSpent((s) => ({ ...s, [kind]: s[kind] + (e.task?.usd ?? 0) }));
  };
  const setLimit = (k: keyof Limits, v: number) => setLimits((all) => ({ ...all, [kind]: { ...all[kind], [k]: v } }));
  const reset = () => {
    setLimits(Object.fromEntries(Object.entries(MACHINES).map(([k, v]) => [k, { ...v.limits }])) as Record<MachineKind, Limits>);
    setSpent({ q4: 0, h6: 0, rover: 0, unit: 0 });
    setLog([]);
  };
  const steps = useMemo(() => ({ area: spec.ranges.area[1] > 1000 ? 100 : 10, load: spec.ranges.load[1] > 20 ? 5 : 0.5, spend: 1 }), [spec]);

  return (
    <div className="rb-try">
      <div className="rb-try-stage">
        <div className="rb-try-pick" role="tablist" aria-label="Machine">
          {(Object.keys(MACHINES) as MachineKind[]).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={k === kind} className={k === kind ? "on" : ""} onClick={() => setKind(k)}>
              {MACHINES[k].name.replace("Orvyn ", "")}
            </button>
          ))}
        </div>
        <Machine3D key={kind} kind={kind} cue={cue} className="rb-try-machine" />
        <p className="rb-try-note">A simulation of an Orvyn agent&apos;s policy, in your browser. Nothing is sent.</p>
      </div>

      <div className="rb-try-side">
        <section className="rb-try-card">
          <div className="rb-try-top">
            <b>Your limits</b>
            <button type="button" className="rb-link" onClick={reset}>
              Reset
            </button>
          </div>
          {(
            [
              ["area", "Area it may work in", dist(lim.area)],
              ["load", "Most it may carry", `${lim.load} kg`],
              ["spend", "It may spend a day", `${money(lim.spend)} (${money(left)} left)`],
            ] as [keyof Limits, string, string][]
          ).map(([k, label, value]) => (
            <label key={k} className="rb-range">
              <span>
                {label}
                <b>{value}</b>
              </span>
              <input type="range" min={spec.ranges[k][0]} max={spec.ranges[k][1]} step={steps[k]} value={lim[k]} onChange={(e) => setLimit(k, Number(e.target.value))} />
            </label>
          ))}
        </section>

        <section className="rb-try-card">
          <b>Give it a task</b>
          <div className="rb-tasks">
            {spec.tasks.map((t) => (
              <button key={t.label} type="button" onClick={() => decide(t)}>
                <span>{t.label}</span>
                <small>{t.novel ? "something new" : detail(t)}</small>
              </button>
            ))}
          </div>
        </section>

        <section className="rb-try-card rb-try-log" aria-live="polite">
          <b>What its agent decided</b>
          {!log.length ? <p className="rb-try-empty">Pick a task. Then move a limit and try it again.</p> : null}
          {log.map((e) => (
            <div key={e.id} className="rb-try-row">
              <span className={`rb-state ${e.state === "done" ? "ok" : e.state === "asks" ? "ask" : "no"}`}>
                {e.state === "done" ? "Done" : e.state === "refused" ? "Refused" : e.state === "declined" ? "Declined" : "Needs you"}
              </span>
              <span className="rb-try-text">{e.text}</span>
              {e.state === "asks" ? (
                <span className="rb-try-acts">
                  <button type="button" className="rb-btn sky sm" onClick={() => answer(e, true)}>
                    Approve once
                  </button>
                  <button type="button" className="rb-btn soft sm" onClick={() => answer(e, false)}>
                    Decline
                  </button>
                </span>
              ) : null}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
