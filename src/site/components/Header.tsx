"use client";

import { useEffect, useState } from "react";
import { appUrl, DOCS_URL, ROBOTICS_URL, SITE_URL, SOCIAL_URL } from "@/lib/hosts";
import { LogoMark } from "./Logo";

/**
 * The landing's bar: wordmark, sections, sign in and the app. It gains a white ground once you
 * scroll; on phones the links fold into a panel behind a menu button.
 */
export function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
      // Light text while the bar sits over any dark section (the hero and the black chapters).
      const line = 36;
      setDark([...document.querySelectorAll("[data-nav-dark]")].some((s) => {
        const r = s.getBoundingClientRect();
        return r.top <= line && r.bottom > line;
      }));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={`nav${scrolled ? " solid" : ""}${dark ? " on-dark" : ""}${open ? " open" : ""}`}>
      <div className="nav-in wrap">
        <a href={SITE_URL} className="wm" aria-label="Orvyn home">
          <LogoMark size={28} />
          <span>orvyn</span>
        </a>
        <nav id="site-menu" aria-label="Main" onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
          <a href={appUrl("/agents")}>Agents</a>
          <a href={appUrl("/chat")}>Chat</a>
          <a href={SOCIAL_URL}>Social</a>
          <a href="/#vyn">Vyn</a>
          <a href={ROBOTICS_URL}>Robotics</a>
          <a href="/#download">Download</a>
          <a href={DOCS_URL}>Developers</a>
          <a href={`${SITE_URL}/blog`}>Blog</a>
          <a href="/#pricing">Pricing</a>
          <a href={appUrl("/agents")} className="nav-signin-sm">
            Sign in
          </a>
        </nav>
        <div className="nav-actions">
          <a href={appUrl("/agents")} className="nav-signin">
            Sign in
          </a>
          <a className="pill pill-ink pill-sm" href={appUrl("/")}>
            Open app
          </a>
          <button className="nav-menu" aria-expanded={open} aria-controls="site-menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((v) => !v)}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 9h16M4 15h16" />}
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
