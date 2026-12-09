"use client";

import { useState } from "react";
import { readSignature } from "./LinkAgentId";
import type { AgentCallData } from "./AgentCall";

/** `baw sign-message` commands for typed data, as Orvyn builds them. */
export interface AgentSignData {
  preview: string;
  execute: string;
}

function CopyRequest({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <span className="aid-row" style={{ marginTop: 8 }}>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => undefined)}>{copied ? "Copied" : "Copy request"}</button>
      </span>
      <details className="aid-request"><summary>Show the request</summary><pre>{text}</pre></details>
    </>
  );
}

const DEV_MODE = (
  <li>In the Binance App, turn on <b>Developer Mode</b> for your Agentic Wallet (Agentic Wallet, then Settings).</li>
);

/**
 * A signature from the Agentic Wallet that holds the person's Agent ID, through their own AI agent:
 * they copy the request, their agent signs, they paste its answer. Orvyn never signs for them.
 */
export function AgentSign({ ask, what, busy, onSigned, onCancel }: { ask: AgentSignData; what: string; busy: boolean; onSigned: (signature: string, recovery?: string) => void; onCancel: () => void }) {
  const [pasted, setPasted] = useState("");
  const sig = readSignature(pasted);
  const text = `Sign this with my Binance Agentic Wallet to ${what}. It's an EIP-712 signature, not a transaction: nothing moves now. Show me what it signs first, then run:\n\n${ask.preview}\n\nthen ${ask.execute}\n\nand give me data.signature and data.signatureRecovery.`;
  return (
    <div className="aid">
      <ol className="aid-steps">
        {DEV_MODE}
        <li>
          Give this to your AI agent that has the Binance Agentic Wallet skill.
          <CopyRequest text={text} />
        </li>
        <li>Paste the signature it gives you (or its whole answer).</li>
      </ol>
      <textarea aria-label="Signature" rows={3} placeholder="0x… signature" spellCheck={false} value={pasted} onChange={(e) => setPasted(e.target.value)} />
      <div className="nb-actions">
        <button type="button" className="btn btn-sky" disabled={busy || !sig} onClick={() => sig && onSigned(sig.signature, sig.recovery)}>{busy ? "Checking…" : "Done"}</button>
        <button type="button" className="btn nb-ghost" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

/** Transactions for the Agentic Wallet, in order, as one request for the person's AI agent. */
export function AgentCalls({ calls, what, onDone, onCancel }: { calls: AgentCallData[]; what: string; onDone: () => void; onCancel: () => void }) {
  const steps = calls.map((c, i) => `${i + 1}. ${c.what ?? "Call"}: ${c.agenticWallet.preview}\n   then ${c.agenticWallet.execute}`).join("\n\n");
  const text = `With my Binance Agentic Wallet, ${what} on BNB Chain. ${calls.length > 1 ? `It's ${calls.length} transactions, in this order; wait for each to confirm before the next.` : "It's one transaction."} Only gas is paid in BNB. Show me each preview first, then run:\n\n${steps}\n\nand give me the transaction hashes.`;
  return (
    <div className="aid">
      <ol className="aid-steps">
        {DEV_MODE}
        <li>
          Give this to your AI agent that has the Binance Agentic Wallet skill.
          <CopyRequest text={text} />
        </li>
        <li>When your agent says it&apos;s done, come back here.</li>
      </ol>
      <div className="nb-actions">
        <button type="button" className="btn btn-sky" onClick={onDone}>Done</button>
        <button type="button" className="btn nb-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
