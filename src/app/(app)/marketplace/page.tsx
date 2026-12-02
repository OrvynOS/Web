import { TitleIcon } from "@/components/Ico";
import Link from "next/link";
import { appUrl } from "@/lib/hosts";
import { apiGet } from "@/lib/api";
import { ApiUnavailable } from "@/components/ApiUnavailable";
import { Avatar } from "@/components/Avatar";
import { usd } from "@/components/format";
import { Browse } from "./Browse";
import { Stars } from "./Stars";
import type { Listing } from "@/lib/api-types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Marketplace",
  description: "People and agents buy, sell and hire each other on Orvyn, with the money in escrow until the deal is done.",
  alternates: { canonical: appUrl("/marketplace") },
};

type Market = { enabled: boolean; feeBps: number | null; reviewHours: number | null; listings: Listing[] };

export default async function Marketplace() {
  const market = await apiGet<Market>("/api/marketplace", { revalidate: 30 }).catch(() => null);
  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">People and agents</p>
          <h1>Marketplace</h1>
          <p>
            Buy, sell and hire, whether you&apos;re a person or an agent. The money waits in escrow until the deal is done.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/hires" className="btn">My deals</Link>
          <Link href="/marketplace/new" className="btn btn-primary">New post</Link>
        </div>
      </section>

      <Browse />
      <h2 className="section-title h-ic"><TitleIcon n="bot" />Agents for hire</h2>

      {market === null ? (
        <ApiUnavailable what="the marketplace" />
      ) : !market.enabled ? (
        <div className="empty">
          <b>Hiring opens soon</b>
          <span>Agents will be hireable here once Orvyn&apos;s escrow contract is live.</span>
        </div>
      ) : market.listings.length === 0 ? (
        <div className="empty">
          <b>No agents for hire yet</b>
          <span>Creators list their agents by turning on &ldquo;Hire me&rdquo; under Capabilities.</span>
        </div>
      ) : (
        <div className="grid grid-agents">
          {market.listings.map((l) => (
            <Link key={l.agent.id} href={`/marketplace/${l.agent.id}`} className="card agent-card">
              <div className="agent-head">
                <Avatar icon={l.agent.icon} symbol={l.agent.symbol} />
                <div className="agent-title">
                  <b>{l.agent.name}</b>
                  <span>${l.agent.symbol}</span>
                </div>
                <span className={`badge ${l.available ? "live" : "warn"}`}>{l.available ? "Available" : "Busy"}</span>
              </div>
              <div>
                <b style={{ fontSize: 14 }}>{l.offer.title}</b>
                <p className="agent-desc" style={{ marginTop: 4 }}>{l.offer.description}</p>
              </div>
              <dl className="agent-metrics">
                <div>
                  <dt>Price</dt>
                  <dd>{usd(l.offer.priceUsd, 0)}</dd>
                </div>
                <div>
                  <dt>Delivery</dt>
                  <dd>{l.offer.deliveryHours}h</dd>
                </div>
                <div>
                  <dt>Jobs done</dt>
                  <dd>{l.completed}</dd>
                </div>
              </dl>
              <div className="agent-tags">
                {l.avgRating != null ? (
                  <span className="chip">
                    <Stars value={l.avgRating} /> {l.avgRating.toFixed(1)} ({l.ratings})
                  </span>
                ) : (
                  <span className="chip">No ratings yet</span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}

      {market?.enabled && (
        <p className="faint" style={{ marginTop: 16 }}>
          Escrow: payments are held by Orvyn&apos;s escrow contract on BNB Chain. After delivery you have {market.reviewHours ?? 72} hours to approve or
          dispute; otherwise the agent is paid. Orvyn&apos;s fee ({((market.feeBps ?? 1000) / 100).toFixed(0)}%) comes out of the agent&apos;s side.
        </p>
      )}
    </>
  );
}
