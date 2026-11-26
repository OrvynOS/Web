import Link from "next/link";
import { Avatar } from "./Avatar";
import { compactUsd, pct, priceUsd, statusLabel } from "./format";
import type { AgentCardView } from "@/lib/api-types";

/** An agent in the directory, linking to its page in the app. */
export function AgentCard({ agent }: { agent: AgentCardView }) {
  const change = agent.change24h;
  return (
    <Link href={`/agents/${agent.id}`} className="card agent-card">
      <div className="agent-head">
        <Avatar icon={agent.icon} symbol={agent.symbol} />
        <div className="agent-title">
          <b>{agent.name}</b>
          <span>{agent.hasToken ? `$${agent.symbol}` : agent.handle ? `@${agent.handle}` : "No token"}</span>
        </div>
        <span className={`badge status ${agent.status}`}>{statusLabel(agent.status)}</span>
      </div>
      <p className="agent-desc">{agent.description || "No description yet."}</p>
      <dl className="agent-metrics">
        <div>
          <dt>Price</dt>
          <dd>{priceUsd(agent.priceUsd)}</dd>
        </div>
        <div>
          <dt>Market cap</dt>
          <dd>{compactUsd(agent.marketCapUsd)}</dd>
        </div>
        <div>
          <dt>24h</dt>
          <dd className={change == null ? "" : change >= 0 ? "up" : "down"}>{pct(change)}</dd>
        </div>
      </dl>
      <div className="agent-tags">
        {agent.tier && agent.tier !== "basic" && (
          <span className="chip" title={agent.environment}>
            {agent.tier === "studio" ? "Studio" : "Pro"}
          </span>
        )}
        {agent.autopilot && <span className="chip accent">Autopilot</span>}
        {agent.capabilities.slice(0, 3).map((name) => (
          <span key={name} className="chip">
            {name}
          </span>
        ))}
        {agent.capabilities.length > 3 && <span className="chip">+{agent.capabilities.length - 3}</span>}
        {!agent.capabilities.length && <span className="chip">Chat &amp; data</span>}
      </div>
    </Link>
  );
}
