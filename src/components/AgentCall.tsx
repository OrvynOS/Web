"use client";

import { useState } from "react";
import { api } from "@/lib/inference";

/** A contract call for the wallet holding the person's Binance Agent ID, as Orvyn builds it. */
export interface AgentCallData {
  what?: string;
  to: string;
  data: string;
  /** wei */
  value: string;
  agenticWallet: { preview: string; execute: string };
}

const WEI = BigInt("1000000000000000000");

/** Wei as BNB, like "0.05". */
export function bnb(wei: string | bigint, digits = 4): string {
  const w = typeof wei === "bigint" ? wei : BigInt(wei || "0");
  const whole = w / WEI;
  const frac = (w % WEI).toString().padStart(18, "0").slice(0, digits).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole.toString();
}

function request(c: AgentCallData, what: string) {
  const pays = BigInt(c.value || "0") > BigInt(0) ? `It pays ${bnb(c.value, 6)} BNB plus gas.` : "It moves no BNB; only gas is paid.";
  return `With my Binance Agentic Wallet, ${what} on BNB Chain. ${pays} Show me the preview first, then run:\n\n${c.agenticWallet.preview}\n\nthen ${c.agenticWallet.execute}\n\nand give me the transaction hash.`;
}

/**
 * Hand a call to the person's own AI agent (with Binance's Agentic Wallet skill), then record its
 * transaction on Orvyn (`recordPath`), or give its hash to `onHash` (a send or a tip, which the
 * caller records). Orvyn never signs for them.
 */
export function AgentCall({ call, what, recordPath, onHash, onDone }: { call: AgentCallData; what?: string; recordPath?: string; onHash?: (hash: string) => Promise<void>; onDone: () => void | Promise<void> }) {
  const [copied, setCopied] = useState(false);
  const [hash, setHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const text = request(call, what ?? call.what?.toLowerCase() ?? "make this call");
  async function record() {
    setBusy(true);
    setError(null);
    try {
      if (onHash) await onHash(hash.trim());
      // it may take a few seconds to land
      for (let i = 0; recordPath; i++) {
        try {
          await api(recordPath, { method: "POST", body: JSON.stringify({ txHash: hash.trim() }) });
          break;
        } catch (e) {
          if ((e as { status?: number }).status !== 404 || i >= 10) throw e;
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
      setHash("");
      await onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="aid">
      {call.what && <p><b>{call.what}</b>{BigInt(call.value || "0") > BigInt(0) && <> · {bnb(call.value, 6)} BNB</>}</p>}
      <ol className="aid-steps">
        <li>In the Binance App, turn on <b>Developer Mode</b> for your Agentic Wallet (Agentic Wallet, then Settings).</li>
        <li>
          Give this to your AI agent that has the Binance Agentic Wallet skill.
          <span className="aid-row" style={{ marginTop: 8 }}>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => undefined)}>{copied ? "Copied" : "Copy request"}</button>
          </span>
          <details className="aid-request"><summary>Show the request</summary><pre>{text}</pre></details>
        </li>
        <li>Paste the transaction hash it gives you.{recordPath ? " (It's also picked up on its own within a minute.)" : ""}</li>
      </ol>
      <form className="aid-row" onSubmit={(e) => { e.preventDefault(); void record(); }}>
        <input aria-label="Transaction hash" placeholder="0x… transaction hash" autoComplete="off" spellCheck={false} value={hash} onChange={(e) => setHash(e.target.value.trim())} />
        <button type="submit" className="btn btn-primary" disabled={busy || !/^0x[0-9a-fA-F]{64}$/.test(hash)}>{busy ? "Checking…" : "Done"}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
