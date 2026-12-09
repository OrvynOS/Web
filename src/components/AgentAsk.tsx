"use client";

// People sign in to Orvyn with their Binance Agent ID, so anything they send or sign goes through
// their own AI agent (with Binance's Agentic Wallet skill), from the Agentic Wallet holding it. This
// window is what every send and signature opens for them: it builds the request, they give it to
// their agent, and they paste back the transaction hashes or the signature. Orvyn never signs.
import { useState } from "react";
import { getAddress, recoverTypedDataAddress, type Hex } from "viem";
import { readSignature } from "./LinkAgentId";
import type { TypedData, UnsignedCall } from "@/lib/evm";

export type AgentAskRequest =
  | { kind: "calls"; calls: UnsignedCall[] }
  | { kind: "typed"; typed: TypedData };

const checksum = (a: string) => {
  try {
    return getAddress(a);
  } catch {
    return a;
  }
};

/** `baw contract-call` for one call, as Orvyn's server builds it. */
function callCommand(c: UnsignedCall, from: string) {
  const value = BigInt(c.value || "0").toString();
  return `baw contract-call preview --binanceChainId 56 --from ${checksum(from)} --to ${checksum(c.to)} --value ${value} --inputData ${c.data || "0x"} --json`;
}

/** `baw sign-message` for typed data (with its EIP712Domain), as Orvyn's server builds it. */
function typedCommand(typed: TypedData, from: string) {
  const types = { ...typed.types };
  if (!types.EIP712Domain) {
    const d = typed.domain as Record<string, unknown>;
    types.EIP712Domain = ([["name", "string"], ["version", "string"], ["chainId", "uint256"], ["verifyingContract", "address"]] as const)
      .filter(([k]) => d[k] != null)
      .map(([name, type]) => ({ name, type }));
  }
  const rpc = JSON.stringify({ method: "eth_signTypedData_v4", params: [checksum(from), { ...typed, types }] }, (_, v) => (typeof v === "bigint" ? v.toString() : v));
  return `baw sign-message preview --binanceChainId 56 --signType EIP712 --message '${rpc}' --json`;
}

/** The signature as 65 bytes: Binance gives 64 and the recovery id beside it (or not at all). */
async function fullSignature(typed: TypedData, account: string, pasted: { signature: string; recovery?: string }): Promise<string> {
  const hex = pasted.signature.replace(/^0x/i, "");
  if (hex.length === 130) return `0x${hex}`;
  if (hex.length !== 128) throw new Error("That isn't a signature.");
  const tries = pasted.recovery != null && pasted.recovery !== "" ? [Number.parseInt(pasted.recovery, 16) % 27] : [0, 1];
  for (const r of tries) {
    const sig = `0x${hex}${(r + 27).toString(16)}` as Hex;
    try {
      const who = await recoverTypedDataAddress({ ...(typed as unknown as Parameters<typeof recoverTypedDataAddress>[0]), signature: sig });
      if (who.toLowerCase() === account.toLowerCase()) return sig;
    } catch {
      // try the other one
    }
  }
  throw new Error("That signature isn't your Agentic Wallet's, or it signed something else. Copy the request again.");
}

export function AgentAsk({ ask, account, onDone, onCancel }: { ask: AgentAskRequest; account: string; onDone: (result: string[]) => void; onCancel: () => void }) {
  const [pasted, setPasted] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const n = ask.kind === "calls" ? ask.calls.length : 1;

  const text =
    ask.kind === "calls"
      ? `With my Binance Agentic Wallet, send ${n > 1 ? `these ${n} transactions on BNB Chain, in this order (wait for each to confirm before the next)` : "this transaction on BNB Chain"}. Show me each preview first, then run:\n\n${ask.calls
          .map((c, i) => `${n > 1 ? `${i + 1}. ` : ""}${callCommand(c, account)}\n${n > 1 ? "   " : ""}then baw contract-call execute --requestId <requestId from preview> --json`)
          .join("\n\n")}\n\nand give me the transaction hash${n > 1 ? "es, in order" : ""}.`
      : `Sign this with my Binance Agentic Wallet. It's an EIP-712 signature, not a transaction. Show me what it signs first, then run:\n\n${typedCommand(ask.typed, account)}\n\nthen baw sign-message execute --requestId <requestId from preview> --json\n\nand give me data.signature and data.signatureRecovery.`;

  const hashes = ask.kind === "calls" ? [...new Set(pasted.match(/0x[0-9a-fA-F]{64}(?![0-9a-fA-F])/g) ?? [])] : [];
  const sig = ask.kind === "typed" ? readSignature(pasted) : null;
  const ready = ask.kind === "calls" ? hashes.length === n : !!sig;

  async function done() {
    setError(null);
    setBusy(true);
    try {
      if (ask.kind === "calls") onDone(hashes);
      else onDone([await fullSignature(ask.typed, account, sig!)]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="card modal aid" role="dialog" aria-modal="true" aria-labelledby="agent-ask-title" style={{ maxWidth: 520 }}>
        <h2 id="agent-ask-title" style={{ marginTop: 0 }}>{ask.kind === "calls" ? "Send it with your agent" : "Sign it with your agent"}</h2>
        <p className="muted">You signed in with your Binance Agent ID, so your own AI agent does this from your Agentic Wallet. Orvyn never signs for you.</p>
        <ol className="aid-steps">
          <li>In the Binance App, turn on <b>Developer Mode</b> for your Agentic Wallet (Agentic Wallet, then Settings).</li>
          <li>
            Give this to your AI agent that has the Binance Agentic Wallet skill.
            <span className="aid-row" style={{ marginTop: 8 }}>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => undefined)}>{copied ? "Copied" : "Copy request"}</button>
            </span>
            <details className="aid-request"><summary>Show the request</summary><pre>{text}</pre></details>
          </li>
          <li>{ask.kind === "calls" ? `Paste the transaction hash${n > 1 ? "es" : ""} it gives you${n > 1 ? `, all ${n}` : ""} (or its whole answer).` : "Paste the signature it gives you (or its whole answer)."}</li>
        </ol>
        <textarea aria-label={ask.kind === "calls" ? "Transaction hashes" : "Signature"} rows={3} placeholder={ask.kind === "calls" ? "0x… transaction hash" : "0x… signature"} spellCheck={false} value={pasted} onChange={(e) => setPasted(e.target.value)} />
        {ask.kind === "calls" && n > 1 && pasted && !ready && <p className="faint">{hashes.length} of {n} hashes found.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="nb-actions">
          <button type="button" className="btn btn-sky" disabled={busy || !ready} onClick={() => void done()}>{busy ? "Checking…" : "Done"}</button>
          <button type="button" className="btn nb-ghost" disabled={busy} onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
