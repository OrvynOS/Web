import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { APP_URL, classifyHost, SITE_URL } from "@/lib/hosts";

// One app serves the landing (orvyn.cash) and the app (app.orvyn.cash, agent pages): each host
// gets its own rules.
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = classifyHost((await headers()).get("host") ?? "");
  if (host.kind === "robotics") return { rules: { userAgent: "*", allow: "/" } };
  if (host.kind === "site") {
    // The app's sitemap lists the agent directory and every agent's public page.
    return { rules: { userAgent: "*", allow: "/" }, sitemap: [`${SITE_URL}/sitemap.xml`, `${APP_URL}/sitemap.xml`], host: SITE_URL };
  }
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/api/public/"],
      // App API and account flows aren't content.
      disallow: ["/api/", "/create"],
    },
    sitemap: `${APP_URL}/sitemap.xml`,
    host: APP_URL,
  };
}
