"use client";

import { useState } from "react";
import { Machine3D, type MachineKind } from "./Machine3D";

export type Machine = { kind: MachineKind; name: string; type: string; line: string; does: string[] };

/** The line-up as one stage: pick a machine, see it large, read what it does. */
export function Showcase({ machines }: { machines: Machine[] }) {
  const [pick, setPick] = useState(0);
  const m = machines[pick];
  return (
    <div className="rb-show">
      <div className="rb-show-stage">
        <Machine3D key={m.kind} kind={m.kind} className="rb-show-machine" />
        <span className="rb-tag">Concept</span>
        <span className="rb-show-count">
          {String(pick + 1).padStart(2, "0")} / {String(machines.length).padStart(2, "0")}
        </span>
      </div>
      <div className="rb-show-side">
        <div className="rb-show-tabs" role="tablist" aria-label="Machines">
          {machines.map((x, i) => (
            <button key={x.kind} type="button" role="tab" aria-selected={i === pick} className={i === pick ? "on" : ""} onClick={() => setPick(i)}>
              <b>{x.name.replace("Orvyn ", "")}</b>
              <span>{x.type}</span>
            </button>
          ))}
        </div>
        <div className="rb-show-info" key={m.kind}>
          <span className="rb-type">{m.type}</span>
          <h3>{m.name}</h3>
          <p>{m.line}</p>
          <ul>
            {m.does.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
