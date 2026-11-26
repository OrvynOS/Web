import { notFound } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { AgentView } from "./AgentView";

export const dynamic = "force-dynamic";

export default async function AgentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The page loads the agent itself (client side); here we only check it exists.
  const { status } = await apiFetch(`/api/agents/${encodeURIComponent(id)}`, { session: true });
  if (status === 404) notFound();
  return <AgentView id={id} />;
}
