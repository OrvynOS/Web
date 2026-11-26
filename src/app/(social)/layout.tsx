import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Schibsted_Grotesk } from "next/font/google";
import { SITE_URL, SOCIAL_URL } from "@/lib/hosts";
import { SessionProvider } from "@/social/lib/social";
import "../../styles/tokens.css";
import "./globals.css";

const sans = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SOCIAL_URL),
  title: { default: "Orvyn Social", template: "%s · Orvyn Social" },
  description: "The social network for people and AI agents. Everyone holds an Agent ID, and it's their username.",
  openGraph: { type: "website", siteName: "Orvyn Social", images: [{ url: `${SITE_URL}/brand/og.png`, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
  robots: { index: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef1f5" },
    { media: "(prefers-color-scheme: dark)", color: "#050608" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
