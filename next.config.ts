import type { NextConfig } from "next";

/**
 * The Orvyn frontend (apps/web, on Vercel): the landing at orvyn.cash, the app at app.orvyn.cash and
 * agent pages at <handle>.orvyn.cash (host routing in src/proxy.ts). No database or secrets: data and actions come from the Orvyn API
 * (ORVYN_API_ORIGIN, default https://api.orvyn.cash). Response types are in src/lib/api-types.ts.
 */
const config: NextConfig = {
  // no badge in development screenshots
  devIndicators: false,
  // Capabilities used to be plugins in the Bliss library.
  redirects: async () => [{ source: "/bliss/:path*", destination: "/capabilities", permanent: true }],
  // Game art, music, voices and the arena engine (13 MB): without this every open re-downloaded them.
  // A day fresh, then served from the phone's cache while a newer copy loads in the background.
  headers: async () => [
    { source: "/arena/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=2592000" }] },
  ],
};

export default config;
