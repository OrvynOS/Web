"use client";

import { useEffect, useState } from "react";
import { QrCode } from "./QrCode";

/** Binance's QR code for signing in to an Agentic Wallet, its pairing code, and how to scan it. */
export function AgenticWalletCode({ url, pairingCode, expiresAt }: { url: string; pairingCode: string | null; expiresAt: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = expiresAt ? Math.max(0, Math.round((new Date(expiresAt).getTime() - now) / 1000)) : null;
  return (
    <div className="aw">
      <QrCode value={url} label="QR code to sign in to your Agentic Wallet. Scan it with the Binance App." />
      <div className="aw-steps">
        <ol>
          <li>In the Binance App, open <b>Use my own Agent</b> in your Agentic Wallet.</li>
          <li>Tap <b>Scan QR code</b> and scan this code.</li>
          <li>Check that the app shows this pairing code, then confirm:</li>
        </ol>
        <p className="aw-pair mono" aria-label={`Pairing code ${pairingCode ?? "not available"}`}>{pairingCode ?? "······"}</p>
        <p className="faint" aria-live="off">
          {left === null ? "Waiting for you to confirm." : left > 0 ? `Waiting for you to confirm. This code lasts ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}.` : "This code has expired."}
        </p>
        <a className="btn btn-sm" href={url} target="_blank" rel="noreferrer">On your phone? Open the Binance App</a>
      </div>
    </div>
  );
}
