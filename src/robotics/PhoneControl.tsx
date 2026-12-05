"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LogoMark } from "@/site/components/Logo";
import { Machine3D, type Control, type MachineKind } from "./Machine3D";

/**
 * A preview of the Orvyn app's machine controls, on a phone: pick a machine, take off (or start,
 * or wake it), steer with the stick, hold, and send it home. Its agent keeps the owner's limits
 * as you go: it stops at the edge of its area, and comes home on its own when the battery runs low.
 * A simulation in the browser; nothing is connected.
 */

const AREA = 500; // metres from home
const UNITS: Record<MachineKind, { id: string; flies: boolean; start: string; stop: string }> = {
  q4: { id: "Q4-07", flies: true, start: "Take off", stop: "Land" },
  h6: { id: "H6-02", flies: true, start: "Take off", stop: "Land" },
  rover: { id: "Rover-03", flies: false, start: "Start", stop: "Stop" },
  unit: { id: "Unit-01", flies: false, start: "Wake", stop: "Rest" },
};

type Note = { id: number; text: string; tone: "ok" | "warn" | "info" };

export function PhoneControl() {
  const [kind, setKind] = useState<MachineKind>("q4");
  const u = UNITS[kind];
  const control = useRef<Control>({ on: false, lift: 0, x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const [battery, setBattery] = useState(100);
  const [dist, setDist] = useState(0);
  const [alt, setAlt] = useState(0);
  const [homing, setHoming] = useState(false);
  const [notes, setNotes] = useState<Note[]>([{ id: 0, text: "Ready. Area: 500 m from home. Battery full.", tone: "info" }]);
  const nid = useRef(1);
  const state = useRef({ battery: 100, dist: 0, warned: false, low: false });
  const pad = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const say = useCallback((text: string, tone: Note["tone"] = "info") => {
    setNotes((n) => [{ id: nid.current++, text, tone }, ...n].slice(0, 3));
  }, []);

  // switching machine: land, reset and greet
  useEffect(() => {
    control.current = { on: false, lift: 0, x: 0, y: 0 };
    state.current = { battery: 100, dist: 0, warned: false, low: false };
    setActive(false);
    setHoming(false);
    setBattery(100);
    setDist(0);
    setAlt(0);
    setKnob({ x: 0, y: 0 });
    setNotes([{ id: nid.current++, text: `${UNITS[kind].id} is ready. Area: ${AREA} m from home. Battery full.`, tone: "info" }]);
  }, [kind]);

  // the simulation: battery, distance, the agent's limits
  useEffect(() => {
    const t = setInterval(() => {
      const c = control.current;
      const s = state.current;
      if (!c.on) return;
      const moving = Math.abs(c.y) > 0.05;
      s.battery = Math.max(0, s.battery - (u.flies ? 0.35 : 0.18) - (moving ? 0.25 : 0));
      if (homing) {
        s.dist = Math.max(0, s.dist - 28);
        if (s.dist === 0) {
          c.lift = 0;
          c.y = 0;
          c.on = false;
          setActive(false);
          setHoming(false);
          say(`Home. ${u.flies ? "Landed" : "Parked"} with ${Math.round(s.battery)}% battery.`, "ok");
        }
      } else if (moving) {
        const next = s.dist + c.y * 18;
        if (next > AREA) {
          s.dist = AREA;
          c.y = Math.min(c.y, 0);
          if (!s.warned) {
            s.warned = true;
            say(`Stopped at the edge of its area (${AREA} m). It won't go further without you.`, "warn");
          }
        } else {
          s.dist = Math.max(0, next);
          if (next < AREA - 60) s.warned = false;
        }
      }
      if (s.battery < 20 && !s.low && !homing) {
        s.low = true;
        say(`Battery at ${Math.round(s.battery)}%. Coming home on its own.`, "warn");
        setHoming(true);
        c.x = 0;
        setKnob({ x: 0, y: 0 });
      }
      setBattery(s.battery);
      setDist(s.dist);
      setAlt(u.flies ? Math.round(c.lift * 30) : 0);
    }, 250);
    return () => clearInterval(t);
  }, [homing, say, u.flies]);

  const start = () => {
    if (state.current.battery < 20) return say("Battery too low to start. Charge it first.", "warn");
    control.current = { ...control.current, on: true, lift: u.flies ? 0.75 : kind === "unit" ? 0 : 0 };
    setActive(true);
    say(u.flies ? "Take-off approved: inside its area, weather fine." : kind === "rover" ? "Started. Patrolling inside its area." : "Awake. Ready to help.", "ok");
  };
  const stopIt = () => {
    if (u.flies && state.current.dist > 30) {
      say("It's away from home: sending it home first, then it lands.", "info");
      setHoming(true);
      return;
    }
    control.current = { on: false, lift: 0, x: 0, y: 0 };
    setActive(false);
    setKnob({ x: 0, y: 0 });
    say(u.flies ? "Landed." : kind === "rover" ? "Stopped." : "Resting.", "ok");
  };
  const hold = () => {
    control.current.x = 0;
    control.current.y = 0;
    setKnob({ x: 0, y: 0 });
    say(u.flies ? "Holding position." : "Holding still.", "info");
  };
  const home = () => {
    if (!active) return;
    setHoming(true);
    control.current.x = 0;
    setKnob({ x: 0, y: 0 });
    say("Returning home.", "info");
  };
  const carry = () => {
    if (!active) return;
    const up = control.current.lift > 0.5 ? 0 : 1;
    control.current.lift = up;
    say(up ? "Picked it up: 2 kg, inside its 8 kg limit." : "Put it down.", "ok");
  };

  // the stick
  const steer = (e: React.PointerEvent) => {
    if (!active || homing || !pad.current) return;
    const r = pad.current.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    const k = len > 1 ? 1 / len : 1;
    const x = dx * k;
    const y = dy * k;
    setKnob({ x, y });
    control.current.x = x;
    control.current.y = -y;
  };
  const release = () => {
    setKnob({ x: 0, y: 0 });
    control.current.x = 0;
    control.current.y = 0;
  };

  const tone = battery < 20 ? "low" : battery < 50 ? "mid" : "";
  return (
    <div className="rb-phone" aria-label="A preview of the Orvyn app's machine controls">
      <div className="rb-phone-screen">
        <div className="rb-phone-status">
          <span>9:41</span>
          <span className="rb-phone-isl" aria-hidden />
          <span className={`rb-phone-batt ${tone}`}>{Math.round(battery)}%</span>
        </div>
        <div className="rb-phone-head">
          <span className="rb-phone-brand">
            <LogoMark size={18} /> Machines
          </span>
          <span className={`rb-phone-state ${active ? (homing ? "home" : "on") : ""}`}>{active ? (homing ? "Returning" : u.flies ? "Flying" : "Active") : "Ready"}</span>
        </div>
        <div className="rb-phone-pick" role="tablist" aria-label="Machine">
          {(Object.keys(UNITS) as MachineKind[]).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={k === kind} className={k === kind ? "on" : ""} onClick={() => setKind(k)}>
              {UNITS[k].id}
            </button>
          ))}
        </div>
        <div className="rb-phone-view">
          <Machine3D key={kind} kind={kind} dark control={control} className="rb-phone-machine" />
          <div className="rb-phone-tele">
            {u.flies ? <span>{alt} m up</span> : null}
            <span>{Math.round(dist)} m from home</span>
            <span>{Math.round(battery)}% battery</span>
          </div>
        </div>
        <div className="rb-phone-notes" aria-live="polite">
          {notes.slice(0, 2).map((n) => (
            <p key={n.id} className={n.tone}>
              <b>{u.id}&apos;s agent</b> {n.text}
            </p>
          ))}
        </div>
        <div className="rb-phone-controls">
          <div
            ref={pad}
            className={`rb-stick${active && !homing ? "" : " off"}`}
            onPointerDown={(e) => {
              (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
              steer(e);
            }}
            onPointerMove={(e) => e.buttons && steer(e)}
            onPointerUp={release}
            onPointerCancel={release}
            role="slider"
            aria-label="Steer"
            aria-valuenow={Math.round(knob.y * -100)}
          >
            <span className="rb-stick-knob" style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
          </div>
          <div className="rb-phone-btns">
            <button type="button" className="rb-pbtn main" onClick={active ? stopIt : start}>
              {active ? u.stop : u.start}
            </button>
            {kind === "unit" ? (
              <button type="button" className="rb-pbtn" onClick={carry} disabled={!active}>
                Pick up
              </button>
            ) : (
              <button type="button" className="rb-pbtn" onClick={hold} disabled={!active || homing}>
                Hold
              </button>
            )}
            <button type="button" className="rb-pbtn" onClick={home} disabled={!active || homing}>
              Home
            </button>
          </div>
        </div>
        <p className="rb-phone-foot">Area {AREA} m · Spend $5 a day · Night flights ask you</p>
      </div>
    </div>
  );
}
