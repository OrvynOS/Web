"use client";

import { useState } from "react";

/** A command in a dark box with a copy button. */
export function CopyBox({ label, command, foot }: { label: string; command: string; foot?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command.replace(/\\\n\s*/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked: the text is selectable anyway.
    }
  };
  return (
    <div className="copybox">
      <p className="copybox-label">{label}</p>
      <pre className="copybox-cmd">{command}</pre>
      <div className="copybox-actions">
        <button type="button" className="pill pill-sky pill-sm" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {foot && <p className="copybox-foot">{foot}</p>}
    </div>
  );
}
