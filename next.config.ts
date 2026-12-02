import type { NextConfig } from "next";

/**
 * The Orvyn frontend (apps/web, on Vercel): the landing at orvyn.cash, the app at app.orvyn.cash and
 * agent pages at <handle>.orvyn.cash (host routing in src/proxy.ts). No database or secrets: data and actions come from the Orvyn API
 * (ORVYN_API_ORIGIN, default https://api.orvyn.cash). Response types are in src/lib/api-types.ts.
 */
const config: NextConfig = {
  // Capabilities used to be plugins in the Bliss library.
  redirects: async () => [{ source: "/bliss/:path*", destination: "/capabilities", permanent: true }],
};

export default config;
