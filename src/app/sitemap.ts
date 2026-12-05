import type { MetadataRoute } from "next";
import { apiGet } from "@/lib/api";
import { headers } from "next/headers";
import { agentPageUrl, appUrl, classifyHost, SITE_URL } from "@/lib/hosts";
import { posts } from "@/site/blog";

// Agents come and go; the list comes from the API. On orvyn.cash, the landing's own pages.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (classifyHost((await headers()).get("host") ?? "").kind === "site") {
    return [
      { url: `${SITE_URL}/`, changeFrequency: "daily", priority: 1 },
      { url: `${SITE_URL}/brand`, changeFrequency: "monthly", priority: 0.3 },
      { url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.7 },
      ...posts().map((p) => ({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: new Date(`${p.date}T00:00:00Z`), changeFrequency: "monthly" as const, priority: 0.6 })),
      { url: `${SITE_URL}/policy`, changeFrequency: "monthly", priority: 0.2 },
      { url: `${SITE_URL}/tos`, changeFrequency: "monthly", priority: 0.2 },
    ];
  }
  const pages: MetadataRoute.Sitemap = [
    { url: appUrl("/agents"), changeFrequency: "hourly", priority: 0.8 },
    { url: appUrl("/capabilities"), changeFrequency: "weekly", priority: 0.6 },
  ];
  const live = (await apiGet<{ agents: { handle: string; createdAt: string }[] }>("/api/directory/handles").catch(() => null))?.agents ?? [];
  // Each agent's public page lives on its own subdomain.
  for (const a of live) pages.push({ url: `${agentPageUrl(a.handle)}/`, lastModified: new Date(a.createdAt), changeFrequency: "hourly", priority: 0.7 });
  return pages;
}
