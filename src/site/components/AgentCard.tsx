import type { FeaturedAgent } from "@/site/lib/site";
import { appUrl } from "@/lib/hosts";
import { Avatar } from "./Avatar";
import { compactUsd, pct, priceUsd } from "./format";

const STATUS: Record<string, string> = { live: "Live", awaiting_funds: "Needs funding", launching: "Launching", failed: "Launch failed" };

/** A live agent on the landing, linking to its page in the app (the same card as the app's directory). */
export function AgentCard({ agent }: { agent: FeaturedAgent }) {
  const change = agent.change24h;
  return (
    <a href={appUrl(`/agents/${agent.id}`)} className="card agent-card">
      <div className="agent-head">
        <Avatar icon={agent.icon} symbol={agent.symbol} />
        <div className="agent-title">
          <b>{agent.name}</b>
          <span>${agent.symbol}</span>
        </div>
        <span className={`badge status ${agent.status}`}>{STATUS[agent.status] ?? agent.status.replace(/_/g, " ")}</span>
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
        {agent.autopilot && <span className="chip accent">Autopilot</span>}
        {agent.capabilities.slice(0, 3).map((name) => (
          <span key={name} className="chip">
            {name}
          </span>
        ))}
        {agent.capabilities.length > 3 && <span className="chip">+{agent.capabilities.length - 3}</span>}
        {!agent.capabilities.length && <span className="chip">Chat &amp; data</span>}
      </div>
    </a>
  );
}
