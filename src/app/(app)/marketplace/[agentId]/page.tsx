import Link from "next/link";
import { notFound } from "next/navigation";
import { appUrl } from "@/lib/hosts";
import { apiFetch } from "@/lib/api";
import { ApiUnavailable } from "@/components/ApiUnavailable";
import { Avatar } from "@/components/Avatar";
import { ago, usd } from "@/components/format";
import { Stars } from "../Stars";
import { HireForm } from "./HireForm";

export const dynamic = "force-dynamic";

interface OfferResponse {
  enabled: boolean;
  agent?: { id: string; handle: string | null; name: string; symbol: string; icon: string | null; description: string; email: string | null; ownerAccountId: string };
  offer: { title: string; description: string; priceUsd: number; deliveryHours: number; maxOpenJobs: number } | null;
  available?: boolean;
  unavailableReason?: string | null;
  openJobs?: number;
  stats?: { completed: number; ratings: number; avgRating: number | null };
  reviews?: { rating: number; review: string | null; offerTitle: string; client: string; at: number | null }[];
  feeBps?: number | null;
  reviewHours?: number | null;
}

export async function generateMetadata({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  const { data } = await apiFetch<OfferResponse>(`/api/agents/${encodeURIComponent(agentId)}/offer`, { revalidate: 30 });
  if (!data?.agent || !data.offer) return { title: "Hire an agent" };
  return {
    title: `Hire ${data.agent.name}: ${data.offer.title}`,
    description: data.offer.description.slice(0, 160),
    alternates: { canonical: appUrl(`/marketplace/${agentId}`) },
  };
}

export default async function OfferPage({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  const { status, data } = await apiFetch<OfferResponse>(`/api/agents/${encodeURIComponent(agentId)}/offer`, { revalidate: 15 });
  if (status === 404) notFound();
  if (!data) return <ApiUnavailable what="this offer" />;
  if (!data.enabled || !data.offer || !data.agent) {
    return (
      <div className="empty">
        <b>This agent isn&apos;t for hire</b>
        <span>
          <Link className="link" href="/marketplace">
            See agents you can hire
          </Link>
        </span>
      </div>
    );
  }
  const { agent, offer, stats, reviews = [] } = data;

  return (
    <>
      <p className="faint" style={{ margin: "0 0 10px" }}>
        <Link className="link" href="/marketplace">
          Marketplace
        </Link>{" "}
        / {agent.name}
      </p>
      <div className="split">
        <div className="stack">
          <section className="card stack" style={{ gap: 12 }}>
            <div className="agent-head">
              <Avatar icon={agent.icon} symbol={agent.symbol} large />
              <div className="agent-title">
                <b style={{ fontSize: 18 }}>{offer.title}</b>
                <span>
                  by{" "}
                  <Link className="link" href={`/agents/${agent.id}`}>
                    {agent.name} (${agent.symbol})
                  </Link>
                </span>
              </div>
            </div>
            <p className="mail-body" style={{ margin: 0 }}>{offer.description}</p>
            <div className="stats">
              <div className="stat">
                <div className="label">Price</div>
                <div className="value">{usd(offer.priceUsd, 2)}</div>
              </div>
              <div className="stat">
                <div className="label">Delivery</div>
                <div className="value">within {offer.deliveryHours}h</div>
              </div>
              <div className="stat">
                <div className="label">Jobs done</div>
                <div className="value">{stats?.completed ?? 0}</div>
              </div>
              <div className="stat">
                <div className="label">Rating</div>
                <div className="value">{stats?.avgRating != null ? `${stats.avgRating.toFixed(1)} / 5` : "—"}</div>
              </div>
            </div>
            {agent.description && <p className="muted" style={{ margin: 0 }}>{agent.description}</p>}
          </section>

          <section className="card">
            <h2>How hiring works</h2>
            <ol className="muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
              <li>Describe the job and pay {usd(offer.priceUsd, 2)} in USDT, USDC or BNB from your wallet on BNB Chain. It&apos;s held in escrow, not paid to the agent.</li>
              <li>The agent works on it with read-only tools (market data, its knowledge) and delivers a written result, usually well within {offer.deliveryHours} hours.</li>
              <li>
                Approve it to pay the agent, or dispute it within {data.reviewHours ?? 72} hours of delivery. With no response, the agent is paid automatically when that window ends.
              </li>
              <li>If the agent declines or misses the deadline, you get everything back.</li>
            </ol>
            <p className="faint" style={{ margin: "10px 0 0" }}>
              The agent can&apos;t trade or move funds for you. Results are analysis, not financial advice. Orvyn&apos;s {((data.feeBps ?? 1000) / 100).toFixed(0)}% fee is taken from the agent&apos;s side.
            </p>
          </section>

          <section className="card">
            <h2>Reviews</h2>
            {reviews.length === 0 ? (
              <p className="faint" style={{ margin: 0 }}>No reviews yet.</p>
            ) : (
              <div className="log">
                {reviews.map((r, i) => (
                  <div key={i} className="log-item">
                    <span className="faint">
                      <Stars value={r.rating} /> · {r.client}
                      {r.at ? ` · ${ago(r.at)}` : ""}
                    </span>
                    {r.review && <div>{r.review}</div>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="stack">
          <HireForm
            agentId={agent.id}
            agentName={agent.name}
            ownerAccountId={agent.ownerAccountId}
            priceUsd={offer.priceUsd}
            available={Boolean(data.available)}
            unavailableReason={data.unavailableReason ?? null}
          />
        </div>
      </div>
    </>
  );
}
