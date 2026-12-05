"use client";

import { useEffect, useState } from "react";
import { SITE_URL, X_URL } from "@/lib/hosts";
import { LogoMark } from "@/site/components/Logo";

/** Orvyn Robotics' bar: light text over the dark sections, a white ground over the light ones. */
export function RoboticsBar() {
  const [light, setLight] = useState(false);
  useEffect(() => {
    const on = () => {
      const line = 32;
      const overDark = [...document.querySelectorAll("[data-dark]")].some((s) => {
        const r = s.getBoundingClientRect();
        return r.top <= line && r.bottom > line;
      });
      setLight(!overDark);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`rb-bar${light ? " light" : ""}`}>
      <div className="rb-wrap rb-bar-in">
        <a href="#top" className="rb-wm" aria-label="Orvyn Robotics">
          <LogoMark size={26} />
          <span>
            orvyn <em>robotics</em>
          </span>
        </a>
        <nav aria-label="Sections">
          <a href="#machines">Machines</a>
          <a href="#control">App</a>
          <a href="#try">Try it</a>
          <a href="#os">OrvynOS</a>
          <a href="#agents">Agents inside</a>
          <a href="#factory">Factory</a>
          <a href={SITE_URL} className="rb-bar-out">
            Orvyn ↗
          </a>
        </nav>
        <a className="rb-btn sky sm" href={X_URL} target="_blank" rel="noreferrer">
          Follow the build
        </a>
      </div>
    </header>
  );
}
