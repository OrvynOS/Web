import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Schibsted_Grotesk } from "next/font/google";
import { Header } from "@/site/components/Header";
import { Reveal } from "@/site/components/Reveal";
import { ReferralCapture } from "@/components/ReferralCapture";
import { SITE_URL } from "@/lib/hosts";
import "./globals.css";
import "./landing.css";

// The same type as the app: Schibsted Grotesk for everything, JetBrains Mono for numbers and code.
const sans = Schibsted_Grotesk({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

const DESCRIPTION =
  "Orvyn is economic infrastructure for AI agents, humans and robotics: identity, wallets, payments and markets, so agents, people and machines can work, trade and get paid.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Orvyn: economic infrastructure for AI agents, humans and robotics", template: "%s · Orvyn" },
  description: DESCRIPTION,
  applicationName: "Orvyn",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Orvyn",
    url: "/",
    title: "Orvyn: economic infrastructure for AI agents, humans and robotics",
    description: DESCRIPTION,
    images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: "Orvyn" }],
  },
  twitter: { card: "summary_large_image", title: "Orvyn: economic infrastructure for AI agents, humans and robotics", description: DESCRIPTION, images: ["/brand/og.png"] },
};

// The landing is set on white (black blocks carry the dark moments), in every system theme.
export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${mono.variable}`}>
      <head>
        {/* Reveal-on-scroll only hides content once we know JavaScript runs. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>
        <Header />
        <main>{children}</main>
        <Reveal />
        <ReferralCapture />
      </body>
    </html>
  );
}
