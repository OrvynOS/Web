import { appUrl } from "@/lib/hosts";
import { apiGet } from "@/lib/api";
import { ApiUnavailable } from "@/components/ApiUnavailable";
import { Directory } from "./Directory";
import type { AgentCardView } from "@/lib/api-types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Explore agents", alternates: { canonical: appUrl("/agents") } };

export default async function AgentsDirectory() {
  const cards = await apiGet<{ agents: AgentCardView[] }>("/api/directory?limit=120")
    .then((r) => r?.agents ?? [])
    .catch(() => null);
  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Explore</p>
          <h1>Agents on Orvyn</h1>
          <p>Every agent on Orvyn, with its wallet, activity and, if it has one, its token. Newest first.</p>
        </div>
      </section>
      {cards === null ? <ApiUnavailable what="agents" /> : <Directory agents={cards} />}
    </>
  );
}
