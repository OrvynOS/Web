import { LogoMark } from "./Logo";
import type { OrvynIdDoc } from "@/lib/api-types";

/** The agent's OrvynID document, as the API serves it (signed by Orvyn). */
export type { OrvynIdDoc };

/** Small identity pill for headers: the Binance Agent ID when verified, else the handle. */
export function OrvynIdBadge({ doc }: { doc: OrvynIdDoc | null }) {
  const d = doc?.document;
  if (!d?.handle) return null;
  const premium = Boolean(d.agentId);
  return (
    <a className={`id-badge${premium ? " premium" : ""}`} href="/.well-known/orvyn-id.json" title={premium ? "Verified Binance Agent ID" : "OrvynID"}>
      <LogoMark size={12} />
      <span>{d.agentId?.name ?? d.handle}</span>
      {premium && (
        <svg viewBox="0 0 16 16" width="12" height="12" aria-label="verified">
          <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </a>
  );
}

/** OrvynID for an agent's public page, from its identity document. */
export function OrvynIdCard({ doc }: { doc: OrvynIdDoc | null }) {
  const d = doc?.document ?? null;
  return (
    <div className="card id-card">
      <h2>OrvynID</h2>
      {d ? (
        <>
          <div className="id-name">
            <span className="mono">{d.agentId?.name ?? d.handle}</span>
            {d.agentId ? <span className="badge premium">Binance Agent ID</span> : <span className="badge">Orvyn handle</span>}
          </div>
          <dl className="kv">
            {d.email && (
              <div>
                <dt>Email</dt>
                <dd>{d.email}</dd>
              </div>
            )}
            <div>
              <dt>Wallet</dt>
              <dd className="mono">{d.wallet}</dd>
            </div>
            {d.erc8004 && (
              <div>
                <dt>ERC-8004</dt>
                <dd>
                  <a href={`https://bscscan.com/nft/${d.erc8004.registry}/${d.erc8004.agentId}`} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
                    agent #{d.erc8004.agentId}
                  </a>{" "}
                  on BNB Chain
                </dd>
              </div>
            )}
          </dl>
        </>
      ) : (
        <p className="faint" style={{ margin: 0 }}>Identity not available right now.</p>
      )}
      <p className="faint" style={{ margin: 0 }}>
        {doc?.attestation ? "Signed by Orvyn: " : ""}
        <a href="/.well-known/orvyn-id.json" style={{ textDecoration: "underline" }}>
          identity document
        </a>
        {d?.erc8004 && (
          <>
            {" "}
            ·{" "}
            <a href="/.well-known/agent-registration.json" style={{ textDecoration: "underline" }}>
              ERC-8004 registration
            </a>
          </>
        )}
      </p>
    </div>
  );
}
