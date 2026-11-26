"use client";

import { useState } from "react";

/**
 * An address shown shortened, with a button that copies the whole thing. `label` names what's
 * copied for screen readers ("token address"). Values up to `full` characters show unshortened.
 */
export function Copy({ value, label, head = 8, tail = 6, full = 28 }: { value: string; label: string; head?: number; tail?: number; full?: number }) {
  const [copied, setCopied] = useState(false);
  const shown = value.length <= full ? value : `${value.slice(0, head)}…${value.slice(-tail)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked (old browser, insecure page): leave the text selectable instead.
    }
  };
  return (
    <button type="button" className={`copy${copied ? " copied" : ""}`} onClick={copy} title={`Copy ${label}`} aria-label={`Copy ${label}: ${value}`}>
      <span className="mono">{shown}</span>
      <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {copied ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></>}
      </svg>
      <span className="copy-done" aria-live="polite">{copied ? "Copied" : ""}</span>
    </button>
  );
}
