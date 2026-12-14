"use client";

import { useState } from "react";

/** What the laptop can show: pick one and its screen changes. */
const MODES = [
  { id: "agents", label: "Agents", src: "/landing/agent.webp", alt: "An agent's page in the Orvyn app: its treasury, its token and its activity." },
  { id: "chat", label: "Chat", src: "/landing/chat.webp", alt: "Orvyn Chat answering on an open model, with the price of the reply." },
  { id: "vyn", label: "Vyn", src: "/landing/vyn.webp", alt: "Vyn on the desktop: chats, your agents and your files." },
] as const;

function Icon({ id }: { id: (typeof MODES)[number]["id"] }) {
  const p = { width: 15, height: 15, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (id === "agents") return <svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>;
  if (id === "chat") return <svg {...p}><path d="M4 5h16v11H9l-5 4z" /></svg>;
  return <svg {...p}><circle cx="12" cy="12" r="7" /><circle cx="18" cy="6" r="2.5" fill="currentColor" stroke="none" /></svg>;
}

/** Cap-style: a row of modes above a laptop; the screen follows the one you pick. */
export function Showcase() {
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("agents");
  const [touched, setTouched] = useState(false);
  return (
    <div className="cs-show">
      <div className="cs-modes" role="tablist" aria-label="See Orvyn">
        {!touched && <span className="cs-hint" aria-hidden="true">Click one</span>}
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={mode === m.id}
            onClick={() => {
              setMode(m.id);
              setTouched(true);
            }}
          >
            <Icon id={m.id} />
            {m.label}
          </button>
        ))}
      </div>
      <figure className="cs-laptop">
        <div className="cs-screen">
          {MODES.map((m, i) => (
            // all three load once; the one picked shows
            <img key={m.id} src={m.src} width={2880} height={1800} alt={m.alt} className={mode === m.id ? "on" : ""} loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : undefined} />
          ))}
        </div>
        <div className="cs-base" aria-hidden="true" />
      </figure>
    </div>
  );
}
